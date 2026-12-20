'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ImagePlus,
  KeyRound,
  Lock,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  BuyerVerificationChecklist,
  DeliveredCredentials,
  DemoActorRole,
  Dispute,
  EscrowStatus,
  Listing,
  Order,
  Transaction,
  User,
} from '@/types/schema';
import {
  DEMO_MODE,
  canOpenDispute,
  formatCountdown,
  formatTHB,
  formatTHBCompact,
  formatThaiDateTime,
  getActiveOrderForListing,
  getActorRoleThaiLabel,
  getDisputeStatusLabel,
  getEscrowStatusMeta,
  getTransactionTypeMeta,
} from '@/lib/escrow';
import { compressImageToWebP } from '@/lib/image-compression';
import MediaPreview from './MediaPreview';
import EditListingModal, { type UpdateListingPayload } from './EditListingModal';

export type OrderRoomTab = 'buying' | 'selling';

interface OrderRoomViewProps {
  currentUserId: string;
  orders: Order[];
  activeOrderTab: OrderRoomTab;
  onChangeOrderTab: (tab: OrderRoomTab) => void;
  selectedOrderId: string;
  onSelectOrder: (orderId: string) => void;
  listings: Listing[];
  listingsById: Record<string, Listing>;
  usersById: Record<string, User>;
  disputes: Dispute[];
  transactions: Transaction[];
  actorRole: DemoActorRole;
  onChangeActorRole: (role: DemoActorRole) => void;
  onUpdateListing: (listingId: string, updates: UpdateListingPayload) => void;
  onDeleteListing: (listingId: string) => void;
  onSimulateBuyerOrderForListing: (listing: Listing) => void;
  onProposeFeeSplit: (
    orderId: string,
    buyerFeePercent: number,
    proposerSide: 'BUYER' | 'SELLER'
  ) => void;
  onAcceptDealTerms: (orderId: string, side: 'BUYER' | 'SELLER') => void;
  onRejectDealTerms: (orderId: string, side: 'BUYER' | 'SELLER') => void;
  onPayIntoEscrow: (orderId: string) => void;
  onDeliverCredentials: (
    orderId: string,
    credentials: Omit<DeliveredCredentials, 'submittedAt'>
  ) => void;
  onUpdateChecklist: (orderId: string, checklist: BuyerVerificationChecklist) => void;
  onConfirmAndRelease: (orderId: string) => void;
  onTriggerAutoRelease: (orderId: string) => void;
  onOpenDispute: (orderId: string, reason: string, evidenceNotes: string, side: DemoActorRole) => void;
  onDeadlineAction: (orderId: string, action: DeadlineAction) => void;
  onResolveDispute: (
    orderId: string,
    resolutionType: 'REFUND_BUYER' | 'PAYOUT_SELLER',
    resolutionNote: string
  ) => void;
  onSendOrderMessage: (
    orderId: string,
    senderRole: DemoActorRole,
    text: string,
    attachments: string[]
  ) => void;
  onResetDemoData: () => void;
  onNavigateToMarketplace: () => void;
  onNavigateToCreate: () => void;
}

const STEPPER_STAGES: Array<{ key: string; label: string }> = [
  { key: 'PENDING_PAYMENT', label: '1. ชำระเงิน' },
  { key: 'HELD_IN_ESCROW', label: '2. พักเงินกลาง' },
  { key: 'DELIVERED_VERIFYING', label: '3. ตรวจสอบ 24 ชม.' },
  { key: 'COMPLETED', label: '4. ปิดดีลสำเร็จ' },
];

import OrderDeadlineBar, { type DeadlineAction } from './OrderDeadlineBar';

function getStageIndex(status: EscrowStatus): number {
  switch (status) {
    case 'PENDING_PAYMENT':
      return 0;
    case 'HELD_IN_ESCROW':
      return 1;
    case 'DELIVERED_VERIFYING':
      return 2;
    case 'COMPLETED':
    case 'AUTO_RELEASED':
    case 'REFUNDED':
    case 'CANCELLED':
      return 3;
    case 'DISPUTED':
      return 2;
  }
}

export default function OrderRoomView({
  currentUserId,
  orders,
  activeOrderTab,
  onChangeOrderTab,
  selectedOrderId,
  onSelectOrder,
  listings,
  listingsById,
  usersById,
  disputes,
  transactions,
  actorRole,
  onChangeActorRole,
  onUpdateListing,
  onDeleteListing,
  onSimulateBuyerOrderForListing,
  onProposeFeeSplit,
  onAcceptDealTerms,
  onRejectDealTerms,
  onPayIntoEscrow,
  onDeliverCredentials,
  onUpdateChecklist,
  onConfirmAndRelease,
  onTriggerAutoRelease,
  onOpenDispute,
  onDeadlineAction,
  onResolveDispute,
  onSendOrderMessage,
  onResetDemoData,
  onNavigateToMarketplace,
  onNavigateToCreate,
}: OrderRoomViewProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showDetailsDrawer, setShowDetailsDrawer] = useState(false);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [deletingListing, setDeletingListing] = useState<Listing | null>(null);

  // Seller Credential Delivery Form State
  const [accountIdentifier, setAccountIdentifier] = useState('pro_player_th2026');
  const [temporaryPassword, setTemporaryPassword] = useState('EscrowPass#2026');
  const [linkedEmailInfo, setLinkedEmailInfo] = useState(
    'clean-vault-2026@mail-demo.th (พร้อม OTP สลับเมล)'
  );
  const [recoveryNotes, setRecoveryNotes] = useState(
    'เปลี่ยนอีเมล รหัสผ่าน และเปิด 2FA ก่อนยืนยัน'
  );

  // Dispute Form State
  const [showDisputeForm, setShowDisputeForm] = useState(false);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeEvidence, setDisputeEvidence] = useState('');
  const [showPw, setShowPw] = useState(false);
  useEffect(() => { if (!showPw) return; const t = setTimeout(() => setShowPw(false), 15000); return () => clearTimeout(t); }, [showPw]);

  // Admin Dispute Resolution Note
  const [adminResolutionNote, setAdminResolutionNote] = useState(
    'ทีมงานตรวจสอบประวัติการส่งมอบและหลักฐานจากทั้งสองฝ่ายเรียบร้อยแล้ว'
  );

  // Per-Order Chat & Evidence Thread State
  const chatFileInputRef = useRef<HTMLInputElement | null>(null);
  const [chatText, setChatText] = useState('');
  const [chatAttachments, setChatAttachments] = useState<string[]>([]);
  const [isCompressingAttachment, setIsCompressingAttachment] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const buyingOrders = useMemo(
    () => orders.filter((o) => o.buyerId === currentUserId),
    [orders, currentUserId]
  );

  const sellingOrders = useMemo(
    () => orders.filter((o) => o.sellerId === currentUserId),
    [orders, currentUserId]
  );

  const myListings = useMemo(
    () =>
      listings.filter(
        (l) => l.sellerId === currentUserId && l.status !== 'REMOVED'
      ),
    [listings, currentUserId]
  );

  const tabOrders = activeOrderTab === 'buying' ? buyingOrders : sellingOrders;

  const activeOrder = useMemo(
    () => tabOrders.find((o) => o.id === selectedOrderId) ?? tabOrders[0] ?? null,
    [tabOrders, selectedOrderId]
  );

  const activeListing = activeOrder ? listingsById[activeOrder.listingId] : undefined;
  const activeBuyer = activeOrder ? usersById[activeOrder.buyerId] : undefined;
  const activeSeller = activeOrder ? usersById[activeOrder.sellerId] : undefined;

  const activeDispute = useMemo(
    () => (activeOrder ? disputes.find((d) => d.orderId === activeOrder.id) ?? null : null),
    [disputes, activeOrder]
  );

  const activeTransactions = useMemo(
    () =>
      activeOrder
        ? transactions.filter((t) => t.orderId === activeOrder.id)
        : [],
    [transactions, activeOrder]
  );

  const countdown = useMemo(
    () => formatCountdown(activeOrder?.inspectionDeadline ?? null, nowMs),
    [activeOrder?.inspectionDeadline, nowMs]
  );

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 1500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleAttachEvidence = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = 4 - chatAttachments.length;
    if (remaining <= 0) return;

    const imageFiles = Array.from(files)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, remaining);

    if (imageFiles.length === 0) return;

    setIsCompressingAttachment(true);
    try {
      const compressedUrls: string[] = [];
      for (const file of imageFiles) {
        const res = await compressImageToWebP(file);
        compressedUrls.push(res.dataUrl);
      }
      setChatAttachments((prev) => [...prev, ...compressedUrls]);
    } finally {
      setIsCompressingAttachment(false);
      if (chatFileInputRef.current) {
        chatFileInputRef.current.value = '';
      }
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    if (!chatText.trim() && chatAttachments.length === 0) return;

    onSendOrderMessage(
      activeOrder.id,
      actorRole,
      chatText.trim(),
      chatAttachments
    );
    setChatText('');
    setChatAttachments([]);
  };

  const statusMeta = activeOrder ? getEscrowStatusMeta(activeOrder.escrowStatus) : null;
  const currentStageIdx = activeOrder ? getStageIndex(activeOrder.escrowStatus) : 0;
  const disputeEligible = activeOrder ? canOpenDispute(activeOrder.escrowStatus) : false;
  const allChecklistDone = activeOrder
    ? activeOrder.buyerChecklist.emailChanged &&
      activeOrder.buyerChecklist.passwordChanged &&
      activeOrder.buyerChecklist.twoFactorEnabled
    : false;

  // Perspective-aware fee split anchoring ("ตัวฉัน" Left vs "คู่ค้า" Right)
  const viewerSide: 'BUYER' | 'SELLER' =
    actorRole === 'SELLER'
      ? 'SELLER'
      : actorRole === 'BUYER'
      ? 'BUYER'
      : activeOrderTab === 'selling'
      ? 'SELLER'
      : 'BUYER';

  const mePercent = activeOrder
    ? viewerSide === 'BUYER'
      ? activeOrder.buyerFeePercent
      : activeOrder.sellerFeePercent
    : 50;
  const partnerPercent = activeOrder
    ? viewerSide === 'BUYER'
      ? activeOrder.sellerFeePercent
      : activeOrder.buyerFeePercent
    : 50;
  const meFeeAmount = activeOrder
    ? viewerSide === 'BUYER'
      ? activeOrder.buyerFeeAmount
      : activeOrder.sellerFeeAmount
    : 0;
  const partnerFeeAmount = activeOrder
    ? viewerSide === 'BUYER'
      ? activeOrder.sellerFeeAmount
      : activeOrder.buyerFeeAmount
    : 0;

  const isDealLocked = activeOrder?.dealAgreement.status === 'LOCKED';
  const meAccepted = activeOrder
    ? viewerSide === 'BUYER'
      ? activeOrder.dealAgreement.buyerAccepted
      : activeOrder.dealAgreement.sellerAccepted
    : false;
  const partnerAccepted = activeOrder
    ? viewerSide === 'BUYER'
      ? activeOrder.dealAgreement.sellerAccepted
      : activeOrder.dealAgreement.buyerAccepted
    : false;

  const handleSplitChangeFromMe = (rawVal: string) => {
    if (!activeOrder) return;
    const digits = rawVal.replace(/[^\d]/g, '');
    const parsed = digits === '' ? 0 : Math.min(100, Math.max(0, Number(digits)));
    const nextBuyerPct = viewerSide === 'BUYER' ? parsed : 100 - parsed;
    onProposeFeeSplit(activeOrder.id, nextBuyerPct, viewerSide);
  };

  const handleSplitChangeFromPartner = (rawVal: string) => {
    if (!activeOrder) return;
    const digits = rawVal.replace(/[^\d]/g, '');
    const parsed = digits === '' ? 0 : Math.min(100, Math.max(0, Number(digits)));
    const nextBuyerPct = viewerSide === 'BUYER' ? 100 - parsed : parsed;
    onProposeFeeSplit(activeOrder.id, nextBuyerPct, viewerSide);
  };

  const handleQuickMePercent = (targetMePct: number) => {
    if (!activeOrder) return;
    const clamped = Math.min(100, Math.max(0, Math.round(targetMePct)));
    const nextBuyerPct = viewerSide === 'BUYER' ? clamped : 100 - clamped;
    onProposeFeeSplit(activeOrder.id, nextBuyerPct, viewerSide);
  };

  return (
    <div className="space-y-6">
      {/* Header & Clean Buying / Selling Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#991B1B] dark:text-red-400">
            
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#18181B] dark:text-[#F4F4F5]">
            ห้องคำสั่งซื้อ
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B]"
            role="tablist"
            aria-label="ประเภทคำสั่งซื้อ"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeOrderTab === 'buying'}
              onClick={() => {
                onChangeOrderTab('buying');
                onChangeActorRole('BUYER');
                setShowDisputeForm(false);
              }}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeOrderTab === 'buying'
                  ? 'bg-[#991B1B] text-white dark:bg-red-600'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              รายการที่ฉันซื้อ ({buyingOrders.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeOrderTab === 'selling'}
              onClick={() => {
                onChangeOrderTab('selling');
                onChangeActorRole('SELLER');
                setShowDisputeForm(false);
              }}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeOrderTab === 'selling'
                  ? 'bg-[#991B1B] text-white dark:bg-red-600'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              รายการที่ฉันขาย <span className="hidden sm:inline">({myListings.length} ประกาศ / {sellingOrders.length} ออเดอร์)</span><span className="sm:hidden">({myListings.length + sellingOrders.length})</span>
            </button>
          </div>

          {(tabOrders.length > 0 || (activeOrderTab === 'selling' && myListings.length > 0)) && (
            <button
              type="button"
              onClick={onResetDemoData}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>รีเซ็ตเดโม</span>
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1 (Selling Tab Only): My Listings Management ("ประกาศขายของฉัน") */}
      {activeOrderTab === 'selling' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#18181B] dark:text-[#F4F4F5]">
                ประกาศขายของฉัน ({myListings.length})
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                แก้ไขหรือลบได้เมื่อยังไม่มีออเดอร์
              </p>
            </div>

            <button
              type="button"
              onClick={onNavigateToCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ลงขายบัญชีใหม่</span>
            </button>
          </div>

          {myListings.length === 0 ? (
            <div className="py-8 px-6 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B] text-center space-y-2">
              <p className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                คุณยังไม่มีประกาศขายบัญชีเกม
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                ยังไม่มีประกาศ
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myListings.map((listing) => {
                const blockingOrder = getActiveOrderForListing(listing.id, orders);
                const isLockedByOrder = Boolean(blockingOrder);
                const listingStatusLabel =
                  listing.status === 'SOLD'
                    ? 'ขายแล้ว'
                    : listing.status === 'RESERVED' || isLockedByOrder
                    ? 'กำลังติดออเดอร์'
                    : 'เปิดขายอยู่';

                return (
                  <article
                    key={listing.id}
                    className="rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="relative w-24 sm:w-28 aspect-video rounded-lg overflow-hidden bg-zinc-900 shrink-0">
                        <MediaPreview
                          imageRef={listing.previewImages[0]}
                          alt={listing.title}
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-semibold text-[#991B1B] dark:text-red-400">
                            {listing.gameTitle}
                          </span>
                          <span aria-hidden="true" className="text-zinc-400">
                            ·
                          </span>
                          <span
                            className={`font-semibold ${
                              listing.status === 'SOLD'
                                ? 'text-zinc-600 dark:text-zinc-400'
                                : listing.status === 'RESERVED' || isLockedByOrder
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {listingStatusLabel}
                          </span>
                          <span aria-hidden="true" className="text-zinc-400">
                            ·
                          </span>
                          <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {listing.previewImages.length} รูป
                          </span>
                        </div>

                        <h3 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5] line-clamp-2 leading-snug">
                          {listing.title}
                        </h3>

                        <p className="text-base font-bold text-[#991B1B] dark:text-red-400 tabular-nums">
                          {formatTHB(listing.price)}
                        </p>
                      </div>
                    </div>

                    {/* Safety Guard Notice when an active in-progress order exists */}
                    {blockingOrder && (
                      <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-300">
                        <span>
                          ไม่สามารถแก้ไขหรือลบประกาศได้ เนื่องจากมีคำสั่งซื้อเลขที่{' '}
                          <strong className="font-mono-code">{blockingOrder.id}</strong> (
                          {getEscrowStatusMeta(blockingOrder.escrowStatus).shortLabel}) กำลังดำเนินการอยู่
                        </span>
                        <button hidden={!DEMO_MODE}
                          type="button"
                          onClick={() => {
                            onSelectOrder(blockingOrder.id);
                            onChangeActorRole('SELLER');
                          }}
                          className="font-semibold underline underline-offset-4 hover:text-amber-950 dark:hover:text-amber-100 cursor-pointer shrink-0"
                        >
                          ดูคำสั่งซื้อนี้
                        </button>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="pt-3 border-t border-[#E4E4E7] dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                      {listing.status === 'ACTIVE' && !isLockedByOrder ? (
                        <button
                          type="button"
                          onClick={() => onSimulateBuyerOrderForListing(listing)}
                          className="text-xs font-semibold text-[#991B1B] dark:text-red-400 hover:underline underline-offset-4 cursor-pointer"
                        >
                          จำลองผู้ซื้อสั่งซื้อรายการนี้
                        </button>
                      ) : (
                        <span className="text-xs text-zinc-400 dark:text-zinc-500">
                          {isLockedByOrder
                            ? 'ล็อกการแก้ไขระหว่างติดออเดอร์'
                            : `อัปเดต ${formatThaiDateTime(listing.updatedAt)}`}
                        </span>
                      )}

                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="button"
                          disabled={isLockedByOrder}
                          onClick={() => setEditingListing(listing)}
                          title={
                            isLockedByOrder
                              ? 'ไม่สามารถแก้ไขได้ขณะมีคำสั่งซื้อที่กำลังดำเนินการ'
                              : 'แก้ไขประกาศ'
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            isLockedByOrder
                              ? 'border-[#E4E4E7] dark:border-zinc-800 text-zinc-400 dark:text-zinc-600 cursor-not-allowed'
                              : 'border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-zinc-200 hover:border-[#991B1B]/50 hover:text-[#991B1B] dark:hover:text-red-400 cursor-pointer'
                          }`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>แก้ไข</span>
                        </button>

                        <button
                          type="button"
                          disabled={isLockedByOrder}
                          onClick={() => setDeletingListing(listing)}
                          title={
                            isLockedByOrder
                              ? 'ไม่สามารถลบได้ขณะมีคำสั่งซื้อที่กำลังดำเนินการ'
                              : 'ลบประกาศ'
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            isLockedByOrder
                              ? 'border-[#E4E4E7] dark:border-zinc-800 text-zinc-400 dark:text-zinc-600 cursor-not-allowed'
                              : 'border-red-200 dark:border-red-900/60 bg-[#FEF2F2] dark:bg-red-950/30 text-[#991B1B] dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60 cursor-pointer'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ลบประกาศ</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION 2 Heading (Selling Tab): Seller Orders ("รายการที่มีคนสั่งซื้อ") */}
      {activeOrderTab === 'selling' && (
        <div className="pt-2 border-t border-[#E4E4E7] dark:border-zinc-800">
          <h2 className="text-lg font-bold text-[#18181B] dark:text-[#F4F4F5]">
            รายการที่มีคนสั่งซื้อ ({sellingOrders.length})
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            ออเดอร์ที่มีคนสั่งซื้อจากคุณ
          </p>
        </div>
      )}

      {/* Empty State Rule: Minimal, clean message when no orders exist in this tab */}
      {tabOrders.length === 0 || !activeOrder || !statusMeta ? (
        <div className="py-12 px-6 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B] text-center space-y-4">
          <p className="text-base font-semibold text-[#18181B] dark:text-[#F4F4F5]">
            {activeOrderTab === 'buying'
              ? 'ยังไม่มีรายการซื้อที่กำลังดำเนินการอยู่'
              : 'ยังไม่มีรายการขายที่กำลังดำเนินการอยู่'}
          </p>
          {activeOrderTab === 'buying' && (
            <>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
                เลือกดูบัญชีในตลาดเพื่อเริ่มซื้อ
              </p>
              <div>
                <button
                  type="button"
                  onClick={onNavigateToMarketplace}
                  className="inline-flex items-center px-5 py-2.5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  ไปที่ตลาดไอดี
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        /* Populated Tab View: Active Orders List + Focused Active Order Room + Per-Order Chat */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Clean List of Active Orders */}
          <aside className={`lg:col-span-4 space-y-2.5 ${mobileDetail ? 'hidden lg:block' : ''}`}>
            {tabOrders.map((order) => {
              const listing = listingsById[order.listingId];
              const meta = getEscrowStatusMeta(order.escrowStatus);
              const isSelected = order.id === activeOrder.id;
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => {
                    onSelectOrder(order.id);
                    setMobileDetail(true);
                    setShowDisputeForm(false);
                  }}
                  className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                    isSelected
                      ? 'border-[#991B1B] dark:border-red-500 bg-white dark:bg-[#18181B] ring-1 ring-[#991B1B]/20'
                      : 'border-[#E4E4E7] dark:border-zinc-800 bg-white/70 dark:bg-[#18181B]/60 hover:bg-white dark:hover:bg-[#18181B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono-code text-zinc-500 dark:text-zinc-400">
                      {order.id}
                    </span>
                    <span className="tabular-nums font-bold text-[#991B1B] dark:text-red-400">
                      {formatTHBCompact(order.totalPaid)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5] line-clamp-1">
                    {listing?.title ?? 'รายการบัญชีเกม'}
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    {meta.shortLabel}
                  </p>
                </button>
              );
            })}
          </aside>

          {/* Right: Active Step Workspace + Per-Order Chat & Evidence Thread */}
          <section className={`lg:col-span-8 space-y-6 ${mobileDetail ? '' : 'hidden lg:block'}`}>
            <button type="button" className="back-link lg:hidden" onClick={() => setMobileDetail(false)}>← ออเดอร์ทั้งหมด</button>
            <div className="p-6 sm:p-8 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B] space-y-6">
              {/* Order Header & Role Simulator Switcher */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {activeListing?.gameTitle ?? 'บัญชีเกม'} · {activeOrder.id} ·{' '}
                    <span className="font-semibold text-[#18181B] dark:text-zinc-200 tabular-nums">
                      {formatTHB(activeOrder.totalPaid)}
                    </span>
                  </p>
                  <h2 className="text-xl font-bold text-[#18181B] dark:text-[#F4F4F5]">
                    {activeListing?.title ?? 'คำสั่งซื้อบัญชีเกม'}
                  </h2>
                </div>

                <span
                  className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold shrink-0 ${statusMeta.toneClass}`}
                >
                  {statusMeta.shortLabel}
                </span>
              </div>

              {/* Compact Demo Perspective Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#FAFAFA] dark:bg-[#0F0F12] border border-[#E4E4E7] dark:border-zinc-800 text-xs">
                <span className="text-zinc-500 dark:text-zinc-400">
                  มุมมองทดสอบขั้นตอน:
                </span>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'BUYER', label: 'ผู้ซื้อ' },
                      { id: 'SELLER', label: 'ผู้ขาย' },
                      { id: 'ADMIN', label: 'ผู้ดูแลระบบ' },
                    ] as const
                  ).map((roleOption) => (
                    <button hidden={!DEMO_MODE}
                      key={roleOption.id}
                      type="button"
                      onClick={() => onChangeActorRole(roleOption.id)}
                      className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                        actorRole === roleOption.id
                          ? 'bg-[#991B1B] text-white dark:bg-red-600'
                          : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {roleOption.label}
                    </button>
                  ))}
                </div>
              </div>

              <OrderDeadlineBar order={activeOrder} role={actorRole} balance={activeBuyer?.availableBalance ?? 0} nowMs={nowMs} onAction={onDeadlineAction} />

              {/* Clean 4-Step Crimson / Neutral Progress Tracker */}
              <ol className="stepper" aria-label="ขั้นตอนคำสั่งซื้อ">
                {STEPPER_STAGES.map((stage, idx) => {
                  const done = ['COMPLETED', 'AUTO_RELEASED'].includes(activeOrder.escrowStatus) || idx < currentStageIdx;
                  const current = !done && idx === currentStageIdx;
                  return (
                    <li key={stage.key} data-state={done ? 'done' : current ? 'current' : 'todo'} aria-current={current ? 'step' : undefined}>
                      <span className="dot">{done ? '✓' : idx + 1}</span>
                      <span className="lbl">{stage.label.replace(/^\d+\.\s*/, '')}</span>
                    </li>
                  );
                })}
              </ol>

              {/* ONLY Current Active Step Content */}
              {activeOrder.escrowStatus === 'PENDING_PAYMENT' && (
                <div className="pt-4 border-t border-[#E4E4E7] dark:border-zinc-800 space-y-6">
                  {/* Deal Header & Fee Breakdown Banner */}
                  <div className="p-4 sm:p-5 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0F0F12] space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <h3 className="text-base font-bold text-[#18181B] dark:text-[#F4F4F5]">
                          ตกลงค่าธรรมเนียม
                        </h3>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                          {activeOrder.isLaunchPromo && (
                            <Sparkles className="w-3.5 h-3.5 text-[#991B1B] dark:text-red-400 shrink-0" />
                          )}
                          <span>{activeOrder.feeTierLabel}</span>
                        </p>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shrink-0 ${
                          isDealLocked
                            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                            : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {isDealLocked ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isDealLocked ? 'ล็อกแล้ว' : 'รอยืนยัน'}
                        </span>
                      </span>
                    </div>

                    {/* Perspective-Aware Split Inputs: Left = ตัวฉัน, Right = คู่ค้า */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#18181B] dark:text-zinc-200">
                          แบ่งสัดส่วนค่าธรรมเนียมรวม{' '}
                          <span className="text-[#991B1B] dark:text-red-400 tabular-nums">
                            {formatTHB(activeOrder.feeAmount)}
                          </span>{' '}
                          (รวมกันต้องเท่ากับ 100%)
                        </span>
                        <span className="text-zinc-500 dark:text-zinc-400">
                          มุมมองปัจจุบัน: ตัวฉันคือ{viewerSide === 'BUYER' ? 'ผู้ซื้อ' : 'ผู้ขาย'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* LEFT BOX: ตัวฉัน */}
                        <div className="p-4 rounded-xl border border-[#991B1B]/35 dark:border-red-500/40 bg-white dark:bg-[#18181B] space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#991B1B] dark:text-red-400">
                              ตัวฉัน ({viewerSide === 'BUYER' ? 'ผู้ซื้อ' : 'ผู้ขาย'})
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                meAccepted
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-zinc-500 dark:text-zinc-400'
                              }`}
                            >
                              {meAccepted ? 'ยืนยันข้อเสนอแล้ว' : 'รอการยืนยัน'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={1}
                              disabled={actorRole === 'ADMIN'}
                              value={mePercent}
                              onChange={(e) => handleSplitChangeFromMe(e.target.value)}
                              aria-label="สัดส่วนค่าธรรมเนียมของตัวฉัน (%)"
                              className="w-24 px-3 py-2 text-base font-bold tabular-nums rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
                            />
                            <span className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">
                              %
                            </span>
                            <div className="ml-auto text-right">
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                ค่าธรรมเนียมส่วนฉัน
                              </p>
                              <p className="text-sm font-bold text-[#18181B] dark:text-[#F4F4F5] tabular-nums">
                                {formatTHB(meFeeAmount)}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* RIGHT BOX: คู่ค้า */}
                        <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B] space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#18181B] dark:text-zinc-200">
                              คู่ค้า ({viewerSide === 'BUYER' ? 'ผู้ขาย' : 'ผู้ซื้อ'})
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                partnerAccepted
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-zinc-500 dark:text-zinc-400'
                              }`}
                            >
                              {partnerAccepted ? 'ยืนยันข้อเสนอแล้ว' : 'รอคู่ค้ายืนยัน'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={1}
                              disabled={actorRole === 'ADMIN'}
                              value={partnerPercent}
                              onChange={(e) => handleSplitChangeFromPartner(e.target.value)}
                              aria-label="สัดส่วนค่าธรรมเนียมของคู่ค้า (%)"
                              className="w-24 px-3 py-2 text-base font-bold tabular-nums rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
                            />
                            <span className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">
                              %
                            </span>
                            <div className="ml-auto text-right">
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                ค่าธรรมเนียมส่วนคู่ค้า
                              </p>
                              <p className="text-sm font-bold text-[#18181B] dark:text-[#F4F4F5] tabular-nums">
                                {formatTHB(partnerFeeAmount)}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Quick Split Presets from Viewer Perspective */}
                      {actorRole !== 'ADMIN' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                            เลือกสัดส่วนด่วน:
                          </span>
                          {[
                            { label: 'ฉันออกทั้งหมด 100%', pct: 100 },
                            { label: 'แบ่งคนละครึ่ง 50% / 50%', pct: 50 },
                            { label: 'คู่ค้าออกทั้งหมด 0%', pct: 0 },
                          ].map((preset) => (
                            <button
                              key={preset.pct}
                              type="button"
                              onClick={() => handleQuickMePercent(preset.pct)}
                              className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                                mePercent === preset.pct
                                  ? 'border-[#991B1B] dark:border-red-500 bg-[#FEF2F2] dark:bg-red-950/40 text-[#991B1B] dark:text-red-300 font-semibold'
                                  : 'border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Exact Reconciled Final Totals */}
                    <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B] space-y-2 text-sm">
                      <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-300">
                        <span>ราคาบัญชีเกม</span>
                        <span className="tabular-nums font-medium">
                          {formatTHB(activeOrder.itemAmount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-300">
                        <span>ค่าธรรมเนียมส่วนผู้ซื้อ ({activeOrder.buyerFeePercent}%)</span>
                        <span className="tabular-nums font-medium">
                          + {formatTHB(activeOrder.buyerFeeAmount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-300">
                        <span>ค่าธรรมเนียมส่วนผู้ขาย ({activeOrder.sellerFeePercent}%)</span>
                        <span className="tabular-nums font-medium">
                          - {formatTHB(activeOrder.sellerFeeAmount)}
                        </span>
                      </div>
                      <div className="pt-2.5 border-t border-[#E4E4E7] dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex items-center justify-between sm:block">
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            ยอดที่ผู้ซื้อต้องชำระทั้งหมด
                          </p>
                          <p className="text-base font-bold text-[#991B1B] dark:text-red-400 tabular-nums">
                            {formatTHB(activeOrder.totalPaid)}
                          </p>
                        </div>
                        <div className="flex items-center justify-between sm:block sm:text-right">
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            ยอดสุทธิที่ผู้ขายจะได้รับ
                          </p>
                          <p className="text-base font-bold text-[#18181B] dark:text-[#F4F4F5] tabular-nums">
                            {formatTHB(activeOrder.sellerPayout)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Mutual Agreement Actions */}
                    <div className="space-y-2.5">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        แก้สัดส่วนหลังล็อก ต้องยืนยันใหม่ทั้งสองฝ่าย
                      </p>

                      {actorRole !== 'ADMIN' ? (
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={meAccepted}
                            onClick={() => onAcceptDealTerms(activeOrder.id, viewerSide)}
                            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                              meAccepted
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-default'
                                : 'bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 text-white cursor-pointer'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              {meAccepted
                                ? 'คุณยืนยันข้อตกลงสัดส่วนนี้แล้ว'
                                : 'ยืนยันข้อตกลงสัดส่วนนี้'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onRejectDealTerms(activeOrder.id, viewerSide)}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-[#18181B] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>ปฏิเสธ / ขอปรับสัดส่วนใหม่</span>
                          </button>

                          {!partnerAccepted && (
                            <button hidden={!DEMO_MODE}
                              type="button"
                              onClick={() =>
                                onChangeActorRole(viewerSide === 'BUYER' ? 'SELLER' : 'BUYER')
                              }
                              className="ml-auto text-xs font-semibold text-[#991B1B] dark:text-red-400 underline underline-offset-4 cursor-pointer"
                            >
                              สลับเป็น{viewerSide === 'BUYER' ? 'ผู้ขาย' : 'ผู้ซื้อ'}เพื่อทดสอบกดยืนยันอีกฝั่ง
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                          <span>สลับเป็นผู้ซื้อหรือผู้ขายเพื่อยืนยัน</span>
                          <div className="flex items-center gap-2">
                            <button hidden={!DEMO_MODE}
                              type="button"
                              onClick={() => onChangeActorRole('BUYER')}
                              className="px-3 py-1.5 rounded-lg bg-[#991B1B] text-white font-semibold cursor-pointer"
                            >
                              สลับเป็นผู้ซื้อ
                            </button>
                            <button hidden={!DEMO_MODE}
                              type="button"
                              onClick={() => onChangeActorRole('SELLER')}
                              className="px-3 py-1.5 rounded-lg border border-[#E4E4E7] dark:border-zinc-700 font-semibold cursor-pointer"
                            >
                              สลับเป็นผู้ขาย
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Payment CTA (Gated on Deal Lock) */}
                  {actorRole === 'BUYER' ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        disabled={!isDealLocked}
                        onClick={() => onPayIntoEscrow(activeOrder.id)}
                        className={`inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold transition-colors ${
                          isDealLocked
                            ? 'bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 text-white cursor-pointer'
                            : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 cursor-not-allowed'
                        }`}
                      >
                        <Lock className="w-4 h-4" />
                        <span>
                          ชำระเงิน {formatTHB(activeOrder.totalPaid)}
                        </span>
                      </button>
                      {!isDealLocked && (
                        <p className="text-xs text-amber-700 dark:text-amber-300">
                          ปุ่มชำระเงินเปิดเมื่อทั้งสองฝ่ายยืนยัน
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#FAFAFA] dark:bg-[#0F0F12] border border-[#E4E4E7] dark:border-zinc-800">
                      <span className="text-sm text-zinc-600 dark:text-zinc-300">
                        {isDealLocked
                          ? 'ล็อกแล้ว รอผู้ซื้อชำระเงิน'
                          : 'รอทั้งสองฝ่ายยืนยัน'}
                      </span>
                      <button hidden={!DEMO_MODE}
                        type="button"
                        onClick={() => onChangeActorRole('BUYER')}
                        className="px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer"
                      >
                        สลับเป็นผู้ซื้อเพื่อทดสอบชำระเงิน
                      </button>
                    </div>
                  )}
                </div>
              )}

              {activeOrder.escrowStatus === 'HELD_IN_ESCROW' && (
                <div className="pt-4 border-t border-[#E4E4E7] dark:border-zinc-800 space-y-5">
                  <div className="p-4 rounded-xl border border-red-200 dark:border-red-900 bg-[#FEF2F2] dark:bg-red-950/30 flex items-start gap-3">
                    <Lock className="w-5 h-5 text-[#991B1B] dark:text-red-400 shrink-0 mt-0.5" />
                    <div className="text-sm space-y-1">
                      <p className="font-semibold text-[#991B1B] dark:text-red-200">
                        พักเงิน {formatTHB(activeOrder.totalPaid)} ในระบบกลางเรียบร้อยแล้ว
                      </p>
                      <p className="text-zinc-700 dark:text-zinc-300">
                        ผู้ขายส่งมอบบัญชีได้แล้ว และได้รับเงินเมื่อคุณตรวจรับ
                      </p>
                    </div>
                  </div>

                  {actorRole === 'SELLER' ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        onDeliverCredentials(activeOrder.id, {
                          accountIdentifier: accountIdentifier.trim(),
                          temporaryPassword: temporaryPassword.trim(),
                          linkedEmailInfo: linkedEmailInfo.trim(),
                          recoveryNotes: recoveryNotes.trim(),
                        });
                      }}
                      className="space-y-4"
                    >
                      <h3 className="text-base font-bold text-[#18181B] dark:text-[#F4F4F5] flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-[#991B1B] dark:text-red-400" />
                        ส่งมอบข้อมูลบัญชีเกมให้ผู้ซื้อ
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                            ชื่อผู้ใช้ / ไอดีเกม
                          </label>
                          <input
                            type="text"
                            required
                            value={accountIdentifier}
                            onChange={(e) => setAccountIdentifier(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm font-mono-code rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5]"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                            รหัสผ่านชั่วคราว
                          </label>
                          <input
                            type="text"
                            required
                            value={temporaryPassword}
                            onChange={(e) => setTemporaryPassword(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm font-mono-code rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5]"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          ข้อมูลอีเมลที่ผูกกับบัญชี
                        </label>
                        <input
                          type="text"
                          required
                          value={linkedEmailInfo}
                          onChange={(e) => setLinkedEmailInfo(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          คำแนะนำการเปลี่ยนอีเมล รหัสผ่าน และ 2FA
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={recoveryNotes}
                          onChange={(e) => setRecoveryNotes(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5]"
                        />
                      </div>

                      <button
                        type="submit"
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                      >
                        <span>ส่งมอบข้อมูลบัญชีและเริ่มนับเวลา 24 ชม.</span>
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#FAFAFA] dark:bg-[#0F0F12] border border-[#E4E4E7] dark:border-zinc-800">
                      <span className="text-sm text-zinc-600 dark:text-zinc-300">
                        รอผู้ขายส่งมอบบัญชี
                      </span>
                      <button hidden={!DEMO_MODE}
                        type="button"
                        onClick={() => onChangeActorRole('SELLER')}
                        className="px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer"
                      >
                        สลับเป็นผู้ขายเพื่อส่งมอบรหัส
                      </button>
                    </div>
                  )}
                </div>
              )}

              {activeOrder.escrowStatus === 'DELIVERED_VERIFYING' && (
                <div className="pt-4 border-t border-[#E4E4E7] dark:border-zinc-800 space-y-6">
                  {/* Prominent Countdown Timer */}
                  <div className="p-5 rounded-xl border border-red-200 dark:border-red-900/70 bg-[#FEF2F2] dark:bg-red-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <Clock className="w-5 h-5 text-[#991B1B] dark:text-red-400 shrink-0 mt-1" />
                      <div>
                        <p className="text-xs font-semibold text-[#991B1B] dark:text-red-300">
                          เวลาตรวจสอบบัญชีที่เหลือ (กำหนด 24 ชั่วโมง)
                        </p>
                        <p className="text-3xl font-bold font-mono-code tabular-nums text-[#18181B] dark:text-[#F4F4F5] mt-0.5">
                          {countdown.formatted}
                        </p>
                      </div>
                    </div>

                    <button hidden={!DEMO_MODE}
                      type="button"
                      onClick={() => onTriggerAutoRelease(activeOrder.id)}
                      className="px-4 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-[#18181B] text-[#991B1B] dark:text-red-300 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      จำลองเวลาครบ 24 ชม. (ปล่อยเงินอัตโนมัติ)
                    </button>
                  </div>

                  {/* Credential Box */}
                  {activeOrder.deliveredCredentials && (
                    <div className="p-5 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0F0F12] space-y-4">
                      <h3 className="text-sm font-bold text-[#18181B] dark:text-[#F4F4F5] flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-[#991B1B] dark:text-red-400" />
                        ข้อมูลบัญชีที่ผู้ขายส่งมอบ
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                        <div className="p-3.5 rounded-lg bg-white dark:bg-[#18181B] border border-[#E4E4E7] dark:border-zinc-800 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">ชื่อผู้ใช้ / ไอดี</p>
                            <p className="font-mono-code font-semibold text-[#18181B] dark:text-[#F4F4F5] truncate">
                              {activeOrder.deliveredCredentials.accountIdentifier}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                'id',
                                activeOrder.deliveredCredentials!.accountIdentifier
                              )
                            }
                            aria-label="คัดลอกชื่อผู้ใช้"
                            className="p-2 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                          >
                            {copiedField === 'id' ? (
                              <Check className="w-4 h-4 text-[#991B1B] dark:text-red-400" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        </div>

                        <div className="p-3.5 rounded-lg bg-white dark:bg-[#18181B] border border-[#E4E4E7] dark:border-zinc-800 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">รหัสผ่านชั่วคราว</p>
                            <p className="font-mono-code font-semibold text-[#18181B] dark:text-[#F4F4F5] truncate">
                              {showPw ? activeOrder.deliveredCredentials.temporaryPassword : '••••••••••'}
                            </p>
                          </div>
                          <button type="button" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} className="p-2 rounded-lg border border-[#E4E4E7] dark:border-zinc-700 text-xs font-semibold cursor-pointer">{showPw ? 'ซ่อน' : 'แสดง'}</button>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                'pw',
                                activeOrder.deliveredCredentials!.temporaryPassword
                              )
                            }
                            aria-label="คัดลอกรหัสผ่าน"
                            className="p-2 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                          >
                            {copiedField === 'pw' ? (
                              <Check className="w-4 h-4 text-[#991B1B] dark:text-red-400" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="text-xs space-y-1 text-zinc-600 dark:text-zinc-300 leading-relaxed">
                        <p>
                          <span className="font-semibold text-[#18181B] dark:text-zinc-100">
                            อีเมลที่ผูก:
                          </span>{' '}
                          {activeOrder.deliveredCredentials.linkedEmailInfo}
                        </p>
                        <p>
                          <span className="font-semibold text-[#18181B] dark:text-zinc-100">
                            คำแนะนำ:
                          </span>{' '}
                          {activeOrder.deliveredCredentials.recoveryNotes}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Buyer Verification Checklist & Primary Action */}
                  {actorRole === 'BUYER' ? (
                    <div className="space-y-4">
                      <h3 className="text-sm font-bold text-[#18181B] dark:text-[#F4F4F5]">
                        ยืนยันความปลอดภัยก่อนปล่อยเงิน (ติ๊กให้ครบทั้ง 3 ข้อ)
                      </h3>

                      <div className="space-y-2">
                        {(
                          [
                            {
                              key: 'emailChanged',
                              label: 'เปลี่ยนอีเมลหลักของบัญชีเป็นอีเมลของฉันแล้ว',
                            },
                            {
                              key: 'passwordChanged',
                              label: 'เปลี่ยนรหัสผ่านใหม่เป็นรหัสผ่านส่วนตัวแล้ว',
                            },
                            {
                              key: 'twoFactorEnabled',
                              label: 'เปิดใช้งาน 2FA และลบอุปกรณ์เดิมออกทั้งหมดแล้ว',
                            },
                          ] as const
                        ).map((item) => {
                          const checked = activeOrder.buyerChecklist[item.key];
                          return (
                            <label
                              key={item.key}
                              className="flex items-center gap-3 p-3.5 rounded-lg border border-[#E4E4E7] dark:border-zinc-800 hover:bg-[#FAFAFA] dark:hover:bg-zinc-900 cursor-pointer text-sm"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  onUpdateChecklist(activeOrder.id, {
                                    ...activeOrder.buyerChecklist,
                                    [item.key]: e.target.checked,
                                  })
                                }
                                className="w-4 h-4 accent-[#991B1B] rounded cursor-pointer"
                              />
                              <span className="text-[#18181B] dark:text-zinc-200">{item.label}</span>
                            </label>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        disabled={!allChecklistDone}
                        onClick={() => onConfirmAndRelease(activeOrder.id)}
                        className={`inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold transition-colors ${
                          allChecklistDone
                            ? 'bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 text-white cursor-pointer'
                            : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 cursor-not-allowed'
                        }`}
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>
                          ยืนยันรับบัญชี ({formatTHB(activeOrder.sellerPayout)})
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#FAFAFA] dark:bg-[#0F0F12] border border-[#E4E4E7] dark:border-zinc-800">
                      <span className="text-sm text-zinc-600 dark:text-zinc-300">
                        กำลังรอผู้ซื้อตรวจสอบบัญชีและกดยืนยันปล่อยเงิน
                      </span>
                      <button hidden={!DEMO_MODE}
                        type="button"
                        onClick={() => onChangeActorRole('BUYER')}
                        className="px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer"
                      >
                        สลับเป็นผู้ซื้อเพื่อตรวจรับ
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Open Dispute Action */}
              {disputeEligible && actorRole !== 'ADMIN' && (
                <div className="pt-4 border-t border-[#E4E4E7] dark:border-zinc-800">
                  {!showDisputeForm ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        เข้าบัญชีไม่ได้หรือข้อมูลไม่ตรง?
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowDisputeForm(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-300 dark:border-red-800 text-[#991B1B] dark:text-red-400 hover:bg-[#FEF2F2] dark:hover:bg-red-950/40 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ShieldAlert className="w-4 h-4" />
                        <span>แจ้งปัญหา / เปิดข้อพิพาท</span>
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        onOpenDispute(
                          activeOrder.id,
                          disputeReason.trim(),
                          disputeEvidence.trim(),
                          actorRole
                        );
                        setShowDisputeForm(false);
                      }}
                      className="p-5 rounded-xl border border-red-200 dark:border-red-800 bg-[#FEF2F2] dark:bg-red-950/25 space-y-3"
                    >
                      <h4 className="text-sm font-bold text-[#991B1B] dark:text-red-300">
                        เปิดข้อพิพาทและอายัดยอดเงินชั่วคราว
                      </h4>
                      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="สาเหตุ">
                        {(actorRole === 'SELLER' ? ['ผู้ซื้อไม่ยืนยันทั้งที่ใช้ได้ปกติ', 'ผู้ซื้อเปลี่ยนข้อมูลแล้วอ้างว่าเข้าไม่ได้', 'อื่นๆ'] : ['เข้าสู่ระบบไม่ได้', 'สกิน/ตัวละครไม่ตรงประกาศ', 'เจ้าของเดิมดึงบัญชีคืน', 'ผู้ขายส่งข้อมูลไม่ครบ', 'อื่นๆ']).map((r) => (
                          <button key={r} type="button" role="radio" aria-checked={disputeReason === r} onClick={() => setDisputeReason(r)} className={'px-3 py-2 rounded-full border text-sm font-semibold cursor-pointer ' + (disputeReason === r ? 'bg-[#991B1B] text-white border-[#991B1B]' : 'border-zinc-300 dark:border-zinc-600')}>{r}</button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        required
                        value={disputeEvidence}
                        onChange={(e) => setDisputeEvidence(e.target.value)}
                        placeholder="เล่าสิ่งที่เกิดขึ้น และหลักฐานที่จะแนบ (อย่างน้อย 15 ตัวอักษร)"
                        className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-[#18181B] dark:text-[#F4F4F5]"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowDisputeForm(false)}
                          className="px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-white/60 cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                        <button
                          type="submit" disabled={!disputeReason || disputeEvidence.trim().length < 15}
                          className="px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer"
                        >
                          ยืนยันเปิดข้อพิพาท
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* STATE: DISPUTED */}
              {activeOrder.escrowStatus === 'DISPUTED' && (
                <div className="pt-4 border-t border-[#E4E4E7] dark:border-zinc-800 space-y-4">
                  <div className="p-4 rounded-xl border border-red-300 dark:border-red-800 bg-[#FEF2F2] dark:bg-red-950/30 space-y-2">
                    <div className="flex items-center gap-2 text-[#991B1B] dark:text-red-300 font-bold text-sm">
                      <AlertTriangle className="w-4 h-4" />
                      <span>
                        อยู่ระหว่างพิจารณาข้อพิพาท (
                        {activeDispute ? getDisputeStatusLabel(activeDispute.status) : 'เปิดคำร้อง'})
                      </span>
                    </div>
                    {activeDispute && (
                      <div className="text-sm text-zinc-700 dark:text-zinc-200 space-y-1">
                        <p>
                          <span className="font-semibold">สาเหตุ:</span> {activeDispute.reason}
                        </p>
                        <p>
                          <span className="font-semibold">หลักฐาน:</span> {activeDispute.evidenceNotes}
                        </p>
                      </div>
                    )}
                  </div>

                  {actorRole === 'ADMIN' ? (
                    <div className="p-5 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0F0F12] space-y-3">
                      <h4 className="text-sm font-bold text-[#18181B] dark:text-[#F4F4F5]">
                        คำตัดสินของผู้ดูแลระบบกลาง
                      </h4>
                      <input
                        type="text"
                        value={adminResolutionNote}
                        onChange={(e) => setAdminResolutionNote(e.target.value)}
                        placeholder="บันทึกเหตุผลประกอบคำตัดสิน..."
                        className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-[#18181B] dark:text-[#F4F4F5]"
                      />
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            onResolveDispute(
                              activeOrder.id,
                              'REFUND_BUYER',
                              adminResolutionNote
                            )
                          }
                          className="px-4 py-2.5 rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-[#18181B] hover:bg-zinc-100 text-[#18181B] dark:text-zinc-100 text-xs font-semibold cursor-pointer"
                        >
                          ตัดสินคืนเงินผู้ซื้อ ({formatTHB(activeOrder.totalPaid)})
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onResolveDispute(
                              activeOrder.id,
                              'PAYOUT_SELLER',
                              adminResolutionNote
                            )
                          }
                          className="px-4 py-2.5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer"
                        >
                          ตัดสินปล่อยเงินให้ผู้ขาย ({formatTHB(activeOrder.sellerPayout)})
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#FAFAFA] dark:bg-[#0F0F12] border border-[#E4E4E7] dark:border-zinc-800">
                      <span className="text-sm text-zinc-600 dark:text-zinc-300">
                        สลับเป็นผู้ดูแลระบบกลางเพื่อทดสอบการตัดสินข้อพิพาท
                      </span>
                      <button hidden={!DEMO_MODE}
                        type="button"
                        onClick={() => onChangeActorRole('ADMIN')}
                        className="px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold cursor-pointer"
                      >
                        สลับเป็นผู้ดูแลระบบกลาง
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Terminal States Summary */}
              {(activeOrder.escrowStatus === 'COMPLETED' ||
                activeOrder.escrowStatus === 'AUTO_RELEASED' ||
                activeOrder.escrowStatus === 'REFUNDED') && (
                <div className="pt-4 border-t border-[#E4E4E7] dark:border-zinc-800 flex items-start gap-3 text-sm text-zinc-700 dark:text-zinc-300">
                  <ShieldCheck className="w-5 h-5 text-[#991B1B] dark:text-red-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                      {statusMeta.label}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      {statusMeta.description}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Per-Order Chat & Evidence Thread */}
            <div className="p-6 rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#991B1B] dark:text-red-400" />
                  <h3 className="text-base font-bold text-[#18181B] dark:text-[#F4F4F5]">
                    แชตและแนบหลักฐานในคำสั่งซื้อ
                  </h3>
                </div>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  เก็บหลักฐานทั้งหมดในห้องนี้ ไม่ต้องคุยผ่านช่องทางอื่น
                </span>
              </div>

              {/* Message Feed */}
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {activeOrder.messages.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 py-4 text-center bg-[#FAFAFA] dark:bg-[#0F0F12] rounded-xl border border-[#E4E4E7] dark:border-zinc-800">
                    ยังไม่มีข้อความ
                  </p>
                ) : (
                  activeOrder.messages.map((msg) => {
                    const isSelf = msg.senderRole === actorRole;
                    return (
                      <div
                        key={msg.id}
                        className={`p-3.5 rounded-xl border text-sm space-y-2 ${
                          isSelf
                            ? 'bg-white dark:bg-zinc-900 border-[#E4E4E7] dark:border-zinc-700 border-l-[3px] border-l-[#991B1B] ml-0 sm:ml-10'
                            : 'bg-[#F5F5F4] dark:bg-[#0F0F12] border-[#E4E4E7] dark:border-zinc-800 border-l-[3px] border-l-zinc-400 mr-0 sm:mr-10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="px-2 py-0.5 rounded-full bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-semibold">
                            {getActorRoleThaiLabel(msg.senderRole)}
                          </span>
                          <span className="text-zinc-400 tabular-nums">
                            {formatThaiDateTime(msg.createdAt)}
                          </span>
                        </div>
                        {msg.text && (
                          <p className="text-[#18181B] dark:text-zinc-200 leading-relaxed whitespace-pre-wrap">
                            {msg.text}
                          </p>
                        )}
                        {msg.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {msg.attachments.map((src, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setLightboxImage(src)}
                                className="relative w-24 h-16 rounded-lg overflow-hidden border border-[#E4E4E7] dark:border-zinc-700 hover:opacity-90 cursor-pointer"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={src}
                                  alt={`หลักฐานที่ ${idx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Pending Attachments Preview */}
              {chatAttachments.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E4E4E7] dark:border-zinc-800">
                  {chatAttachments.map((src, idx) => (
                    <div
                      key={idx}
                      className="relative w-20 h-14 rounded-lg overflow-hidden border border-[#E4E4E7] dark:border-zinc-700"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`แนบหลักฐาน ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setChatAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="ลบภาพที่แนบ"
                        className="absolute top-1 right-1 p-0.5 rounded bg-black/75 text-white hover:bg-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Chat Input Bar */}
              <form onSubmit={handleChatSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  ref={chatFileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => void handleAttachEvidence(e.target.files)}
                  className="sr-only"
                />
                <button
                  type="button"
                  disabled={isCompressingAttachment || chatAttachments.length >= 4}
                  onClick={() => chatFileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#991B1B]/50 hover:text-[#991B1B] dark:hover:text-red-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>{isCompressingAttachment ? 'กำลังบีบอัด...' : 'แนบหลักฐาน'}</span>
                </button>

                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="พิมพ์ข้อความ"
                  className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
                />

                <button
                  type="submit"
                  disabled={!chatText.trim() && chatAttachments.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 disabled:bg-zinc-200 disabled:text-zinc-400 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>ส่งข้อความ</span>
                </button>
              </form>
            </div>

            {/* Collapsible History, Balances & Ledger Details */}
            <div className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowDetailsDrawer((prev) => !prev)}
                className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAFAFA] dark:hover:bg-zinc-900/60 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    ยอดเงินคู่สัญญา ประวัติการส่งมอบ และรายการเดินบัญชี
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                    พักเงินผู้ขาย {formatTHBCompact(activeSeller?.heldBalance ?? 0)} · พร้อมถอน{' '}
                    {formatTHBCompact(activeSeller?.availableBalance ?? 0)} · บันทึก{' '}
                    {activeOrder.handoverLog.length} เหตุการณ์
                  </p>
                </div>
                {showDetailsDrawer ? (
                  <ChevronUp className="w-5 h-5 text-zinc-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-zinc-400 shrink-0" />
                )}
              </button>

              {showDetailsDrawer && (
                <div className="px-6 pb-6 pt-2 border-t border-[#E4E4E7] dark:border-zinc-800 space-y-6">
                  {/* Balances Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    <div className="p-3.5 rounded-lg bg-[#FAFAFA] dark:bg-[#0F0F12] border border-[#E4E4E7] dark:border-zinc-800">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">ยอดเงินผู้ซื้อ</p>
                      <p className="text-base font-bold text-[#18181B] dark:text-[#F4F4F5] tabular-nums mt-0.5">
                        {formatTHB(activeBuyer?.availableBalance ?? 0)}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#FAFAFA] dark:bg-[#0F0F12] border border-[#E4E4E7] dark:border-zinc-800">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">ยอดพักในระบบผู้ขาย</p>
                      <p className="text-base font-bold text-[#991B1B] dark:text-red-400 tabular-nums mt-0.5">
                        {formatTHB(activeSeller?.heldBalance ?? 0)}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#FAFAFA] dark:bg-[#0F0F12] border border-[#E4E4E7] dark:border-zinc-800">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">ยอดพร้อมถอนผู้ขาย</p>
                      <p className="text-base font-bold text-[#18181B] dark:text-[#F4F4F5] tabular-nums mt-0.5">
                        {formatTHB(activeSeller?.availableBalance ?? 0)}
                      </p>
                    </div>
                  </div>

                  {/* Handover Audit Log */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      ประวัติขั้นตอนในห้องคำสั่งซื้อ
                    </h4>
                    <div className="divide-y divide-[#E4E4E7] dark:divide-zinc-800">
                      {activeOrder.handoverLog.map((log) => (
                        <div
                          key={log.id}
                          className="py-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs"
                        >
                          <div className="space-y-0.5">
                            <p className="font-semibold text-[#18181B] dark:text-zinc-100">
                              {log.action}
                            </p>
                            <p className="text-zinc-600 dark:text-zinc-400">{log.note}</p>
                          </div>
                          <div className="text-zinc-500 dark:text-zinc-400 shrink-0 tabular-nums sm:text-right">
                            <p>{formatThaiDateTime(log.timestamp)}</p>
                            <p>โดย {getActorRoleThaiLabel(log.actorRole)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Escrow Transactions Ledger */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      รายการเดินบัญชีของคำสั่งซื้อ
                    </h4>
                    {activeTransactions.length === 0 ? (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        ยังไม่มีรายการเดินบัญชีเกิดขึ้น
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead>
                            <tr className="border-b border-[#E4E4E7] dark:border-zinc-800 text-zinc-500 dark:text-zinc-400">
                              <th className="py-2 pr-3 font-medium">รหัส</th>
                              <th className="py-2 pr-3 font-medium">รายการ</th>
                              <th className="py-2 pr-3 font-medium">เวลา</th>
                              <th className="py-2 text-right font-medium">จำนวนเงิน</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E4E4E7] dark:divide-zinc-800">
                            {activeTransactions.map((txn) => {
                              const tMeta = getTransactionTypeMeta(txn.type);
                              return (
                                <tr key={txn.id}>
                                  <td className="py-2.5 pr-3 font-mono-code text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                                    {txn.id}
                                  </td>
                                  <td className={`py-2.5 pr-3 font-semibold ${tMeta.toneClass}`}>
                                    {tMeta.label}
                                  </td>
                                  <td className="py-2.5 pr-3 text-zinc-500 dark:text-zinc-400 whitespace-nowrap tabular-nums">
                                    {formatThaiDateTime(txn.createdAt)}
                                  </td>
                                  <td className="py-2.5 text-right font-semibold tabular-nums whitespace-nowrap text-[#18181B] dark:text-zinc-100">
                                    {tMeta.sign !== '·' ? `${tMeta.sign} ` : ''}
                                    {formatTHB(txn.amount)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Fullscreen Evidence Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxImage(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="ปิดภาพขยาย"
            className="absolute top-4 right-4 p-2 rounded-lg bg-black/60 text-white hover:bg-[#991B1B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxImage}
            alt="ภาพหลักฐานขยาย"
            className="max-w-full max-h-[85vh] rounded-xl object-contain"
          />
        </div>
      )}

      {/* Edit Listing Modal */}
      {editingListing && (
        <EditListingModal
          listing={editingListing}
          sellerCompletedDeals={usersById[currentUserId]?.completedSellerTradesCount ?? 0}
          onSave={(listingId, updates) => {
            onUpdateListing(listingId, updates);
            setEditingListing(null);
          }}
          onClose={() => setEditingListing(null)}
        />
      )}

      {/* Delete Listing Confirmation Dialog */}
      {deletingListing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-listing-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeletingListing(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-6 space-y-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-[#FEF2F2] dark:bg-red-950/40 text-[#991B1B] dark:text-red-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3
                  id="delete-listing-title"
                  className="text-base font-bold text-[#18181B] dark:text-[#F4F4F5]"
                >
                  ยืนยันการลบประกาศขาย
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  ลบประกาศนี้ใช่ไหม? กู้คืนไม่ได้
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0F0F12] space-y-1">
              <p className="text-xs font-semibold text-[#991B1B] dark:text-red-400">
                {deletingListing.gameTitle}
              </p>
              <p className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5] line-clamp-2">
                {deletingListing.title}
              </p>
              <p className="text-sm font-bold text-[#18181B] dark:text-zinc-200 tabular-nums">
                {formatTHB(deletingListing.price)}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingListing(null)}
                className="px-4 py-2.5 rounded-lg border border-[#E4E4E7] dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteListing(deletingListing.id);
                  setDeletingListing(null);
                }}
                className="px-4 py-2.5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                ยืนยันลบประกาศ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
