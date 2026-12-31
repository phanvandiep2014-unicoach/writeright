import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase-server';
import { createAdminSupabase } from '@/lib/supabase-admin';
import { grantResearchGift } from '@/lib/qua-nghien-cuu';
import { isStaff, readSubmission, shouldInvite, type Answer, type FormState } from '@/lib/phieu-nghien-cuu';

/**
 * Phiếu đồng ý tham gia nghiên cứu (trang /phieu-nghien-cuu). Bảng: sql/phieu-nghien-cuu.sql.
 * GET  → FormState của chính người đang đăng nhập.
 * POST { join, version, read, essays, quote, interview, adult } → thêm một dòng mới, trả FormState mới.
 * Người dùng chỉ ghi được cho chính mình: user_id lấy từ phiên đăng nhập, không nhận từ body.
 */
export const dynamic = 'force-dynamic';

const FAIL = 'Chưa tải hoặc lưu được phiếu. Bạn thử lại sau ít phút.';
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function currentUserId() {
  const { data: { user } } = await (await createServerSupabase()).auth.getUser();
  return user?.id ?? null;
}

async function load(userId: string): Promise<FormState & { staff: boolean }> {
  const db = createAdminSupabase();
  const [ans, prof, gift] = await Promise.all([
    db.from('research_consents').select('status, quote_ok, interview_ok, text_version, created_at')
      .eq('user_id', userId).order('id', { ascending: false }).limit(1).maybeSingle(),
    db.from('profiles').select('role, lms_student_code').eq('id', userId).maybeSingle(),
    db.from('profiles').select('research_gift_at').eq('id', userId).maybeSingle(),
  ]);
  const error = ans.error || prof.error;
  if (error) throw new Error(error.message);
  // Cột quà chưa có (chưa chạy sql/qua-nghien-cuu.sql) → coi như chưa nhận, phiếu vẫn chạy bình thường.
  if (gift.error) console.error('[phieu-nghien-cuu] quà:', gift.error.message);
  const answer = (ans.data as Answer | null) ?? null;
  const linked = !!prof.data?.lms_student_code;
  const role = prof.data?.role;
  return { answer, linked, invite: shouldInvite({ answer, linked, role }), gifted: !!gift.data?.research_gift_at, staff: isStaff(role) };
}

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return reply({ error: 'AUTH_REQUIRED' }, 401);
  try {
    const { staff, ...state } = await load(userId);
    return reply(state);
  } catch (e) {
    console.error('[phieu-nghien-cuu] đọc:', (e as Error).message);
    return reply({ error: FAIL }, 500);
  }
}

export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return reply({ error: 'Phiên đăng nhập đã hết. Bạn đăng nhập lại rồi gửi phiếu.' }, 401);
  const body = await req.json().catch(() => null);
  try {
    const cur = await load(userId);
    if (cur.staff) return reply({ error: 'Phiếu này dành cho người học. Tài khoản nhân sự không điền.' }, 403);
    // Đã gắn mã LMS và chưa có phiếu ở đây: trả lời trên LMS. Có phiếu cũ ở đây thì vẫn sửa/rút được.
    if (cur.linked && !cur.answer) return reply({ error: 'Tài khoản của bạn đã gắn với LMS. Bạn trả lời phiếu trên LMS.' }, 409);
    const r = readSubmission(body, cur.answer);
    if ('error' in r) return reply({ error: r.error }, r.status);
    const { data, error } = await createAdminSupabase().from('research_consents').insert({ user_id: userId, ...r.row })
      .select('status, quote_ok, interview_ok, text_version, created_at').single();
    if (error) throw new Error(error.message);
    // Quà chỉ khi phiếu có hiệu lực (đủ 18 tuổi, đã đồng ý). Cấp hỏng thì người dùng bấm "Lưu thay đổi" để thử lại.
    const got = r.row.status === 'dong_y' && !cur.gifted ? !!(await grantResearchGift(createAdminSupabase(), userId)) : false;
    return reply({ answer: data as Answer, linked: cur.linked, invite: false, gifted: cur.gifted || got } satisfies FormState);
  } catch (e) {
    console.error('[phieu-nghien-cuu] ghi:', (e as Error).message);
    return reply({ error: FAIL }, 500);
  }
}
