/**
 * Schema ฝั่งฐานข้อมูลจริง (Firestore) ใช้ร่วมกับ Cloud Functions
 * กติกา: เงินเป็น integer สตางค์ (…Satang), เวลา deadline เป็น epoch ms (number),
 * createdAt/updatedAt เป็น Firestore Timestamp (เก็บเป็น number ที่ mapper แปลงตอนอ่าน)
 * ฝั่ง Client เขียนได้เฉพาะ listings, messages, conversations, reports ตาม firestore.rules
 */
export type Millis = number;
export type Satang = number;

export const COLLECTIONS = {
  users: 'users', publicProfiles: 'publicProfiles', listings: 'listings', games: 'games',
  orders: 'orders', messages: 'messages', secrets: 'secrets', events: 'events',
  disputes: 'disputes', wallets: 'wallets', ledgerEntries: 'ledgerEntries',
  paymentIntents: 'paymentIntents', withdrawalRequests: 'withdrawalRequests', webhookEvents: 'webhookEvents',
  conversations: 'conversations', reports: 'reports', notifications: 'notifications', auditLogs: 'auditLogs',
} as const;

export type ListingStatus = 'ACTIVE' | 'RESERVED' | 'SOLD' | 'REMOVED';
export type OrderStatus =
  | 'NEGOTIATING' | 'LOCKED' | 'PENDING_PAYMENT' | 'HELD_IN_ESCROW' | 'DELIVERED_VERIFYING'
  | 'DISPUTED' | 'COMPLETED' | 'CANCELLED' | 'REFUNDED';
export type PaymentMethod = 'PROMPTPAY_QR' | 'WALLET_BALANCE';
export type DisputeStatus = 'OPEN' | 'RESOLVED_REFUND_BUYER' | 'RESOLVED_PAYOUT_SELLER';
export type KycStatus = 'NONE' | 'PENDING' | 'VERIFIED' | 'REJECTED';

/** เปลี่ยนสถานะออเดอร์ได้เฉพาะตามตารางนี้ (Cloud Functions ตรวจก่อนเขียนทุกครั้ง) */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  NEGOTIATING: ['LOCKED', 'CANCELLED'],
  LOCKED: ['NEGOTIATING', 'PENDING_PAYMENT', 'HELD_IN_ESCROW', 'CANCELLED'],
  PENDING_PAYMENT: ['HELD_IN_ESCROW', 'CANCELLED'],
  HELD_IN_ESCROW: ['DELIVERED_VERIFYING', 'DISPUTED', 'REFUNDED'],
  DELIVERED_VERIFYING: ['COMPLETED', 'DISPUTED'],
  DISPUTED: ['COMPLETED', 'REFUNDED'],
  COMPLETED: [], CANCELLED: [], REFUNDED: [],
};

/** users/{uid} — ข้อมูลส่วนตัว อ่านได้เฉพาะเจ้าของและแอดมิน เขียนโดย Server */
export interface UserDoc {
  email: string; phone: string | null; displayName: string;
  kycStatus: KycStatus; bankAccount: { bank: string; last4: string; holderName: string } | null;
  banStatus: 'ACTIVE' | 'SUSPENDED' | 'BANNED'; acceptedTermsVersion: string | null; acceptedTermsAt: Millis | null;
  createdAt: Millis; updatedAt: Millis;
}
/** publicProfiles/{uid} — ข้อมูลสาธารณะและสถิติ (Server คำนวณเท่านั้น ห้ามให้ Client เขียน) */
export interface PublicProfileDoc {
  displayName: string; avatarUrl: string | null; kycVerified: boolean;
  completedSales: number; completedPurchases: number; disputeCount: number;
  promoReserved: number; // สิทธิ์โปรผู้ขายใหม่ที่จองไว้กับออเดอร์ที่ยังไม่จบ
  createdAt: Millis;
}
/** listings/{id} */
export interface ListingDoc {
  sellerId: string; status: ListingStatus; activeOrderId: string | null;
  gameTitle: string; gameId: string | null; title: string; description: string; highlights: string[];
  priceSatang: Satang; // >= 7000
  images: { path: string; url: string }[]; coverIndex: number; // 1..20 รูป
  handoverNotes: string; createdAt: Millis; updatedAt: Millis;
}
/** orders/{id} — Client อ่านได้เฉพาะคู่สัญญา เขียนผ่าน Cloud Functions เท่านั้น */
export interface OrderDoc {
  listingId: string; buyerId: string; sellerId: string; status: OrderStatus; method: PaymentMethod | null;
  priceSatang: Satang; promo: boolean; buyerFeePercent: number; termsVersion: number;
  accepted: Record<string, boolean>;
  lockedSnapshot: null | {
    itemPriceSatang: Satang; buyerFeePercent: number; sellerFeePercent: number; promo: boolean;
    platformFeeSatang: Satang; buyerFeeSatang: Satang; sellerFeeSatang: Satang;
    buyerPayTotalSatang: Satang; sellerNetPayoutSatang: Satang;
  };
  expiresAt: Millis; paymentExpiresAt: Millis | null; deliveryDeadlineAt: Millis | null; verifyDeadlineAt: Millis | null;
  checklist: { emailChanged: boolean; passwordChanged: boolean; twoFactorEnabled: boolean };
  settledAt: Millis | null; createdAt: Millis; updatedAt: Millis;
}
/** orders/{id}/messages/{id} — คู่สัญญาสร้างได้อย่างเดียว ห้ามแก้ไข/ลบ */
export interface MessageDoc { senderId: string; text: string; attachments: { path: string }[]; createdAt: Millis }
/** orders/{id}/secrets/{id} — รหัสบัญชีที่เข้ารหัสด้วย Cloud KMS เปิดอ่านผ่าน Function ที่ log ทุกครั้ง */
export interface SecretDoc { ciphertext: string; keyVersion: string; revealedAt: Millis[]; createdAt: Millis }
/** orders/{id}/events/{id} — Audit trail ของออเดอร์ (Server เขียนอย่างเดียว) */
export interface OrderEventDoc { actorId: string | null; actorRole: 'BUYER' | 'SELLER' | 'ADMIN' | 'SYSTEM'; action: string; note: string; at: Millis }
export interface DisputeDoc {
  orderId: string; openedBy: string; openedByRole: 'BUYER' | 'SELLER'; reason: string; evidenceNotes: string;
  evidencePaths: string[]; status: DisputeStatus; resolution: string | null; resolvedBy: string | null; createdAt: Millis; resolvedAt: Millis | null;
}
/** wallets/{uid} — ค่า cache ที่ได้จาก ledger (ความจริงอยู่ที่ ledgerEntries) */
export interface WalletDoc { availableSatang: Satang; heldSatang: Satang; pendingWithdrawalSatang: Satang; updatedAt: Millis }
/** ledgerEntries/{txGroupId_index} — Append-only, เดบิตรวม = เครดิตรวมในแต่ละ txGroupId */
export interface LedgerEntryDoc {
  txGroupId: string; orderId: string | null; accountId: string; direction: 'DEBIT' | 'CREDIT';
  amountSatang: Satang; type: 'HOLD' | 'FEE_SPLIT' | 'RELEASE' | 'REFUND' | 'WITHDRAW_REQ' | 'WITHDRAW_SETTLED' | 'REVERSAL';
  idempotencyKey: string; createdAt: Millis;
}
export interface PaymentIntentDoc { orderId: string; buyerId: string; method: PaymentMethod; amountSatang: Satang; status: 'AWAITING' | 'PAID' | 'EXPIRED'; expiresAt: Millis; providerRef: string | null }
export interface WithdrawalRequestDoc {
  sellerId: string; amountSatang: Satang; bankAccountSnapshot: { bank: string; last4: string; holderName: string };
  status: 'PENDING_REVIEW' | 'PROCESSING' | 'PAID' | 'REJECTED'; reversalEntryId: string | null; createdAt: Millis; updatedAt: Millis;
}
/** games/{id} — แคตตาล็อกเกม (ย้ายมาจาก lib/games.ts) */
export interface GameDoc { name: string; genre: string; aliases: string[]; custom: boolean; listingCount: number }
/** conversations/{id} — แชทถามก่อนซื้อ (id = listingId_buyerId) */
export interface ConversationDoc { listingId: string; buyerId: string; sellerId: string; lastMessage: string; lastAt: Millis }
export interface ReportDoc { targetType: 'LISTING' | 'USER' | 'ORDER'; targetId: string; reporterId: string; reason: string; createdAt: Millis; status: 'OPEN' | 'CLOSED' }
export interface NotificationDoc { userId: string; type: string; orderId: string | null; title: string; readAt: Millis | null; createdAt: Millis }
export interface AuditLogDoc { actorId: string; action: string; targetPath: string; before: unknown; after: unknown; at: Millis }
