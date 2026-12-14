import type { SupabaseClient } from '@supabase/supabase-js';
import { pushResultToLms } from '@/lib/unicoach';
import { sendLmsEvents } from '@/lib/lms-events';
import { createAdminSupabase } from '@/lib/supabase-admin';
import { activationPatch } from '@/lib/activation';
import { MEMBER_LABEL, MEMBER_WRITING_PER_30D, isMemberPlan } from '@/lib/membership';
import { budgetTight } from '@/lib/ai-budget';
// Bộ chấm A2 (dẫn chứng → descriptor → band từng tiêu chí → band tổng, thêm checklist đề, lý do chưa lên band,
// lỗi chi tiết, nhận xét từng đoạn) dùng chung với /api/external/mock-grade. feedback.prompt_version='a2'.
import { ClaudeError, EVAL_MODEL, PREMIUM_EVAL_MODEL, PROMPT_VERSION, gradeCore } from '@/lib/grade-essay';

export { PROMPT_VERSION };
export const FREE_EVALS_PER_WEEK = 1;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGES = 4;
export const ALLOWED_MEDIA = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export type GradeImage = { data: string; media_type: string };
export type GradeResult = { status: number; body: any; evaluationId?: string | null };

function currentWeekStart() {
const now = new Date();
const day = now.getUTCDay();
const daysToMonday = day === 0 ? 6 : day - 1;
const monday = new Date(now);
monday.setUTCDate(now.getUTCDate() - daysToMonday);
return monday.toISOString().split('T')[0];
}


// Mã bài LMS: chỉ chữ hoa, số, gạch ngang (vd HIT-W-03). Sai định dạng → bỏ qua.
export function cleanLmsRef(v: any): string | null {
  const s = String(v ?? '').trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{1,39}$/.test(s) ? s : null;
}

export function normaliseImages(images: any, imageBase64?: any, imageType?: any): GradeImage[] {
  if (Array.isArray(images)) {
    return images
      .filter((im: any) => im && typeof im.data === 'string' && im.data.length > 0)
      .slice(0, MAX_IMAGES)
      .map((im: any) => ({ data: im.data, media_type: ALLOWED_MEDIA.includes(im.media_type) ? im.media_type : 'image/jpeg' }));
  }
  if (imageBase64) return [{ data: imageBase64, media_type: ALLOWED_MEDIA.includes(imageType) ? imageType : 'image/jpeg' }];
  return [];
}

/**
 * Model chấm theo gói: Laureate (gói cao nhất) còn hạn → Opus 5.5 (PREMIUM_EVAL_MODEL), còn lại Sonnet 5.5.
 * "Còn hạn" = view user_entitlements đọc ra gói trả phí (hết hạn thì đọc thành 'free'); member_plan
 * vẫn giữ 'laureate' sau khi hết hạn nên phải xét cả hai. Lỗi đọc → model thường, không chặn việc chấm.
 */
export async function gradingModelFor(supabase: SupabaseClient, userId: string): Promise<string> {
  try {
    const [{ data: ent }, { data: prof }] = await Promise.all([
      supabase.from('user_entitlements').select('plan').eq('user_id', userId).maybeSingle(),
      supabase.from('profiles').select('member_plan').eq('id', userId).maybeSingle(),
    ]);
    const paid = ['standard', 'premium'].includes((ent as any)?.plan);
    return paid && (prof as any)?.member_plan === 'laureate' ? PREMIUM_EVAL_MODEL : EVAL_MODEL;
  } catch { return EVAL_MODEL; }
}

/**
 * Còn được chấm không? `pendingJobs` = số bài đang xếp hàng/đang chấm nền của người này — tính vào
 * hạn mức để người dùng miễn phí không xếp 5 bài cùng lúc rồi lách hạn mức 1 bài/tuần.
 */
export async function evalAllowance(
  supabase: SupabaseClient, userId: string, pendingJobs = 0, handwritten = false,
): Promise<{ ok: true; usingFreeCredit: boolean } | { ok: false; status: number; body: any }> {
  const weekStart = currentWeekStart();
  const quotaOut = { ok: false as const, status: 403, body: { error: 'Hết lượt miễn phí tuần này.', code: 'QUOTA_EXCEEDED' } };

  // C3 — lượt chấm đầy đủ miễn phí do UNICOACH LMS cấp qua cờ writing_free trong token SSO.
  // Còn lượt thì bỏ qua hạn mức tuần. Cột chỉ có sau khi chạy sql/lms-free-credit.sql.
  let usingFreeCredit = false;
  {
    const { data: p } = await supabase.from('profiles').select('free_full_credits').eq('id', userId).maybeSingle();
    usingFreeCredit = ((p as any)?.free_full_credits ?? 0) > 0;
  }
  // Lượt miễn phí LMS chỉ có 1: đã có bài chờ thì không nhận thêm bài nào dựa vào lượt đó.
  if (usingFreeCredit) return pendingJobs > 0 ? quotaOut : { ok: true, usingFreeCredit };

  const { data: entitlement, error: entErr } = await supabase.from('user_entitlements')
    .select('plan, weekly_quota, evals_this_week').eq('user_id', userId).single();
  if (entErr) {
    const { count } = await supabase.from('evaluations').select('*', { count: 'exact', head: true })
      .eq('user_id', userId).gte('created_at', weekStart + 'T00:00:00Z');
    if ((count ?? 0) + pendingJobs >= FREE_EVALS_PER_WEEK) return quotaOut;
  } else {
    const isPaid = ['standard', 'premium'].includes((entitlement as any)?.plan);
    if (!isPaid && ((entitlement as any)?.evals_this_week ?? 0) + pendingJobs >= ((entitlement as any)?.weekly_quota ?? FREE_EVALS_PER_WEEK)) return quotaOut;
    // Ngân sách AI tháng đã dùng từ 90%: dành phần còn lại cho người trả phí + thi thử (lib/ai-budget.ts).
    if (!isPaid && await budgetTight()) {
      return { ok: false, status: 503, body: {
        error: 'Lượt chấm miễn phí đang tạm dừng đến đầu tháng sau vì hệ thống đã dùng gần hết ngân sách chấm bài của tháng. Gói Scholar / Laureate vẫn chấm bình thường.',
        code: 'FREE_PAUSED_BUDGET',
      } };
    }
    // Gói hội viên Scholar / Laureate (từ 02/11/2026): 15 / 30 bài mỗi 30 ngày gần nhất.
    // member_plan NULL = khách gói cũ hoặc học viên trung tâm → giữ không giới hạn như cũ.
    if (isPaid) {
      const { data: prof } = await supabase.from('profiles').select('member_plan').eq('id', userId).maybeSingle();
      const mp = (prof as any)?.member_plan;
      if (isMemberPlan(mp)) {
        // Chấm ẢNH BÀI VIẾT TAY (không gõ chữ, chỉ gửi ảnh) là quyền lợi của Laureate.
        // Ảnh đề / biểu đồ Task 1 kèm bài gõ chữ thì Scholar vẫn dùng được.
        if (mp === 'scholar' && handwritten) {
          return { ok: false, status: 403, body: {
            error: 'Chấm ảnh bài viết tay dành cho gói Laureate. Bạn có thể gõ bài vào ô văn bản để chấm bằng gói Scholar.',
            code: 'HANDWRITING_LAUREATE_ONLY',
          } };
        }
        const limit = MEMBER_WRITING_PER_30D[mp];
        const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
        const { count } = await supabase.from('evaluations').select('*', { count: 'exact', head: true })
          .eq('user_id', userId).gte('created_at', since);
        if ((count ?? 0) + pendingJobs >= limit) {
          return { ok: false, status: 403, body: {
            error: `Bạn đã dùng hết ${limit} lượt chấm của gói ${MEMBER_LABEL[mp]} trong 30 ngày qua. Lượt sẽ mở lại dần theo ngày chấm bài cũ.`,
            code: 'MEMBER_QUOTA_EXCEEDED', limit,
          } };
        }
      }
    }
  }
  return { ok: true, usingFreeCredit };
}

/**
 * Lõi chấm bài: gọi Anthropic (stream) → chấm → lưu `evaluations` → trừ lượt miễn phí / kích hoạt
 * hạn dùng → đẩy điểm về LMS. Dùng chung cho /api/evaluate (chấm đồng bộ) và hàng đợi chấm nền.
 * `supabase` là client dùng để ghi `evaluations`/`lesson_progress` (phiên người dùng hoặc service role).
 */
export async function runGrading(a: {
  supabase: SupabaseClient;
  user: { id: string; user_metadata?: any };
  taskType: any; taskPrompt: any; essayText: any;
  imgList: GradeImage[]; lessonId?: any; usingFreeCredit: boolean;
  lmsRef?: string | null;   // mã bài bên LMS (vd HIT-W-03) — gửi kèm khi đẩy điểm để LMS biết bài nào vừa chấm
}): Promise<GradeResult> {
  const { supabase, user, taskType, taskPrompt, essayText, imgList, lessonId, usingFreeCredit } = a;
  const lmsRef = cleanLmsRef(a.lmsRef);
  const API_KEY = process.env.ANTHROPIC_API_KEY;
  if (!API_KEY) return { status: 500, body: { error: 'ANTHROPIC_API_KEY not set' } };
  try {
// Gói Laureate (gói cao nhất, còn hạn) chấm bằng Opus 5.5; còn lại Sonnet 5.5.
const model = await gradingModelFor(supabase, user.id);
let graded;
try {
  graded = await gradeCore({
    taskType: Number(taskType) === 1 ? 1 : 2, taskPrompt: taskPrompt || null, essayText: essayText || null,
    images: imgList, variant: 'full', model, budgetMs: 280_000, source: 'evaluate',
  });
} catch (e: any) {
  if (e instanceof ClaudeError) {
    if (e.code === 'AI_BUDGET') return { status: 503, body: { error: 'Hệ thống chấm đang tạm dừng vài giờ. Bài của bạn đã được giữ lại và sẽ tự chấm khi mở lại — xem ở mục "Bài chờ chấm".', code: 'AI_BUDGET' } };
    if (e.code === 'AI_TIMEOUT') throw Object.assign(new Error(e.message), { name: 'TimeoutError' });
    return { status: e.status, body: { error: e.message, code: e.code } };
  }
  throw e;
}
const result = graded.result;
console.log(`[evaluate] grading done model=${graded.model} images=${imgList.length} task=${taskType || 2} prompt=${PROMPT_VERSION} band=${result.overall_band}${result.second_reading ? ' (2 readings)' : ''}`);

const essayForCount = essayText || result.transcribed_essay || '';
const wordCount = essayForCount ? essayForCount.trim().split(/\s+/).filter(Boolean).length : null;
const { data: evalData, error: insertErr } = await supabase.from('evaluations').insert({
user_id: user.id, task_type: taskType||2, task_prompt: taskPrompt || '[Đề bài trong ảnh đính kèm]', essay_text: essayText || result.transcribed_essay || null,
overall_band: result.overall_band??null, ta_band: result.task_achievement?.band??null,
lr_band: result.lexical_resource?.band??null, gra_band: result.grammatical_range?.band??null,
cc_band: result.coherence_cohesion?.band??null, feedback: result,
model_intro: result.model_introduction??null, word_count: wordCount,
}).select('id').single();
if (insertErr) console.error('Failed to log evaluation:', insertErr.message);

// Ghi "chấm xong" PHÍA MÁY CHỦ (audit CEO 07/12/2026, P1-7) — trình duyệt chỉ ghi được ~15% số bài
// (đóng tab, chặn script, chấm qua hàng đợi/LMS). Một nguồn duy nhất: app/evaluate/page.tsx không gửi nữa.
// Lỗi ở đây không bao giờ làm hỏng kết quả chấm.
if (evalData?.id) {
  try {
    const adminEv = createAdminSupabase();
    const { data: prof } = await adminEv.from('profiles').select('lms_student_code').eq('id', user.id).maybeSingle();
    await Promise.allSettled([
      adminEv.from('funnel_events').insert({ user_id: user.id, event: 'evaluate_done', path: '/evaluate' }),
      sendLmsEvents([{
        id: 'eval:' + evalData.id, name: 'evaluate_done', ts: new Date().toISOString(),
        student_code: (prof as any)?.lms_student_code || null,
        props: { band: result.overall_band ?? null, task: taskType || 2, words: wordCount, skill: 'writing' },
      }]),
    ]);
  } catch (e: any) { console.error('[evaluate] ghi sự kiện chấm xong:', e?.message); }
}

// C3 — tiêu lượt miễn phí và mở khoá phần chi tiết trong 30 ngày.
// Mở theo KHOẢNG THỜI GIAN chứ không theo từng bài: nếu khoá lại ngay khi trừ
// lượt thì học viên tải lại trang là mất luôn bài vừa chấm, đúng lúc họ đang
// muốn đọc kỹ. Trừ lượt SAU khi chấm xong để lỗi API không ăn mất lượt của họ.
//
// Ghi bằng service role: sql/khoa-cot-va-han-dung.sql khoá quyền ghi của trình duyệt
// vào mọi cột quyền lợi trên profiles (chỉ còn full_name, avatar_url, updated_at),
// nên client theo phiên đăng nhập sẽ bị từ chối ở đây.
let admin: ReturnType<typeof createAdminSupabase> | null = null;
try { admin = createAdminSupabase(); } catch (e: any) { console.error('[evaluate] thiếu service role:', e?.message); }
if (usingFreeCredit && admin) {
const until = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
const { error: spendErr } = await admin.from('profiles')
.update({ free_full_credits: 0, free_full_until: until })
.eq('id', user.id);
if (spendErr) console.error('[evaluate] không trừ được lượt miễn phí:', spendErr.message);
}

// Hạn dùng gói trả phí tính từ BÀI CHẤM ĐẦU TIÊN (lib/activation.ts). Chỉ làm khi bài đã
// được lưu — chấm hỏng thì không ăn mất ngày của khách. Cột chưa có (chưa chạy SQL) thì
// select lỗi → bỏ qua, hạn giữ nguyên như cách cũ.
if (admin && evalData?.id) {
const { data: cur, error: curErr } = await admin.from('profiles')
.select('tier_expires_at, tier_pending_days').eq('id', user.id).maybeSingle();
const patch = !curErr ? activationPatch(cur as any, Date.now()) : null;
if (patch) {
const { error: actErr } = await admin.from('profiles').update(patch).eq('id', user.id).not('tier_pending_days', 'is', null);
if (actErr) console.error('[evaluate] không kích hoạt được hạn dùng:', actErr.message);
else console.log(`[evaluate] ${user.id} kích hoạt hạn dùng, hết hạn ${patch.tier_expires_at}`);
}
}

// UNICOACH LMS: học viên vào qua SSO thì đẩy điểm về hồ sơ học tập bên LMS.
// Chạy "bắn và quên" — LMS lỗi hay chưa cấu hình cũng không ảnh hưởng việc chấm bài.
const lmsCode = (user.user_metadata as any)?.lms_student_code;
if (lmsCode && evalData?.id) {
  const fb = result?.headline?.vi || result?.summary?.vi || result?.headline?.en || '';
  void pushResultToLms({
    studentCode: String(lmsCode),
    externalId: String(evalData.id),
    band: result.overall_band ?? null,
    title: `Writing Task ${taskType || 2} — ${String(taskPrompt || 'Đề trong ảnh').slice(0, 90)}`,
    feedback: String(fb).slice(0, 4000),
    detail: {
      ...(lmsRef ? { ref: lmsRef } : {}),
      task_achievement: result.task_achievement?.band ?? null,
      coherence: result.coherence_cohesion?.band ?? null,
      lexical: result.lexical_resource?.band ?? null,
      grammar: result.grammatical_range?.band ?? null,
    },
  });
}

// LMS: link evaluation to lesson progress
if (lessonId && evalData?.id && user?.id) {
await supabase
.from('lesson_progress')
.update({ evaluation_id: evalData.id, status: 'completed', completed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
.eq('user_id', user.id)
.eq('lesson_id', lessonId);
}

return { status: 200, body: result, evaluationId: evalData?.id ?? null };
} catch (err: any) {
if (err?.name === 'TimeoutError' || err?.name === 'AbortError')
return { status: 504, body: { error: 'AI chấm quá lâu (bài có ảnh thường chậm hơn). Lượt chấm chưa bị trừ — vui lòng thử lại, hoặc dán bài viết dạng chữ để chấm nhanh hơn.', code: 'AI_TIMEOUT' } };
return { status: 500, body: { error: 'Server error: ' + err.message } };
}
}
