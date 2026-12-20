export type UserRole = 'BUYER' | 'SELLER' | 'ADMIN';

export type VerificationStatus = 'UNVERIFIED' | 'PENDING' | 'VERIFIED';

export type BanStatus = 'ACTIVE' | 'SUSPENDED' | 'PERMANENTLY_BANNED';

export type ListingStatus = 'ACTIVE' | 'RESERVED' | 'SOLD' | 'REMOVED';

export type EscrowStatus =
  | 'CANCELLED'
  | 'PENDING_PAYMENT'
  | 'HELD_IN_ESCROW'
  | 'DELIVERED_VERIFYING'
  | 'COMPLETED'
  | 'AUTO_RELEASED'
  | 'DISPUTED'
  | 'REFUNDED';

export type DealAgreementStatus = 'NEGOTIATING' | 'LOCKED';

export type DisputeStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED_BUYER_REFUND' | 'RESOLVED_SELLER_PAYOUT';

export type TransactionType = 'HOLD' | 'RELEASE' | 'REFUND' | 'FEE' | 'WITHDRAW';

export type TransactionStatus = 'PENDING' | 'SETTLED' | 'REVERSED';

export type DemoActorRole = 'BUYER' | 'SELLER' | 'ADMIN';

export interface User {
  id: string;
  displayName: string;
  email: string;
  role: UserRole;
  verificationStatus: VerificationStatus;
  completedTradesCount: number;
  completedSellerTradesCount: number;
  disputeCount: number;
  banStatus: BanStatus;
  heldBalance: number;
  availableBalance: number;
  createdAt: string;
  updatedAt: string;
}

export interface Listing {
  id: string;
  gameTitle: string;
  title: string;
  description: string;
  price: number;
  status: ListingStatus;
  sellerId: string;
  previewImages: string[];
  handoverNotes: string;
  accountHighlights: string[];
  createdAt: string;
  updatedAt: string;
}

export interface HandoverLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  note: string;
}

export interface OrderMessage {
  id: string;
  orderId: string;
  senderId: string;
  senderRole: UserRole;
  text: string;
  attachments: string[];
  createdAt: string;
}

export interface DeliveredCredentials {
  accountIdentifier: string;
  temporaryPassword: string;
  linkedEmailInfo: string;
  recoveryNotes: string;
  submittedAt: string;
}

export interface BuyerVerificationChecklist {
  emailChanged: boolean;
  passwordChanged: boolean;
  twoFactorEnabled: boolean;
}

export interface DealAgreement {
  status: DealAgreementStatus;
  proposedBy: 'BUYER' | 'SELLER';
  buyerAccepted: boolean;
  sellerAccepted: boolean;
  updatedAt: string;
}

export interface Order {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  itemAmount: number;
  feeRate: number;
  feeAmount: number;
  isLaunchPromo: boolean;
  feeTierLabel: string;
  buyerFeePercent: number;
  sellerFeePercent: number;
  buyerFeeAmount: number;
  sellerFeeAmount: number;
  totalPaid: number;
  sellerPayout: number;
  dealAgreement: DealAgreement;
  escrowStatus: EscrowStatus;
  inspectionDeadline: string | null;
  paymentDeadline?: string | null;
  deliveryDeadline?: string | null;
  handoverLog: HandoverLogEntry[];
  messages: OrderMessage[];
  deliveredCredentials: DeliveredCredentials | null;
  buyerChecklist: BuyerVerificationChecklist;
  createdAt: string;
  updatedAt: string;
}

export interface Dispute {
  id: string;
  orderId: string;
  openedBy: string;
  reason: string;
  evidenceNotes: string;
  status: DisputeStatus;
  resolution: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  orderId: string;
  userId: string;
  type: TransactionType;
  amount: number;
  status: TransactionStatus;
  description: string;
  createdAt: string;
}

export interface TieredFeeResult {
  itemAmount: number;
  feeRate: number;
  feeAmount: number;
  isLaunchPromo: boolean;
  promoRemainingDeals: number;
  tierLabel: string;
}

export interface FeeSplitBreakdown {
  itemAmount: number;
  totalFee: number;
  buyerFeePercent: number;
  sellerFeePercent: number;
  buyerFeeAmount: number;
  sellerFeeAmount: number;
  totalBuyerPayment: number;
  netSellerPayout: number;
}
