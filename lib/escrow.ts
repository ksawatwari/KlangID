import type {
  DisputeStatus,
  EscrowStatus,
  FeeSplitBreakdown,
  Order,
  TieredFeeResult,
  TransactionType,
  UserRole,
} from '@/types/schema';

export const MIN_LISTING_PRICE_THB = 70;
export const MIN_PLATFORM_FEE_THB = 10;
export const NEW_SELLER_PROMO_LIMIT = 2;
export const INSPECTION_WINDOW_HOURS = 24;
export const PAYMENT_WINDOW_MINUTES = 30;
export const DELIVERY_WINDOW_HOURS = 24;
export const FEE_FORMULA_TEXT = '5% ของ 2,000 บาทแรก, 4% ของส่วน 2,000–5,000, 3% ของส่วนเกิน 5,000 (ขั้นต่ำ 10 บาท)';
// ปุ่มจำลองและตัวสลับบทบาท ใช้เฉพาะตอนทดสอบ
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

export const GAME_TITLES = [
  'Valorant',
  'RoV (Arena of Valor)',
  'Genshin Impact',
  'Honkai: Star Rail',
  'Free Fire',
  'Roblox',
] as const;

/**
 * Single platform fee calculation (no separate listing fee):
 * - Launch promo for new sellers (first 2 completed seller deals):
 *   - < 500 THB -> 0 THB (free)
 *   - >= 500 THB -> 1% only
 * - Standard tiered fee (after first 2 completed seller deals):
 *   - < 2,000 THB -> 5% (min 10 THB)
 *   - 2,000 - 4,999 THB -> 4% (min 10 THB)
 *   - >= 5,000 THB -> 3% (min 10 THB)
 */
export function calculatePlatformFee(
  price: number,
  sellerCompletedDeals: number = 0
): TieredFeeResult {
  const safePrice = Number.isFinite(price) && price > 0 ? Math.round(price) : 0;
  const completedCount = Math.max(0, Math.floor(sellerCompletedDeals));
  const promoRemainingDeals = Math.max(0, NEW_SELLER_PROMO_LIMIT - completedCount);

  if (completedCount < NEW_SELLER_PROMO_LIMIT) {
    if (safePrice < 500) {
      return {
        itemAmount: safePrice,
        feeRate: 0,
        feeAmount: 0,
        isLaunchPromo: true,
        promoRemainingDeals,
        tierLabel: 'โปรโมชั่นผู้ขายใหม่ (2 ดีลแรก · ต่ำกว่า 500 บาท ฟรีค่าธรรมเนียม ยกเว้นขั้นต่ำ 10 บาท)',
      };
    }

    const promoFee = safePrice > 0 ? Math.round(safePrice * 0.01) : 0;
    return {
      itemAmount: safePrice,
      feeRate: 0.01,
      feeAmount: promoFee,
      isLaunchPromo: true,
      promoRemainingDeals,
      tierLabel: 'โปรโมชั่นผู้ขายใหม่ (2 ดีลแรก · 500 บาทขึ้นไป ค่าธรรมเนียม 1% ยกเว้นขั้นต่ำ 10 บาท)',
    };
  }

  // ขั้นบันไดแบบส่วนต่าง: แต่ละอัตราคิดเฉพาะเงินในช่วงนั้น ค่าธรรมเนียมจึงไม่ลดลงเมื่อราคาเพิ่ม
  const raw =
    Math.min(safePrice, 2000) * 0.05 +
    Math.max(0, Math.min(safePrice, 5000) - 2000) * 0.04 +
    Math.max(0, safePrice - 5000) * 0.03;
  const computedFee = safePrice > 0 ? Math.max(MIN_PLATFORM_FEE_THB, Math.round(raw)) : 0;
  const rate = safePrice > 0 ? raw / safePrice : 0.05;
  const tierLabel = FEE_FORMULA_TEXT;

  return {
    itemAmount: safePrice,
    feeRate: rate,
    feeAmount: computedFee,
    isLaunchPromo: false,
    promoRemainingDeals: 0,
    tierLabel,
  };
}

/**
 * Reconciles integer THB split between buyer and seller so:
 * buyerFeeAmount + sellerFeeAmount === totalFee
 * totalBuyerPayment = itemAmount + buyerFeeAmount
 * netSellerPayout = itemAmount - sellerFeeAmount
 */
export function calculateFeeSplitBreakdown(
  itemAmount: number,
  totalFee: number,
  buyerFeePercent: number
): FeeSplitBreakdown {
  const safeItem = Math.max(0, Math.round(itemAmount));
  const safeFee = Math.max(0, Math.round(totalFee));
  const clampedBuyerPct = Math.min(100, Math.max(0, Math.round(buyerFeePercent)));
  const sellerFeePercent = 100 - clampedBuyerPct;

  const buyerFeeAmount = Math.round((safeFee * clampedBuyerPct) / 100);
  const sellerFeeAmount = Math.max(0, safeFee - buyerFeeAmount);

  return {
    itemAmount: safeItem,
    totalFee: safeFee,
    buyerFeePercent: clampedBuyerPct,
    sellerFeePercent,
    buyerFeeAmount,
    sellerFeeAmount,
    totalBuyerPayment: safeItem + buyerFeeAmount,
    netSellerPayout: Math.max(0, safeItem - sellerFeeAmount),
  };
}

export function formatTHB(amount: number): string {
  return (
    new Intl.NumberFormat('th-TH', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Math.round(amount)) + ' บาท'
  );
}

export function formatTHBCompact(amount: number): string {
  return (
    '฿' +
    new Intl.NumberFormat('th-TH', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Math.round(amount))
  );
}

export function formatThaiDateTime(isoString: string): string {
  try {
    return new Intl.DateTimeFormat('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function formatCountdown(deadlineIso: string | null, nowMs: number): {
  expired: boolean;
  formatted: string;
  remainingMs: number;
} {
  if (!deadlineIso) {
    return { expired: false, formatted: '--:--:--', remainingMs: 0 };
  }
  const targetMs = new Date(deadlineIso).getTime();
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { expired: true, formatted: '00:00:00', remainingMs: 0 };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    expired: false,
    formatted: `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`,
    remainingMs: diff,
  };
}

export function getEscrowStatusMeta(status: EscrowStatus): {
  label: string;
  shortLabel: string;
  description: string;
  toneClass: string;
} {
  switch (status) {
    case 'CANCELLED':
      return { label: 'ยกเลิกคำสั่งซื้อแล้ว', shortLabel: 'ยกเลิกแล้ว', description: 'ไม่มีการเรียกเก็บเงิน ประกาศกลับมาเปิดขายอีกครั้ง', toneClass: 'text-zinc-600 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700' };
    case 'PENDING_PAYMENT':
      return {
        label: 'ตกลงค่าธรรมเนียมและรอชำระเงิน',
        shortLabel: 'รอตกลงและชำระเงิน',
        description:
          'ทั้งสองฝ่ายตกลงสัดส่วนค่าธรรมเนียมและกดยืนยันล็อกดีลก่อน แล้วผู้ซื้อจึงชำระเงินเข้าบัญชีกลาง',
        toneClass:
          'text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40',
      };
    case 'HELD_IN_ESCROW':
      return {
        label: 'พักเงินในระบบกลางแล้ว',
        shortLabel: 'พักเงินในระบบแล้ว',
        description:
          'ระบบล็อกยอดเงินไว้เรียบร้อยแล้ว ผู้ขายสามารถส่งมอบข้อมูลบัญชีได้ทันที แต่ยังไม่สามารถถอนเงินออกได้',
        toneClass:
          'text-[#991B1B] dark:text-red-300 border-red-200 dark:border-red-900 bg-[#FEF2F2] dark:bg-red-950/40',
      };
    case 'DELIVERED_VERIFYING':
      return {
        label: 'ส่งมอบบัญชีแล้ว · กำลังตรวจสอบ 24 ชม.',
        shortLabel: 'รอตรวจรับบัญชี',
        description:
          'ผู้ขายส่งมอบข้อมูลบัญชีแล้ว กรุณาเข้าตรวจเช็ก เปลี่ยนอีเมล รหัสผ่าน และเปิด 2FA ก่อนกดยืนยันรับบัญชี',
        toneClass:
          'text-[#991B1B] dark:text-red-300 border-red-200 dark:border-red-900 bg-[#FEF2F2] dark:bg-red-950/40',
      };
    case 'COMPLETED':
      return {
        label: 'ปิดดีลสมบูรณ์ · ปล่อยเงินให้ผู้ขายแล้ว',
        shortLabel: 'ปิดดีลสำเร็จ',
        description:
          'ผู้ซื้อยืนยันรับบัญชีเรียบร้อย ระบบได้โอนยอดสุทธิเข้าสู่ยอดพร้อมถอนของผู้ขายแล้ว',
        toneClass:
          'text-zinc-800 dark:text-zinc-200 border-[#E4E4E7] dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800',
      };
    case 'AUTO_RELEASED':
      return {
        label: 'ปล่อยเงินอัตโนมัติตามกำหนด 24 ชม.',
        shortLabel: 'ปล่อยเงินอัตโนมัติ',
        description:
          'ครบระยะเวลาตรวจสอบ 24 ชั่วโมงโดยไม่มีการโต้แย้ง ระบบจึงปล่อยยอดสุทธิให้ผู้ขายอัตโนมัติตามข้อตกลง',
        toneClass:
          'text-zinc-800 dark:text-zinc-200 border-[#E4E4E7] dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800',
      };
    case 'DISPUTED':
      return {
        label: 'ระงับยอดชั่วคราว · กำลังตรวจสอบข้อพิพาท',
        shortLabel: 'อยู่ระหว่างข้อพิพาท',
        description:
          'ยอดเงินถูกอายัดไว้ในระบบกลางระหว่างรอทีมงานตรวจสอบหลักฐานจากทั้งสองฝ่าย',
        toneClass:
          'text-[#991B1B] dark:text-red-300 border-red-300 dark:border-red-800 bg-[#FEF2F2] dark:bg-red-950/50',
      };
    case 'REFUNDED':
      return {
        label: 'คืนเงินเต็มจำนวนให้ผู้ซื้อแล้ว',
        shortLabel: 'คืนเงินแล้ว',
        description:
          'การพิจารณาข้อพิพาทสิ้นสุดลง ระบบได้คืนเงินเต็มจำนวนเข้าสู่กระเป๋าผู้ซื้อเรียบร้อยแล้ว',
        toneClass:
          'text-zinc-700 dark:text-zinc-300 border-[#E4E4E7] dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800',
      };
  }
}

export function getDisputeStatusLabel(status: DisputeStatus): string {
  switch (status) {
    case 'OPEN':
      return 'เปิดคำร้องใหม่';
    case 'UNDER_REVIEW':
      return 'กำลังตรวจสอบหลักฐาน';
    case 'RESOLVED_BUYER_REFUND':
      return 'ตัดสินคืนเงินผู้ซื้อ';
    case 'RESOLVED_SELLER_PAYOUT':
      return 'ตัดสินปล่อยเงินผู้ขาย';
  }
}

export function getActorRoleThaiLabel(role: UserRole): string {
  switch (role) {
    case 'BUYER':
      return 'ผู้ซื้อ';
    case 'SELLER':
      return 'ผู้ขาย';
    case 'ADMIN':
      return 'ผู้ดูแลระบบกลาง';
  }
}

export function getTransactionTypeMeta(type: TransactionType): {
  label: string;
  sign: '+' | '-' | '·';
  toneClass: string;
} {
  switch (type) {
    case 'HOLD':
      return {
        label: 'พักเงินเข้าระบบกลาง',
        sign: '·',
        toneClass: 'text-[#991B1B] dark:text-red-400',
      };
    case 'RELEASE':
      return {
        label: 'ปล่อยยอดสุทธิให้ผู้ขาย',
        sign: '+',
        toneClass: 'text-emerald-700 dark:text-emerald-400',
      };
    case 'REFUND':
      return {
        label: 'คืนเงินให้ผู้ซื้อ',
        sign: '+',
        toneClass: 'text-amber-700 dark:text-amber-400',
      };
    case 'WITHDRAW':
      return { label: 'ถอนเงิน', sign: '-', toneClass: 'text-zinc-500 dark:text-zinc-400' };
    case 'FEE':
      return {
        label: 'ค่าธรรมเนียมระบบกลาง',
        sign: '-',
        toneClass: 'text-zinc-500 dark:text-zinc-400',
      };
  }
}

export function canOpenDispute(status: EscrowStatus): boolean {
  return status === 'HELD_IN_ESCROW' || status === 'DELIVERED_VERIFYING';
}

export const ACTIVE_ESCROW_STATUSES: ReadonlyArray<EscrowStatus> = [
  'PENDING_PAYMENT',
  'HELD_IN_ESCROW',
  'DELIVERED_VERIFYING',
  'DISPUTED',
];

export function isOrderActiveInProgress(status: EscrowStatus): boolean {
  return ACTIVE_ESCROW_STATUSES.includes(status);
}

export function getActiveOrderForListing(
  listingId: string,
  orders: Order[]
): Order | undefined {
  return orders.find(
    (o) => o.listingId === listingId && isOrderActiveInProgress(o.escrowStatus)
  );
}
