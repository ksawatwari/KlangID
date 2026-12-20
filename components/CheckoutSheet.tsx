'use client';
import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { DEMO_MODE, formatCountdown, formatTHB } from '@/lib/escrow';
import type { Order } from '@/types/schema';
import type { DeadlineAction } from './OrderDeadlineBar';

type Method = 'qr' | 'wallet';
const pill = 'px-3 py-2 rounded-xl border text-sm font-semibold cursor-pointer ';

export default function CheckoutSheet({ order, balance, onClose, onPay, onDemo }: { order: Order; balance: number; onClose: () => void; onPay: (m: Method) => void; onDemo: (a: DeadlineAction) => void }) {
  const [method, setMethod] = useState<Method>('qr');
  const [verifying, setVerifying] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = formatCountdown(order.paymentDeadline ?? null, now);
  const short = method === 'wallet' && balance < order.totalPaid;
  const pay = () => {
    if (method === 'qr') { setVerifying(true); setTimeout(() => onPay('qr'), 1200); } else onPay('wallet');
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50" role="dialog" aria-modal="true" aria-label="ชำระเงิน">
      <div className="w-full sm:max-w-md bg-white dark:bg-[#18181B] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-zinc-500">ยอดที่ต้องชำระ</p>
            <p className="text-4xl font-bold text-[#991B1B] dark:text-red-400 tabular-nums">{formatTHB(order.totalPaid)}</p>
            <p className="text-xs text-zinc-500">ราคา {formatTHB(order.itemAmount)} + ค่าธรรมเนียมฝั่งคุณ {formatTHB(order.totalPaid - order.itemAmount)}</p>
          </div>
          <button type="button" aria-label="ปิด" onClick={onClose} className="p-2 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <p className="text-sm">เหลือเวลา <b className="tabular-nums">{left.formatted}</b></p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={pill + (method === 'qr' ? 'border-[#991B1B] bg-red-50 dark:bg-red-950/40' : 'border-zinc-200 dark:border-zinc-700')} onClick={() => setMethod('qr')}>พร้อมเพย์ QR</button>
          <button type="button" className={pill + (method === 'wallet' ? 'border-[#991B1B] bg-red-50 dark:bg-red-950/40' : 'border-zinc-200 dark:border-zinc-700')} onClick={() => setMethod('wallet')}>วอลเล็ต {formatTHB(balance)}</button>
        </div>
        {method === 'qr' && <div role="img" aria-label="QR จำลอง" className="mx-auto w-40 h-40 grid place-items-center text-center text-sm text-zinc-500 border-2 border-dashed border-zinc-300 dark:border-zinc-600 rounded-2xl">QR จำลอง<br />สแกนไม่ได้</div>}
        {short && <p role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-sm text-[#991B1B] dark:text-red-300">ยอดเงินไม่เพียงพอ ขาดอีก {formatTHB(order.totalPaid - balance)}</p>}
        <p className="text-xs text-zinc-500">ห้ามโอนเงินนอกห้องคำสั่งซื้อ เงินจะถูกพักไว้จนกว่าคุณตรวจรับบัญชี</p>
        <button type="button" disabled={short || verifying} onClick={pay} className="w-full py-3.5 rounded-xl bg-[#991B1B] disabled:opacity-50 text-white font-semibold cursor-pointer">
          {verifying ? 'กำลังตรวจสอบการชำระเงิน…' : method === 'qr' ? 'จำลองจ่ายสำเร็จ' : 'จ่ายด้วยวอลเล็ต'}
        </button>
        {DEMO_MODE && <button type="button" onClick={() => onDemo('DEMO_NO_FUNDS')} className="w-full py-2 text-xs text-zinc-500 underline cursor-pointer">จำลองเงินไม่พอ</button>}
      </div>
    </div>
  );
}
