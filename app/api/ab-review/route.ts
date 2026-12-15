import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase-admin';
import { createServerSupabase } from '@/lib/supabase-server';
import { budgetTight } from '@/lib/ai-budget';
import { gradeEssayText as gradeNew } from '@/lib/grade-essay';
import { gradeEssayText as gradeOld } from '@/lib/legacy/grade-essay-a1';
import { countWords } from '@/lib/grading-rubric';

/**
 * Đợt so sánh bản chấm cũ (A1, Sonnet 4.6) và bản mới (A2, Sonnet 5.5) với học viên thật — trang /so-sanh.
 *
 * POST: học viên nộp một bài → chấm song song bằng cả hai bản → xáo thứ tự thành A/B → lưu vào ab_reviews
 *       (sql/ab-reviews.sql) → trả hai kết quả, KHÔNG nói bản nào cũ/mới.
 * PUT:  học viên gửi đánh giá cho dòng đó (mỗi dòng một lần).
 *
 * Người dùng phải có mã tham gia (Phan gửi kèm đường dẫn), xem gate() bên dưới.
 * AB_REVIEW_MAX (mặc định 40) giới hạn tổng số bài để chi phí AI không vượt dự tính (~$0.25 mỗi bài).
 * Không trừ lượt chấm của tài khoản WriteRight.
 */
export const maxDuration = 300;

const MIN_WORDS = 80, MAX_WORDS = 700;

// Mã tham gia: repo công khai nên chỉ lưu SHA-256 của mã; mã thật Phan gửi kèm đường dẫn.
// Đặt AB_REVIEW_CODE trên Vercel thì dùng mã đó thay thế. AB_REVIEW_CLOSED=1 để đóng đợt so sánh.
const CODE_SHA256 = '7e1342e83c7d6431502c9c4de0eef0918a054de600a2bc7dfda4c0891e32a724';

function gate(code: unknown): NextResponse | null {
  if (process.env.AB_REVIEW_CLOSED === '1') {
    return NextResponse.json({ error: 'Đợt so sánh đã kết thúc. Cảm ơn bạn!', code: 'AB_CLOSED' }, { status: 404 });
  }
  const c = typeof code === 'string' ? code.trim() : '';
  const envCode = process.env.AB_REVIEW_CODE;
  const ok = c !== '' && (envCode ? c === envCode : createHash('sha256').update(c).digest('hex') === CODE_SHA256);
  if (!ok) return NextResponse.json({ error: 'Mã tham gia không đúng.', code: 'AB_BAD_CODE' }, { status: 403 });
  return null;
}

/** Bỏ dấu hiệu cho biết bản nào cũ/mới trước khi gửi về trình duyệt (vẫn lưu đủ trong CSDL). */
function blind(result: any) {
  if (!result || typeof result !== 'object') return result;
  const { prompt_version, grading_model, second_reading, adjustments, ...rest } = result;
  return rest;
}

export async function POST(req: NextRequest) {
  let b: any; try { b = await req.json(); } catch { return NextResponse.json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, { status: 400 }); }
  const bad = gate(b?.code); if (bad) return bad;

  const taskType = Number(b.taskType) === 1 ? 1 : Number(b.taskType) === 2 ? 2 : 0;
  const taskPrompt = String(b.taskPrompt || '').trim();
  const essayText = String(b.essayText || '').trim();
  const reviewer = String(b.reviewer || '').trim().slice(0, 80) || null;
  if (!taskType) return NextResponse.json({ error: 'Chọn Task 1 hoặc Task 2.' }, { status: 400 });
  if (taskPrompt.length < 20) return NextResponse.json({ error: 'Vui lòng dán đầy đủ đề bài.' }, { status: 400 });
  const wc = countWords(essayText);
  if (wc < MIN_WORDS || wc > MAX_WORDS) {
    return NextResponse.json({ error: `Bài cần từ ${MIN_WORDS} đến ${MAX_WORDS} từ (bài của bạn có ${wc} từ).` }, { status: 400 });
  }

  const admin = createAdminSupabase();
  const max = Number(process.env.AB_REVIEW_MAX) || 40;
  const { count } = await admin.from('ab_reviews').select('id', { count: 'exact', head: true });
  if ((count ?? 0) >= max) {
    return NextResponse.json({ error: 'Đợt so sánh đã đủ số bài. Cảm ơn bạn đã quan tâm!', code: 'AB_FULL' }, { status: 429 });
  }
  if (await budgetTight()) {
    return NextResponse.json({ error: 'Hệ thống đang tạm hết ngân sách chấm thử tháng này.', code: 'AI_BUDGET' }, { status: 503 });
  }

  let userId: string | null = null;
  try { const sb = await createServerSupabase(); userId = (await sb.auth.getUser()).data.user?.id ?? null; } catch { /* khách */ }

  const timed = async (fn: () => Promise<{ result: any; band: number | null }>) => {
    const t0 = Date.now();
    try { const g = await fn(); return { ...g, ms: Date.now() - t0, error: null as string | null }; }
    catch (e: any) { return { result: null, band: null, ms: Date.now() - t0, error: String(e?.message || 'Không chấm được bài.') }; }
  };
  const input = { taskType: taskType as 1 | 2, taskPrompt, essayText };
  const [oldG, newG] = await Promise.all([timed(() => gradeOld(input)), timed(() => gradeNew(input))]);
  if (!oldG.result || !newG.result) {
    return NextResponse.json({ error: oldG.error || newG.error || 'Không chấm được bài, vui lòng thử lại.' }, { status: 502 });
  }

  const newFirst = Math.random() < 0.5;
  const A = newFirst ? { v: 'a2', ...newG } : { v: 'a1', ...oldG };
  const B = newFirst ? { v: 'a1', ...oldG } : { v: 'a2', ...newG };

  const { data: row, error } = await admin.from('ab_reviews').insert({
    reviewer, user_id: userId, task_type: taskType, task_prompt: taskPrompt, essay_text: essayText,
    a_version: A.v, b_version: B.v, a_result: A.result, b_result: B.result,
    a_band: A.band, b_band: B.band, a_ms: A.ms, b_ms: B.ms,
  }).select('id').single();
  if (error || !row) {
    console.error('[ab-review] insert lỗi:', error?.message);
    return NextResponse.json({ error: 'Không lưu được bài so sánh. Vui lòng thử lại.' }, { status: 500 });
  }

  return NextResponse.json({
    id: row.id,
    A: { result: blind(A.result), band: A.band },
    B: { result: blind(B.result), band: B.band },
  });
}

const PICK = new Set(['A', 'B', 'same']);

export async function PUT(req: NextRequest) {
  let b: any; try { b = await req.json(); } catch { return NextResponse.json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, { status: 400 }); }
  const bad = gate(b?.code); if (bad) return bad;
  const id = String(b.id || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Thiếu mã bài so sánh.' }, { status: 400 });
  if (!PICK.has(b.preferred)) return NextResponse.json({ error: 'Vui lòng chọn bản bạn thấy hữu ích hơn.' }, { status: 400 });

  const pick = (x: unknown) => (typeof x === 'string' && PICK.has(x) ? x : null);
  const eb = Number(b.expectedBand);
  const expected_band = Number.isFinite(eb) && eb >= 1 && eb <= 9 ? Math.round(eb * 2) / 2 : null;

  const admin = createAdminSupabase();
  const { data, error } = await admin.from('ab_reviews').update({
    preferred: b.preferred, fairer_band: pick(b.fairerBand), clearer_errors: pick(b.clearerErrors),
    expected_band, comment: String(b.comment || '').trim().slice(0, 2000) || null, reviewed_at: new Date().toISOString(),
  }).eq('id', id).is('reviewed_at', null).select('id');
  if (error) return NextResponse.json({ error: 'Không lưu được đánh giá. Vui lòng thử lại.' }, { status: 500 });
  if (!data?.length) return NextResponse.json({ error: 'Bài này đã được đánh giá rồi.' }, { status: 409 });
  return NextResponse.json({ ok: true });
}
