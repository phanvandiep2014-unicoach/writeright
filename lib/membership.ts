/**
 * Gói hội viên Scholar / Laureate (từ 02/11/2026): WriteRight + Precisely + Pass tự học LMS.
 *
 *  - Hạn mức Writing tính theo 30 ngày gần nhất, không cộng dồn.
 *  - profiles.member_plan = NULL → khách gói cũ hoặc học viên trung tâm: giữ hành vi cũ (không giới hạn).
 *  - Phút nói nằm ở gotcha-web/api/_lib/quota-rules.js (scholar 45, laureate 90).
 *  - Pass tự học do LMS giữ (course_access). WriteRight gọi POST /api/v1/member-pass sau khi khách trả tiền.
 */
export type MemberPlan = 'scholar' | 'laureate';

export const MEMBER_WRITING_PER_30D: Record<MemberPlan, number> = { scholar: 15, laureate: 30 };
export const MEMBER_LABEL: Record<MemberPlan, string> = { scholar: 'Scholar', laureate: 'Laureate' };

export function isMemberPlan(v: unknown): v is MemberPlan {
  return v === 'scholar' || v === 'laureate';
}

/**
 * Báo LMS mở Pass tự học cho email này thêm `days` ngày. KHÔNG ném lỗi: thanh toán đã xong,
 * mở Pass hỏng thì cron hằng ngày thử lại (orders.pass_granted_at còn NULL).
 * LMS tự chống trùng theo `ref` (mã đơn), gọi lại nhiều lần vẫn an toàn.
 */
export async function grantLmsPass(a: { email: string; plan: MemberPlan; days: number; ref: string }): Promise<boolean> {
  const base = (process.env.UNICOACH_LMS_URL || 'https://unicoach-bms-production.up.railway.app').replace(/\/+$/, '');
  const apiKey = process.env.UNICOACH_API_KEY;
  if (!apiKey || !a.email) {
    console.error('[membership] thieu UNICOACH_API_KEY hoac email, chua mo duoc Pass LMS cho', a.ref);
    return false;
  }
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(`${base}/api/v1/member-pass`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
      body: JSON.stringify({ email: a.email, plan: a.plan, days: a.days, ref: a.ref }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      console.error('[membership] LMS tu choi mo Pass:', res.status, (await res.text()).slice(0, 200));
      return false;
    }
    return true;
  } catch (e: any) {
    console.error('[membership] goi LMS mo Pass loi:', e?.message);
    return false;
  }
}

export const CYCLE_DAYS: Record<string, number> = { monthly: 30, quarterly: 90, yearly: 365 };

// ════════════════════════════════════════════════════════════════════
// 19/12/2026 — gói lượt mua một lần + Laureate cho học viên trung tâm (Phan chốt 19/12).
// Cần sql/goi-luot-va-laureate-hv.sql. Đề xuất: UNICOACH LMS / DE-XUAT-PRICING-MOI-19-12.
// ════════════════════════════════════════════════════════════════════

/** Gói lượt: cộng `credits` lượt chấm Writing, dùng trong `days` ngày (hạn lấy mốc xa hơn nếu đang còn lượt). */
export const PACKS: Record<string, { credits: number; days: number; speakDays?: number; oncePerUser?: boolean; label: string }> = {
  // Thử sức 49k: 3 Writing + 15 phút nói (speak_plan 'trial') trong 14 ngày, mỗi tài khoản mua một lần.
  trial_49: { credits: 3, days: 14, speakDays: 14, oncePerUser: true, label: 'Thử sức 14 ngày' },
  // Writing 10 lượt 99k: không thuê bao, dùng trong 90 ngày.
  writing_10: { credits: 10, days: 90, label: 'Writing 10 lượt' },
};
export const isPack = (code: unknown): code is keyof typeof PACKS => typeof code === 'string' && code in PACKS;

/** Laureate cho học viên đang học ở trung tâm (enrolled_override = true): 99k / 30 ngày. */
export const LAUREATE_HV = 'laureate_hv';
export const LAUREATE_HV_DAYS = 30;

/** Số lượt mua còn dùng được (hết hạn thì 0). */
export function paidCreditsLeft(p: { paid_credits?: number | null; paid_credits_expires_at?: string | null } | null, now = Date.now()): number {
  if (!p) return 0;
  const n = Number(p.paid_credits) || 0;
  if (n <= 0) return 0;
  if (p.paid_credits_expires_at && Date.parse(p.paid_credits_expires_at) <= now) return 0;
  return n;
}

/** Cộng lượt: hết hạn thì bắt đầu lại từ 0; hạn mới = mốc xa hơn giữa hạn cũ và hôm nay + days. */
export function addCredits(
  p: { paid_credits?: number | null; paid_credits_expires_at?: string | null } | null, credits: number, days: number, now = Date.now(),
): { paid_credits: number; paid_credits_expires_at: string } {
  const left = paidCreditsLeft(p, now);
  const fresh = now + days * 86400000;
  const old = p?.paid_credits_expires_at && left > 0 ? Date.parse(p.paid_credits_expires_at) : 0;
  return { paid_credits: left + credits, paid_credits_expires_at: new Date(Math.max(fresh, old)).toISOString() };
}

/**
 * Có quyền lợi Laureate không (dùng cho các tính năng chấm nâng cao): hội viên Laureate còn hạn,
 * hoặc học viên trung tâm đã mua Laureate 99k còn hạn.
 */
export function hasLaureate(p: { member_plan?: string | null; tier?: string | null; tier_expires_at?: string | null;
  laureate_upgrade_expires_at?: string | null } | null, now = Date.now()): boolean {
  if (!p) return false;
  if (p.laureate_upgrade_expires_at && Date.parse(p.laureate_upgrade_expires_at) > now) return true;
  return p.member_plan === 'laureate' && p.tier === 'premium' && (!p.tier_expires_at || Date.parse(p.tier_expires_at) > now);
}
