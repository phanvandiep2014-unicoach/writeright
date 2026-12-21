/**
 * Laureate — "Sửa và chấm lại một đoạn" (21/12/2026).
 * Học viên sửa MỘT đoạn của bài đã chấm; AI so bản sửa với bản cũ trong ngữ cảnh cả bài và nói đoạn đó
 * tốt hơn / như cũ / kém hơn ở từng tiêu chí, đã sửa được việc ưu tiên nào, còn lỗi gì.
 * KHÔNG cho band cho riêng một đoạn: band IELTS chỉ có nghĩa cho cả bài (minh bạch với học viên).
 */
import { EVAL_MODEL, friendlyApiError } from '@/lib/grade-essay';
import { splitParagraphs, normalise, type ParagraphResult } from '@/lib/paragraphs';
export { splitParagraphs, normalise };
export type { ParagraphResult };
import { alertAuthError, alertBudgetExhausted, isBudgetError, recordAiUsage } from '@/lib/ai-budget';

const SYSTEM = `You are a senior IELTS Writing examiner coaching one student. The student has rewritten ONE paragraph of an essay you already marked.
Compare the REVISED paragraph with the ORIGINAL paragraph, reading it in the context of the whole essay and the task.
Respond ONLY with valid JSON (no markdown):
{"verdict":{"en":"1-2 sentences","vi":"1-2 câu tiếng Việt"},
 "criteria":[{"key":"task","delta":"better|same|worse","note_vi":"1 câu"},{"key":"coherence",...},{"key":"lexical",...},{"key":"grammar",...}],
 "fixed":[{"vi":"which of the listed priority fixes the revision now addresses, in Vietnamese"}],
 "remaining":[{"quote":"exact words copied from the REVISED paragraph","vi":"what is still wrong and how to fix it, in Vietnamese"}],
 "corrections":[{"original":"exact words from the REVISED paragraph","corrected":"fixed version","vi":"short reason in Vietnamese"}]}
Rules: never give a band score for the paragraph. "delta" judges only this paragraph's contribution to each criterion. Be strict: "better" only if a real examiner would notice.
"remaining": at most 3, most band-limiting first. "corrections": every remaining language error, at most 8, each "original" copied verbatim from the revised paragraph. If the revision is off-topic, copied from elsewhere, or not an attempt, say so plainly in the verdict and mark every delta "same".`;

export async function regradeParagraph(o: {
  taskType: 1 | 2; taskPrompt: string; essay: string; index: number; original: string; revised: string; priorityFixes: string[];
}): Promise<{ result: ParagraphResult; usage: any }> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('ANTHROPIC_API_KEY chưa được cấu hình.');
  const fixes = o.priorityFixes.filter(Boolean).slice(0, 5).map((f, i) => `${i + 1}. ${f}`).join('\n') || '(none recorded)';
  const user = `IELTS Task ${o.taskType}\n\nTask prompt:\n${o.taskPrompt}\n\nWhole essay as marked:\n${o.essay}\n\n` +
    `Priority fixes you gave last time:\n${fixes}\n\nParagraph ${o.index + 1} ORIGINAL:\n${o.original}\n\nParagraph ${o.index + 1} REVISED:\n${o.revised}`;
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: EVAL_MODEL, max_tokens: 2500, temperature: 0.2, system: SYSTEM,
      messages: [{ role: 'user', content: [{ type: 'text', text: user }] }] }),
    signal: AbortSignal.timeout(90_000),
  });
  const raw = await res.text();
  if (!res.ok) {
    console.error(`[paragraph-regrade] Anthropic ${res.status}:`, raw);
    if (isBudgetError(res.status, raw)) await alertBudgetExhausted(raw);
    await alertAuthError(res.status, raw, 'paragraph-regrade');
    throw new Error(friendlyApiError(res.status, raw));
  }
  const data = JSON.parse(raw);
  await recordAiUsage('paragraph-regrade', EVAL_MODEL, data.usage);
  const text = data.content?.map((b: any) => b.text || '').join('') ?? '';
  return { result: normalise(JSON.parse(text.replace(/```json|```/g, '').trim()), o.revised), usage: data.usage };
}

