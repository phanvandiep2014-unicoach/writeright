/**
 * Quà tham gia nghiên cứu "Research Support" cho người có phiếu đồng ý đang hiệu lực (Phan đổi 01/01/2027).
 *  - Học viên đang học (enrolled_override, đã có WriteRight không giới hạn) → Laureate 30 ngày, MỘT lần.
 *  - Tài khoản khác, kể cả khách mới → 3 lượt chấm + xem phân tích chi tiết mỗi 30 ngày, cấp tiếp đến hết 31/03/2027
 *    (ngày ngừng lấy bài cho nghiên cứu). Lần đầu cấp khi gửi phiếu, các lần sau do /api/cron/research-gift
 *    (chỉ phiếu trên WriteRight).
 *  - Phiếu trên LMS (/sso, from = 'lms') vẫn ghi 15 lượt dùng trong 30 ngày, một lần → giữ đúng như vậy cho tới khi đổi chữ bên LMS.
 *  - profiles.research_gift_at = lần cấp GẦN NHẤT (sql/qua-nghien-cuu.sql). Rút lại phiếu vẫn giữ lượt đã nhận, không cấp thêm.
 *  - Không đụng tier/member_plan, nên không ảnh hưởng gói đang trả tiền và không kích hoạt email nhắc gia hạn.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { addCredits, MEMBER_WRITING_PER_30D } from './membership';

export const GIFT_DAYS = 30;
export const GIFT_CREDITS = 3;
export const GIFT_CREDITS_LMS = MEMBER_WRITING_PER_30D.scholar;
export type GiftFrom = 'writeright' | 'lms';
/** Hết 31/03/2027 giờ Việt Nam thì ngừng cấp lượt mới. */
export const GIFT_END = Date.parse('2027-04-01T00:00:00+07:00');
export type Gift = 'laureate' | 'credits';

export type GiftProfile = {
  research_gift_at?: string | null; enrolled_override?: boolean | null; laureate_upgrade_expires_at?: string | null;
  paid_credits?: number | null; paid_credits_expires_at?: string | null; free_full_until?: string | null;
};

const later = (iso: string | null | undefined, t: number) => Math.max(iso ? Date.parse(iso) || 0 : 0, t);

/** Các cột cần ghi, hoặc null nếu chưa tới kỳ. Không bao giờ rút ngắn hạn đang có. */
export function giftPatch(p: GiftProfile, now = Date.now(), from: GiftFrom = 'writeright'): { gift: Gift; patch: Record<string, unknown> } | null {
  const days = GIFT_DAYS * 86_400_000;
  if (p.research_gift_at && (from === 'lms' || p.enrolled_override || now >= GIFT_END || now < Date.parse(p.research_gift_at) + days)) return null;
  const mark = { research_gift_at: new Date(now).toISOString() };
  if (p.enrolled_override) {
    return { gift: 'laureate', patch: { ...mark, laureate_upgrade_expires_at: new Date(later(p.laureate_upgrade_expires_at, now) + days).toISOString() } };
  }
  return { gift: 'credits', patch: { ...mark, ...addCredits(p, from === 'lms' ? GIFT_CREDITS_LMS : GIFT_CREDITS, GIFT_DAYS, now), free_full_until: new Date(later(p.free_full_until, now + days)).toISOString() } };
}

/** Cấp quà lần đầu, hoặc lượt của kỳ mới nếu đã tới kỳ. Nơi gọi phải chắc phiếu đang có hiệu lực. KHÔNG ném lỗi: phiếu đồng ý hoặc đăng nhập đã xong, quà hỏng thì lần sau thử lại. */
export async function grantResearchGift(admin: SupabaseClient, userId: string, from: GiftFrom = 'writeright'): Promise<Gift | null> {
  try {
    const { data, error } = await admin.from('profiles')
      .select('research_gift_at, enrolled_override, laureate_upgrade_expires_at, paid_credits, paid_credits_expires_at, free_full_until')
      .eq('id', userId).maybeSingle();
    if (error) throw new Error(error.message);
    const g = data && giftPatch(data as GiftProfile, Date.now(), from);
    if (!g) return null;
    // Điều kiện "chưa nhận kỳ này" nằm trong chính câu ghi: hai yêu cầu cùng lúc chỉ một yêu cầu được cấp.
    const write = admin.from('profiles').update(g.patch).eq('id', userId);
    const { data: done, error: upErr } = await ((data as GiftProfile).research_gift_at
      ? write.lte('research_gift_at', new Date(Date.now() - GIFT_DAYS * 86_400_000).toISOString())
      : write.is('research_gift_at', null)).select('id');
    if (upErr) throw new Error(upErr.message);
    return done?.length ? g.gift : null;
  } catch (e) {
    console.error('[qua-nghien-cuu] chưa cấp được quà:', userId, (e as Error).message);
    return null;
  }
}
