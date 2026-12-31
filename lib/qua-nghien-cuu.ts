/**
 * Quà tham gia nghiên cứu (31/12/2026, Phan): một tháng WriteRight cho người có phiếu đồng ý đang hiệu lực.
 *  - Học viên đang học (enrolled_override, đã có WriteRight không giới hạn) → Laureate 30 ngày.
 *  - Tài khoản khác, kể cả khách mới → 15 lượt chấm (bằng gói Scholar) + xem phân tích chi tiết, trong 30 ngày.
 *  - Mỗi tài khoản MỘT lần: profiles.research_gift_at (sql/qua-nghien-cuu.sql). Rút lại phiếu vẫn giữ quà.
 *  - Không đụng tier/member_plan, nên không ảnh hưởng gói đang trả tiền và không kích hoạt email nhắc gia hạn.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { addCredits, MEMBER_WRITING_PER_30D } from './membership';

export const GIFT_DAYS = 30;
export const GIFT_CREDITS = MEMBER_WRITING_PER_30D.scholar;
export type Gift = 'laureate' | 'credits';

export type GiftProfile = {
  research_gift_at?: string | null; enrolled_override?: boolean | null; laureate_upgrade_expires_at?: string | null;
  paid_credits?: number | null; paid_credits_expires_at?: string | null; free_full_until?: string | null;
};

const later = (iso: string | null | undefined, t: number) => Math.max(iso ? Date.parse(iso) || 0 : 0, t);

/** Các cột cần ghi, hoặc null nếu đã nhận rồi. Không bao giờ rút ngắn hạn đang có. */
export function giftPatch(p: GiftProfile, now = Date.now()): { gift: Gift; patch: Record<string, unknown> } | null {
  if (p.research_gift_at) return null;
  const days = GIFT_DAYS * 86_400_000;
  const mark = { research_gift_at: new Date(now).toISOString() };
  if (p.enrolled_override) {
    return { gift: 'laureate', patch: { ...mark, laureate_upgrade_expires_at: new Date(later(p.laureate_upgrade_expires_at, now) + days).toISOString() } };
  }
  return { gift: 'credits', patch: { ...mark, ...addCredits(p, GIFT_CREDITS, GIFT_DAYS, now), free_full_until: new Date(later(p.free_full_until, now + days)).toISOString() } };
}

/** Cấp quà một lần. KHÔNG ném lỗi: phiếu đồng ý hoặc đăng nhập đã xong, quà hỏng thì lần sau thử lại. */
export async function grantResearchGift(admin: SupabaseClient, userId: string): Promise<Gift | null> {
  try {
    const { data, error } = await admin.from('profiles')
      .select('research_gift_at, enrolled_override, laureate_upgrade_expires_at, paid_credits, paid_credits_expires_at, free_full_until')
      .eq('id', userId).maybeSingle();
    if (error) throw new Error(error.message);
    const g = data && giftPatch(data as GiftProfile);
    if (!g) return null;
    // Điều kiện "chưa nhận" nằm trong chính câu ghi: hai yêu cầu cùng lúc chỉ một yêu cầu được cấp.
    const { data: done, error: upErr } = await admin.from('profiles').update(g.patch).eq('id', userId).is('research_gift_at', null).select('id');
    if (upErr) throw new Error(upErr.message);
    return done?.length ? g.gift : null;
  } catch (e) {
    console.error('[qua-nghien-cuu] chưa cấp được quà:', userId, (e as Error).message);
    return null;
  }
}
