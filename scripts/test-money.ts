import * as M from '../lib/money';
import assert from 'node:assert';
let prev = 0;
for (let p = 7000; p <= 800000; p += 1) { const f = M.calcFee(p, false); assert(f >= prev); prev = f; }
assert.equal(M.calcFee(49_999, true), 0); assert.equal(M.calcFee(50_000, true), 500);
for (let pct = 0; pct <= 100; pct++) { const s = M.lockSnapshot(123_457, pct, false); assert.equal(s.buyerPayTotalSatang, s.sellerNetPayoutSatang + s.platformFeeSatang); }
const s = M.lockSnapshot(150_000, 50, false);
assert.throws(() => M.post([], 'h', 'o', M.lines.hold('o', 'b', s, true)), /ไม่เพียงพอ/);
let l = M.post([], 'h', 'o', M.lines.hold('o', 'b', s, false), 0);
assert.equal(M.post(l, 'h', 'o', M.lines.hold('o', 'b', s, false)), l);
l = M.post(l, 'r', 'o', M.lines.release('o', 's', s), 0);
assert.equal(M.balance(l, 'escrow:o'), 0); assert.equal(M.balance(l, 'wallet:s'), s.sellerNetPayoutSatang);
assert.throws(() => M.post(l, 'r2', 'o', M.lines.release('o', 's', s)));
assert.equal(M.withdrawable(l, 's', 1000), 0); assert.equal(M.withdrawable(l, 's', M.PAYOUT_HOLD_MS + 1), s.sellerNetPayoutSatang);
console.log('ผ่านทั้งหมด');
