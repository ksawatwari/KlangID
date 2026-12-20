'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, X } from 'lucide-react';
import type {
  BuyerVerificationChecklist,
  DeliveredCredentials,
  DemoActorRole,
  Dispute,
  Listing,
  Order,
  OrderMessage,
  Transaction,
  User,
} from '@/types/schema';
import {
  CURRENT_USER_ID,
  INITIAL_DISPUTES,
  INITIAL_LISTINGS,
  INITIAL_ORDERS,
  INITIAL_TRANSACTIONS,
  INITIAL_USERS,
} from '@/data/mock-data';
import {
  calculateFeeSplitBreakdown,
  DEMO_MODE,
  calculatePlatformFee,
  PAYMENT_WINDOW_MINUTES,
  DELIVERY_WINDOW_HOURS,
  canOpenDispute,
  formatTHB,
  getActiveOrderForListing,
  isOrderActiveInProgress,
  INSPECTION_WINDOW_HOURS,
  MIN_LISTING_PRICE_THB,
} from '@/lib/escrow';
import type { DeadlineAction } from './OrderDeadlineBar';
import Navbar, { type AppTab } from './Navbar';
import MarketplaceView from './MarketplaceView';
import CreateListingView from './CreateListingView';
import OrderRoomView, { type OrderRoomTab } from './OrderRoomView';
import type { UpdateListingPayload } from './EditListingModal';
import PolicyView from './PolicyView';

import ChatView, { type ChatThread } from './ChatView';
import BottomNav from './BottomNav';
import CheckoutSheet from './CheckoutSheet';
import WalletView from './WalletView';
import FaqView from './FaqView';
import AdminView from './AdminView';
import { WithdrawSheet } from './Sheets';

export default function EscrowMarketplaceApp() {
  const [activeTab, setActiveTab] = useState<AppTab>('marketplace');
  const [isDark, setIsDark] = useState(false);

  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [listings, setListings] = useState<Listing[]>(INITIAL_LISTINGS);
  const [orders, setOrders] = useState<Order[]>(() =>
    INITIAL_ORDERS.map((o) => ({
      ...o,
      paymentDeadline: new Date(Date.now() + PAYMENT_WINDOW_MINUTES * 60000).toISOString(),
      deliveryDeadline: new Date(Date.now() + DELIVERY_WINDOW_HOURS * 3600000).toISOString(),
    }))
  );
  const [disputes, setDisputes] = useState<Dispute[]>(INITIAL_DISPUTES);
  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_TRANSACTIONS);

  const [activeOrderTab, setActiveOrderTab] = useState<OrderRoomTab>('buying');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(INITIAL_ORDERS[0].id);
  const [demoRole, setActorRole] = useState<DemoActorRole>('BUYER');
  const actorRole: DemoActorRole = DEMO_MODE
    ? demoRole
    : activeOrderTab === 'buying' ? 'BUYER' : 'SELLER';
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('theme'); } catch {}
    const dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    setIsDark(dark);
    document.documentElement.classList.toggle('dark', dark);
  }, []);

  const handleToggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('theme', next ? 'dark' : 'light'); } catch {}
  };

  const usersById = useMemo(
    () =>
      users.reduce<Record<string, User>>((acc, u) => {
        acc[u.id] = u;
        return acc;
      }, {}),
    [users]
  );

  const listingsById = useMemo(
    () =>
      listings.reduce<Record<string, Listing>>((acc, l) => {
        acc[l.id] = l;
        return acc;
      }, {}),
    [listings]
  );

  const activeOrderCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          (o.buyerId === CURRENT_USER_ID || o.sellerId === CURRENT_USER_ID) &&
          (o.escrowStatus === 'PENDING_PAYMENT' ||
            o.escrowStatus === 'HELD_IN_ESCROW' ||
            o.escrowStatus === 'DELIVERED_VERIFYING' ||
            o.escrowStatus === 'DISPUTED')
      ).length,
    [orders]
  );

  const handleCreateListing = (input: {
    gameTitle: string;
    title: string;
    description: string;
    price: number;
    previewImages: string[];
    handoverNotes: string;
    accountHighlights: string[];
  }) => {
    const nowIso = new Date().toISOString();
    const newListing: Listing = {
      id: `lst_${Date.now().toString().slice(-5)}`,
      gameTitle: input.gameTitle,
      title: input.title,
      description: input.description,
      price: input.price,
      status: 'ACTIVE',
      sellerId: CURRENT_USER_ID,
      previewImages: input.previewImages,
      handoverNotes: input.handoverNotes,
      accountHighlights: input.accountHighlights,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setListings((prev) => [newListing, ...prev]);
    setActiveTab('marketplace');
    notify('เผยแพร่ประกาศแล้ว');
  };

  const handleUpdateListing = (listingId: string, updates: UpdateListingPayload) => {
    const target = listings.find((l) => l.id === listingId);
    if (!target || target.sellerId !== CURRENT_USER_ID || target.status === 'SOLD' || target.status === 'REMOVED') {
      notify('ประกาศนี้ปิดแล้ว ไม่สามารถแก้ไขได้');
      return;
    }

    const blockingOrder = getActiveOrderForListing(listingId, orders);
    if (blockingOrder) {
      notify(
        `ไม่สามารถแก้ไขประกาศได้ เนื่องจากมีคำสั่งซื้อ ${blockingOrder.id} กำลังดำเนินการอยู่ในระบบกลาง`
      );
      return;
    }

    if (
      updates.price < MIN_LISTING_PRICE_THB ||
      updates.previewImages.length === 0 ||
      updates.previewImages.length > 20
    ) {
      notify('ข้อมูลไม่ครบถ้วน กรุณาตรวจสอบราคาขั้นต่ำและรูปภาพอย่างน้อย 1 รูป');
      return;
    }

    const nowIso = new Date().toISOString();
    setListings((prev) =>
      prev.map((l) =>
        l.id === listingId
          ? {
              ...l,
              gameTitle: updates.gameTitle,
              title: updates.title,
              description: updates.description,
              price: updates.price,
              previewImages: updates.previewImages,
              handoverNotes: updates.handoverNotes,
              accountHighlights: updates.accountHighlights,
              updatedAt: nowIso,
            }
          : l
      )
    );
    notify('บันทึกแล้ว');
  };

  const handleDeleteListing = (listingId: string) => {
    const target = listings.find((l) => l.id === listingId);
    if (!target || target.sellerId !== CURRENT_USER_ID) return;

    const blockingOrder = getActiveOrderForListing(listingId, orders);
    if (blockingOrder) {
      notify(
        `ไม่สามารถลบประกาศได้ เนื่องจากมีคำสั่งซื้อ ${blockingOrder.id} กำลังดำเนินการอยู่ในระบบกลาง`
      );
      return;
    }

    // ถ้าเคยมีคำสั่งซื้อ ให้ซ่อนแทนการลบ เพื่อรักษาประวัติ
    setListings((prev) =>
      orders.some((o) => o.listingId === listingId)
        ? prev.map((l) => (l.id === listingId ? { ...l, status: 'REMOVED' } : l))
        : prev.filter((l) => l.id !== listingId)
    );
    notify('ลบประกาศแล้ว');
  };

  const handleCreateOrderFromListing = (listing: Listing) => {
    if (listing.status !== 'ACTIVE' || listing.sellerId === CURRENT_USER_ID) {
      notify('รายการนี้ไม่พร้อมสั่งซื้อในขณะนี้');
      return;
    }

    const nowIso = new Date().toISOString();
    const seller = usersById[listing.sellerId];
    const feeInfo = calculatePlatformFee(
      listing.price,
      (seller?.completedSellerTradesCount ?? 0) +
        orders.filter(
          (o) => o.sellerId === listing.sellerId && o.isLaunchPromo && isOrderActiveInProgress(o.escrowStatus)
        ).length
    );
    const split = calculateFeeSplitBreakdown(listing.price, feeInfo.feeAmount, 50);
    const orderNum = String(orders.length + 105).padStart(4, '0');
    const newOrderId = `ORD-2026-${orderNum}`;

    const newOrder: Order = {
      id: newOrderId,
      listingId: listing.id,
      buyerId: CURRENT_USER_ID,
      sellerId: listing.sellerId,
      itemAmount: feeInfo.itemAmount,
      feeRate: feeInfo.feeRate,
      feeAmount: feeInfo.feeAmount,
      isLaunchPromo: feeInfo.isLaunchPromo,
      feeTierLabel: feeInfo.tierLabel,
      buyerFeePercent: split.buyerFeePercent,
      sellerFeePercent: split.sellerFeePercent,
      buyerFeeAmount: split.buyerFeeAmount,
      sellerFeeAmount: split.sellerFeeAmount,
      totalPaid: split.totalBuyerPayment,
      sellerPayout: split.netSellerPayout,
      dealAgreement: {
        status: 'NEGOTIATING',
        proposedBy: 'BUYER',
        buyerAccepted: false,
        sellerAccepted: false,
        updatedAt: nowIso,
      },
      escrowStatus: 'PENDING_PAYMENT',
      inspectionDeadline: null,
      paymentDeadline: new Date(Date.now() + PAYMENT_WINDOW_MINUTES * 60000).toISOString(),
      deliveredCredentials: null,
      buyerChecklist: {
        emailChanged: false,
        passwordChanged: false,
        twoFactorEnabled: false,
      },
      handoverLog: [
        {
          id: `log_${Date.now()}`,
          timestamp: nowIso,
          actorId: CURRENT_USER_ID,
          actorRole: 'BUYER',
          action: 'สร้างคำสั่งซื้อผ่านระบบกลาง',
          note: `เปิดคำสั่งซื้อ "${listing.title}" (${feeInfo.tierLabel}) เพื่อเจรจาสัดส่วนค่าธรรมเนียมและล็อกดีล`,
        },
      ],
      messages: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setOrders((prev) => [newOrder, ...prev]);
    setListings((prev) =>
      prev.map((l) =>
        l.id === listing.id ? { ...l, status: 'RESERVED', updatedAt: nowIso } : l
      )
    );
    setActiveOrderTab('buying');
    setSelectedOrderId(newOrderId);
    setActorRole('BUYER');
    setActiveTab('orders');
    notify(`สร้างออเดอร์ ${newOrderId} แล้ว ตกลงค่าธรรมเนียมได้เลย`);
  };

  const handleSimulateBuyerOrderForListing = (listing: Listing) => {
    if (listing.status !== 'ACTIVE') return;

    const nowIso = new Date().toISOString();
    const seller = usersById[listing.sellerId];
    const feeInfo = calculatePlatformFee(
      listing.price,
      (seller?.completedSellerTradesCount ?? 0) +
        orders.filter(
          (o) => o.sellerId === listing.sellerId && o.isLaunchPromo && isOrderActiveInProgress(o.escrowStatus)
        ).length
    );
    const split = calculateFeeSplitBreakdown(listing.price, feeInfo.feeAmount, 50);
    const orderNum = String(orders.length + 105).padStart(4, '0');
    const newOrderId = `ORD-2026-${orderNum}`;
    const simulatedBuyerId = 'seller_02';

    const newOrder: Order = {
      id: newOrderId,
      listingId: listing.id,
      buyerId: simulatedBuyerId,
      sellerId: CURRENT_USER_ID,
      itemAmount: feeInfo.itemAmount,
      feeRate: feeInfo.feeRate,
      feeAmount: feeInfo.feeAmount,
      isLaunchPromo: feeInfo.isLaunchPromo,
      feeTierLabel: feeInfo.tierLabel,
      buyerFeePercent: split.buyerFeePercent,
      sellerFeePercent: split.sellerFeePercent,
      buyerFeeAmount: split.buyerFeeAmount,
      sellerFeeAmount: split.sellerFeeAmount,
      totalPaid: split.totalBuyerPayment,
      sellerPayout: split.netSellerPayout,
      dealAgreement: {
        status: 'NEGOTIATING',
        proposedBy: 'BUYER',
        buyerAccepted: true,
        sellerAccepted: false,
        updatedAt: nowIso,
      },
      escrowStatus: 'PENDING_PAYMENT',
      inspectionDeadline: null,
      paymentDeadline: new Date(Date.now() + PAYMENT_WINDOW_MINUTES * 60000).toISOString(),
      deliveredCredentials: null,
      buyerChecklist: {
        emailChanged: false,
        passwordChanged: false,
        twoFactorEnabled: false,
      },
      handoverLog: [
        {
          id: `log_${Date.now()}_1`,
          timestamp: nowIso,
          actorId: simulatedBuyerId,
          actorRole: 'BUYER',
          action: 'เปิดคำสั่งซื้อและเสนอสัดส่วนค่าธรรมเนียม 50% / 50%',
          note: `ผู้ซื้อกดยืนยันข้อเสนอแบ่งค่าธรรมเนียม 50% / 50% แล้ว รอผู้ขายกดยืนยันหรือปรับสัดส่วน`,
        },
      ],
      messages: [
        {
          id: `msg_${Date.now()}`,
          orderId: newOrderId,
          senderId: simulatedBuyerId,
          senderRole: 'BUYER',
          text: 'สนใจรับบัญชีนี้ครับ เสนอแบ่งค่าธรรมเนียมคนละครึ่ง 50% / 50% ถ้าโอเคกดยืนยันล็อกดีลได้เลยครับ',
          attachments: [],
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setOrders((prev) => [newOrder, ...prev]);
    setListings((prev) =>
      prev.map((l) =>
        l.id === listing.id ? { ...l, status: 'RESERVED', updatedAt: nowIso } : l
      )
    );

    setActiveOrderTab('selling');
    setSelectedOrderId(newOrderId);
    setActorRole('SELLER');
    setActiveTab('orders');
    notify(`จำลองผู้ซื้อสั่งซื้อ ${newOrderId} แล้ว กดยืนยันหรือปรับสัดส่วนค่าธรรมเนียมในแท็บขายได้เลย`);
  };

  const handleProposeFeeSplit = (
    orderId: string,
    buyerFeePercent: number,
    proposerSide: 'BUYER' | 'SELLER'
  ) => {
    const nowIso = new Date().toISOString();
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.escrowStatus !== 'PENDING_PAYMENT') return;

    if (Math.min(100, Math.max(0, Math.round(buyerFeePercent))) === target.buyerFeePercent) return;

    const wasLocked = target.dealAgreement.status === 'LOCKED';
    const split = calculateFeeSplitBreakdown(
      target.itemAmount,
      target.feeAmount,
      buyerFeePercent
    );

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              buyerFeePercent: split.buyerFeePercent,
              sellerFeePercent: split.sellerFeePercent,
              buyerFeeAmount: split.buyerFeeAmount,
              sellerFeeAmount: split.sellerFeeAmount,
              totalPaid: split.totalBuyerPayment,
              sellerPayout: split.netSellerPayout,
              dealAgreement: {
                status: 'NEGOTIATING',
                proposedBy: proposerSide,
                buyerAccepted: false,
                sellerAccepted: false,
                updatedAt: nowIso,
              },
              updatedAt: nowIso,
              handoverLog: wasLocked
                ? [
                    ...o.handoverLog,
                    {
                      id: `log_${Date.now()}`,
                      timestamp: nowIso,
                      actorId: proposerSide === 'BUYER' ? o.buyerId : o.sellerId,
                      actorRole: proposerSide,
                      action: 'ปรับสัดส่วนค่าธรรมเนียมและปลดล็อกดีลชั่วคราว',
                      note: `ปรับสัดส่วนเป็น ผู้ซื้อ ${split.buyerFeePercent}% / ผู้ขาย ${split.sellerFeePercent}% ต้องยืนยันร่วมกันใหม่ทั้งสองฝ่าย`,
                    },
                  ]
                : o.handoverLog,
            }
          : o
      )
    );

    if (wasLocked) {
      notify('ปรับสัดส่วนแล้ว ต้องยืนยันใหม่ทั้งสองฝ่าย');
    }
  };

  const handleAcceptDealTerms = (orderId: string, side: 'BUYER' | 'SELLER') => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.escrowStatus !== 'PENDING_PAYMENT') return;

    const nowIso = new Date().toISOString();
    const nextBuyerAccepted =
      side === 'BUYER' ? true : target.dealAgreement.buyerAccepted;
    const nextSellerAccepted =
      side === 'SELLER' ? true : target.dealAgreement.sellerAccepted;
    const bothAccepted = nextBuyerAccepted && nextSellerAccepted;

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              dealAgreement: {
                ...o.dealAgreement,
                buyerAccepted: nextBuyerAccepted,
                sellerAccepted: nextSellerAccepted,
                status: bothAccepted ? 'LOCKED' : 'NEGOTIATING',
                updatedAt: nowIso,
              },
              updatedAt: nowIso,
              handoverLog: [
                ...o.handoverLog,
                {
                  id: `log_${Date.now()}`,
                  timestamp: nowIso,
                  actorId: side === 'BUYER' ? o.buyerId : o.sellerId,
                  actorRole: side,
                  action: bothAccepted
                    ? 'ยืนยันข้อตกลงครบทั้งสองฝ่าย · ล็อกดีลเรียบร้อย'
                    : `${side === 'BUYER' ? 'ผู้ซื้อ' : 'ผู้ขาย'}ยืนยันสัดส่วนค่าธรรมเนียมแล้ว`,
                  note: `สัดส่วนผู้ซื้อ ${o.buyerFeePercent}% (${formatTHB(o.buyerFeeAmount)}) / ผู้ขาย ${o.sellerFeePercent}% (${formatTHB(o.sellerFeeAmount)})`,
                },
              ],
            }
          : o
      )
    );

    if (bothAccepted) {
      notify(`ล็อกดีลแล้ว ชำระเงินได้เลย`);
    } else {
      notify('ยืนยันแล้ว รออีกฝ่าย');
    }
  };

  const handleRejectDealTerms = (orderId: string, side: 'BUYER' | 'SELLER') => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.escrowStatus !== 'PENDING_PAYMENT') return;

    const nowIso = new Date().toISOString();
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              dealAgreement: {
                status: 'NEGOTIATING',
                proposedBy: side,
                buyerAccepted: false,
                sellerAccepted: false,
                updatedAt: nowIso,
              },
              updatedAt: nowIso,
              handoverLog: [
                ...o.handoverLog,
                {
                  id: `log_${Date.now()}`,
                  timestamp: nowIso,
                  actorId: side === 'BUYER' ? o.buyerId : o.sellerId,
                  actorRole: side,
                  action: 'ขอปรับสัดส่วนค่าธรรมเนียมใหม่',
                  note: `${side === 'BUYER' ? 'ผู้ซื้อ' : 'ผู้ขาย'}ขอปรับสัดส่วนค่าธรรมเนียมก่อนยืนยันล็อกดีล`,
                },
              ],
            }
          : o
      )
    );

    notify('เสนอตัวเลขใหม่ได้เลย');
  };

  const handlePayIntoEscrow = (orderId: string, method: 'wallet' | 'qr' = 'wallet') => {
    setCheckoutId(null);
    const target = orders.find((o) => o.id === orderId);
    if (
      !target ||
      target.escrowStatus !== 'PENDING_PAYMENT' ||
      target.dealAgreement.status !== 'LOCKED'
    ) {
      notify('ต้องล็อกดีลทั้งสองฝ่ายก่อนชำระเงิน');
      return;
    }

    const balance = usersById[target.buyerId]?.availableBalance ?? 0;
    if (method === 'wallet' && balance < target.totalPaid) {
      notify(`ยอดเงินไม่เพียงพอ ต้องใช้ ${formatTHB(target.totalPaid)} แต่มี ${formatTHB(balance)}`);
      return;
    }
    if (target.paymentDeadline && Date.parse(target.paymentDeadline) <= Date.now()) {
      cancelOrder(target, 'หมดเวลาชำระเงิน');
      return;
    }

    const nowIso = new Date().toISOString();
    const txnId = `TXN-${Math.floor(1000 + Math.random() * 8999)}`;

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              escrowStatus: 'HELD_IN_ESCROW',
              deliveryDeadline: new Date(Date.now() + DELIVERY_WINDOW_HOURS * 3600000).toISOString(),
              updatedAt: nowIso,
              handoverLog: [
                ...o.handoverLog,
                {
                  id: `log_${Date.now()}`,
                  timestamp: nowIso,
                  actorId: o.buyerId,
                  actorRole: 'BUYER',
                  action: 'ชำระเงินเข้าสู่ระบบพักเงินกลาง',
                  note: `ระบบรับยอด ${formatTHB(o.totalPaid)} และพักเงินไว้ในบัญชีกลางเรียบร้อยแล้ว ผู้ขายสามารถส่งมอบบัญชีได้`,
                },
              ],
            }
          : o
      )
    );

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === target.buyerId) {
          return {
            ...u,
            availableBalance: method === 'wallet' ? u.availableBalance - target.totalPaid : u.availableBalance,
            updatedAt: nowIso,
          };
        }
        if (u.id === target.sellerId) {
          return {
            ...u,
            heldBalance: u.heldBalance + target.sellerPayout,
            updatedAt: nowIso,
          };
        }
        return u;
      })
    );

    setTransactions((prev) => [
      {
        id: txnId,
        orderId,
        userId: target.buyerId,
        type: 'HOLD',
        amount: target.totalPaid,
        status: 'SETTLED',
        description: `พักยอดชำระเงินเข้าสู่ระบบกลาง (${orderId})`,
        createdAt: nowIso,
      },
      ...prev,
    ]);

    notify(`พักเงิน ${formatTHB(target.totalPaid)} แล้ว`);
  };

  const handleDeliverCredentials = (
    orderId: string,
    credentials: Omit<DeliveredCredentials, 'submittedAt'>
  ) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.escrowStatus !== 'HELD_IN_ESCROW') return;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const deadlineIso = new Date(
      nowMs + INSPECTION_WINDOW_HOURS * 3600 * 1000
    ).toISOString();

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              escrowStatus: 'DELIVERED_VERIFYING',
              inspectionDeadline: deadlineIso,
              deliveredCredentials: {
                ...credentials,
                submittedAt: nowIso,
              },
              updatedAt: nowIso,
              handoverLog: [
                ...o.handoverLog,
                {
                  id: `log_${Date.now()}`,
                  timestamp: nowIso,
                  actorId: o.sellerId,
                  actorRole: 'SELLER',
                  action: 'ส่งมอบข้อมูลบัญชีในห้องคำสั่งซื้อ',
                  note: `ส่งมอบไอดี ${credentials.accountIdentifier} แล้ว เริ่มนับถอยหลังตรวจสอบ 24 ชั่วโมง`,
                },
              ],
            }
          : o
      )
    );

    notify('ส่งมอบแล้ว เริ่มนับเวลา 24 ชม.');
  };

  const handleUpdateChecklist = (
    orderId: string,
    checklist: BuyerVerificationChecklist
  ) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId && o.escrowStatus === 'DELIVERED_VERIFYING'
          ? { ...o, buyerChecklist: checklist, updatedAt: new Date().toISOString() }
          : o
      )
    );
  };

  const finalizeReleaseToSeller = (
    order: Order,
    mode: 'COMPLETED' | 'AUTO_RELEASED',
    adminNote?: string
  ) => {
    const nowIso = new Date().toISOString();
    const releaseTxnId = `TXN-${Math.floor(1000 + Math.random() * 8999)}`;
    const feeTxnId = `TXN-${Math.floor(1000 + Math.random() * 8999)}`;

    const actionText = adminNote !== undefined
      ? 'ตัดสินข้อพิพาท: ปล่อยเงินให้ผู้ขาย'
      : mode === 'AUTO_RELEASED'
        ? 'ปล่อยเงินอัตโนมัติเมื่อครบกำหนด 24 ชม.'
        : 'ผู้ซื้อยืนยันรับบัญชีและปล่อยเงิน';
    const noteText = adminNote !== undefined
      ? adminNote
      : mode === 'AUTO_RELEASED'
        ? `ครบกำหนดตรวจสอบ 24 ชั่วโมงโดยไม่มีข้อโต้แย้ง ระบบปล่อยยอดสุทธิ ${formatTHB(order.sellerPayout)} ให้ผู้ขายอัตโนมัติตามข้อตกลง`
        : `ผู้ซื้อยืนยันการเปลี่ยนอีเมล รหัสผ่าน และ 2FA ครบถ้วน ระบบปล่อยยอดสุทธิ ${formatTHB(order.sellerPayout)} เข้าสู่ยอดพร้อมถอนของผู้ขาย`;

    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              escrowStatus: mode,
              updatedAt: nowIso,
              handoverLog: [
                ...o.handoverLog,
                {
                  id: `log_${Date.now()}`,
                  timestamp: nowIso,
                  actorId: mode === 'AUTO_RELEASED' || adminNote !== undefined ? 'admin_01' : o.buyerId,
                  actorRole: mode === 'AUTO_RELEASED' || adminNote !== undefined ? 'ADMIN' : 'BUYER',
                  action: actionText,
                  note: noteText,
                },
              ],
            }
          : o
      )
    );

    setListings((prev) =>
      prev.map((l) =>
        l.id === order.listingId ? { ...l, status: 'SOLD', updatedAt: nowIso } : l
      )
    );

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === order.sellerId) {
          return {
            ...u,
            heldBalance: Math.max(0, u.heldBalance - order.sellerPayout),
            availableBalance: u.availableBalance + order.sellerPayout,
            completedTradesCount: u.completedTradesCount + 1,
            completedSellerTradesCount: u.completedSellerTradesCount + 1,
            updatedAt: nowIso,
          };
        }
        if (u.id === order.buyerId) {
          return {
            ...u,
            completedTradesCount: u.completedTradesCount + 1,
            updatedAt: nowIso,
          };
        }
        return u;
      })
    );

    setTransactions((prev) => [
      {
        id: feeTxnId,
        orderId: order.id,
        userId: order.sellerId,
        type: 'FEE',
        amount: order.feeAmount,
        status: 'SETTLED',
        description: `ค่าธรรมเนียมระบบกลาง (${order.id})`,
        createdAt: nowIso,
      },
      {
        id: releaseTxnId,
        orderId: order.id,
        userId: order.sellerId,
        type: 'RELEASE',
        amount: order.sellerPayout,
        status: 'SETTLED',
        description:
          mode === 'AUTO_RELEASED'
            ? `ปล่อยยอดสุทธิอัตโนมัติครบกำหนด 24 ชม. (${order.id})`
            : `ปล่อยยอดสุทธิเข้ายอดพร้อมถอนของผู้ขาย (${order.id})`,
        createdAt: nowIso,
      },
      ...prev,
    ]);

    notify(
      mode === 'AUTO_RELEASED'
        ? `ปล่อยเงินอัตโนมัติ ${formatTHB(order.sellerPayout)} ให้ผู้ขายเรียบร้อยแล้ว`
        : `ยืนยันรับบัญชีและปล่อยเงิน ${formatTHB(order.sellerPayout)} ให้ผู้ขายเรียบร้อยแล้ว`
    );
  };

  const handleConfirmAndRelease = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.escrowStatus !== 'DELIVERED_VERIFYING') return;
    const c = target.buyerChecklist;
    if (!c.emailChanged || !c.passwordChanged || !c.twoFactorEnabled) return;
    finalizeReleaseToSeller(target, 'COMPLETED');
  };

  const handleTriggerAutoRelease = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.escrowStatus !== 'DELIVERED_VERIFYING') return;
    const expired = !!target.inspectionDeadline && Date.parse(target.inspectionDeadline) <= Date.now();
    if (!expired && !DEMO_MODE) return;
    finalizeReleaseToSeller(target, 'AUTO_RELEASED');
  };

  function cancelOrder(order: Order, reason: string) {
    const nowIso = new Date().toISOString();
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, escrowStatus: 'CANCELLED', updatedAt: nowIso, handoverLog: [...o.handoverLog, { id: `log_${Date.now()}`, timestamp: nowIso, actorId: 'admin_01', actorRole: 'ADMIN', action: 'ยกเลิกคำสั่งซื้อ', note: reason }] } : o)));
    setListings((prev) => prev.map((l) => (l.id === order.listingId && l.status === 'RESERVED' ? { ...l, status: 'ACTIVE', updatedAt: nowIso } : l)));
    notify(`${reason}: ยกเลิก ${order.id} และเปิดขายประกาศอีกครั้ง`);
  }

  const handleDeadlineAction = (orderId: string, action: DeadlineAction) => {
    const t = orders.find((o) => o.id === orderId);
    if (!t) return;
    const past = new Date(Date.now() - 1000).toISOString();
    if (action === 'CANCEL' && t.escrowStatus === 'PENDING_PAYMENT') cancelOrder(t, 'คู่สัญญายกเลิก');
    if (action === 'DEMO_EXPIRE' && DEMO_MODE) setOrders((p) => p.map((o) => (o.id === orderId ? { ...o, paymentDeadline: past, deliveryDeadline: past } : o)));
    if (action === 'DEMO_NO_FUNDS' && DEMO_MODE) setUsers((p) => p.map((u) => (u.id === t.buyerId ? { ...u, availableBalance: 0 } : u)));
    if (action === 'LATE_REFUND' && t.escrowStatus === 'HELD_IN_ESCROW' && t.deliveryDeadline && Date.parse(t.deliveryDeadline) <= Date.now()) {
      const nowIso = new Date().toISOString();
      setOrders((p) => p.map((o) => (o.id === orderId ? { ...o, escrowStatus: 'REFUNDED', updatedAt: nowIso } : o)));
      setListings((p) => p.map((l) => (l.id === t.listingId ? { ...l, status: 'REMOVED' } : l)));
      setUsers((p) => p.map((u) => u.id === t.buyerId ? { ...u, availableBalance: u.availableBalance + t.totalPaid } : u.id === t.sellerId ? { ...u, heldBalance: Math.max(0, u.heldBalance - t.sellerPayout) } : u));
      setTransactions((p) => [{ id: `TXN-${Date.now()}`, orderId, userId: t.buyerId, type: 'REFUND', amount: t.totalPaid, status: 'SETTLED', description: `คืนเงิน ผู้ขายส่งมอบเกินกำหนด (${orderId})`, createdAt: nowIso }, ...p]);
      notify('คืนเงินเต็มจำนวนแล้ว');
    }
  };

  // ตรวจครบ 24 ชม. ทุกออเดอร์ ไม่ใช่เฉพาะออเดอร์ที่เปิดดูอยู่
  useEffect(() => {
    const timer = window.setInterval(() => {
      const due = orders.find(
        (o) => o.escrowStatus === 'DELIVERED_VERIFYING' && o.inspectionDeadline && Date.parse(o.inspectionDeadline) <= Date.now()
      );
      if (due) finalizeReleaseToSeller(due, 'AUTO_RELEASED');
      const unpaid = orders.find((o) => o.escrowStatus === 'PENDING_PAYMENT' && o.paymentDeadline && Date.parse(o.paymentDeadline) <= Date.now());
      if (unpaid) cancelOrder(unpaid, 'หมดเวลาชำระเงิน');
    }, 1000);
    return () => window.clearInterval(timer);
  });

  const handleOpenDispute = (
    orderId: string,
    reason: string,
    evidenceNotes: string,
    side: DemoActorRole
  ) => {
    if (side === 'ADMIN') return;
    const target = orders.find((o) => o.id === orderId);
    if (!target || !canOpenDispute(target.escrowStatus)) return;

    const nowIso = new Date().toISOString();
    const newDispute: Dispute = {
      id: `DSP-${Date.now().toString().slice(-4)}`,
      orderId,
      openedBy: side === 'SELLER' ? target.sellerId : target.buyerId,
      reason,
      evidenceNotes,
      status: 'OPEN',
      resolution: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setDisputes((prev) => [newDispute, ...prev]);
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              escrowStatus: 'DISPUTED',
              updatedAt: nowIso,
              handoverLog: [
                ...o.handoverLog,
                {
                  id: `log_${Date.now()}`,
                  timestamp: nowIso,
                  actorId: side === 'SELLER' ? o.sellerId : o.buyerId,
                  actorRole: side,
                  action: 'เปิดข้อพิพาทและอายัดยอดเงินชั่วคราว',
                  note: `เหตุผล: ${reason} · ระบบหยุดเวลาและอายัดยอดเงินรอผู้ดูแลระบบตรวจสอบ`,
                },
              ],
            }
          : o
      )
    );

    notify(`เปิดข้อพิพาทแล้ว อายัดยอดเงินไว้`);
  };

  const handleResolveDispute = (
    orderId: string,
    resolutionType: 'REFUND_BUYER' | 'PAYOUT_SELLER',
    resolutionNote: string
  ) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.escrowStatus !== 'DISPUTED') return;

    const nowIso = new Date().toISOString();

    if (resolutionType === 'REFUND_BUYER') {
      const refundTxnId = `TXN-${Math.floor(1000 + Math.random() * 8999)}`;

      setDisputes((prev) =>
        prev.map((d) =>
          d.orderId === orderId
            ? {
                ...d,
                status: 'RESOLVED_BUYER_REFUND',
                resolution: resolutionNote,
                updatedAt: nowIso,
              }
            : d
        )
      );

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                escrowStatus: 'REFUNDED',
                updatedAt: nowIso,
                handoverLog: [
                  ...o.handoverLog,
                  {
                    id: `log_${Date.now()}`,
                    timestamp: nowIso,
                    actorId: 'admin_01',
                    actorRole: 'ADMIN',
                    action: 'ตัดสินข้อพิพาท: คืนเงินผู้ซื้อเต็มจำนวน',
                    note: `${resolutionNote} · คืนยอด ${formatTHB(o.totalPaid)} ให้ผู้ซื้อเรียบร้อยแล้ว`,
                  },
                ],
              }
            : o
        )
      );

      setListings((prev) =>
        prev.map((l) =>
          l.id === target.listingId ? { ...l, status: 'REMOVED', updatedAt: nowIso } : l
        )
      );

      setUsers((prev) =>
        prev.map((u) => {
          if (u.id === target.buyerId) {
            return {
              ...u,
              availableBalance: u.availableBalance + target.totalPaid,
              updatedAt: nowIso,
            };
          }
          if (u.id === target.sellerId) {
            return {
              ...u,
              heldBalance: Math.max(0, u.heldBalance - target.sellerPayout),
              disputeCount: u.disputeCount + 1,
              updatedAt: nowIso,
            };
          }
          return u;
        })
      );

      setTransactions((prev) => [
        {
          id: refundTxnId,
          orderId,
          userId: target.buyerId,
          type: 'REFUND',
          amount: target.totalPaid,
          status: 'SETTLED',
          description: `คืนเงินเต็มจำนวนให้ผู้ซื้อตามคำตัดสินข้อพิพาท (${orderId})`,
          createdAt: nowIso,
        },
        ...prev,
      ]);

      notify(`ตัดสินคืนเงิน ${formatTHB(target.totalPaid)} ให้ผู้ซื้อเรียบร้อยแล้ว`);
    } else {
      setDisputes((prev) =>
        prev.map((d) =>
          d.orderId === orderId
            ? {
                ...d,
                status: 'RESOLVED_SELLER_PAYOUT',
                resolution: resolutionNote,
                updatedAt: nowIso,
              }
            : d
        )
      );
      finalizeReleaseToSeller(target, 'COMPLETED', resolutionNote);
    }
  };

  const handleSendOrderMessage = (
    orderId: string,
    senderRole: DemoActorRole,
    text: string,
    attachments: string[]
  ) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;

    const nowIso = new Date().toISOString();
    const senderId =
      senderRole === 'BUYER'
        ? target.buyerId
        : senderRole === 'SELLER'
        ? target.sellerId
        : 'admin_01';

    const newMsg: OrderMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      orderId,
      senderId,
      senderRole,
      text,
      attachments,
      createdAt: nowIso,
    };

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              messages: [...o.messages, newMsg],
              updatedAt: nowIso,
            }
          : o
      )
    );
  };

  const handleResetDemoData = () => {
    setUsers(INITIAL_USERS);
    setListings(INITIAL_LISTINGS);
    setOrders(INITIAL_ORDERS);
    setDisputes(INITIAL_DISPUTES);
    setTransactions(INITIAL_TRANSACTIONS);
    setActiveOrderTab('buying');
    setSelectedOrderId(INITIAL_ORDERS[0].id);
    setActorRole('BUYER');
    notify('รีเซ็ตข้อมูลจำลองทั้งหมดกลับสู่ค่าเริ่มต้นแล้ว');
  };

  const [inquiries, setInquiries] = useState<Record<string, ChatThread['messages']>>({});
  const [withdrawing, setWithdrawing] = useState(false);
  const [checkoutId, setCheckoutId] = useState<string | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const nameOf = (id: string) => users.find((u) => u.id === id)?.displayName ?? 'ผู้ใช้';
  const chatThreads: ChatThread[] = [
    ...Object.entries(inquiries).map(([listingId, messages]) => {
      const l = listings.find((x) => x.id === listingId);
      return { id: listingId, name: l ? nameOf(l.sellerId) : 'ผู้ขาย', topic: l?.title ?? 'ประกาศถูกลบแล้ว', messages };
    }),
    ...orders
      .filter((o) => o.buyerId === CURRENT_USER_ID || o.sellerId === CURRENT_USER_ID)
      .map((o) => ({
        id: o.id,
        name: nameOf(o.buyerId === CURRENT_USER_ID ? o.sellerId : o.buyerId),
        topic: `ออเดอร์ ${o.id}`,
        messages: o.messages.map((m) => ({ id: m.id, mine: m.senderId === CURRENT_USER_ID, text: m.text, at: m.createdAt })),
      })),
  ];
  const handleChatSend = (id: string, text: string) => {
    const o = orders.find((x) => x.id === id);
    if (o) return handleSendOrderMessage(id, o.buyerId === CURRENT_USER_ID ? 'BUYER' : 'SELLER', text, []);
    setInquiries((p) => ({ ...p, [id]: [...(p[id] ?? []), { id: `q${Date.now()}`, mine: true, text, at: new Date().toISOString() }] }));
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        activeOrderCount={activeOrderCount}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.18 }}
            className="fixed bottom-5 right-5 z-50 max-w-md flex items-center gap-3 px-4 py-3 rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-[#18181B] shadow-lg text-sm text-[#18181B] dark:text-[#F4F4F5]"
            role="status"
          >
            <CheckCircle2 className="w-5 h-5 text-[#991B1B] dark:text-red-400 shrink-0" />
            <span className="flex-1 font-medium">{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="ปิดการแจ้งเตือน"
              className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {activeTab === 'marketplace' && (
          <MarketplaceView
            onChatSeller={(l) => {
              setInquiries((p) => (p[l.id] ? p : { ...p, [l.id]: [] }));
              setChatId(l.id);
              setActiveTab('chat');
            }}
            currentUserId={CURRENT_USER_ID}
            listings={listings}
            usersById={usersById}
            onCreateOrderFromListing={handleCreateOrderFromListing}
            onSimulateBuyerOrderForListing={handleSimulateBuyerOrderForListing}
            onNavigateToCreate={() => setActiveTab('create')}
            onNavigateToPolicy={() => setActiveTab('policy')}
            onNavigateToMySelling={() => {
              setActiveOrderTab('selling');
              setActorRole('SELLER');
              setActiveTab('orders');
            }}
          />
        )}

        {activeTab === 'create' && (
          <CreateListingView
            sellerCompletedDeals={
              usersById[CURRENT_USER_ID]?.completedSellerTradesCount ?? 0
            }
            onCreateListing={handleCreateListing}
            onCancel={() => setActiveTab('marketplace')}
          />
        )}

        {activeTab === 'orders' && (
          <OrderRoomView
            currentUserId={CURRENT_USER_ID}
            orders={orders}
            activeOrderTab={activeOrderTab}
            onChangeOrderTab={setActiveOrderTab}
            selectedOrderId={selectedOrderId}
            onSelectOrder={setSelectedOrderId}
            listings={listings}
            listingsById={listingsById}
            usersById={usersById}
            disputes={disputes}
            transactions={transactions}
            actorRole={actorRole}
            onChangeActorRole={setActorRole}
            onUpdateListing={handleUpdateListing}
            onDeleteListing={handleDeleteListing}
            onSimulateBuyerOrderForListing={handleSimulateBuyerOrderForListing}
            onProposeFeeSplit={handleProposeFeeSplit}
            onAcceptDealTerms={handleAcceptDealTerms}
            onRejectDealTerms={handleRejectDealTerms}
            onPayIntoEscrow={(id) => setCheckoutId(id)}
            onDeliverCredentials={handleDeliverCredentials}
            onUpdateChecklist={handleUpdateChecklist}
            onConfirmAndRelease={handleConfirmAndRelease}
            onTriggerAutoRelease={handleTriggerAutoRelease}
            onDeadlineAction={handleDeadlineAction}
            onOpenDispute={handleOpenDispute}
            onResolveDispute={handleResolveDispute}
            onSendOrderMessage={handleSendOrderMessage}
            onResetDemoData={handleResetDemoData}
            onNavigateToMarketplace={() => setActiveTab('marketplace')}
            onNavigateToCreate={() => setActiveTab('create')}
          />
        )}

        {activeTab === 'policy' && <PolicyView />}
        {activeTab === 'faq' && <FaqView />}
        {activeTab === 'admin' && DEMO_MODE && <AdminView orders={orders} disputes={disputes} listings={listings} users={users} onResolve={handleResolveDispute} />}
        {activeTab === 'wallet' && (
          <WalletView available={usersById[CURRENT_USER_ID]?.availableBalance ?? 0} held={usersById[CURRENT_USER_ID]?.heldBalance ?? 0} transactions={transactions.filter((t) => t.userId === CURRENT_USER_ID)} onWithdraw={() => setWithdrawing(true)} />
        )}
  {activeTab === 'chat' && (
          <ChatView threads={chatThreads} openId={chatId} onOpen={setChatId} onSend={handleChatSend} />
        )}
      </main>
      {withdrawing && (
        <WithdrawSheet available={usersById[CURRENT_USER_ID]?.availableBalance ?? 0} onClose={() => setWithdrawing(false)} onSubmit={(amount, label) => {
          const nowIso = new Date().toISOString();
          setUsers((p) => p.map((u) => (u.id === CURRENT_USER_ID ? { ...u, availableBalance: u.availableBalance - amount } : u)));
          setTransactions((p) => [{ id: `TXN-${Date.now()}`, orderId: '', userId: CURRENT_USER_ID, type: 'WITHDRAW', amount, status: 'PENDING', description: `ถอนเงินเข้า ${label} (รอตรวจสอบ)`, createdAt: nowIso }, ...p]);
          setWithdrawing(false);
          notify('ส่งคำขอถอนแล้ว');
        }} />
      )}
      {checkoutId && orders.find((o) => o.id === checkoutId) && (
        <CheckoutSheet order={orders.find((o) => o.id === checkoutId)!} balance={usersById[CURRENT_USER_ID]?.availableBalance ?? 0} onClose={() => setCheckoutId(null)} onPay={(m) => handlePayIntoEscrow(checkoutId, m)} onDemo={(a) => handleDeadlineAction(checkoutId, a)} />
      )}
      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

      <footer className="border-t border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#0F0F12] py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="space-y-1">
            <p className="font-semibold text-[#18181B] dark:text-[#F4F4F5]">
              คลัง<span className="text-[#991B1B] dark:text-red-500">ไอดี</span> · ตลาดบัญชีเกม
            </p>
            <p>
              เงินพักกลางจนกว่าคุณตรวจรับ
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('marketplace')}
              className="hover:text-[#991B1B] dark:hover:text-red-400 underline underline-offset-4 cursor-pointer"
            >
              ตลาดไอดี
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('policy')}
              className="hover:text-[#991B1B] dark:hover:text-red-400 underline underline-offset-4 cursor-pointer"
            >
              นโยบายป้องกันการดึงรหัสคืน
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
