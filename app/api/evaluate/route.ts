import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase-server';
import { pushResultToLms } from '@/lib/unicoach';

const SYSTEM_PROMPT = `You are a highly experienced IELTS examiner (20+ years) and an applied linguist. Evaluate the essay and respond ONLY with valid JSON (no markdown, no code blocks). Every field marked {en, vi} is an object with an English string ("en") and a Vietnamese string ("vi"). Use this structure:
{
"overall_band": 6.5,
"band_descriptor": "Competent User",
"headline": {"en": "one sentence summary", "vi": "..."},
"summary": {"en": "2-3 sentences", "vi": "..."},
"task_achievement": { "band": 6.5, "feedback": {"en": "2-3 sentences", "vi": "..."}, "improvements": [{"en": "tip 1", "vi": "..."}, {"en": "tip 2", "vi": "..."}] },
"coherence_cohesion": { "band": 6.5, "feedback": {"en": "...", "vi": "..."}, "improvements": [{"en": "...", "vi": "..."}] },
"lexical_resource": { "band": 6.5, "feedback": {"en": "...", "vi": "..."}, "improvements": [{"en": "...", "vi": "..."}] },
"grammatical_range": { "band": 6.5, "feedback": {"en": "...", "vi": "..."}, "improvements": [{"en": "...", "vi": "..."}] },
"key_strengths": [{"en": "strength", "vi": "..."}],
"priority_fixes": [{"en": "fix", "vi": "..."}],
"error_corrections": [{"original": "exact phrase from essay", "corrected": "fixed version", "category": "grammar|vocabulary|register|tone|reference|dialect|spelling", "explanation": {"en": "why - one concise sentence", "vi": "..."}}],
"language_insights": {
"register": {"rating": "formal|mixed|informal", "notes": [{"en": "...", "vi": "..."}]},
"tone_nuance": {"notes": [{"en": "...", "vi": "..."}]},
"reference_cohesion": {"notes": [{"en": "...", "vi": "..."}]},
"dialect": {"variety": "British|American|Mixed|Neutral", "notes": [{"en": "...", "vi": "..."}]}
},
"model_introduction": "A Band 9 introduction paragraph for this prompt (English only)",
"model_rewrite": "The student's ENTIRE essay rewritten at Band 8.5-9.0 (English only). Preserve the student's own ideas, stance, examples and paragraph structure, but upgrade task response, cohesion, vocabulary and grammar. Keep a similar length to the original (within about 10%). Separate paragraphs with \\n\\n.",
"transcribed_essay": "ONLY when the essay was submitted as an image: transcribe the student's essay text exactly as written, preserving their errors, with \\n\\n between paragraphs. OMIT this field entirely when essay text was provided directly."
}
ERROR CORRECTIONS - CRITICAL FOR HIGHLIGHTING: each "original" MUST be an exact, character-for-character quote copied verbatim from the student's essay (identical spelling, casing and punctuation) so the app can locate and colour-highlight it inside the essay text. Never paraphrase, never merge two separate errors into one item. Keep each quote short (2-8 words around the error). Provide 6-14 items covering the most band-limiting errors, spread across the whole essay.
LANGUAGE INSIGHTS - analyse beyond surface grammar. REGISTER: flag informal items in academic context (e.g. "a lot of" -> "a considerable number of", "kids" -> "children", contractions). TONE & NUANCE: assess hedging and boosting ("will definitely" vs "is likely to"), connotation ("problem" vs "challenge"), over-generalisation ("everyone knows"). REFERENCE & COHESION: flag ambiguous pronouns (this/it/they with unclear antecedent), repetitive referencing, missing cohesive ties. DIALECT: identify the variety and flag inconsistency (e.g. colour and color in one essay); consistency matters, not the choice itself. Each note is one concise bullet quoting the exact phrase from the essay. Give 2-4 notes per group; use an empty array if nothing meaningful.
BILINGUAL RULES: English is the primary feedback language - academic but accessible (readable at CEFR B2). Vietnamese "vi" is a concise natural rendering for Vietnamese students - translate meaning, never word-by-word; keep IELTS terminology in English (Task Response, cohesive device, band).
CALIBRATION: Apply official IELTS band descriptors strictly. Never inflate scores; when between two bands choose the lower unless clear evidence supports the higher. HARD CAPS: under 250 words (Task 2) or 150 words (Task 1) -> Task Achievement max 5.0. Off-topic -> Task Achievement max 4.0. Memorised or template-heavy essays -> Lexical Resource max 6.0. Half bands are acceptable. Be honest and precise.`;

const FREE_EVALS_PER_WEEK = 1;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES = 4;
const ALLOWED_MEDIA = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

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

// Chấm bài gọi AI với max_tokens lớn (bài dài / ảnh chữ viết tay) nên cần chạy lâu hơn mặc định.
export const maxDuration = 120;

export async function POST(req: NextRequest) {
const API_KEY = process.env.ANTHROPIC_API_KEY;
if (!API_KEY) return NextResponse.json({ error: 'ANTHROPIC_API_KEY not set' }, { status: 500 });

const supabase = await createServerSupabase();
const { data: { user } } = await supabase.auth.getUser();
if (!user) return NextResponse.json({ error: 'Vui lòng đăng nhập để chấm bài.', code: 'AUTH_REQUIRED' }, { status: 401 });

let body;
try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid request body' }, { status: 400 }); }

const { taskType, taskPrompt, essayText, imageBase64, imageType, images, lessonId } = body;

// Normalise attached images: new `images` array (prompt photo, Task 1 chart, handwritten essay...) with legacy single-image fallback
let imgList: { data: string; media_type: string }[] = [];
if (Array.isArray(images)) {
imgList = images
.filter((im: any) => im && typeof im.data === 'string' && im.data.length > 0)
.slice(0, MAX_IMAGES)
.map((im: any) => ({ data: im.data, media_type: ALLOWED_MEDIA.includes(im.media_type) ? im.media_type : 'image/jpeg' }));
} else if (imageBase64) {
imgList = [{ data: imageBase64, media_type: ALLOWED_MEDIA.includes(imageType) ? imageType : 'image/jpeg' }];
}
const hasImages = imgList.length > 0;

if ((!taskPrompt && !hasImages) || (!essayText && !hasImages))
return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });

for (const im of imgList)
if (Math.ceil((im.data.length * 3) / 4) > MAX_IMAGE_BYTES)
return NextResponse.json({ error: 'Ảnh quá lớn. Vui lòng chọn ảnh nhỏ hơn 5 MB.' }, { status: 413 });

const weekStart = currentWeekStart();

// C3 — lượt chấm đầy đủ miễn phí do UNICOACH LMS cấp qua cờ writing_free trong
// token SSO. Còn lượt thì bỏ qua hạn mức tuần: đây đúng là "lần chấm thử" mà
// BMS đã hứa với học viên mới, không phải lượt free hằng tuần.
// Cột chỉ có sau khi chạy sql/lms-free-credit.sql — chưa chạy thì coi như 0 lượt.
let usingFreeCredit = false;
{
const { data: p } = await supabase.from('profiles').select('free_full_credits').eq('id', user.id).maybeSingle();
usingFreeCredit = (p?.free_full_credits ?? 0) > 0;
}

const { data: entitlement, error: entErr } = await supabase.from('user_entitlements').select('plan, weekly_quota, evals_this_week').eq('user_id', user.id).single();

if (usingFreeCredit) {
// không kiểm hạn mức
} else if (entErr) {
const { count } = await supabase.from('evaluations').select('*', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', weekStart + 'T00:00:00Z');
if ((count ?? 0) >= FREE_EVALS_PER_WEEK) return NextResponse.json({ error: 'Hết lượt miễn phí tuần này.', code: 'QUOTA_EXCEEDED' }, { status: 403 });
} else {
const isPaid = ['standard','premium'].includes(entitlement?.plan);
if (!isPaid && (entitlement?.evals_this_week ?? 0) >= (entitlement?.weekly_quota ?? FREE_EVALS_PER_WEEK))
return NextResponse.json({ error: 'Hết lượt miễn phí tuần này.', code: 'QUOTA_EXCEEDED' }, { status: 403 });
}

const work = async (): Promise<NextResponse> => {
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

const apiRes = await fetch('https://api.anthropic.com/v1/messages', {
method: 'POST',
headers: { 'Content-Type':'application/json', 'x-api-key': API_KEY, 'anthropic-version':'2023-06-01' },
body: JSON.stringify({ model:'claude-sonnet-4-6', max_tokens:12000, temperature:0.2, stream:true, system: SYSTEM_PROMPT, messages:[{ role:'user', content: userContent }] }),
signal: AbortSignal.timeout(105_000), // ngắt trước maxDuration để còn trả JSON lỗi thay vì trang lỗi của Vercel
});

if (!apiRes.ok || !apiRes.body) {
const responseText = await apiRes.text();
console.error(`[evaluate] Anthropic API error ${apiRes.status}:`, responseText);
return NextResponse.json({ error: friendlyApiError(apiRes.status, responseText), code: 'AI_UNAVAILABLE' }, { status: 503 });
}

// Đọc SSE từ Anthropic, gộp các text_delta thành rawText
let rawText = '';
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
if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') rawText += ev.delta.text || '';
else if (ev.type === 'error') {
console.error('[evaluate] Anthropic stream error:', payload);
return NextResponse.json({ error: friendlyApiError(ev.error?.type === 'overloaded_error' ? 529 : 500, payload), code: 'AI_UNAVAILABLE' }, { status: 503 });
}
}
}
}

let result;
try { result = JSON.parse(rawText.replace(/```json|```/g,'').trim()); }
catch { return NextResponse.json({ error: 'AI trả về định dạng không hợp lệ. Vui lòng thử lại.' }, { status: 502 }); }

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

// C3 — tiêu lượt miễn phí và mở khoá phần chi tiết trong 30 ngày.
// Mở theo KHOẢNG THỜI GIAN chứ không theo từng bài: nếu khoá lại ngay khi trừ
// lượt thì học viên tải lại trang là mất luôn bài vừa chấm, đúng lúc họ đang
// muốn đọc kỹ. Trừ lượt SAU khi chấm xong để lỗi API không ăn mất lượt của họ.
if (usingFreeCredit) {
const until = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
const { error: spendErr } = await supabase.from('profiles')
.update({ free_full_credits: 0, free_full_until: until })
.eq('id', user.id);
if (spendErr) console.error('[evaluate] không trừ được lượt miễn phí:', spendErr.message);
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

return NextResponse.json(result);
} catch (err: any) {
if (err?.name === 'TimeoutError' || err?.name === 'AbortError')
return NextResponse.json({ error: 'AI chấm quá lâu (bài có ảnh thường chậm hơn). Lượt chấm chưa bị trừ — vui lòng thử lại, hoặc dán bài viết dạng chữ để chấm nhanh hơn.', code: 'AI_TIMEOUT' }, { status: 504 });
return NextResponse.json({ error: 'Server error: ' + err.message }, { status: 500 });
}
};

// Trả về dạng stream: gửi khoảng trắng giữ kết nối mỗi 5 giây trong lúc AI chấm, rồi một khối JSON cuối.
// (Khoảng trắng đầu JSON hợp lệ.) Lỗi xảy ra sau khi bắt đầu stream nằm trong body dưới khoá `error`.
const enc = new TextEncoder();
const stream = new ReadableStream({
async start(controller) {
const ping = setInterval(() => { try { controller.enqueue(enc.encode(' ')); } catch {} }, 5000);
try {
const r = await work();
controller.enqueue(enc.encode(await r.text()));
} catch (e: any) {
controller.enqueue(enc.encode(JSON.stringify({ error: 'Server error: ' + (e?.message || e) })));
} finally {
clearInterval(ping);
controller.close();
}
},
});
return new Response(stream, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' } });
}
