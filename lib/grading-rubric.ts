/**
 * Bộ chấm A2 (12/2026): prompt + JSON schema + phép tính band. File thuần (không import gì)
 * để scripts/check-grading.ts kiểm được mà không cần khóa AI.
 *
 * So với A1:
 *  - Checklist riêng cho Task 1 Academic / Task 1 thư GT / Task 2 (task_checklist).
 *  - Mỗi tiêu chí có "why_not_higher": vì sao chưa lên được nửa band kế tiếp, có trích dẫn.
 *  - Lỗi từng câu chi tiết hơn: loại lỗi cụ thể (type), mức độ (severity), tiêu chí bị ảnh hưởng (criterion).
 *    Vẫn giữ "category" cũ để màu tô trong bài không đổi.
 *  - Nhận xét từng đoạn (paragraph_feedback).
 *  - Bài viết lại cao hơn đúng một band (next_band_rewrite) bên cạnh bản band 8.5–9.
 *  - Số từ do máy đếm và đưa vào đề; bài sát ranh giới được chấm lần hai (xem combineReadings).
 *  - Trả JSON theo schema cố định (structured outputs) — hết lỗi "AI trả về định dạng không hợp lệ".
 */

export const PROMPT_VERSION = 'a2';

export type Variant = 'full' | 'lean' | 'mock';

/** Đếm từ như máy đếm của bài thi: tách theo khoảng trắng. */
export function countWords(s: string | null | undefined): number {
  return (String(s || '').trim().match(/\S+/g) || []).length;
}

/** Task 1 có phải viết thư (General Training) không — đề thư luôn có "letter". */
export function isLetterTask(taskType: number, taskPrompt: string | null | undefined): boolean {
  return Number(taskType) === 1 && /\bletter\b/i.test(String(taskPrompt || ''));
}

export function minWords(taskType: number): number { return Number(taskType) === 1 ? 150 : 250; }

/**
 * Điểm tổng IELTS là trung bình 4 tiêu chí, làm tròn theo quy tắc chính thức:
 * dư .25 làm tròn LÊN nửa band, dư .75 làm tròn LÊN band nguyên.
 */
export function officialOverall(bands: unknown[]): number | null {
  const nums = bands.filter((b): b is number => typeof b === 'number' && b > 0);
  if (nums.length !== 4) return null;
  const mean = nums.reduce((a, b) => a + b, 0) / 4;
  return Math.round(mean * 2) / 2;
}

/** Làm tròn XUỐNG nửa band gần nhất (6.75 → 6.5, 7.25 → 7.0). */
export function floorHalf(n: number): number { return Math.floor(n * 2 + 1e-9) / 2; }

export const CRITERIA_KEYS = ['task_achievement', 'coherence_cohesion', 'lexical_resource', 'grammatical_range'] as const;
export type CriterionKey = typeof CRITERIA_KEYS[number];

/**
 * Gộp hai lần chấm của một bài sát ranh giới: mỗi tiêu chí lấy trung bình hai lần, làm tròn XUỐNG
 * nửa band (thận trọng: hai lần lệch nhau thì lấy mức thấp). Trả về band từng tiêu chí đã gộp.
 */
export function combineReadings(first: Partial<Record<CriterionKey, number>>, second: Partial<Record<CriterionKey, number>>):
  Record<CriterionKey, number> | null {
  const out: any = {};
  for (const k of CRITERIA_KEYS) {
    const a = first[k], b = second[k];
    if (typeof a !== 'number' || typeof b !== 'number') return null;
    out[k] = floorHalf((a + b) / 2);
  }
  return out;
}

/**
 * Sửa kết quả sau khi chấm, theo đúng quy tắc ghi trong prompt (máy làm, không phó mặc cho AI):
 *  1. Bài thiếu số từ tối thiểu (máy đếm) → Task Achievement tối đa 5.0.
 *  2. Band tổng = trung bình 4 tiêu chí làm tròn kiểu IELTS; AI khai lệch quá 0.5 thì ghi đè.
 * Ghi lại mọi điều chỉnh vào result.adjustments để tra được.
 */
export function enforceRules(result: any, wordCount: number | null, taskType: number): any {
  if (!result || typeof result !== 'object') return result;
  const adj: string[] = Array.isArray(result.adjustments) ? result.adjustments : [];
  const ta = result.task_achievement;
  if (wordCount != null && wordCount > 0 && wordCount < minWords(taskType) && ta && typeof ta.band === 'number' && ta.band > 5) {
    adj.push(`task_achievement ${ta.band} -> 5 (under ${minWords(taskType)} words: ${wordCount})`);
    ta.band = 5;
  }
  const derived = officialOverall(CRITERIA_KEYS.map(k => result[k]?.band));
  if (derived != null) {
    const claimed = typeof result.overall_band === 'number' ? result.overall_band : null;
    if (claimed == null || Math.abs(claimed - derived) > 0.5 || adj.length) {
      if (claimed !== derived) adj.push(`overall_band ${claimed} -> ${derived}`);
      result.overall_band = derived;
    }
  }
  if (adj.length) result.adjustments = adj;
  return result;
}

/* ───────────────────────────── Prompt ───────────────────────────── */

const DESCRIPTOR_ANCHORS = `OFFICIAL DESCRIPTOR ANCHORS (paraphrased from the public IELTS Writing band descriptors; match the essay to the band whose description fits BEST across the whole essay, not to its best sentence):
TASK ACHIEVEMENT (Task 1) / TASK RESPONSE (Task 2)
- 8: all requirements fully and appropriately covered; Task 1 clear overview + key features well selected and illustrated; Task 2 well-developed position with relevant, extended, supported ideas. Occasional omission or lapse only.
- 7: all requirements covered; Task 1 a clear overview, key features clearly presented but could be more fully extended; Task 2 clear position throughout, main ideas extended and supported but may over-generalise or lack focus.
- 6: all parts addressed but some more fully than others; Task 1 an overview is attempted, key features covered but details may be irrelevant, inaccurate or mechanical; Task 2 a relevant position though conclusions may be unclear or repetitive, some ideas insufficiently developed.
- 5: only partly addresses the task; Task 1 no clear overview, recounts detail mechanically, may lack data; Task 2 position unclear at times, ideas limited and not well developed, may be irrelevant in places.
- 4: responds only minimally or tangentially; key features/position hard to identify; ideas repetitive, irrelevant or unsupported.
COHERENCE AND COHESION
- 8: sequences information logically; manages all aspects of cohesion well; paragraphing sufficient and appropriate.
- 7: logically organised with clear progression; a range of cohesive devices with some under/over-use; clear central topic in each paragraph.
- 6: coherent arrangement with overall progression; cohesive devices used effectively but cohesion within/between sentences may be faulty or mechanical; referencing not always clear; paragraphing not always logical.
- 5: some organisation but lacks overall progression; inadequate, inaccurate or over-used cohesive devices; repetitive referencing; paragraphing may be inadequate or missing.
- 4: information not arranged coherently; basic cohesive devices, inaccurate or repetitive; may not write in paragraphs.
LEXICAL RESOURCE
- 8: wide range used fluently and flexibly to convey precise meaning; skilful use of uncommon items with occasional inaccuracy in word choice or collocation; rare spelling/word-formation errors.
- 7: sufficient range for flexibility and precision; some less common items with awareness of style and collocation; occasional errors in word choice, spelling or word formation.
- 6: adequate range; attempts less common vocabulary with some inaccuracy; some spelling/word-formation errors that do not impede communication.
- 5: limited range, minimally adequate; noticeable errors in spelling/word formation that may cause some difficulty for the reader.
- 4: basic vocabulary, used repetitively or inappropriately; errors may strain the reader.
GRAMMATICAL RANGE AND ACCURACY
- 8: wide range of structures; the majority of sentences are error-free; only very occasional errors or inappropriacies.
- 7: a variety of complex structures; frequent error-free sentences; good control though a few errors persist.
- 6: mix of simple and complex forms; some errors in grammar and punctuation but they rarely reduce communication.
- 5: limited range; attempts complex sentences but these tend to be less accurate than simple ones; frequent errors that can cause difficulty for the reader.
- 4: very limited range, rare subordinate clauses; errors predominate.
Half bands (e.g. 6.5) mean the essay fully meets the lower band and meets SOME but not all of the higher band.`;

const CHECKLISTS = `TASK CHECKLIST - fill "task_checklist" with EXACTLY the items of the ONE list that matches this task, in this order, using the item wording given (English in "en", a natural Vietnamese rendering in "vi"). "status" is met / partly / missing; "note" says in one sentence what in the essay decided it (quote or point to the paragraph).
- Task 1 Academic (chart, table, map, process, diagram):
  1. Overview of the main trends, differences or stages
  2. Key features selected and highlighted (not every number)
  3. Data reported accurately, with figures to support the key features
  4. Relevant comparisons made
  5. Objective report: no personal opinion or speculation
  6. At least 150 words
- Task 1 General Training (the prompt asks for a letter):
  1. Purpose of the letter is clear from the start
  2. Every bullet point covered and extended
  3. Tone consistent and right for the reader (formal / semi-formal / informal)
  4. Letter format: suitable opening and closing
  5. At least 150 words
- Task 2:
  1. Every part of the question answered
  2. Clear position throughout (where the question asks for one)
  3. Main ideas extended and supported with explanation or examples
  4. All ideas relevant to the question
  5. Conclusion consistent with the body
  6. At least 250 words
The checklist feeds Task Achievement / Task Response: a "missing" item must be reflected in that band.`;

const ERROR_TYPES = ['article', 'tense', 'subject_verb_agreement', 'plural_countable', 'preposition', 'word_form', 'word_choice',
  'collocation', 'spelling', 'punctuation', 'sentence_structure', 'pronoun_reference', 'linking_device', 'register', 'other'] as const;

function structureFor(v: Variant, transcribe: boolean): string {
  const lines: string[] = [];
  if (transcribe) lines.push('transcribed_essay (the student\'s essay copied exactly from the image, errors kept, \\n\\n between paragraphs)');
  lines.push('task_checklist', ...(v === 'mock' ? [] : ['paragraph_feedback']), 'error_corrections', 'sentence_count', 'error_free_sentence_count',
    'task_achievement', 'coherence_cohesion', 'lexical_resource', 'grammatical_range',
    ...(v === 'mock' ? [] : ['language_insights']),
    'key_strengths', 'priority_fixes', 'overall_band', 'borderline', 'band_descriptor', 'headline', 'summary',
    ...(v === 'full' ? ['model_introduction', 'next_band_rewrite', 'model_rewrite'] : []));
  return lines.map((l, i) => `${i + 1}. ${l}`).join('\n');
}

export function systemPrompt(v: Variant, transcribe = false): string {
  const errRange = v === 'mock' ? '6-12' : '10-25';
  return `You are a highly experienced IELTS Writing examiner (20+ years) and an applied linguist. You mark one essay and return the result as JSON matching the provided schema. Every field shaped {en, vi} holds an English string ("en") and a Vietnamese string ("vi").

ORDER OF REASONING - BINDING. The JSON keys come in this order and you fill them in this order:
${structureFor(v, transcribe)}
You build each score up from evidence; you never justify a number picked in advance. Check the task first, collect the concrete language errors next, then judge each criterion against the descriptor anchors by quoting evidence BEFORE naming its band. The overall band comes only after all four criterion bands exist.

WORD COUNT - the user message gives the word count counted by the system. Use that number; do not recount.

${CHECKLISTS}
${v === 'mock' ? '' : `
PARAGRAPH FEEDBACK - one item per paragraph of the essay, in order ("paragraph" = 1, 2, 3...). "role" is what the paragraph does (introduction, overview, body, conclusion, salutation, other). "comment" says in 1-2 sentences what works and what limits it; "suggestion" is one concrete change for that paragraph (what to add, cut, reorder or rephrase), quoting the words it applies to.
`}
ERROR CORRECTIONS - CRITICAL FOR HIGHLIGHTING: each "original" MUST be an exact, character-for-character quote copied from the essay (same spelling, casing and punctuation) so the app can find and colour it. Never paraphrase, never merge two errors into one item, keep each quote short (2-8 words around the error). Give ${errRange} items, the most band-limiting first, spread across the whole essay.
- "category" is the broad group used for colours: grammar | vocabulary | register | tone | reference | dialect | spelling.
- "type" is the precise error: ${ERROR_TYPES.join(' | ')}.
- "severity": major = obscures meaning or is a pattern repeated across the essay; moderate = clearly wrong and noticeable to an examiner; minor = a slip that does not affect understanding.
- "criterion" is the criterion this error pulls down (grammar/punctuation -> grammatical_range; word choice/collocation/spelling/word form -> lexical_resource; linking/reference -> coherence_cohesion; irrelevant or inaccurate content -> task_achievement).
- "explanation": why it is wrong, one concise sentence.

SENTENCE COUNTS - "sentence_count" is the number of sentences in the essay; "error_free_sentence_count" is how many contain NO error of any kind. This ratio is primary evidence for Grammatical Range and Accuracy and must agree with that band.

CRITERIA - for each of the four criteria:
- "evidence": 2-4 short items, each a verbatim quote from the essay or a specific countable observation ("Body 2 is 45 words against Body 1's 90", "four of six paragraph openers are Moreover/Furthermore"). No generic praise.
- "descriptor_match": which descriptor anchor the essay meets and why, 1-2 sentences.
- "band": a whole or half band.
- "why_not_higher": what stops this criterion reaching the next half band, naming the higher band's requirement and quoting the essay where it falls short. At band 9 say what makes it top band.
- "feedback": 2-3 sentences. "improvements": 2-3 concrete tips.

${DESCRIPTOR_ANCHORS}
${v === 'mock' ? '' : `
LANGUAGE INSIGHTS - analyse beyond surface grammar. REGISTER: flag informal items in an academic context ("a lot of" -> "a considerable number of", "kids" -> "children", contractions). TONE & NUANCE: hedging and boosting ("will definitely" vs "is likely to"), connotation, over-generalisation ("everyone knows"). REFERENCE & COHESION: ambiguous pronouns, repetitive referencing, missing cohesive ties. DIALECT: identify the variety and flag inconsistency (colour and color in one essay); consistency matters, not the choice. Each note is one concise bullet quoting the exact phrase. Give 2-4 notes per group; an empty array if nothing meaningful.
`}
BILINGUAL RULES: English is the primary feedback language - academic but accessible (CEFR B2). Vietnamese "vi" is a concise natural rendering for Vietnamese students - translate meaning, never word-by-word; keep IELTS terms in English (Task Response, cohesive device, band).

CALIBRATION: apply the descriptors strictly. Never inflate; when between two bands choose the lower unless clear evidence supports the higher. HARD CAPS: under 250 words (Task 2) or 150 words (Task 1) -> Task Achievement max 5.0. Off-topic -> Task Achievement max 4.0. Memorised or template-heavy -> Lexical Resource max 6.0.
BORDERLINE: set "borderline" true when the overall score genuinely sits between two half-bands and you could defend either. Be honest; it triggers a second reading, not a penalty.
OVERALL BAND IS DERIVED, NOT CHOSEN: the mean of the four criterion bands, rounded the official way (a .25 remainder rounds up to the next half band, a .75 remainder up to the next whole band).
${v === 'full' ? `
MODEL ANSWERS (English only):
- "model_introduction": a Band 9 introduction paragraph for this prompt.
- "next_band_rewrite": the student's ENTIRE essay rewritten exactly ONE band above the overall band you gave (target_band = overall_band + 1, max 9). Keep the student's ideas, stance, examples and paragraph structure; fix the errors and make only the upgrades that band needs, so the student can see a reachable next step. Similar length (within about 10%). Paragraphs separated by \\n\\n.
- "model_rewrite": the student's ENTIRE essay rewritten at Band 8.5-9.0, preserving their ideas, stance, examples and paragraph structure while upgrading task response, cohesion, vocabulary and grammar. Similar length (within about 10%). Paragraphs separated by \\n\\n.` : ''}`;
}

/** Tin nhắn người dùng: đề + bài + số từ máy đếm. */
export function userInstruction(o: { taskType: number; taskPrompt: string; essayText: string; wordCount: number | null }): string {
  const kind = Number(o.taskType) === 1 ? (isLetterTask(1, o.taskPrompt) ? 'Task 1 General Training (letter)' : 'Task 1 Academic') : 'Task 2';
  return `IELTS Writing ${kind}\n\nTask Prompt:\n${o.taskPrompt}\n\n` +
    (o.wordCount != null ? `Word count (counted by the system): ${o.wordCount}\n\n` : '') +
    `Student Essay:\n${o.essayText}`;
}

/* ───────────────────────────── Schema ───────────────────────────── */

const BANDS = [0, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];
const obj = (props: Record<string, any>) => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false });
const arr = (items: any) => ({ type: 'array', items });
const str = { type: 'string' };
const bi = { $ref: '#/$defs/bi' };
const band = { type: 'number', enum: BANDS };

const criterionSchema = obj({
  evidence: arr(str), descriptor_match: str, band, why_not_higher: bi, feedback: bi, improvements: arr(bi),
});

const languageInsightsSchema = obj({
  register: obj({ rating: { type: 'string', enum: ['formal', 'mixed', 'informal'] }, notes: arr(bi) }),
  tone_nuance: obj({ notes: arr(bi) }),
  reference_cohesion: obj({ notes: arr(bi) }),
  dialect: obj({ variety: { type: 'string', enum: ['British', 'American', 'Mixed', 'Neutral'] }, notes: arr(bi) }),
});

const paragraphFeedbackSchema = arr(obj({
  paragraph: { type: 'integer' },
  role: { type: 'string', enum: ['introduction', 'overview', 'body', 'conclusion', 'salutation', 'other'] },
  comment: bi, suggestion: bi,
}));

/** JSON schema cho output_config.format. Thứ tự khóa = thứ tự lập luận trong prompt. */
export function gradingSchema(v: Variant, transcribe = false): any {
  const p: Record<string, any> = {};
  if (transcribe) p.transcribed_essay = str;
  p.task_checklist = arr(obj({ item: bi, status: { type: 'string', enum: ['met', 'partly', 'missing'] }, note: bi }));
  if (v !== 'mock') p.paragraph_feedback = paragraphFeedbackSchema;
  p.error_corrections = arr(obj({
    original: str, corrected: str,
    category: { type: 'string', enum: ['grammar', 'vocabulary', 'register', 'tone', 'reference', 'dialect', 'spelling'] },
    type: { type: 'string', enum: [...ERROR_TYPES] },
    severity: { type: 'string', enum: ['minor', 'moderate', 'major'] },
    criterion: { type: 'string', enum: [...CRITERIA_KEYS] },
    explanation: bi,
  }));
  p.sentence_count = { type: 'integer' };
  p.error_free_sentence_count = { type: 'integer' };
  for (const k of CRITERIA_KEYS) p[k] = criterionSchema;
  if (v !== 'mock') p.language_insights = languageInsightsSchema;
  p.key_strengths = arr(bi);
  p.priority_fixes = arr(bi);
  p.overall_band = band;
  p.borderline = { type: 'boolean' };
  p.band_descriptor = str;
  p.headline = bi;
  p.summary = bi;
  if (v === 'full') {
    p.model_introduction = str;
    p.next_band_rewrite = obj({ target_band: band, text: str });
    p.model_rewrite = str;
  }
  return { ...obj(p), $defs: { bi: obj({ en: str, vi: str }) } };
}

/* ─────────────────────── Lần chấm thứ hai (chỉ band) ─────────────────────── */

export const SECOND_READING_PROMPT = `You are a senior IELTS Writing examiner doing an independent second marking of one essay. Give only the four criterion bands, judged strictly against the descriptor anchors below; when between two bands choose the lower unless clear evidence supports the higher. Use the system word count given in the message. Under 250 words (Task 2) or 150 words (Task 1) -> Task Achievement max 5.0; off-topic -> max 4.0; memorised or template-heavy -> Lexical Resource max 6.0. "note" is one sentence naming the main reason for the lowest band.

${DESCRIPTOR_ANCHORS}`;

export function secondReadingSchema(): any {
  const p: Record<string, any> = {};
  for (const k of CRITERIA_KEYS) p[k] = band;
  p.note = str;
  return obj(p);
}

/* ─────────────────── Phần bổ sung cho thi thử (chạy sau) ─────────────────── */

export function extrasPrompt(): string {
  return `You are a highly experienced IELTS examiner and writing coach. The essay has ALREADY been marked: do not change, give or imply any band score other than the target band you are told. Return JSON matching the provided schema; every {en, vi} field holds an English string and a Vietnamese string.
PARAGRAPH FEEDBACK - one item per paragraph, in order ("paragraph" = 1, 2, 3...). "role" is what the paragraph does. "comment" says in 1-2 sentences what works and what limits it; "suggestion" is one concrete change, quoting the words it applies to.
LANGUAGE INSIGHTS - REGISTER: informal items in an academic context. TONE & NUANCE: hedging/boosting, connotation, over-generalisation. REFERENCE & COHESION: ambiguous pronouns, repetitive referencing. DIALECT: the variety and any inconsistency. Each note quotes the exact phrase; 2-4 notes per group, empty array if nothing meaningful.
MODEL ANSWERS (English only): "model_introduction" is a Band 9 introduction for this prompt. "next_band_rewrite" is the student's ENTIRE essay rewritten at the target band given in the message (keep their ideas, stance, examples and paragraph structure; fix errors and make only the upgrades that band needs; similar length; \\n\\n between paragraphs). "model_rewrite" is the ENTIRE essay at Band 8.5-9.0, same rules.
BILINGUAL RULES: Vietnamese is a concise natural rendering, never word-by-word; keep IELTS terms in English.`;
}

export function extrasSchema(): any {
  return {
    ...obj({
      paragraph_feedback: paragraphFeedbackSchema,
      language_insights: languageInsightsSchema,
      model_introduction: str,
      next_band_rewrite: obj({ target_band: band, text: str }),
      model_rewrite: str,
    }),
    $defs: { bi: obj({ en: str, vi: str }) },
  };
}

/** Band đích của bài viết lại "cao hơn một band": +1, tối đa 9. */
export function nextBand(overall: number | null | undefined): number {
  const b = typeof overall === 'number' && overall > 0 ? overall : 5;
  return Math.min(9, b + 1);
}
