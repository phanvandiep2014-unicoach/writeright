/** Laureate — hồ sơ lỗi lặp lại (21/12/2026). Chạy: npm run check:ho-so-loi */
import assert from 'node:assert';
import { classify, patternProfile } from '../lib/error-patterns';
let n = 0; const t = (s: string, f: () => void) => { f(); n++; console.log('  ok  ', s); };
const E = (original: string, corrected: string, en = '', category = 'grammar') => ({ original, corrected, category, explanation: { en, vi: '' } });

t('phân loại lỗi người Việt hay mắc', () => {
  assert.equal(classify(E('in modern world', 'in the modern world')), 'article');
  assert.equal(classify(E('the number of cars are rising', 'the number of cars is rising')), 'sva');
  assert.equal(classify(E('many student', 'many students')), 'plural');
  assert.equal(classify(E('informations', 'information', 'Information is uncountable')), 'plural');
  assert.equal(classify(E('depend in', 'depend on')), 'preposition');
  assert.equal(classify(E('it rise in 2010', 'it rose in 2010', 'Use past tense for 2010')), 'tense');
  assert.equal(classify(E('enviroment', 'environment', '', 'spelling')), 'spelling');
  assert.equal(classify(E("don't", 'do not', 'Avoid contractions', 'register')), 'register');
  assert.equal(classify(E('This is important, people should act.', 'This is important; people should act.', 'Comma splice')), 'structure');
  assert.equal(classify(E('do a decision', 'make a decision', 'Wrong collocation', 'vocabulary')), 'word_choice');
  assert.equal(classify(E('economy growth', 'economic growth', 'Wrong word form')), 'word_form');
  assert.equal(classify(E('xyz', 'abc', '')), 'grammar_other');
});
t('xu hướng: 5 bài gần nhất so với 5 bài trước', () => {
  const art = E('in modern world', 'in the modern world');
  const sp = E('enviroment', 'environment', '', 'spelling');
  const rows = [
    ...Array.from({ length: 5 }, (_, i) => ({ created_at: `2026-12-${20 - i}`, error_corrections: [sp] })),           // gần đây: 1 lỗi chính tả / bài, 0 mạo từ
    ...Array.from({ length: 5 }, (_, i) => ({ created_at: `2026-11-${20 - i}`, error_corrections: [art, art, sp] })),  // trước: 2 lỗi mạo từ / bài
  ];
  const { stats, essays } = patternProfile(rows);
  assert.equal(essays, 10);
  const a = stats.find(s => s.id === 'article')!, s = stats.find(x => x.id === 'spelling')!;
  assert.deepEqual([a.count, a.recent, a.older, a.trend], [10, 0, 10, 'down']);
  assert.deepEqual([s.count, s.trend], [10, 'flat']);
  assert.equal(a.examples.length, 1, 'ví dụ không trùng');
});
t('mới có ít bài: chưa so xu hướng; bài không có dữ liệu lỗi bị bỏ qua', () => {
  const { stats, essays } = patternProfile([{ created_at: 'x', error_corrections: null }, { created_at: 'y', error_corrections: [E('many student', 'many students')] }]);
  assert.equal(essays, 1); assert.equal(stats[0].trend, 'new'); assert.equal(stats[0].id, 'plural');
});
console.log(`check:ho-so-loi — ${n} nhóm đạt`);
