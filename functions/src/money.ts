// เอนจินการเงิน ใช้ร่วมกันทั้ง Client และ Server ทุกจำนวนเป็น integer สตางค์
export const MIN_PRICE = 7_000, MIN_FEE = 1_000, PROMO_LIMIT = 50_000, PROMO_DEALS = 2;
export const NEGOTIATE_MS = 60 * 60e3, PAY_MS = 30 * 60e3, DELIVER_MS = 24 * 3600e3, VERIFY_MS = 24 * 3600e3;
export const PAYOUT_HOLD_MS = 72 * 3600e3; // ระยะกันเงินก่อนถอน (กรณีดึงรหัสคืน) ปรับตามนโยบาย

export function calcFee(price: number, promo: boolean): number {
  if (!Number.isSafeInteger(price) || price < MIN_PRICE) throw new Error('ราคาต่ำกว่าขั้นต่ำหรือไม่ใช่จำนวนเต็มสตางค์');
  if (promo) return price < PROMO_LIMIT ? 0 : Math.round(price / 100);
  // ขั้นส่วนต่าง: 5% ถึง 2,000 บาท, 4% ถึง 5,000 บาท, 3% ส่วนที่เกิน
  const raw = Math.min(price, 200_000) * 5 + Math.max(0, Math.min(price, 500_000) - 200_000) * 4 + Math.max(0, price - 500_000) * 3;
  return Math.max(MIN_FEE, Math.round(raw / 100));
}

export function lockSnapshot(itemPriceSatang: number, buyerFeePercent: number, promo: boolean) {
  if (!Number.isInteger(buyerFeePercent) || buyerFeePercent < 0 || buyerFeePercent > 100) throw new Error('สัดส่วนต้องเป็นจำนวนเต็ม 0–100');
  const platformFeeSatang = calcFee(itemPriceSatang, promo);
  const buyerFeeSatang = Math.round((platformFeeSatang * buyerFeePercent) / 100);
  const sellerFeeSatang = platformFeeSatang - buyerFeeSatang; // เศษสตางค์ไม่หาย
  return { itemPriceSatang, buyerFeePercent, sellerFeePercent: 100 - buyerFeePercent, promo, platformFeeSatang, buyerFeeSatang, sellerFeeSatang,
    buyerPayTotalSatang: itemPriceSatang + buyerFeeSatang, sellerNetPayoutSatang: itemPriceSatang - sellerFeeSatang };
}
export type Snapshot = ReturnType<typeof lockSnapshot>;

export type EntryType = 'HOLD' | 'FEE_SPLIT' | 'RELEASE' | 'REFUND' | 'WITHDRAW_REQ' | 'WITHDRAW_SETTLED' | 'REVERSAL';
export type Line = { accountId: string; direction: 'DEBIT' | 'CREDIT'; amountSatang: number; type: EntryType };
export type Entry = Line & { entryId: string; txGroupId: string; orderId: string | null; idempotencyKey: string; createdAt: number };
const L = (accountId: string, direction: Line['direction'], amountSatang: number, type: EntryType): Line => ({ accountId, direction, amountSatang, type });
export const wallet = (uid: string) => `wallet:${uid}`, escrow = (id: string) => `escrow:${id}`, pending = (uid: string) => `withdrawal_pending:${uid}`;

// ชุดรายการบัญชีของแต่ละเหตุการณ์ (CREDIT เพิ่มยอดบัญชี, DEBIT ลดยอด)
export const lines = {
  hold: (orderId: string, buyerId: string, s: Snapshot, viaWallet: boolean) => [
    L(viaWallet ? wallet(buyerId) : 'gateway_clearing', 'DEBIT', s.buyerPayTotalSatang, 'HOLD'), L(escrow(orderId), 'CREDIT', s.buyerPayTotalSatang, 'HOLD')],
  release: (orderId: string, sellerId: string, s: Snapshot) => [
    L(escrow(orderId), 'DEBIT', s.buyerPayTotalSatang, 'RELEASE'), L(wallet(sellerId), 'CREDIT', s.sellerNetPayoutSatang, 'RELEASE'),
    L('platform_fee', 'CREDIT', s.platformFeeSatang, 'FEE_SPLIT')].filter((l) => l.amountSatang > 0),
  refund: (orderId: string, buyerId: string, s: Snapshot, viaWallet: boolean) => [
    L(escrow(orderId), 'DEBIT', s.buyerPayTotalSatang, 'REFUND'), L(viaWallet ? wallet(buyerId) : 'refund_clearing', 'CREDIT', s.buyerPayTotalSatang, 'REFUND')],
  latePayment: (amount: number) => [L('gateway_clearing', 'DEBIT', amount, 'REFUND'), L('refund_clearing', 'CREDIT', amount, 'REFUND')],
  withdraw: (uid: string, amount: number) => [L(wallet(uid), 'DEBIT', amount, 'WITHDRAW_REQ'), L(pending(uid), 'CREDIT', amount, 'WITHDRAW_REQ')],
  withdrawPaid: (uid: string, amount: number) => [L(pending(uid), 'DEBIT', amount, 'WITHDRAW_SETTLED'), L('gateway_clearing', 'CREDIT', amount, 'WITHDRAW_SETTLED')],
  withdrawRejected: (uid: string, amount: number) => [L(pending(uid), 'DEBIT', amount, 'REVERSAL'), L(wallet(uid), 'CREDIT', amount, 'REVERSAL')],
};

export function assertBalanced(ls: Line[]) {
  if (ls.some((l) => !Number.isSafeInteger(l.amountSatang) || l.amountSatang <= 0)) throw new Error('ยอดรายการไม่ถูกต้อง');
  if (ls.reduce((t, l) => t + (l.direction === 'DEBIT' ? l.amountSatang : -l.amountSatang), 0) !== 0) throw new Error('เดบิตไม่เท่ากับเครดิต');
}
export const balance = (ledger: Entry[], acc: string) => ledger.reduce((t, e) => (e.accountId !== acc ? t : t + (e.direction === 'CREDIT' ? e.amountSatang : -e.amountSatang)), 0);
// ยอดที่ถอนได้ = ยอดวอลเล็ต หักรายได้จากการขายที่ยังอยู่ในระยะกันเงิน
export const withdrawable = (ledger: Entry[], uid: string, now: number) =>
  Math.max(0, balance(ledger, wallet(uid)) - ledger.filter((e) => e.accountId === wallet(uid) && e.type === 'RELEASE' && now - e.createdAt < PAYOUT_HOLD_MS).reduce((t, e) => t + e.amountSatang, 0));

// ฝั่ง Demo: append-only, คีย์ซ้ำ = ไม่ทำซ้ำ, ห้ามวอลเล็ตติดลบ
export function post(ledger: Entry[], key: string, orderId: string | null, ls: Line[], now = Date.now()): Entry[] {
  if (ledger.some((e) => e.idempotencyKey === key)) return ledger;
  assertBalanced(ls);
  for (const l of ls) if (l.direction === 'DEBIT' && /^(wallet|escrow|withdrawal_pending):/.test(l.accountId) && balance(ledger, l.accountId) < l.amountSatang) throw new Error('ยอดเงินไม่เพียงพอ');
  return [...ledger, ...ls.map((l, i) => ({ ...l, entryId: `${key}_${i}`, txGroupId: key, orderId, idempotencyKey: key, createdAt: now }))];
}
export const baht = (s: number) => '฿' + (s / 100).toLocaleString('th-TH', { minimumFractionDigits: s % 100 ? 2 : 0, maximumFractionDigits: 2 });
