/**
 * Ưu đãi Năm mới 2027: tài khoản ĐĂNG KÝ MỚI từ 00:00 ngày 1/1 đến hết ngày 3/1 (giờ Việt Nam)
 * được chấm 3 bài miễn phí trong 7 ngày và xem phân tích chi tiết 30 ngày.
 *  - 3 bài = 1 lượt tuần sẵn có + 2 lượt cộng vào paid_credits (trừ sau khi chấm xong, lib/grading.ts).
 *  - Cấp ở /auth/callback. "Đã nhận" = free_full_until khác NULL, nên đăng nhập lại không được cấp thêm.
 *  - Không đụng tier/member_plan, không cần đổi CSDL. Hết 3/1 tự tắt; muốn tắt sớm thì lùi PROMO_END.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { addCredits } from './membership';

export const PROMO_START = Date.parse('2027-01-01T00:00:00+07:00');
export const PROMO_END = Date.parse('2027-01-04T00:00:00+07:00');
export const PROMO_ESSAYS = 3;
export const PROMO_CREDITS = PROMO_ESSAYS - 1;
export const PROMO_USE_DAYS = 7;
export const PROMO_DETAIL_DAYS = 30;
const DAY = 86_400_000;

export const promoOpen = (now = Date.now()) => now >= PROMO_START && now < PROMO_END;

type P = { tier?: string | null; enrolled_override?: boolean | null; free_full_until?: string | null;
  paid_credits?: number | null; paid_credits_expires_at?: string | null };

/** Các cột cần ghi, hoặc null nếu không thuộc diện / đã nhận / đã quá 7 ngày. Hạn tính từ lúc đăng ký. */
export function promoPatch(p: P, signupAt: number, now = Date.now()): Record<string, unknown> | null {
  if (!promoOpen(signupAt) || now >= signupAt + PROMO_USE_DAYS * DAY) return null;
  if (p.free_full_until || p.enrolled_override || (p.tier && p.tier !== 'free')) return null;
  return {
    ...addCredits(p, PROMO_CREDITS, PROMO_USE_DAYS, signupAt),
    free_full_until: new Date(signupAt + PROMO_DETAIL_DAYS * DAY).toISOString(),
  };
}

/** Cấp ưu đãi một lần. KHÔNG ném lỗi: không được làm hỏng đăng nhập. */
export async function grantNewYearPromo(admin: SupabaseClient, userId: string, createdAt?: string | null): Promise<boolean> {
  try {
    const signupAt = Date.parse(createdAt || '');
    if (!promoOpen(signupAt)) return false;
    const { data, error } = await admin.from('profiles')
      .select('tier, enrolled_override, free_full_until, paid_credits, paid_credits_expires_at').eq('id', userId).maybeSingle();
    if (error) throw new Error(error.message);
    const patch = data && promoPatch(data as P, signupAt);
    if (!patch) return false;
    // Điều kiện "chưa nhận" nằm trong chính câu ghi: hai lần đăng nhập cùng lúc chỉ một lần được cấp.
    const { data: done, error: upErr } = await admin.from('profiles').update(patch).eq('id', userId).is('free_full_until', null).select('id');
    if (upErr) throw new Error(upErr.message);
    return !!done?.length;
  } catch (e) {
    console.error('[uu-dai-nam-moi] chưa cấp được:', userId, (e as Error).message);
    return false;
  }
}
