/* พิมพ์เขียว Production (Cloud Functions v2)
 * กฎหมาย: การพักเงินรอบดีลและการเก็บยอดในวอลเล็ตเป็นคนละเรื่อง อาจเข้าข่าย พ.ร.บ.ระบบการชำระเงิน 2560 (บริการรับชำระแทน / e-money)
 * และเกี่ยวกับ พ.ร.บ.การดูแลผลประโยชน์ของคู่สัญญา 2551 ต้องให้นักกฎหมายยืนยันก่อนรับเงินจริง
 * KYC ผู้ขายก่อนถอน และกันเงิน PAYOUT_HOLD_MS */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue, Transaction } from 'firebase-admin/firestore';
import { onCall, onRequest, HttpsError, CallableRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import * as M from './money';

initializeApp();
const db = getFirestore();
const opts = { region: 'asia-southeast1', enforceAppCheck: true };
const fail = (m: string): never => { throw new HttpsError('failed-precondition', m); };
const uidOf = (r: CallableRequest) => r.auth?.uid ?? fail('ต้องเข้าสู่ระบบ');
const ref = (p: string) => db.doc(p);

// เรียกหลังอ่านครบแล้วเท่านั้น (Firestore บังคับ read ก่อน write) create() กันโพสต์ซ้ำ
function postTx(tx: Transaction, key: string, orderId: string | null, ls: M.Line[]) {
  M.assertBalanced(ls);
  ls.forEach((l, i) => {
    tx.create(ref(`ledgerEntries/${key}_${i}`), { ...l, txGroupId: key, orderId, idempotencyKey: key, createdAt: FieldValue.serverTimestamp() });
    const [kind, id] = l.accountId.split(':');
    const inc = FieldValue.increment(l.direction === 'CREDIT' ? l.amountSatang : -l.amountSatang);
    const field = kind === 'wallet' ? 'availableSatang' : kind === 'withdrawal_pending' ? 'pendingWithdrawalSatang' : null;
    if (field) tx.set(ref(`wallets/${id}`), { [field]: inc, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  });
}

export const openOrder = onCall(opts, async (req) => {
  const uid = uidOf(req), orderRef = db.collection('orders').doc();
  await db.runTransaction(async (tx) => {
    const listing = (await tx.get(ref(`listings/${req.data.listingId}`))).data();
    if (!listing || listing.status !== 'ACTIVE' || listing.sellerId === uid) fail('ซื้อรายการนี้ไม่ได้');
    const pRef = ref(`publicProfiles/${listing!.sellerId}`), p = (await tx.get(pRef)).data() ?? {};
    // กันผู้ซื้อคนเดียวเปิดซ้ำจนสิทธิ์โปรหมด
    const mine = await tx.get(db.collection('orders').where('buyerId', '==', uid).where('listingId', '==', req.data.listingId).where('status', 'in', ['NEGOTIATING', 'LOCKED', 'PENDING_PAYMENT']));
    if (!mine.empty) fail('มีออเดอร์ของรายการนี้อยู่แล้ว');
    const promo = (p.completedSales ?? 0) + (p.promoReserved ?? 0) < M.PROMO_DEALS;
    if (promo) tx.set(pRef, { promoReserved: FieldValue.increment(1) }, { merge: true });
    tx.create(orderRef, { listingId: req.data.listingId, buyerId: uid, sellerId: listing!.sellerId, priceSatang: listing!.priceSatang, promo,
      status: 'NEGOTIATING', buyerFeePercent: 50, termsVersion: 1, accepted: {}, expiresAt: Date.now() + M.NEGOTIATE_MS });
  });
  return { orderId: orderRef.id };
});

// ส่ง percent ใหม่ = รีเซ็ตการยอมรับ; ยอมรับต้องตรง termsVersion; ครบสองฝ่าย = LOCKED
export const lockOrderDeal = onCall(opts, (req) => db.runTransaction(async (tx) => {
  const uid = uidOf(req), oRef = ref(`orders/${req.data.orderId}`), o = (await tx.get(oRef)).data();
  if (!o || ![o.buyerId, o.sellerId].includes(uid) || !['NEGOTIATING', 'LOCKED'].includes(o.status) || o.expiresAt < Date.now()) fail('แก้ดีลไม่ได้');
  const { buyerFeePercent: pct, termsVersion } = req.data;
  if (termsVersion !== o!.termsVersion) fail('ตัวเลขเพิ่งเปลี่ยน กรุณาตรวจใหม่');
  if (pct !== undefined && pct !== o!.buyerFeePercent) {
    M.lockSnapshot(o!.priceSatang, pct, o!.promo);
    return void tx.update(oRef, { buyerFeePercent: pct, termsVersion: o!.termsVersion + 1, accepted: {}, status: 'NEGOTIATING', lockedSnapshot: FieldValue.delete() });
  }
  const accepted = { ...o!.accepted, [uid]: true };
  const locked = accepted[o!.buyerId] && accepted[o!.sellerId];
  tx.update(oRef, { accepted, ...(locked && { status: 'LOCKED', lockedSnapshot: M.lockSnapshot(o!.priceSatang, o!.buyerFeePercent, o!.promo) }) });
}));

export const createPaymentIntentAndReserveListing = onCall(opts, (req) => db.runTransaction(async (tx) => {
  const uid = uidOf(req), { orderId, method } = req.data;
  if (!['PROMPTPAY_QR', 'WALLET_BALANCE'].includes(method)) fail('ช่องทางไม่รองรับ');
  const oRef = ref(`orders/${orderId}`), o = (await tx.get(oRef)).data();
  if (!o || o.buyerId !== uid || o.status !== 'LOCKED' || o.expiresAt < Date.now()) fail('ออเดอร์ไม่พร้อมชำระ');
  const lRef = ref(`listings/${o!.listingId}`), listing = (await tx.get(lRef)).data();
  if (listing?.status !== 'ACTIVE') fail('มีผู้อื่นจองรายการนี้แล้ว');
  if (listing!.priceSatang !== o!.priceSatang) fail('ราคาประกาศเปลี่ยน กรุณาเปิดออเดอร์ใหม่');
  const s: M.Snapshot = o!.lockedSnapshot, expiresAt = Date.now() + M.PAY_MS;
  if (method === 'WALLET_BALANCE') {
    const w = (await tx.get(ref(`wallets/${uid}`))).data();
    if ((w?.availableSatang ?? 0) < s.buyerPayTotalSatang) fail('ยอดเงินไม่เพียงพอ');
    postTx(tx, `hold_${orderId}`, orderId, M.lines.hold(orderId, uid, s, true));
    tx.update(lRef, { status: 'RESERVED', activeOrderId: orderId });
    return void tx.update(oRef, { status: 'HELD_IN_ESCROW', method, deliveryDeadlineAt: Date.now() + M.DELIVER_MS });
  }
  tx.create(ref(`paymentIntents/${orderId}`), { orderId, buyerId: uid, method, amountSatang: s.buyerPayTotalSatang, status: 'AWAITING', expiresAt, providerRef: null });
  tx.update(lRef, { status: 'RESERVED', activeOrderId: orderId });
  tx.update(oRef, { status: 'PENDING_PAYMENT', method, paymentExpiresAt: expiresAt });
  // หลัง commit: เรียก gateway สร้าง QR ยอดตรง โดยใช้ orderId เป็น reference
}));

export const confirmEscrowHoldFromWebhook = onRequest({ region: opts.region, secrets: ['GATEWAY_WEBHOOK_SECRET'] }, async (req, res) => {
  // ปรับชื่อ header และฟิลด์ตามผู้ให้บริการจริง
  const expect = createHmac('sha256', process.env.GATEWAY_WEBHOOK_SECRET!).update(req.rawBody).digest('hex');
  const got = String(req.headers['x-signature'] ?? '');
  if (got.length !== expect.length || !timingSafeEqual(Buffer.from(got), Buffer.from(expect))) return void res.sendStatus(401);
  const { orderId, chargeId, amountSatang, status } = req.body;
  if (status !== 'SUCCESS') return void res.sendStatus(200);
  await db.runTransaction(async (tx) => {
    const seen = ref(`webhookEvents/${chargeId}`);
    if ((await tx.get(seen)).exists) return;
    const oRef = ref(`orders/${orderId}`), o = (await tx.get(oRef)).data();
    tx.create(seen, { orderId, amountSatang, at: FieldValue.serverTimestamp() });
    const ok = o?.status === 'PENDING_PAYMENT' && o.paymentExpiresAt >= Date.now() && amountSatang === o.lockedSnapshot.buyerPayTotalSatang;
    if (!ok) return postTx(tx, `late_${chargeId}`, orderId, M.lines.latePayment(amountSatang)); // จ่ายช้า/ซ้ำ/ยอดผิด: เข้าคิวคืนเงิน
    postTx(tx, `hold_${orderId}`, orderId, M.lines.hold(orderId, o!.buyerId, o!.lockedSnapshot, false));
    tx.update(oRef, { status: 'HELD_IN_ESCROW', deliveryDeadlineAt: Date.now() + M.DELIVER_MS });
    tx.update(ref(`paymentIntents/${orderId}`), { status: 'PAID', providerRef: chargeId });
  });
  res.sendStatus(200);
});

type Cause = 'BUYER_CONFIRM' | 'AUTO' | 'ADMIN_RELEASE' | 'ADMIN_REFUND' | 'LATE_DELIVERY';
async function settle(orderId: string, cause: Cause, actor: string | null) {
  await db.runTransaction(async (tx) => {
    const oRef = ref(`orders/${orderId}`), o = (await tx.get(oRef)).data() ?? fail('ไม่พบออเดอร์');
    const now = Date.now();
    const allowed = {
      BUYER_CONFIRM: o.status === 'DELIVERED_VERIFYING' && actor === o.buyerId,
      AUTO: o.status === 'DELIVERED_VERIFYING' && o.verifyDeadlineAt <= now,
      ADMIN_RELEASE: o.status === 'DISPUTED',
      ADMIN_REFUND: o.status === 'DISPUTED',
      LATE_DELIVERY: o.status === 'HELD_IN_ESCROW' && o.deliveryDeadlineAt <= now && actor === o.buyerId,
    }[cause];
    if (!allowed) fail('สถานะไม่อนุญาต');
    const release = ['BUYER_CONFIRM', 'AUTO', 'ADMIN_RELEASE'].includes(cause);
    postTx(tx, `settle_${orderId}`, orderId, release ? M.lines.release(orderId, o.sellerId, o.lockedSnapshot) : M.lines.refund(orderId, o.buyerId, o.lockedSnapshot, o.method === 'WALLET_BALANCE'));
    tx.update(oRef, { status: release ? 'COMPLETED' : 'REFUNDED', settledAt: now });
    tx.update(ref(`listings/${o.listingId}`), { status: release ? 'SOLD' : 'REMOVED' });
    tx.set(ref(`publicProfiles/${o.sellerId}`), { ...(release && { completedSales: FieldValue.increment(1) }), ...(o.promo && { promoReserved: FieldValue.increment(-1) }) }, { merge: true });
  });
}
export const releaseOrRefundEscrow = onCall(opts, async (req) => {
  const uid = uidOf(req), { orderId, cause } = req.data as { orderId: string; cause: Cause };
  if (cause === 'AUTO' || (cause.startsWith('ADMIN') && req.auth!.token.admin !== true)) fail('ไม่มีสิทธิ์');
  await settle(orderId, cause, uid);
});

async function expire(orderId: string) {
  await db.runTransaction(async (tx) => {
    const oRef = ref(`orders/${orderId}`), o = (await tx.get(oRef)).data()!;
    const due = o.status === 'PENDING_PAYMENT' ? o.paymentExpiresAt : o.expiresAt;
    if (!['NEGOTIATING', 'LOCKED', 'PENDING_PAYMENT'].includes(o.status) || due > Date.now()) return;
    const lRef = ref(`listings/${o.listingId}`), l = (await tx.get(lRef)).data();
    tx.update(oRef, { status: 'CANCELLED' });
    if (l?.activeOrderId === orderId) tx.update(lRef, { status: 'ACTIVE', activeOrderId: FieldValue.delete() });
    if (o.promo) tx.set(ref(`publicProfiles/${o.sellerId}`), { promoReserved: FieldValue.increment(-1) }, { merge: true });
  });
}
export const autoReleaseSweep = onSchedule({ schedule: 'every 5 minutes', region: opts.region }, async () => {
  const now = Date.now();
  const due = (status: string, field: string) => db.collection('orders').where('status', '==', status).where(field, '<=', now).limit(100).get();
  const jobs = [
    ...(await due('DELIVERED_VERIFYING', 'verifyDeadlineAt')).docs.map((d) => () => settle(d.id, 'AUTO', null)),
    ...(await due('PENDING_PAYMENT', 'paymentExpiresAt')).docs.map((d) => () => expire(d.id)),
    ...(await due('NEGOTIATING', 'expiresAt')).docs.map((d) => () => expire(d.id)),
    ...(await due('LOCKED', 'expiresAt')).docs.map((d) => () => expire(d.id)),
  ];
  for (const job of jobs) await job().catch((e) => console.error(e)); // งานเดียวล้มไม่หยุดทั้งรอบ
});
