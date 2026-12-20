'use client';
import React, { useState } from 'react';
import { X } from 'lucide-react';
import { formatTHB } from '@/lib/escrow';
import type { Listing, User } from '@/types/schema';

const shell = 'fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50';
const panel = 'w-full sm:max-w-md bg-white dark:bg-[#18181B] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto';
const cta = 'w-full py-3.5 rounded-xl bg-[#991B1B] disabled:bg-zinc-200 disabled:text-zinc-400 text-white font-semibold cursor-pointer';
const Head = ({ title, onClose }: { title: string; onClose: () => void }) => (
  <div className="flex items-center justify-between"><h2 className="text-xl font-bold">{title}</h2><button type="button" aria-label="ปิด" onClick={onClose} className="p-2 cursor-pointer"><X className="w-5 h-5" /></button></div>
);

export function BuyNoticeSheet({ listing, onClose, onConfirm }: { listing: Listing; onClose: () => void; onConfirm: () => void }) {
  const [ok, setOk] = useState(false);
  return (
    <div className={shell} role="dialog" aria-modal="true" aria-label="ก่อนสั่งซื้อ">
      <div className={panel}>
        <Head title="ก่อนสั่งซื้อ" onClose={onClose} />
        <p className="font-semibold">{listing.title}</p>
        <ul className="space-y-3 text-sm">
          <li>🔒 เงินพักกลางจนกว่าคุณตรวจรับ</li>
          <li>⏱ ชำระภายใน 30 นาที ผู้ขายส่งมอบภายใน 24 ชม.</li>
          <li>✅ ตรวจรับ 24 ชม. เปลี่ยนอีเมล รหัสผ่าน และเปิด 2FA ก่อนกดยืนยัน</li>
          <li>⚠️ ห้ามโอนเงินหรือคุยนอกระบบ จะไม่ได้รับการคุ้มครอง</li>
          <li>📜 เกมบางเกมห้ามซื้อขายบัญชีตามเงื่อนไขของเกม ตรวจสอบก่อนซื้อ ความเสี่ยงนี้ระบบไม่รับประกันแทน</li>
        </ul>
        <label className="flex gap-3 items-start text-sm cursor-pointer"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-1 w-5 h-5 accent-[#991B1B]" />รับทราบและยอมรับเงื่อนไขข้างต้น</label>
        <button type="button" disabled={!ok} onClick={onConfirm} className={cta}>ไปต่อ · {formatTHB(listing.price)}</button>
      </div>
    </div>
  );
}

export function SellerSheet({ seller, listings, onClose }: { seller: User; listings: Listing[]; onClose: () => void }) {
  const since = new Date(seller.createdAt).toLocaleDateString('th-TH', { month: 'short', year: 'numeric' });
  const stats: [string, string | number][] = [['ปิดดีลสำเร็จ', seller.completedSellerTradesCount], ['ข้อพิพาท', seller.disputeCount], ['เป็นสมาชิกตั้งแต่', since]];
  return (
    <div className={shell} role="dialog" aria-modal="true" aria-label="โปรไฟล์ผู้ขาย">
      <div className={panel}>
        <Head title="โปรไฟล์ผู้ขาย" onClose={onClose} />
        <div className="flex items-center gap-3">
          <span className="w-14 h-14 rounded-full bg-[#991B1B] text-white grid place-items-center text-xl font-bold">{seller.displayName.charAt(0)}</span>
          <div><p className="font-bold text-lg">{seller.displayName}</p>
            <p className={'text-sm ' + (seller.verificationStatus === 'VERIFIED' ? 'text-emerald-700' : 'text-zinc-500')}>{seller.verificationStatus === 'VERIFIED' ? '✓ ยืนยันตัวตนแล้ว' : 'ยังไม่ยืนยันตัวตน'}</p></div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          {stats.map(([k, v]) => <div key={k} className="rounded-2xl border border-[#E4E4E7] dark:border-zinc-700 p-3"><p className="text-lg font-bold tabular-nums">{v}</p><p className="text-[11px] text-zinc-500">{k}</p></div>)}
        </div>
        <p className="text-xs text-zinc-500">นับเฉพาะดีลที่ปิดผ่านระบบพักเงินกลาง</p>
        <h3 className="font-semibold">ประกาศที่เปิดขาย ({listings.length})</h3>
        {listings.map((l) => <p key={l.id} className="flex justify-between gap-3 text-sm py-2 border-t border-zinc-100 dark:border-zinc-800"><span className="truncate">{l.title}</span><b className="tabular-nums shrink-0">{formatTHB(l.price)}</b></p>)}
      </div>
    </div>
  );
}

export function WithdrawSheet({ available, onClose, onSubmit }: { available: number; onClose: () => void; onSubmit: (amount: number, bankLabel: string) => void }) {
  const [bank, setBank] = useState('กสิกรไทย'), [acc, setAcc] = useState(''), [name, setName] = useState(''), [amt, setAmt] = useState(String(available));
  const n = Math.floor(+amt), valid = n >= 100 && n <= available && acc.replace(/\D/g, '').length >= 10 && name.trim().length >= 3;
  return (
    <div className={shell} role="dialog" aria-modal="true" aria-label="ถอนเงิน">
      <form className={panel + ' fcard'} onSubmit={(e) => { e.preventDefault(); if (valid) onSubmit(n, `${bank} ••••${acc.replace(/\D/g, '').slice(-4)}`); }}>
        <Head title="ถอนเงิน" onClose={onClose} />
        <div><label htmlFor="wd-bank">ธนาคาร</label><select id="wd-bank" value={bank} onChange={(e) => setBank(e.target.value)} className="w-full">{['กสิกรไทย', 'ไทยพาณิชย์', 'กรุงเทพ', 'กรุงไทย', 'กรุงศรี', 'ทีเอ็มบีธนชาต'].map((b) => <option key={b}>{b}</option>)}</select></div>
        <div><label htmlFor="wd-acc">เลขบัญชี</label><input id="wd-acc" inputMode="numeric" value={acc} onChange={(e) => setAcc(e.target.value)} placeholder="10–12 หลัก" /></div>
        <div><label htmlFor="wd-name">ชื่อบัญชี</label><input id="wd-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="ต้องตรงกับชื่อที่ยืนยันตัวตน" /></div>
        <div><label htmlFor="wd-amt">จำนวน (ถอนได้ {formatTHB(available)})</label><input id="wd-amt" inputMode="numeric" value={amt} onChange={(e) => setAmt(e.target.value)} /></div>
        <p className="text-xs text-zinc-500">ตรวจสอบก่อนโอน 1 วันทำการ ขั้นต่ำ 100 บาท</p>
        <button type="submit" disabled={!valid} className={cta}>ส่งคำขอถอน</button>
      </form>
    </div>
  );
}
