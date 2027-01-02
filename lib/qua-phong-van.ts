/**
 * Lượt chấm tặng học viên kể chuyện học trên LMS (#/phong-van), Phan chốt 02/01/2027: kể bằng giọng nói 3 lượt, viết 2 lượt.
 *  - LMS gửi TỔNG CỘNG DỒN số lượt đã hứa qua cờ interview_credits trong token SSO (server/free-credit.js → activeFlags()).
 *  - WriteRight nhớ đã cấp bao nhiêu (profiles.interview_credits_granted, sql/qua-phong-van.sql) và chỉ cộng phần chênh,
 *    nên mở WriteRight nhiều lần với cùng token không cộng trùng. Tổng nhỏ hơn số đã cấp (LMS xóa dữ liệu) thì không lấy lại.
 *  - Cộng vào paid_credits bằng addCredits(), dùng trong LUOT_DAYS ngày, như quà nghiên cứu. Không đụng tier/member_plan.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { addCredits } from './membership';

export const LUOT_DAYS = 30;
/** Trần mỗi lần cấp, để một token lỗi không cộng quá tay (LMS giới hạn 10 lượt mỗi lượt kể, mỗi chủ đề 60 ngày một lần). */
export const MAX_PER_GRANT = 60;

export type InterviewProfile = { interview_credits_granted?: number | null; paid_credits?: number | null; paid_credits_expires_at?: string | null };

/** Đọc số từ token: chỉ nhận số nguyên không âm. */
export function readTotal(v: unknown): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null;
}

/** Các cột cần ghi, hoặc null nếu không có lượt mới. */
export function interviewPatch(p: InterviewProfile, total: number, now = Date.now()): { added: number; patch: Record<string, unknown> } | null {
  const granted = Math.max(0, Number(p.interview_credits_granted) || 0);
  const added = Math.min(total - granted, MAX_PER_GRANT);
  if (!(added > 0)) return null;
  return { added, patch: { interview_credits_granted: granted + added, ...addCredits(p, added, LUOT_DAYS, now) } };
}

/** Cấp phần lượt mới. KHÔNG ném lỗi: đăng nhập đã xong, cấp hỏng thì lần mở sau thử lại. Trả số lượt vừa cấp. */
export async function grantInterviewCredits(admin: SupabaseClient, userId: string, raw: unknown): Promise<number> {
  const total = readTotal(raw);
  if (total === null || total === 0) return 0;
  try {
    const { data, error } = await admin.from('profiles')
      .select('interview_credits_granted, paid_credits, paid_credits_expires_at').eq('id', userId).maybeSingle();
    if (error) throw new Error(error.message);
    const g = data && interviewPatch(data as InterviewProfile, total);
    if (!g) return 0;
    // Chỉ ghi khi số đã cấp chưa đổi từ lúc đọc: hai lần mở cùng lúc chỉ một lần được cộng.
    const granted = Number((data as InterviewProfile).interview_credits_granted) || 0;
    const { data: done, error: upErr } = await admin.from('profiles').update(g.patch)
      .eq('id', userId).eq('interview_credits_granted', granted).select('id');
    if (upErr) throw new Error(upErr.message);
    return done?.length ? g.added : 0;
  } catch (e) {
    console.error('[qua-phong-van] chưa cấp được lượt chấm:', userId, (e as Error).message);
    return 0;
  }
}
