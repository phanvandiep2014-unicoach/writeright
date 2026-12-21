/** Laureate — sửa và chấm lại một đoạn (21/12/2026). Chạy: npm run check:sua-doan */
import assert from 'node:assert';
import { splitParagraphs, normalise } from '../lib/paragraphs';
let n = 0; const t = (s: string, f: () => void) => { f(); n++; console.log('  ok  ', s); };

t('tách đoạn theo dòng trống; bài không có dòng trống thì theo xuống dòng', () => {
  assert.deepEqual(splitParagraphs('A one.\n\nB two.\r\n\r\n  C three. '), ['A one.', 'B two.', 'C three.']);
  assert.deepEqual(splitParagraphs('A one.\nB two.'), ['A one.', 'B two.']);
  assert.deepEqual(splitParagraphs('   '), []);
});
t('chuẩn hoá kết quả AI: đủ 4 tiêu chí, delta lạ thành "same", bỏ trích dẫn không có trong đoạn đã sửa', () => {
  const rev = 'Governments should invest in public transport because it reduce traffic.';
  const r = normalise({
    verdict: { vi: 'Tốt hơn ở mạch lạc.' },
    criteria: [{ key: 'coherence', delta: 'better', note_vi: 'Có câu chủ đề' }, { key: 'grammar', delta: 'tốt' }],
    remaining: [{ quote: 'it reduce traffic', vi: 'Sai hoà hợp chủ ngữ' }, { quote: 'không có trong đoạn', vi: 'Bịa' }, { vi: '' }],
    corrections: [{ original: 'it reduce', corrected: 'it reduces', vi: 'chia động từ' }, { original: 'xyz', corrected: 'abc' }, { original: 'it reduce', corrected: 'it reduce' }],
    fixed: [{ vi: 'Đã có câu chủ đề' }],
  }, rev);
  assert.deepEqual(r.criteria.map((c) => c.key + ':' + c.delta), ['task:same', 'coherence:better', 'lexical:same', 'grammar:same']);
  assert.deepEqual(r.remaining, [{ quote: 'it reduce traffic', vi: 'Sai hoà hợp chủ ngữ' }, { quote: '', vi: 'Bịa' }]);
  assert.deepEqual(r.corrections, [{ original: 'it reduce', corrected: 'it reduces', vi: 'chia động từ' }]);
  assert.equal(r.fixed.length, 1);
});
t('AI trả rỗng / sai khuôn vẫn ra kết quả an toàn', () => {
  const r = normalise(null, 'x');
  assert.equal(r.criteria.length, 4); assert.deepEqual([r.fixed, r.remaining, r.corrections], [[], [], []]);
});
console.log(`check:sua-doan — ${n} nhóm đạt`);
