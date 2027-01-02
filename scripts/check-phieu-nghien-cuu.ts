/**
 * Kiểm tra logic phiếu đồng ý nghiên cứu (lib/phieu-nghien-cuu.ts).
 * Chạy: npm run check:phieu
 */
import assert from 'node:assert';
import { giftPatch, GIFT_END } from '../lib/qua-nghien-cuu';
import { consentedCsv, latestPerUser, overview, readSubmission, shouldInvite, TEXT_VERSION, type Answer, type Person, type Row, type Status } from '../lib/phieu-nghien-cuu';

let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log('  ok  ', name); };
const full = { join: true, version: TEXT_VERSION, read: true, essays: true, adult: true };
const ans = (status: Status): Answer => ({ status, quote_ok: false, interview_ok: false, text_version: TEXT_VERSION, created_at: '2026-12-26T00:00:00Z' });
const row = (id: number, user_id: string, status: Status, more: Partial<Row> = {}): Row => ({ ...ans(status), id, user_id, ...more });
const status = (body: unknown, cur: Answer | null = null) => { const r = readSubmission(body, cur); return 'row' in r ? r.row.status : r.status; };

t('tích đủ hai ô bắt buộc, đủ 18 tuổi -> đồng ý; ô 3 và 4 mặc định là không', () => {
  const r = readSubmission(full, null);
  assert.ok('row' in r);
  assert.deepEqual(r.row, { status: 'dong_y', quote_ok: false, interview_ok: false, text_version: TEXT_VERSION });
});
t('thiếu ô 1, ô 2 hoặc tuổi -> không ghi', () => {
  assert.equal(status({ ...full, read: false }), 400);
  assert.equal(status({ ...full, essays: undefined }), 400);
  assert.equal(status({ ...full, adult: null }), 400);
});
t('giá trị không phải true thật ("true", 1) không được tính là đồng ý', () => {
  assert.equal(status({ ...full, essays: 'true' }), 400);
  const r = readSubmission({ ...full, quote: 1, interview: 'true' }, null);
  assert.ok('row' in r && !r.row.quote_ok && !r.row.interview_ok);
});
t('dưới 18 tuổi -> chưa có hiệu lực', () => assert.equal(status({ ...full, adult: false }), 'duoi_18'));
t('bản câu chữ cũ -> phải tải lại', () => assert.equal(status({ ...full, version: 'cu' }), 409));
t('body rỗng hoặc hỏng không bị hiểu thành từ chối hay rút lại', () => {
  for (const b of [null, undefined, 'x', [], {}]) assert.equal(status(b, ans('dong_y')), 400);
});
t('từ chối lần đầu và rút lại sau khi đồng ý là hai trạng thái khác nhau', () => {
  assert.equal(status({ join: false }), 'tu_choi');
  assert.equal(status({ join: false }, ans('tu_choi')), 'tu_choi');
  assert.equal(status({ join: false }, ans('dong_y')), 'rut_lai');
  assert.equal(status({ join: false }, ans('rut_lai')), 'rut_lai');
});
t('rút lại xóa luôn ô trích câu và phỏng vấn', () => {
  const r = readSubmission({ join: false, quote: true, interview: true }, { ...ans('dong_y'), quote_ok: true });
  assert.ok('row' in r && !r.row.quote_ok && !r.row.interview_ok);
});
t('mời cả khách mới chưa có bài: chưa trả lời, chưa gắn LMS, không phải nhân sự', () => {
  const p = { answer: null, linked: false, role: null };
  assert.equal(shouldInvite(p), true);
  assert.equal(shouldInvite({ ...p, linked: true }), false);
  assert.equal(shouldInvite({ ...p, role: 'teacher' }), false);
  assert.equal(shouldInvite({ ...p, answer: ans('tu_choi') }), false);
});

const person = (id: string, more: Partial<Person> = {}): [string, Person] => [id, { id, email: `${id}@example.com`, role: null, lms_student_code: null, ...more }];
const people = new Map([person('a'), person('b'), person('c'), person('d'), person('admin', { role: 'admin' }), person('e', { email: '=1+1@x.vn' })]);
const rows = [
  row(1, 'a', 'dong_y', { quote_ok: true }), row(2, 'b', 'dong_y'), row(5, 'b', 'rut_lai'), row(3, 'c', 'tu_choi'),
  row(4, 'd', 'duoi_18'), row(6, 'admin', 'dong_y'), row(7, 'e', 'rut_lai'), row(8, 'e', 'dong_y'),
];
t('dòng mới nhất thắng, không phụ thuộc thứ tự đọc', () => {
  for (const list of [rows, [...rows].reverse()]) assert.equal(latestPerUser(list).find(r => r.user_id === 'b')?.status, 'rut_lai');
});
t('CSV chỉ có người đang đồng ý, đủ 18 tuổi, không có nhân sự', () => {
  const lines = consentedCsv(rows, people, id => 'P' + id).trim().split('\n');
  assert.deepEqual(lines.slice(1).map(l => l.split(',')[0]), ['Pa', 'Pe']);
  assert.ok(lines[1].includes(',1,0,'), 'ô trích câu của a');
  assert.ok(lines[2].includes("'=1+1@x.vn"), 'chặn công thức Excel');
});
t('tổng hợp: người từ chối chỉ được đếm, người rút lại có email', () => {
  const o = overview(rows, people);
  assert.deepEqual(o.count, { dong_y: 2, duoi_18: 1, tu_choi: 1, rut_lai: 1 });
  assert.deepEqual(o.withdrawn.map(w => w.email), ['b@example.com']);
  assert.ok(!JSON.stringify(o).includes('c@example.com'));
});
const DAY = 86_400_000, T0 = Date.parse('2027-01-02T03:00:00.000Z'), at = (d: number) => new Date(T0 + d * DAY).toISOString();
t('quà khách mới: 3 lượt và xem chi tiết, đúng 30 ngày', () =>
  assert.deepEqual(giftPatch({}, T0), { gift: 'credits', patch: { research_gift_at: at(0), paid_credits: 3, paid_credits_expires_at: at(30), free_full_until: at(30) } }));
t('quà học viên đang học: Laureate 30 ngày, cộng tiếp nếu đang có, không cộng lượt', () => {
  assert.deepEqual(giftPatch({ enrolled_override: true, laureate_upgrade_expires_at: at(10) }, T0), { gift: 'laureate', patch: { research_gift_at: at(0), laureate_upgrade_expires_at: at(40) } });
  assert.equal(giftPatch({ enrolled_override: true, laureate_upgrade_expires_at: at(-5) }, T0)!.patch.laureate_upgrade_expires_at, at(30));
});
t('quà không rút ngắn hạn cũ, cộng thêm vào lượt đã mua', () => {
  const p = giftPatch({ paid_credits: 4, paid_credits_expires_at: at(80), free_full_until: at(50) }, T0)!.patch;
  assert.deepEqual([p.paid_credits, p.paid_credits_expires_at, p.free_full_until], [7, at(80), at(50)]);
});
t('phiếu trên LMS: cùng mức 3 lượt mỗi 30 ngày như WriteRight (02/01/2027)', () => {
  assert.equal(giftPatch({}, T0, 'lms')!.patch.paid_credits, 3);
  assert.equal(giftPatch({ research_gift_at: at(-29) }, T0, 'lms'), null);
  assert.equal(giftPatch({ research_gift_at: at(-30) }, T0, 'lms')!.patch.paid_credits, 3);
  assert.equal(giftPatch({ research_gift_at: at(-30), enrolled_override: true }, T0, 'lms'), null);
});
t('chưa đủ 30 ngày thì chưa cấp lượt mới', () => assert.equal(giftPatch({ research_gift_at: at(-29) }, T0), null));
t('đủ 30 ngày: 3 lượt mới, lượt cũ hết hạn không cộng dồn', () => {
  const p = giftPatch({ research_gift_at: at(-30), paid_credits: 2, paid_credits_expires_at: at(0), free_full_until: at(0) }, T0)!.patch;
  assert.deepEqual([p.research_gift_at, p.paid_credits, p.paid_credits_expires_at, p.free_full_until], [at(0), 3, at(30), at(30)]);
});
t('học viên đang học chỉ nhận Laureate một lần', () => assert.equal(giftPatch({ research_gift_at: at(-90), enrolled_override: true }, T0), null));
t('sau 31/03/2027 không cấp lượt mới', () => {
  const old = new Date(GIFT_END - 40 * 86_400_000).toISOString();
  assert.ok(giftPatch({ research_gift_at: old }, GIFT_END - 1)); assert.equal(giftPatch({ research_gift_at: old }, GIFT_END), null);
});
console.log(`Phiếu nghiên cứu: ${n} kiểm tra đạt.`);
