/**
 * Kiểm tra phần máy làm trong cách chấm A2 (lib/grading-rubric.ts): tính band tổng, gộp hai lần
 * chấm, giới hạn Task Achievement khi thiếu chữ, và schema gửi cho API hợp lệ với structured outputs.
 * Chạy: npm run check:grading
 */
import assert from 'node:assert';
import {
  PROMPT_VERSION, countWords, isLetterTask, minWords, officialOverall, floorHalf, combineReadings,
  enforceRules, gradingSchema, secondReadingSchema, extrasSchema, systemPrompt, userInstruction, nextBand,
} from '../lib/grading-rubric';

let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log('  ok  ', name); };

t('phiên bản prompt là a2', () => assert.equal(PROMPT_VERSION, 'a2'));

t('đếm từ theo khoảng trắng', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords(null), 0);
  assert.equal(countWords('  The chart  shows\nthree  lines. '), 5);
});

t('nhận ra đề viết thư Task 1 và số từ tối thiểu', () => {
  assert.equal(isLetterTask(1, 'Write a letter to your neighbour'), true);
  assert.equal(isLetterTask(1, 'The chart below shows'), false);
  assert.equal(isLetterTask(2, 'Write a letter'), false);
  assert.equal(minWords(1), 150);
  assert.equal(minWords(2), 250);
});

t('band tổng: các mốc .125 .25 .375 .625 .75 .875', () => {
  assert.equal(officialOverall([6, 6, 6, 6.5]), 6);     // 6.125 → 6.0
  assert.equal(officialOverall([6, 6, 6.5, 6.5]), 6.5); // 6.25 → 6.5
  assert.equal(officialOverall([6, 6.5, 6.5, 6.5]), 6.5); // 6.375 → 6.5
  assert.equal(officialOverall([6.5, 6.5, 6.5, 7]), 6.5); // 6.625 → 6.5
  assert.equal(officialOverall([6.5, 6.5, 7, 7]), 7);   // 6.75 → 7.0
  assert.equal(officialOverall([6.5, 7, 7, 7]), 7);     // 6.875 → 7.0
  assert.equal(officialOverall([6, 6, 6]), null);
  assert.equal(officialOverall([6, 6, 6, 'x']), null);
});

t('làm tròn xuống nửa band', () => {
  assert.equal(floorHalf(6.75), 6.5);
  assert.equal(floorHalf(7.25), 7);
  assert.equal(floorHalf(7), 7);
  assert.equal(floorHalf(6.5), 6.5);
});

t('gộp hai lần chấm: trung bình, làm tròn xuống', () => {
  const a = { task_achievement: 6.5, coherence_cohesion: 7, lexical_resource: 6, grammatical_range: 6 };
  const b = { task_achievement: 7, coherence_cohesion: 7, lexical_resource: 6.5, grammatical_range: 5.5 };
  assert.deepEqual(combineReadings(a, b), {
    task_achievement: 6.5, coherence_cohesion: 7, lexical_resource: 6, grammatical_range: 5.5,
  });
  assert.equal(combineReadings(a, { ...b, lexical_resource: undefined }), null);
});

const graded = (ta: number, cc: number, lr: number, gra: number, overall: number) => ({
  task_achievement: { band: ta }, coherence_cohesion: { band: cc },
  lexical_resource: { band: lr }, grammatical_range: { band: gra }, overall_band: overall,
});

t('thiếu chữ: Task Achievement tối đa 5 và band tổng tính lại', () => {
  const r = enforceRules(graded(7, 7, 7, 7, 7), 230, 2);
  assert.equal(r.task_achievement.band, 5);
  assert.equal(r.overall_band, 6.5); // (5+7+7+7)/4 = 6.5
  assert.ok(r.adjustments.some((a: string) => a.startsWith('task_achievement')));
});

t('đủ chữ: không đổi gì khi band tổng khớp', () => {
  const r = enforceRules(graded(7, 7, 6.5, 6.5, 7), 270, 2);
  assert.equal(r.task_achievement.band, 7);
  assert.equal(r.overall_band, 7);
  assert.equal(r.adjustments, undefined);
});

t('AI khai band tổng lệch quá 0.5 thì máy ghi đè', () => {
  const r = enforceRules(graded(6, 6, 6, 6, 7.5), 260, 2);
  assert.equal(r.overall_band, 6);
  assert.ok(r.adjustments.some((a: string) => a.startsWith('overall_band')));
});

t('Task 1 dùng mốc 150 từ', () => {
  assert.equal(enforceRules(graded(6, 6, 6, 6, 6), 160, 1).task_achievement.band, 6);
  assert.equal(enforceRules(graded(6, 6, 6, 6, 6), 140, 1).task_achievement.band, 5);
});

t('band bài viết lại kế tiếp: +1, tối đa 9', () => {
  assert.equal(nextBand(6), 7);
  assert.equal(nextBand(6.5), 7.5);
  assert.equal(nextBand(8.5), 9);
  assert.equal(nextBand(null), 6);
});

/**
 * Structured outputs đòi: mọi object có additionalProperties:false và liệt kê đủ required;
 * không dùng minimum/maximum/minLength/maxLength/minItems>1.
 */
function walk(node: any, path: string, defs: Record<string, any>) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach((x, i) => walk(x, `${path}[${i}]`, defs)); return; }
  for (const bad of ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'minLength', 'maxLength', 'pattern']) {
    assert.ok(!(bad in node), `${path} có ${bad}, structured outputs không nhận`);
  }
  if (node.$ref) {
    const name = String(node.$ref).replace('#/$defs/', '');
    assert.ok(defs[name], `${path}: $ref ${node.$ref} không có trong $defs`);
  }
  if (node.type === 'object') {
    assert.equal(node.additionalProperties, false, `${path}: thiếu additionalProperties:false`);
    const keys = Object.keys(node.properties || {});
    assert.ok(keys.length > 0, `${path}: object rỗng`);
    assert.deepEqual([...(node.required || [])].sort(), [...keys].sort(), `${path}: required phải đủ mọi thuộc tính`);
  }
  for (const [k, v] of Object.entries(node)) if (k !== '$defs') walk(v, `${path}.${k}`, defs);
}
const checkSchema = (name: string, s: any) => {
  assert.equal(s.type, 'object', `${name}: gốc phải là object`);
  walk(s, name, s.$defs || {});
  for (const [k, d] of Object.entries(s.$defs || {})) walk(d, `${name}.$defs.${k}`, s.$defs);
};

t('schema chấm hợp lệ cho cả ba kiểu và khi có ảnh', () => {
  for (const v of ['full', 'lean', 'mock'] as const) {
    checkSchema(`grading:${v}`, gradingSchema(v));
    checkSchema(`grading:${v}+ocr`, gradingSchema(v, true));
  }
  checkSchema('second', secondReadingSchema());
  checkSchema('extras', extrasSchema());
});

t('schema: thứ tự khoá (dẫn chứng trước band, band tổng sau tiêu chí)', () => {
  const p = Object.keys(gradingSchema('full', true).properties);
  assert.equal(p[0], 'transcribed_essay');
  assert.ok(p.indexOf('error_corrections') < p.indexOf('task_achievement'));
  assert.ok(p.indexOf('grammatical_range') < p.indexOf('overall_band'));
  const crit = Object.keys(gradingSchema('full').properties.task_achievement.properties);
  assert.ok(crit.indexOf('evidence') < crit.indexOf('band'));
});

t('mock bỏ phần viết lại và nhận xét đoạn; full có đủ', () => {
  const mock = gradingSchema('mock').properties;
  const full = gradingSchema('full').properties;
  for (const k of ['model_rewrite', 'next_band_rewrite', 'model_introduction', 'paragraph_feedback', 'language_insights']) {
    assert.ok(!(k in mock), `mock không nên có ${k}`);
  }
  for (const k of ['task_checklist', 'paragraph_feedback', 'next_band_rewrite', 'model_rewrite']) {
    assert.ok(k in full, `full thiếu ${k}`);
  }
  assert.ok('task_checklist' in mock);
});

t('prompt và lời nhắn có số từ máy đếm, bài thư có checklist riêng', () => {
  assert.ok(systemPrompt('full').length > 2000);
  const u = userInstruction({ taskType: 1, taskPrompt: 'Write a letter to a friend', essayText: 'Dear Tom, thanks', wordCount: 3 });
  assert.ok(u.includes('Word count (counted by the system): 3'));
});

console.log(`\n${n} kiểm tra đều đạt.`);
