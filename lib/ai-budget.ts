/**
 * Ngân sách AI (Anthropic) — 02/11/2026.
 *
 * Vì sao: tài khoản Anthropic có hạn mức chi tiêu tháng (hiện $20). Chạm hạn mức thì MỌI lượt chấm hỏng
 * (đã xảy ra 18/10). File này:
 *   1. Ghi chi phí ước tính của từng lần gọi AI vào bảng ai_usage (token thật × giá niêm yết).
 *   2. Gửi email cảnh báo khi chi tiêu tháng chạm 50% / 75% / 90% ngân sách (mỗi mức một lần mỗi tháng).
 *   3. Nhận diện lỗi "hết tiền / chạm hạn mức" để nơi gọi xếp bài vào hàng chờ thay vì báo lỗi.
 *   4. Từ 90% ngân sách: tạm dừng chấm cho tài khoản miễn phí, dành phần còn lại cho người trả phí + thi thử.
 *
 * Biến môi trường: AI_MONTHLY_BUDGET_USD (mặc định 20), ADMIN_ALERT_EMAIL (người nhận cảnh báo),
 * AI_PRICE_IN_PER_MTOK / AI_PRICE_OUT_PER_MTOK (giá cho model không có trong MODEL_PRICES; mặc định 3 / 15 USD; số ước tính, đối chiếu
 * trang Billing của Anthropic). Bảng: sql/ai-usage.sql.
 * KHÔNG BAO GIỜ ném lỗi: mất số liệu chi phí còn hơn làm hỏng việc chấm bài.
 */
import { createAdminSupabase } from '@/lib/supabase-admin';
import { sendMail } from '@/lib/mailer';

const num = (v: string | undefined, d: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : d; };
export const budgetUsd = () => num(process.env.AI_MONTHLY_BUDGET_USD, 20);
const PRICE_IN = () => num(process.env.AI_PRICE_IN_PER_MTOK, 3);
const PRICE_OUT = () => num(process.env.AI_PRICE_OUT_PER_MTOK, 15);
const LEVELS = [50, 75, 90];

/** Đầu tháng theo UTC — hạn mức Anthropic tính theo tháng dương lịch. */
function monthStart(now = new Date()) { return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)); }
const monthKey = (now = new Date()) => now.toISOString().slice(0, 7);

/** Giá niêm yết USD / 1 triệu token (vào, ra) theo model. Model lạ → biến môi trường AI_PRICE_* (mặc định giá Sonnet 4.6). */
const MODEL_PRICES: Record<string, [number, number]> = {
  'claude-sonnet-5-5': [2, 10],
  'claude-opus-5-5': [4, 20],
  'claude-sonnet-4-6': [3, 15],
};

export function estimateUsd(inputTokens?: number | null, outputTokens?: number | null, model?: string | null) {
  const [pin, pout] = (model && MODEL_PRICES[model]) || [PRICE_IN(), PRICE_OUT()];
  return ((inputTokens || 0) * pin + (outputTokens || 0) * pout) / 1_000_000;
}

/** Lỗi do hết tiền / chạm hạn mức chi tiêu (không phải quá tải tạm thời). */
export function isBudgetError(status: number, raw: string) {
  return (status === 400 || status === 402 || status === 403 || status === 429)
    && /credit balance|usage limit|spend(ing)? limit|billing/i.test(raw || '');
}

export async function monthSpendUsd(): Promise<number> {
  try {
    const { data, error } = await createAdminSupabase().rpc('ai_spend_since', { since: monthStart().toISOString() });
    if (error) { console.error('[ai-budget] doc chi tieu loi:', error.message); return 0; }
    return Number(data) || 0;
  } catch (e: any) { console.error('[ai-budget]', e?.message); return 0; }
}

/** Đã dùng từ 90% ngân sách tháng chưa? Cache 2 phút để không truy vấn ở mọi lượt chấm. */
let tightCache: { at: number; v: boolean } | null = null;
export async function budgetTight(): Promise<boolean> {
  if (tightCache && Date.now() - tightCache.at < 120_000) return tightCache.v;
  const v = (await monthSpendUsd()) >= budgetUsd() * 0.9;
  tightCache = { at: Date.now(), v };
  return v;
}

async function alertOnce(level: number, subject: string, text: string, period: string = monthKey()) {
  const to = process.env.ADMIN_ALERT_EMAIL || process.env.MAIL_FROM;
  if (!to) { console.error('[ai-budget] chua dat ADMIN_ALERT_EMAIL — khong gui duoc canh bao:', subject); return; }
  try {
    const admin = createAdminSupabase();
    // Chèn trước rồi mới gửi: khoá chính (month, level) chặn gửi trùng giữa nhiều lượt chấm song song.
    const { error } = await admin.from('ai_budget_alerts').insert({ month: period, level });
    if (error) return;   // đã gửi mức này trong tháng
    await sendMail({ to, subject, text, html: `<pre style="font-family:Georgia,serif;font-size:15px;white-space:pre-wrap">${text.replace(/</g, '&lt;')}</pre>` });
  } catch (e: any) { console.error('[ai-budget] gui canh bao loi:', e?.message); }
}

/** Ghi chi phí một lần gọi AI rồi kiểm ngưỡng cảnh báo. Gọi kiểu fire-and-forget. */
export async function recordAiUsage(source: string, model: string | null, usage: { input_tokens?: number | null; output_tokens?: number | null } | null | undefined) {
  if (!usage) return;
  try {
    const usd = estimateUsd(usage.input_tokens, usage.output_tokens, model);
    await createAdminSupabase().from('ai_usage').insert({
      source, model, input_tokens: usage.input_tokens || 0, output_tokens: usage.output_tokens || 0, usd,
    });
    const spend = await monthSpendUsd(), budget = budgetUsd();
    const pct = spend / budget * 100;
    const level = [...LEVELS].reverse().find(l => pct >= l);
    if (level) {
      await alertOnce(level, `[WriteRight] Ngân sách AI tháng đã dùng ${level}% (~$${spend.toFixed(2)}/$${budget})`,
        `Chi tiêu AI ước tính tháng ${monthKey()}: $${spend.toFixed(2)} trên ngân sách $${budget} (${pct.toFixed(0)}%).\n\n` +
        (level >= 90
          ? 'Từ mức 90%, hệ thống tạm dừng chấm cho tài khoản MIỄN PHÍ để dành phần còn lại cho học viên trả phí và bài thi thử.\n'
          : '') +
        'Nếu cần: tăng Monthly spend limit tại https://console.anthropic.com/settings/limits rồi đặt AI_MONTHLY_BUDGET_USD trên Vercel cho khớp.\n' +
        'Số liệu là ước tính theo token × giá niêm yết; đối chiếu trang Billing của Anthropic.');
    }
  } catch (e: any) { console.error('[ai-budget] ghi chi phi loi:', e?.message); }
}

/** Gọi ngay khi Anthropic báo hết tiền / chạm hạn mức. Mỗi tháng gửi một email mức 100. */
export async function alertBudgetExhausted(raw: string) {
  await alertOnce(100, '[WriteRight] KHẨN: AI đã chạm hạn mức chi tiêu — bài chấm đang xếp hàng chờ',
    `Anthropic từ chối lượt chấm vì hết tiền / chạm hạn mức (tháng ${monthKey()}).\n` +
    'Bài của học viên KHÔNG bị mất: được xếp vào hàng chờ và tự chấm lại khi hạn mức mở.\n\n' +
    'Cần làm: vào https://console.anthropic.com/settings/limits tăng Monthly spend limit hoặc nạp thêm credit.\n\n' +
    'Thông báo gốc: ' + String(raw || '').slice(0, 400));
}

/**
 * Khóa Anthropic bị từ chối (401 hết hạn / sai / bị thu hồi, 403 không có quyền) — 26/11/2026.
 * Lỗi này làm HỎNG MỌI lượt chấm cho tới khi thay khóa, mà học viên chỉ thấy "Không thể chấm bài lúc này".
 * Sự cố thật: khóa của project writeright-sub (unicoach.vn/writeright) hết hạn 14/11, 12 ngày không ai biết.
 * Gửi email cho admin, mỗi ngày tối đa một thư cho mỗi project (khóa chặn trùng: ngày + tên project, level = mã lỗi).
 */
export function isAuthError(status: number, raw: string) {
  return (status === 401 || status === 403) && !isBudgetError(status, raw);
}

export async function alertAuthError(status: number, raw: string, source: string) {
  if (!isAuthError(status, raw)) return;
  const site = (process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || 'writeright') + (process.env.NEXT_PUBLIC_BASE_PATH || '');
  const day = new Date().toISOString().slice(0, 10);
  await alertOnce(status, `[WriteRight] KHẨN: khóa Anthropic bị từ chối (${status}) — chấm bài đang hỏng tại ${site}`,
    `Anthropic từ chối khóa API (mã ${status}) khi chấm bài (${source}) trên ${site}.\n` +
    'Cho tới khi thay khóa, MỌI lượt chấm trên project này đều lỗi; học viên chỉ thấy "Không thể chấm bài lúc này".\n\n' +
    'Cần làm:\n' +
    '1. Vào https://platform.claude.com/settings/keys kiểm tra khóa (hết hạn / bị xóa) — tạo khóa mới KHÔNG đặt ngày hết hạn.\n' +
    '2. Vercel → project tương ứng → Settings → Environment Variables → sửa ANTHROPIC_API_KEY (Production) → Save.\n' +
    '3. Deploy lại project đó (biến môi trường chỉ có hiệu lực ở bản deploy mới).\n' +
    '   Lưu ý: unicoach.vn/writeright chạy trên project writeright-sub, KHÁC project writeright (writeright.unicoach.vn).\n\n' +
    'Thông báo gốc: ' + String(raw || '').slice(0, 300),
    `${day}:${site}`);
}
