// Lõi chấm bài Writing dùng chung cho /api/evaluate (học viên đăng nhập, có ảnh)
// và /api/external/mock-grade (LMS gọi từ máy chủ trong bài thi thử Weekly).
// Tách ra để các đường KHÔNG bao giờ chấm bằng hai bộ tiêu chí khác nhau.
//
// Bộ chấm A2 (12/2026): prompt + schema ở lib/grading-rubric.ts, gọi API ở lib/claude-call.ts.
import {
  CRITERIA_KEYS, PROMPT_VERSION, SECOND_READING_PROMPT, combineReadings, countWords, enforceRules,
  extrasPrompt, extrasSchema, gradingSchema, nextBand, officialOverall, secondReadingSchema, systemPrompt,
  userInstruction, type Variant,
} from '@/lib/grading-rubric';
import { ClaudeError, EVAL_MODEL, PREMIUM_EVAL_MODEL, callClaudeJson, friendlyApiError } from '@/lib/claude-call';

export { officialOverall, friendlyApiError, EVAL_MODEL, PREMIUM_EVAL_MODEL, PROMPT_VERSION, ClaudeError };

/** Prompt bản đầy đủ (bài gõ chữ) — giữ tên cũ cho nơi nào còn import. */
export const SYSTEM_PROMPT = systemPrompt('full');

export type GradeImage = { data: string; media_type: string };
export interface GradedEssay { result: any; band: number | null; model: string }

/**
 * Chấm MỘT bài. Có ảnh thì đề/bài có thể nằm trong ảnh (bài viết tay → AI chép lại vào transcribed_essay).
 * Bài sát ranh giới (borderline) được chấm lần hai chỉ lấy band, nếu còn thời gian; mỗi tiêu chí lấy
 * trung bình hai lần làm tròn xuống nửa band. Ném ClaudeError (message tiếng Việt) khi lỗi.
 */
export async function gradeCore(o: {
  taskType: 1 | 2; taskPrompt: string | null; essayText: string | null; images?: GradeImage[];
  variant: Variant; model?: string; budgetMs: number; source: string;
}): Promise<GradedEssay> {
  const t0 = Date.now();
  const model = o.model || EVAL_MODEL;
  const images = o.images || [];
  const transcribe = !o.essayText && images.length > 0;
  let wordCount: number | null = o.essayText ? countWords(o.essayText) : null;

  const imgContent = images.map(im => ({ type: 'image', source: { type: 'base64', media_type: im.media_type, data: im.data } }));
  let text = userInstruction({
    taskType: o.taskType,
    taskPrompt: o.taskPrompt || 'provided in the attached image(s) - read it from there.',
    essayText: o.essayText || 'written in the attached image(s). Transcribe it exactly into "transcribed_essay" first, then mark it.',
    wordCount,
  });
  if (images.length) text = `The attached image(s) may contain the task prompt (including any chart, graph, table, map, process or diagram for Task 1) and/or the student's handwritten or typed essay. For Task 1, check the essay against the actual data in the image when judging Task Achievement (accuracy of figures, trends and key features).\n\n` + text;

  const first = await callClaudeJson({
    source: o.source, model, system: systemPrompt(o.variant, transcribe),
    content: [...imgContent, { type: 'text', text }],
    schema: gradingSchema(o.variant, transcribe),
    maxTokens: o.variant === 'full' ? 32000 : 16000,
    budgetMs: o.budgetMs,
  });
  const result = first.json;
  const essay = o.essayText || (typeof result?.transcribed_essay === 'string' ? result.transcribed_essay : '');
  if (wordCount == null && essay) wordCount = countWords(essay);
  enforceRules(result, wordCount, o.taskType);

  // Lần chấm thứ hai cho bài sát ranh giới — chỉ khi còn đủ thời gian; lỗi ở đây không làm hỏng lần chấm đầu.
  const left = o.budgetMs - (Date.now() - t0);
  if (result?.borderline === true && essay && left > 75_000) {
    try {
      const second = await callClaudeJson({
        source: o.source + '-2nd', model: first.model, system: SECOND_READING_PROMPT,
        content: [...imgContent, { type: 'text', text: userInstruction({
          taskType: o.taskType, taskPrompt: o.taskPrompt || 'provided in the attached image(s).', essayText: essay, wordCount }) }],
        schema: secondReadingSchema(), maxTokens: 8000, budgetMs: left - 15_000,
      });
      const firstBands: any = {};
      for (const k of CRITERIA_KEYS) firstBands[k] = result[k]?.band;
      const combined = combineReadings(firstBands, second.json);
      if (combined) {
        for (const k of CRITERIA_KEYS) result[k].band = combined[k];
        result.second_reading = { first: firstBands, second: { ...second.json }, combined };
        enforceRules(result, wordCount, o.taskType);
      }
    } catch (e: any) { console.warn(`[${o.source}] bỏ qua lần chấm thứ hai:`, e?.message); }
  }

  result.prompt_version = PROMPT_VERSION;
  result.grading_model = first.model;
  if (wordCount != null) result.word_count = wordCount;
  const band = typeof result.overall_band === 'number' ? result.overall_band
    : officialOverall(CRITERIA_KEYS.map(k => result[k]?.band));
  return { result, band, model: first.model };
}

/** Chấm MỘT bài chỉ văn bản. Thi thử Weekly (mock) dùng model cao cấp (Opus 5.5). */
export async function gradeEssayText(o: { taskType: 1 | 2; taskPrompt: string; essayText: string; lean?: boolean; mock?: boolean; model?: string }): Promise<GradedEssay> {
  const variant: Variant = o.mock ? 'mock' : o.lean ? 'lean' : 'full';
  try {
    return await gradeCore({
      taskType: o.taskType, taskPrompt: o.taskPrompt, essayText: o.essayText, variant,
      model: o.model || (o.mock ? PREMIUM_EVAL_MODEL : EVAL_MODEL),
      budgetMs: (o.lean || o.mock) ? 280_000 : 160_000,   // thi thử: route mock-grade maxDuration 300s
      source: o.mock ? 'mock-grade' : 'grade-essay',
    });
  } catch (e: any) {
    throw new Error(e?.message || 'Không chấm được bài.');
  }
}

/**
 * Phần bổ sung cho bài thi thử (chạy nền SAU khi đã có band): nhận xét từng đoạn, phân tích ngôn ngữ,
 * mở bài mẫu, bài viết lại cao hơn một band và bài viết lại band 8.5–9.0. Không chấm lại, không đổi band.
 * Dùng Sonnet 5.5 (rẻ hơn) — phần này không ảnh hưởng điểm.
 */
export async function extrasEssayText(o: { taskType: 1 | 2; taskPrompt: string; essayText: string; band?: number | null }): Promise<{
  model_introduction: string; model_rewrite: string; language_insights: any; paragraph_feedback: any[] | null; next_band_rewrite: any;
}> {
  const target = nextBand(o.band);
  try {
    const r = await callClaudeJson({
      source: 'extras-essay', model: EVAL_MODEL, system: extrasPrompt(), schema: extrasSchema(), maxTokens: 24000, budgetMs: 250_000,
      content: [{ type: 'text', text: userInstruction({ taskType: o.taskType, taskPrompt: o.taskPrompt, essayText: o.essayText, wordCount: countWords(o.essayText) })
        + `\n\nTarget band for next_band_rewrite: ${target}` }],
    });
    const out = r.json || {};
    return {
      model_introduction: String(out.model_introduction || ''),
      model_rewrite: String(out.model_rewrite || ''),
      language_insights: out.language_insights && typeof out.language_insights === 'object' ? out.language_insights : null,
      paragraph_feedback: Array.isArray(out.paragraph_feedback) ? out.paragraph_feedback : null,
      next_band_rewrite: out.next_band_rewrite && typeof out.next_band_rewrite.text === 'string' && out.next_band_rewrite.text
        ? { target_band: target, text: out.next_band_rewrite.text } : null,
    };
  } catch (e: any) { throw new Error(e?.message || 'Không tạo được phần bổ sung.'); }
}
