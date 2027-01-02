/**
 * Kiểm tra lượt chấm tặng khi kể chuyện học trên LMS (lib/qua-phong-van.ts).
 * Chạy: npm run check:phong-van
 */
import assert from 'node:assert';
import { interviewPatch, readTotal, LUOT_DAYS, MAX_PER_GRANT } from '../lib/qua-phong-van';

let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log('  ok  ', name); };
const now = Date.parse('2027-01-02T00:00:00Z');

t('chỉ nhận số nguyên không âm từ token', () => {
  assert.equal(readTotal(3), 3); assert.equal(readTotal(0), 0);
  for (const v of [-1, 1.5, '3', null, undefined, NaN, {}]) assert.equal(readTotal(v), null);
});
t('lần đầu: cộng đủ tổng, dùng trong 30 ngày', () => {
  const g = interviewPatch({}, 3, now)!;
  assert.equal(g.added, 3);
  assert.deepEqual(g.patch, { interview_credits_granted: 3, paid_credits: 3, paid_credits_expires_at: new Date(now + LUOT_DAYS * 86400000).toISOString() });
});
t('mở lại với cùng tổng: không cộng trùng', () => assert.equal(interviewPatch({ interview_credits_granted: 3, paid_credits: 3 }, 3, now), null));
t('kể thêm: chỉ cộng phần chênh, cộng vào lượt đang còn', () => {
  const g = interviewPatch({ interview_credits_granted: 3, paid_credits: 1, paid_credits_expires_at: '2027-01-20T00:00:00Z' }, 5, now)!;
  assert.equal(g.added, 2); assert.equal(g.patch.interview_credits_granted, 5); assert.equal(g.patch.paid_credits, 3);
});
t('lượt cũ đã hết hạn thì không tính lại, chỉ cộng lượt mới', () => {
  const g = interviewPatch({ interview_credits_granted: 3, paid_credits: 4, paid_credits_expires_at: '2026-12-01T00:00:00Z' }, 5, now)!;
  assert.equal(g.patch.paid_credits, 2);
});
t('tổng nhỏ hơn số đã cấp: không lấy lại, không cộng', () => assert.equal(interviewPatch({ interview_credits_granted: 5 }, 2, now), null));
t('token lỗi với tổng quá lớn: mỗi lần chỉ cộng tối đa MAX_PER_GRANT', () => assert.equal(interviewPatch({}, 10_000, now)!.added, MAX_PER_GRANT));

console.log(`\n${n} bài đạt`);
