'use client';
import React, { useState } from 'react';
import { DEMO_MODE, formatCountdown, formatTHB } from '@/lib/escrow';
import type { Order } from '@/types/schema';

export type DeadlineAction = 'CANCEL' | 'LATE_REFUND' | 'DEMO_EXPIRE' | 'DEMO_NO_FUNDS';
const btn = 'px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 text-[#991B1B] dark:text-red-400 text-xs font-semibold cursor-pointer';

export default function OrderDeadlineBar({ order, role, balance, nowMs, onAction }: { order: Order; role: string; balance: number; nowMs: number; onAction: (id: string, a: DeadlineAction) => void }) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const paying = order.escrowStatus === 'PENDING_PAYMENT';
  if (!paying && order.escrowStatus !== 'HELD_IN_ESCROW') return null;
  const t = formatCountdown((paying ? order.paymentDeadline : order.deliveryDeadline) ?? null, nowMs);
  return (
    <div className="p-3 rounded-xl border border-red-200 dark:border-red-900 flex flex-wrap items-center gap-2 text-sm">
      <span className="flex-1 min-w-[200px]">
        {paying ? <>ชำระเงินภายใน <b className="tabular-nums">{t.formatted}</b></> : t.expired ? <b className="text-[#991B1B] dark:text-red-400">ผู้ขายส่งมอบเกินกำหนดแล้ว</b> : <>ผู้ขายต้องส่งมอบภายใน <b className="tabular-nums">{t.formatted}</b></>}
        {paying && role === 'BUYER' && <span className={'block text-xs ' + (balance < order.totalPaid ? 'text-[#991B1B] dark:text-red-400 font-bold' : 'text-zinc-500')}>ยอดเงินของคุณ {formatTHB(balance)}{balance < order.totalPaid && ` ไม่พอ ขาดอีก ${formatTHB(order.totalPaid - balance)}`}</span>}
      </span>
      {paying && role !== 'ADMIN' && (
        <button type="button" className={btn} onClick={() => (confirming === order.id ? onAction(order.id, 'CANCEL') : setConfirming(order.id))}>
          {confirming === order.id ? 'กดอีกครั้งเพื่อยกเลิก' : 'ยกเลิกออเดอร์'}
        </button>
      )}
      {!paying && t.expired && role === 'BUYER' && <button type="button" className={btn} onClick={() => onAction(order.id, 'LATE_REFUND')}>ยกเลิกและรับเงินคืน</button>}
      {DEMO_MODE && <button type="button" className={btn} onClick={() => onAction(order.id, 'DEMO_EXPIRE')}>จำลองหมดเวลา</button>}
      {DEMO_MODE && paying && role === 'BUYER' && <button type="button" className={btn} onClick={() => onAction(order.id, 'DEMO_NO_FUNDS')}>จำลองเงินไม่พอ</button>}
    </div>
  );
}
