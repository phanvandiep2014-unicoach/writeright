import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase-server';
import { createAdminSupabase } from '@/lib/supabase-admin';
import { createPaymentLink, encodeOrderCode } from '@/lib/payos';
import { LAUREATE_HV, PACKS, isPack } from '@/lib/membership';

/**
 * Mã gói mà client gửi lên → giá, nhãn, tier ghi vào DB, chu kỳ.
 *
 * `tier` LUÔN phải là một trong 'free' | 'standard' | 'premium' vì
 * profiles.tier có CHECK constraint chỉ nhận ba giá trị đó
 * (xem supabase-schema.sql). Chu kỳ tháng/năm nằm ở `cycle`, KHÔNG
 * nhét vào tier — nhét vào là vỡ constraint và hỏng mọi chỗ so sánh
 * `tier === 'premium'`.
 */
type SpeakPlan = 'speak' | 'speak_plus' | 'scholar' | 'laureate';
type Plan = {
  amount: number;
  label: string;
  /** Quyền viết. NULL = đơn không đổi quyền WriteRight (mua riêng Precisely). */
  tier: 'standard' | 'premium' | null;
  /** Quyền nói (Precisely). NULL = đơn không chứa phần nói. */
  speak: SpeakPlan | null;
  cycle: 'monthly' | 'quarterly' | 'yearly';
  /** Gói hội viên gộp (WriteRight + Precisely + Pass LMS). NULL = gói cũ. */
  member?: 'scholar' | 'laureate';
  /** Gói cũ: ngừng bán từ 02/11/2026, khách đang dùng giữ đến hết hạn. */
  legacy?: boolean;
  /** Gói lượt mua một lần (19/12/2026) hoặc Laureate cho học viên trung tâm: webhook xử lý theo plan_code. */
  special?: 'pack' | 'laureate_hv';
};

/**
 * BẢNG GIÁ DUY NHẤT của cả WriteRight lẫn Precisely — đổi giá ở đây.
 * Từ 02/11/2026 chỉ bán gói hội viên Scholar / Laureate (WriteRight + Precisely + Pass tự học LMS).
 * Hạn mức: lib/membership.ts (Writing) và gotcha-web/api/_lib/quota-rules.js (phút nói).
 * Mô tả trên trang giá: components/PricingRoyal.tsx — đổi giá ở đây thì đổi cả ở đó.
 */
const PLANS: Record<string, Plan> = {
  scholar_monthly:    { amount: 199000,  label: 'UNICOACH Scholar 1T',  tier: 'standard', speak: 'scholar',  cycle: 'monthly',   member: 'scholar' },
  scholar_quarterly:  { amount: 499000,  label: 'UNICOACH Scholar 3T',  tier: 'standard', speak: 'scholar',  cycle: 'quarterly', member: 'scholar' },
  scholar_yearly:     { amount: 1590000, label: 'UNICOACH Scholar 12T', tier: 'standard', speak: 'scholar',  cycle: 'yearly',    member: 'scholar' },
  laureate_monthly:   { amount: 299000,  label: 'UNICOACH Laureate 1T', tier: 'premium',  speak: 'laureate', cycle: 'monthly',   member: 'laureate' },
  laureate_quarterly: { amount: 749000,  label: 'UNICOACH Laureate 3T', tier: 'premium',  speak: 'laureate', cycle: 'quarterly', member: 'laureate' },
  laureate_yearly:    { amount: 2390000, label: 'UNICOACH Laureate 12T',tier: 'premium',  speak: 'laureate', cycle: 'yearly',    member: 'laureate' },
  // 19/12/2026 (Phan chốt): giữ giá Scholar/Laureate; thêm gói lượt và Laureate cho học viên trung tâm.
  // tier/speak = null: KHÔNG đi qua nhánh nâng tier/phút nói chung của webhook; webhook xử lý riêng theo plan_code.
  trial_49:           { amount: 49000,   label: 'UNICOACH Thu suc 14N',  tier: null,       speak: null,       cycle: 'monthly',   special: 'pack' },
  writing_10:         { amount: 99000,   label: 'WriteRight 10 luot',    tier: null,       speak: null,       cycle: 'monthly',   special: 'pack' },
  [LAUREATE_HV]:      { amount: 99000,   label: 'Laureate hoc vien 1T',  tier: null,       speak: null,       cycle: 'monthly',   special: 'laureate_hv' },
  // ── Gói cũ (legacy): giữ định nghĩa để đọc đơn cũ, KHÔNG nhận đơn mới.
};
const LEGACY_PLANS: Record<string, Plan> = {
  standard:        { amount: 90000,   label: 'WriteRight Scholar', tier: 'standard', speak: null,         cycle: 'monthly' },
  premium:         { amount: 150000,  label: 'WriteRight Laureate',  tier: 'premium',  speak: null,         cycle: 'monthly' },
  premium_yearly:  { amount: 790000,  label: 'WriteRight nam',      tier: 'premium',  speak: null,         cycle: 'yearly'  },
  precisely_speak: { amount: 129000,  label: 'Precisely Speak',     tier: null,       speak: 'speak',      cycle: 'monthly' },
  precisely_plus:  { amount: 219000,  label: 'Precisely Speak Plus',tier: null,       speak: 'speak_plus', cycle: 'monthly' },
  duo:             { amount: 169000,  label: 'UNICOACH Duo',        tier: 'standard', speak: 'speak',      cycle: 'monthly' },
  duo_pro:         { amount: 269000,  label: 'UNICOACH Duo Pro',    tier: 'premium',  speak: 'speak_plus', cycle: 'monthly' },
  duo_yearly:      { amount: 1590000, label: 'UNICOACH Duo nam',    tier: 'standard', speak: 'speak',      cycle: 'yearly'  },
};

export async function POST(req: NextRequest) {
  // ── 1. Require login — checkout must be tied to a real user.
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: 'Vui lòng đăng nhập để nâng cấp.', code: 'AUTH_REQUIRED' },
      { status: 401 }
    );
  }

  // ── 2. Validate plan.
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const planId: string = body.tier;
  if (LEGACY_PLANS[planId]) {
    // Gói cũ ngừng bán 02/11/2026 (Phan chốt: khách cũ giữ đến hết hạn, lần sau mua gói hội viên).
    return NextResponse.json(
      { error: 'Gói này đã ngừng bán. Mời bạn chọn gói hội viên Scholar hoặc Laureate.', code: 'PLAN_RETIRED' },
      { status: 410 }
    );
  }
  const plan = PLANS[planId];
  if (!plan) {
    return NextResponse.json({ error: 'Gói không hợp lệ.' }, { status: 400 });
  }

  // ── 2a. Điều kiện riêng của gói lượt và Laureate học viên (19/12/2026).
  if (plan.special) {
    const adminCheck = createAdminSupabase();
    if (plan.special === 'laureate_hv') {
      const { data: prof } = await adminCheck.from('profiles').select('enrolled_override').eq('id', user.id).maybeSingle();
      if (!(prof as any)?.enrolled_override) {
        return NextResponse.json({ error: 'Gói này chỉ dành cho học viên đang học tại UNICOACH. Hãy vào WriteRight từ LMS của trung tâm để hệ thống nhận ra bạn.', code: 'ONLY_ACTIVE_STUDENT' }, { status: 403 });
      }
    }
    if (isPack(planId) && PACKS[planId].oncePerUser) {
      const { count } = await adminCheck.from('orders').select('id', { count: 'exact', head: true })
        .eq('user_id', user.id).eq('plan_code', planId).eq('status', 'paid');
      if ((count ?? 0) > 0) {
        return NextResponse.json({ error: 'Mỗi tài khoản chỉ mua gói Thử sức một lần. Bạn có thể chọn Writing 10 lượt hoặc Scholar.', code: 'TRIAL_USED' }, { status: 409 });
      }
    }
  }

  // ── 2b. Chống tạo đơn trùng. Quan sát 03/09/2026: 10 đơn 90.000đ trong 75 giây của MỘT khách
  //    (bấm đúp / bấm Back từ PayOS về /pricing?plan=… làm trang tự mở thanh toán lần nữa).
  //    Còn đơn đang chờ cùng người + cùng số tiền + cùng gói, tạo trong 10 phút gần nhất và đã có
  //    link PayOS → trả lại đúng link đó, không tạo đơn mới.
  {
    const adminEarly = createAdminSupabase();
    const since = new Date(Date.now() - 10 * 60_000).toISOString();
    const { data: recent } = await adminEarly
      .from('orders')
      .select('payos_payment_link_id')
      .eq('user_id', user.id)
      .eq('status', 'pending')
      .eq('amount', plan.amount)
      // gói lượt / Laureate học viên có tier = NULL: nhận ra đơn trùng bằng plan_code
      .eq(plan.special ? 'plan_code' : 'tier', plan.special ? planId : (plan.tier as any))
      .not('payos_payment_link_id', 'is', null)
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(1);
    const reuseId = recent?.[0]?.payos_payment_link_id;
    if (reuseId) {
      return NextResponse.json({ checkoutUrl: `https://pay.payos.vn/web/${reuseId}`, reused: true });
    }
  }

  // ── 3. Create the order row first (service role — bypasses RLS insert
  //    restriction, which is intentional: only server code may create
  //    orders).
  const orderCode = encodeOrderCode();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

  const admin = createAdminSupabase();
  const buyerEmail = user.email ?? undefined;
  // Mua riêng Precisely thì trả khách về Precisely, không bắt đi vòng qua dashboard viết.
  const preciselyUrl = process.env.PRECISELY_URL || 'https://precisely.unicoach.vn';
  const returnUrl = plan.speak && !plan.tier
    ? `${preciselyUrl}/try?upgraded=1`
    : `${siteUrl}/dashboard?upgraded=1`;

  const baseRow = {
    user_id: user.id,
    order_code: orderCode,
    tier: plan.tier,
    amount: plan.amount,
    status: 'pending',
  };

  // Gói lượt / Laureate học viên: webhook nhận ra bằng plan_code, nên thiếu cột là TỪ CHỐI bán.
  if (plan.special) {
    const { error: spErr } = await admin.from('orders').insert({ ...baseRow, billing_cycle: plan.cycle, plan_code: planId });
    if (spErr) {
      console.error('checkout: khong tao duoc don goi luot / laureate hoc vien:', spErr.message);
      return NextResponse.json({ error: 'Gói này tạm thời chưa mở. Vui lòng thử lại sau ít phút hoặc nhắn cho chúng tôi.' }, { status: 503 });
    }
    return await payLink();
  }

  // Đơn có phần nói (Precisely / Duo) cần cột orders.speak_plan + plan_code từ
  // sql/precisely-duo.sql. Thiếu cột thì TỪ CHỐI bán: webhook sẽ không biết cấp
  // phút nói, khách trả tiền mà không nhận được gì.
  if (plan.speak) {
    const { error: speakErr } = await admin
      .from('orders')
      .insert({ ...baseRow, billing_cycle: plan.cycle, plan_code: planId, speak_plan: plan.speak, member_plan: plan.member ?? null });
    if (speakErr) {
      console.error('checkout: khong tao duoc don co phan noi (da chay sql/precisely-duo.sql chua?):', speakErr.message);
      return NextResponse.json(
        { error: 'Gói có phần luyện nói tạm thời chưa mở. Vui lòng thử lại sau ít phút hoặc nhắn cho chúng tôi.' },
        { status: 503 }
      );
    }
    return await payLink();
  }

  // `billing_cycle` chỉ tồn tại sau khi chạy sql/annual-billing.sql.
  // Thử ghi kèm trước; nếu Supabase báo không có cột thì ghi lại không
  // kèm, để việc deploy code không phụ thuộc vào thứ tự chạy migration.
  let insertErr = (await admin.from('orders').insert({ ...baseRow, billing_cycle: plan.cycle })).error;

  if (insertErr && /billing_cycle/i.test(insertErr.message)) {
    // Gói THÁNG vẫn bán được: thiếu cột thì webhook mặc định coi là monthly,
    // đúng bằng hành vi mong muốn.
    if (plan.cycle === 'monthly') {
      console.warn(
        'checkout: cot orders.billing_cycle chua ton tai — chay sql/annual-billing.sql. ' +
        'Van ban duoc goi thang vi webhook mac dinh monthly.'
      );
      insertErr = (await admin.from('orders').insert(baseRow)).error;
    } else {
      // Gói NĂM thì KHÔNG. Thiếu cột nghĩa là webhook sẽ chỉ cộng 30 ngày —
      // khách trả 790.000đ mà nhận đúng một tháng. Thà không bán.
      console.error(
        'checkout: TU CHOI ban goi nam vi cot orders.billing_cycle chua ton tai. ' +
        'Chay sql/annual-billing.sql trong Supabase SQL Editor roi thu lai.'
      );
      return NextResponse.json(
        { error: 'Gói năm tạm thời chưa mở. Vui lòng chọn gói tháng hoặc nhắn cho chúng tôi để được hỗ trợ.' },
        { status: 503 }
      );
    }
  }

  if (insertErr) {
    console.error('checkout: khong tao duoc don hang:', insertErr.message);
    return NextResponse.json(
      { error: 'Không thể tạo đơn hàng. Vui lòng thử lại.' },
      { status: 500 }
    );
  }

  return await payLink();

  async function payLink() {
    // ── 4. Create the PayOS payment link.
    try {
      const link = await createPaymentLink({
        orderCode,
        amount: plan.amount,
        // PayOS giới hạn description 25 ký tự và không ưa dấu tiếng Việt.
        description: plan.label.slice(0, 25),
        returnUrl,
        cancelUrl: `${siteUrl}/pricing?cancelled=1`,
        buyerEmail,
      });

      // Store the PayOS paymentLinkId for reference/debugging.
      await admin
        .from('orders')
        .update({ payos_payment_link_id: link.paymentLinkId })
        .eq('order_code', orderCode);

      return NextResponse.json({ checkoutUrl: link.checkoutUrl });
    } catch (err: any) {
      // Mark the order as cancelled so it doesn't linger as "pending" forever.
      await admin.from('orders').update({ status: 'cancelled' }).eq('order_code', orderCode);
      return NextResponse.json(
        { error: 'Không thể tạo link thanh toán: ' + err.message },
        { status: 500 }
      );
    }
  }
}
