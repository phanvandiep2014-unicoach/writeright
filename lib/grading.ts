import type { SupabaseClient } from '@supabase/supabase-js';
import { pushResultToLms } from '@/lib/unicoach';
import { sendLmsEvents } from '@/lib/lms-events';
import { createAdminSupabase } from '@/lib/supabase-admin';
import { activationPatch } from '@/lib/activation';
import { MEMBER_LABEL, MEMBER_WRITING_PER_30D, isMemberPlan, paidCreditsLeft } from '@/lib/membership';
import { alertAuthError, alertBudgetExhausted, budgetTight, isBudgetError, recordAiUsage } from '@/lib/ai-budget';
// Prompt A1 (dẫn chứng → đối chiếu descriptor → band từng tiêu chí → band tổng) dùng chung với
// /api/external/mock-grade. Bài chấm bằng prompt này có feedback.prompt_version='a1'.
import { SYSTEM_PROMPT, officialOverall } from '@/lib/grade-essay';

export const PROMPT_VERSION = 'a1';
export const FREE_EVALS_PER_WEEK = 1;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGES = 4;
export const ALLOWED_MEDIA = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export type GradeImage = { data: string; media_type: string };
export type GradeResult = { status: number; body: any; evaluationId?: string | null };

// Chuyển lỗi thô từ Anthropic API (JSON tiếng Anh, đôi khi lộ chi tiết billing nội bộ)
// thành thông báo tiếng Việt phù hợp brand voice, để học viên không thấy raw error.
// Chi tiết gốc vẫn được console.error ở nơi gọi hàm này để tra Vercel logs.
function friendlyApiError(status: number, raw: string): string {
let parsed: any = null;
try { parsed = JSON.parse(raw); } catch {}
const errType: string = parsed?.error?.type || '';
const errMsg: string = parsed?.error?.message || '';

if (status === 400 && /credit balance/i.test(errMsg)) {
return 'Hệ thống chấm bài đang tạm gián đoạn do sự cố kỹ thuật. Đội ngũ UNICOACH đã được thông báo, vui lòng thử lại sau ít phút.';
}
if (status === 429 || errType === 'rate_limit_error' || errType === 'overloaded_error') {
return 'Hệ thống đang có nhiều bài chấm cùng lúc. Vui lòng thử lại sau ít phút.';
}
if (status >= 500) {
return 'Lỗi kết nối với hệ thống AI. Vui lòng thử lại sau ít phút.';
}
return 'Không thể chấm bài lúc này. Vui lòng thử lại hoặc liên hệ UNICOACH nếu lỗi này tiếp diễn.';
}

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
 * Còn được chấm không? `pendingJobs` = số bài đang xếp hàng/đang chấm nền của người này — tính vào
 * hạn mức để người dùng miễn phí không xếp 5 bài cùng lúc rồi lách hạn mức 1 bài/tuần.
 */
type Allowance = { ok: true; usingFreeCredit: boolean; usingPaidCredit?: boolean } | { ok: false; status: number; body: any };

/**
 * Hết lượt theo gói (miễn phí tuần, hội viên 30 ngày, hoặc free tạm dừng vì ngân sách) thì dùng
 * lượt đã MUA (gói Thử sức 49k / Writing 10 lượt 99k, 19/12/2026). Lượt mua chỉ bị trừ khi
 * thật sự hết lượt gói, và trừ SAU khi chấm xong (runGrading) để lỗi API không ăn lượt.
 */
export async function evalAllowance(
  supabase: SupabaseClient, userId: string, pendingJobs = 0, handwritten = false,
): Promise<Allowance> {
  const base = await baseAllowance(supabase, userId, pendingJobs, handwritten);
  if (base.ok) return base;
  if (!['QUOTA_EXCEEDED', 'MEMBER_QUOTA_EXCEEDED', 'FREE_PAUSED_BUDGET'].includes(base.body?.code)) return base;
  // Cột chưa có (chưa chạy sql/goi-luot-va-laureate-hv.sql) → select lỗi → coi như 0 lượt.
  const { data: pc } = await supabase.from('profiles').select('paid_credits, paid_credits_expires_at').eq('id', userId).maybeSingle();
  if (paidCreditsLeft(pc as any) > pendingJobs) return { ok: true, usingFreeCredit: false, usingPaidCredit: true };
  return { ...base, body: { ...base.body, offer_packs: true } };   // giao diện mời mua gói lượt
}

async function baseAllowance(
  supabase: SupabaseClient, userId: string, pendingJobs = 0, handwritten = false,
): Promise<Allowance> {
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
        // Laureate: mỗi lần "chấm lại một đoạn" cũng là 1 lượt (Phan chốt 19/12). Bảng chưa có thì bỏ qua.
        const { count: regr, error: regrErr } = await supabase.from('paragraph_regrades').select('id', { count: 'exact', head: true })
          .eq('user_id', userId).gte('created_at', since);
        if ((count ?? 0) + (regrErr ? 0 : (regr ?? 0)) + pendingJobs >= limit) {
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
  usingPaidCredit?: boolean;   // bài này dùng lượt đã mua (evalAllowance) → trừ 1 lượt sau khi lưu bài
  lmsRef?: string | null;   // mã bài bên LMS (vd HIT-W-03) — gửi kèm khi đẩy điểm để LMS biết bài nào vừa chấm
}): Promise<GradeResult> {
  const { supabase, user, taskType, taskPrompt, essayText, imgList, lessonId, usingFreeCredit } = a;
  const lmsRef = cleanLmsRef(a.lmsRef);
  const hasImages = imgList.length > 0;
  const API_KEY = process.env.ANTHROPIC_API_KEY;
  if (!API_KEY) return { status: 500, body: { error: 'ANTHROPIC_API_KEY not set' } };
  try {
const userContent: any[] = imgList.map(im => ({ type: 'image', source: { type: 'base64', media_type: im.media_type, data: im.data } }));
let instruction = `IELTS Task ${taskType || 2}\n\n`;
instruction += taskPrompt
? `Task Prompt:\n${taskPrompt}\n\n`
: `Task Prompt: provided in the attached image(s) - read it from there.\n\n`;
if (hasImages)
instruction += `The attached image(s) may contain the task prompt (including any chart, graph, table, map, process or diagram for Task 1) and/or the student's handwritten or typed essay. For Task 1, compare the essay against the actual visual data shown in the image when judging Task Achievement (accuracy of figures, trends and key features).\n\n`;
instruction += essayText
? `Student Essay:\n${essayText}`
: `Student Essay: written in the attached image(s). Transcribe it exactly into the "transcribed_essay" field, then evaluate it.`;
userContent.push({ type: 'text', text: instruction });

const t0 = Date.now();
const apiRes = await fetch('https://api.anthropic.com/v1/messages', {
method: 'POST',
headers: { 'Content-Type':'application/json', 'x-api-key': API_KEY, 'anthropic-version':'2023-06-01' },
body: JSON.stringify({ model:'claude-sonnet-4-6', max_tokens:12000, temperature:0.2, stream:true, system: SYSTEM_PROMPT, messages:[{ role:'user', content: userContent }] }),
signal: AbortSignal.timeout(285_000), // ngắt trước maxDuration để còn trả JSON lỗi thay vì trang lỗi của Vercel
});

if (!apiRes.ok || !apiRes.body) {
const responseText = await apiRes.text();
console.error(`[evaluate] Anthropic API error ${apiRes.status}:`, responseText);
// Hết tiền / chạm hạn mức chi tiêu: báo admin ngay; nơi gọi xếp bài vào hàng chờ (code AI_BUDGET) thay vì báo lỗi.
if (isBudgetError(apiRes.status, responseText)) {
await alertBudgetExhausted(responseText);
return { status: 503, body: { error: 'Hệ thống chấm đang tạm dừng vài giờ. Bài của bạn đã được giữ lại và sẽ tự chấm khi mở lại — xem ở mục "Bài chờ chấm".', code: 'AI_BUDGET' } };
}
await alertAuthError(apiRes.status, responseText, 'evaluate');
return { status: 503, body: { error: friendlyApiError(apiRes.status, responseText), code: 'AI_UNAVAILABLE' } };
}

// Đọc SSE từ Anthropic, gộp các text_delta thành rawText
let rawText = '';
let inTok: number | null = null, outTok: number | null = null, stopReason: string | null = null;
{
const reader = apiRes.body.getReader();
const dec = new TextDecoder();
let buf = '';
for (;;) {
const { done, value } = await reader.read();
if (done) break;
buf += dec.decode(value, { stream: true });
const lines = buf.split('\n');
buf = lines.pop() ?? '';
for (const line of lines) {
if (!line.startsWith('data:')) continue;
const payload = line.slice(5).trim();
if (!payload || payload === '[DONE]') continue;
let ev: any;
try { ev = JSON.parse(payload); } catch { continue; }
if (ev.type === 'message_start') inTok = ev.message?.usage?.input_tokens ?? inTok;
else if (ev.type === 'message_delta') { outTok = ev.usage?.output_tokens ?? outTok; stopReason = ev.delta?.stop_reason ?? stopReason; }
else if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') rawText += ev.delta.text || '';
else if (ev.type === 'error') {
console.error('[evaluate] Anthropic stream error:', payload);
return { status: 503, body: { error: friendlyApiError(ev.error?.type === 'overloaded_error' ? 529 : 500, payload), code: 'AI_UNAVAILABLE' } };
}
}
}
}

console.log(`[evaluate] grading done ${((Date.now() - t0) / 1000).toFixed(1)}s in=${inTok} out=${outTok} stop=${stopReason} images=${imgList.length} task=${taskType || 2} prompt=${PROMPT_VERSION}`);
await recordAiUsage('evaluate', 'claude-sonnet-4-6', { input_tokens: inTok, output_tokens: outTok });
let result;
try { result = JSON.parse(rawText.replace(/```json|```/g,'').trim()); }
catch { return { status: 502, body: { error: 'AI trả về định dạng không hợp lệ. Vui lòng thử lại.' } }; }

// Band tổng là SỐ SUY RA từ 4 tiêu chí (làm tròn kiểu IELTS) — mô hình khai lệch quá 0.5 thì ghi đè.
const derivedOverall = officialOverall([result.task_achievement?.band, result.coherence_cohesion?.band, result.lexical_resource?.band, result.grammatical_range?.band]);
if (derivedOverall != null && (typeof result.overall_band !== 'number' || Math.abs(result.overall_band - derivedOverall) > 0.5)) {
  console.warn(`[evaluate] overall_band ${result.overall_band} lệch số suy ra ${derivedOverall} — ghi đè`);
  result.overall_band = derivedOverall;
}
result.prompt_version = PROMPT_VERSION;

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

// Lượt đã mua (gói Thử sức / Writing 10 lượt): trừ 1 sau khi bài đã lưu. So khớp giá trị cũ để hai bài
// chấm cùng lúc không cùng trừ từ một con số (thử lại một lần nếu bị bài kia chen trước).
if (a.usingPaidCredit && admin && evalData?.id) {
for (let attempt = 0; attempt < 2; attempt++) {
const { data: pc } = await admin.from('profiles').select('paid_credits').eq('id', user.id).maybeSingle();
const cur = Number((pc as any)?.paid_credits) || 0;
if (cur <= 0) break;
const { data: upd, error: pcErr } = await admin.from('profiles').update({ paid_credits: cur - 1 })
.eq('id', user.id).eq('paid_credits', cur).select('id');
if (pcErr) { console.error('[evaluate] không trừ được lượt đã mua:', pcErr.message); break; }
if (upd && upd.length) break;
}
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
