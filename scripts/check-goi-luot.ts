/**
 * Kiểm tra gói lượt (Thử sức 49k, Writing 10 lượt 99k) và quyền Laureate (19/12/2026).
 * Chạy: npm run check:goi-luot
 */
import assert from 'node:assert';
import { PACKS, addCredits, paidCreditsLeft, hasLaureate, isPack, LAUREATE_HV } from '../lib/membership';

const DAY = 86400000, T0 = Date.parse('2026-12-19T03:00:00.000Z');
const at = (d: number) => new Date(T0 + d * DAY).toISOString();
let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log('  ok  ', name); };

t('định nghĩa gói đúng như Phan chốt', () => {
  assert.deepEqual([PACKS.trial_49.credits, PACKS.trial_49.days, PACKS.trial_49.speakDays, PACKS.trial_49.oncePerUser], [3, 14, 14, true]);
  assert.deepEqual([PACKS.writing_10.credits, PACKS.writing_10.days], [10, 90]);
  assert.ok(isPack('trial_49') && isPack('writing_10') && !isPack(LAUREATE_HV) && !isPack(null) && !isPack('scholar_monthly'));
});
t('mua mới: 10 lượt, hạn 90 ngày', () => {
  const p = addCredits(null, 10, 90, T0);
  assert.equal(p.paid_credits, 10); assert.equal(p.paid_credits_expires_at, at(90));
});
t('mua thêm khi còn lượt: cộng dồn, giữ hạn xa hơn', () => {
  const p = addCredits({ paid_credits: 4, paid_credits_expires_at: at(80) }, 3, 14, T0);
  assert.equal(p.paid_credits, 7); assert.equal(p.paid_credits_expires_at, at(80));
});
t('mua thêm khi lượt cũ đã hết hạn: lượt cũ bỏ, tính lại từ hôm nay', () => {
  const p = addCredits({ paid_credits: 5, paid_credits_expires_at: at(-1) }, 3, 14, T0);
  assert.equal(p.paid_credits, 3); assert.equal(p.paid_credits_expires_at, at(14));
});
t('lượt còn dùng được', () => {
  assert.equal(paidCreditsLeft(null, T0), 0);
  assert.equal(paidCreditsLeft({ paid_credits: 2, paid_credits_expires_at: at(1) }, T0), 2);
  assert.equal(paidCreditsLeft({ paid_credits: 2, paid_credits_expires_at: at(-1) }, T0), 0);
  assert.equal(paidCreditsLeft({ paid_credits: 0, paid_credits_expires_at: at(5) }, T0), 0);
});
t('quyền Laureate: hội viên còn hạn hoặc học viên đã mua Laureate 99k còn hạn', () => {
  assert.equal(hasLaureate({ member_plan: 'laureate', tier: 'premium', tier_expires_at: at(3) }, T0), true);
  assert.equal(hasLaureate({ member_plan: 'laureate', tier: 'premium', tier_expires_at: at(-3) }, T0), false);
  assert.equal(hasLaureate({ member_plan: 'scholar', tier: 'standard', tier_expires_at: at(30) }, T0), false);
  assert.equal(hasLaureate({ member_plan: null, tier: 'standard', laureate_upgrade_expires_at: at(10) }, T0), true);
  assert.equal(hasLaureate({ member_plan: null, tier: 'standard', laureate_upgrade_expires_at: at(-1) }, T0), false);
  assert.equal(hasLaureate(null, T0), false);
});
console.log(`check:goi-luot — ${n} nhóm đạt`);
