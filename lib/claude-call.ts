/**
 * Một chỗ duy nhất gọi Anthropic Messages API cho việc chấm bài (12/2026).
 *
 * - Model mặc định Sonnet 5.5; gói Laureate và bài thi thử Weekly dùng Opus 5.5 (PREMIUM_EVAL_MODEL).
 *   Đổi model không cần sửa code: biến môi trường EVAL_MODEL / EVAL_MODEL_PREMIUM.
 * - Sonnet 5.5 / Opus 5.5 KHÔNG nhận temperature (lỗi 400) → không gửi. Mức suy nghĩ đặt bằng
 *   output_config.effort (biến EVAL_EFFORT, mặc định "medium").
 * - JSON theo schema (output_config.format) → không còn lỗi "định dạng không hợp lệ".
 *   Phòng xa: nếu API từ chối schema (400 nhắc tới schema/output_config) thì gọi lại một lần không có
 *   schema và đọc JSON từ chữ — chấm bài không bao giờ hỏng chỉ vì schema.
 * - Model mới có thể từ chối (stop_reason "refusal", HTTP 200). Khi đó gọi lại một lần bằng
 *   REFUSAL_FALLBACK_MODEL (Sonnet 4.6, model cũ đang chạy ổn).
 * - Stream để kết nối dài không bị cắt; thử lại khi quá tải (429/529/5xx) có giãn cách + jitter.
 */
import { alertAuthError, alertBudgetExhausted, isBudgetError, recordAiUsage } from '@/lib/ai-budget';

export const EVAL_MODEL = process.env.EVAL_MODEL || 'claude-sonnet-5-5';
export const PREMIUM_EVAL_MODEL = process.env.EVAL_MODEL_PREMIUM || 'claude-opus-5-5';
export const REFUSAL_FALLBACK_MODEL = 'claude-sonnet-4-6';
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
export const EVAL_EFFORT = EFFORTS.includes(process.env.EVAL_EFFORT || '') ? process.env.EVAL_EFFORT as string : 'medium';

/** Model nào nhận output_config.effort. Sonnet 4.6 (dự phòng) thì không gửi cho chắc. */
export const takesEffort = (model: string) => !/sonnet-4-6|sonnet-4-5|haiku-4/.test(model);

export class ClaudeError extends Error {
  constructor(message: string, public status: number, public code: 'AI_BUDGET' | 'AI_UNAVAILABLE' | 'AI_REFUSED' | 'AI_TRUNCATED' | 'AI_BAD_JSON' | 'AI_TIMEOUT') { super(message); }
}

// Chuyển lỗi thô từ Anthropic API thành thông báo tiếng Việt; chi tiết gốc vẫn được console.error.
export function friendlyApiError(status: number, raw: string): string {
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
  if (status >= 500) return 'Lỗi kết nối với hệ thống AI. Vui lòng thử lại sau ít phút.';
  return 'Không thể chấm bài lúc này. Vui lòng thử lại hoặc liên hệ UNICOACH nếu lỗi này tiếp diễn.';
}

/** Lấy JSON từ chữ — chịu được lời dẫn/kết hoặc ``` quanh JSON (chỉ dùng khi chạy không có schema). */
export function parseJsonLoose(text: string): any {
  try { return JSON.parse(text.replace(/```json|```/g, '').trim()); } catch { /* thử cách dưới */ }
  const a = text.indexOf('{'), z = text.lastIndexOf('}');
  if (a < 0 || z <= a) throw new Error('no-json');
  return JSON.parse(text.slice(a, z + 1));
}

export interface CallOpts {
  source: string;            // nhãn ghi vào ai_usage (evaluate, mock-grade, extras-essay...)
  model: string;
  system: string;
  content: any[];            // nội dung tin nhắn người dùng (text + ảnh)
  schema?: any;              // JSON schema cho output_config.format
  maxTokens: number;
  budgetMs: number;          // tổng thời gian được phép, kể cả thử lại
  effort?: string;
}
export interface CallResult { json: any; model: string; ms: number; usage: { input_tokens: number | null; output_tokens: number | null }; stopReason: string | null }

type Once = { ok: true; text: string; stopReason: string | null; usage: { input_tokens: number | null; output_tokens: number | null } }
  | { ok: false; status: number; raw: string };

async function streamOnce(body: any, key: string, timeoutMs: number): Promise<Once> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ ...body, stream: true }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok || !res.body) return { ok: false, status: res.status, raw: await res.text() };
  let text = '', inTok: number | null = null, outTok: number | null = null, stopReason: string | null = null;
  const reader = res.body.getReader();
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
      // Khối thinking (suy nghĩ) bị bỏ qua — chỉ gom chữ trả lời.
      else if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') text += ev.delta.text || '';
      else if (ev.type === 'error') {
        return { ok: false, status: ev.error?.type === 'overloaded_error' ? 529 : 500, raw: payload };
      }
    }
  }
  return { ok: true, text, stopReason, usage: { input_tokens: inTok, output_tokens: outTok } };
}

/** Gọi Claude, trả JSON đã parse. Ném ClaudeError (message tiếng Việt) khi không chấm được. */
export async function callClaudeJson(o: CallOpts): Promise<CallResult> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new ClaudeError('ANTHROPIC_API_KEY chưa được cấu hình.', 500, 'AI_UNAVAILABLE');
  const t0 = Date.now();
  let model = o.model;
  let useSchema = !!o.schema;
  let refusedOnce = false, schemaDropped = false;
  const MAX_RETRIES = 3;
  let attempt = 0;

  for (;;) {
    const body: any = { model, max_tokens: o.maxTokens, system: o.system, messages: [{ role: 'user', content: o.content }] };
    const oc: any = {};
    if (useSchema) oc.format = { type: 'json_schema', schema: o.schema };
    if (takesEffort(model)) oc.effort = o.effort || EVAL_EFFORT;
    if (Object.keys(oc).length) body.output_config = oc;

    const left = o.budgetMs - (Date.now() - t0);
    let r: Once;
    try {
      r = await streamOnce(body, key, Math.max(10_000, left));
    } catch (e: any) {
      if (e?.name === 'TimeoutError' || e?.name === 'AbortError') throw new ClaudeError('AI chấm quá lâu. Vui lòng thử lại.', 504, 'AI_TIMEOUT');
      if (attempt >= MAX_RETRIES || o.budgetMs - (Date.now() - t0) < 40_000) throw new ClaudeError(friendlyApiError(503, ''), 503, 'AI_UNAVAILABLE');
      console.warn(`[claude:${o.source}] lỗi mạng, thử lại:`, e?.message);
      attempt++;
      await new Promise(res => setTimeout(res, 3_000 + Math.random() * 2_000));
      continue;
    }

    if (!r.ok) {
      const transient = r.status === 429 || r.status === 529 || r.status >= 500;
      if (isBudgetError(r.status, r.raw)) {
        console.error(`[claude:${o.source}] hết ngân sách ${r.status}:`, r.raw);
        await alertBudgetExhausted(r.raw);
        throw new ClaudeError('Hệ thống chấm đang tạm dừng vài giờ. Bài của bạn đã được giữ lại và sẽ tự chấm khi mở lại.', 503, 'AI_BUDGET');
      }
      // Schema bị từ chối (vd quá phức tạp): chấm tiếp không có schema, báo log để sửa.
      if (r.status === 400 && useSchema && !schemaDropped && /output_config|json_schema|schema|grammar/i.test(r.raw)) {
        console.error(`[claude:${o.source}] API từ chối schema, chấm lại không có schema:`, r.raw.slice(0, 500));
        useSchema = false; schemaDropped = true;
        continue;
      }
      const wait = Math.min(30_000, 4_000 * 2 ** attempt) + Math.random() * 2_000;
      if (transient && attempt < MAX_RETRIES && o.budgetMs - (Date.now() - t0) > wait + 40_000) {
        console.warn(`[claude:${o.source}] Anthropic ${r.status}, thử lại lần ${attempt + 1} sau ${Math.round(wait / 1000)}s`);
        attempt++;
        await new Promise(res => setTimeout(res, wait));
        continue;
      }
      console.error(`[claude:${o.source}] Anthropic ${r.status} model=${model}:`, r.raw);
      await alertAuthError(r.status, r.raw, o.source);
      throw new ClaudeError(friendlyApiError(r.status, r.raw), 503, 'AI_UNAVAILABLE');
    }

    await recordAiUsage(o.source, model, r.usage);
    const ms = Date.now() - t0;

    if (r.stopReason === 'refusal') {
      console.warn(`[claude:${o.source}] ${model} từ chối (refusal) sau ${(ms / 1000).toFixed(1)}s`);
      if (!refusedOnce && model !== REFUSAL_FALLBACK_MODEL && o.budgetMs - ms > 60_000) {
        refusedOnce = true; model = REFUSAL_FALLBACK_MODEL;
        continue;
      }
      throw new ClaudeError('AI không chấm được bài này. Vui lòng kiểm tra lại nội dung bài viết hoặc liên hệ UNICOACH.', 422, 'AI_REFUSED');
    }
    if (r.stopReason === 'max_tokens') {
      console.error(`[claude:${o.source}] bị cắt ở max_tokens=${o.maxTokens} out=${r.usage.output_tokens} model=${model}`);
      throw new ClaudeError('Bài chấm bị cắt do quá dài. Vui lòng bấm chấm lại.', 502, 'AI_TRUNCATED');
    }
    try {
      const json = useSchema ? JSON.parse(r.text) : parseJsonLoose(r.text);
      console.log(`[claude:${o.source}] xong ${(ms / 1000).toFixed(1)}s model=${model} in=${r.usage.input_tokens} out=${r.usage.output_tokens}${schemaDropped ? ' (không schema)' : ''}`);
      return { json, model, ms, usage: r.usage, stopReason: r.stopReason };
    } catch {
      console.error(`[claude:${o.source}] JSON không hợp lệ: stop=${r.stopReason} len=${r.text.length} head=${JSON.stringify(r.text.slice(0, 200))}`);
      throw new ClaudeError('AI trả về định dạng không hợp lệ. Vui lòng thử lại.', 502, 'AI_BAD_JSON');
    }
  }
}
