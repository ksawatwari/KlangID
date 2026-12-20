'use client';
import React, { useState } from 'react';
import { formatTHB } from '@/lib/escrow';
import type { Dispute, Listing, Order, User } from '@/types/schema';

type Props = {
  orders: Order[]; disputes: Dispute[]; listings: Listing[]; users: User[];
  onResolve: (orderId: string, type: 'REFUND_BUYER' | 'PAYOUT_SELLER', note: string) => void;
};

export default function AdminView({ orders, disputes, listings, users, onResolve }: Props) {
  const open = orders.filter((o) => o.escrowStatus === 'DISPUTED');
  const done = disputes.filter((d) => d.status !== 'OPEN' && d.resolution);
  const [id, setId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const name = (uid: string) => users.find((u) => u.id === uid)?.displayName ?? uid;
  const o = open.find((x) => x.id === id) ?? null;
  const d = o ? disputes.find((x) => x.orderId === o.id) : null;
  const l = o ? listings.find((x) => x.id === o.listingId) : null;
  const ok = note.trim().length >= 10;
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold">แอดมิน · ข้อพิพาท</h1>
      <p className="text-sm text-zinc-500">รอตัดสิน {open.length} รายการ</p>
      {!open.length && <div className="card p-8 text-center text-zinc-500">ไม่มีข้อพิพาทที่รอตัดสิน</div>}
      {!o && open.map((x) => (
        <button key={x.id} type="button" onClick={() => { setId(x.id); setNote(''); }} className="card w-full p-4 text-left cursor-pointer grid gap-1">
          <span className="flex justify-between text-sm"><span className="text-zinc-500">{x.id}</span><b className="tabular-nums text-[#991B1B] dark:text-red-400">{formatTHB(x.totalPaid)}</b></span>
          <span className="font-semibold">{disputes.find((z) => z.orderId === x.id)?.reason ?? 'ไม่ระบุสาเหตุ'}</span>
          <span className="text-sm text-zinc-500">{name(x.buyerId)} ↔ {name(x.sellerId)}</span>
        </button>
      ))}
      {o && (
        <section className="card p-5 space-y-4">
          <button type="button" className="back-link" onClick={() => setId(null)}>← รายการทั้งหมด</button>
          <div><p className="text-sm text-zinc-500">{o.id} · {l?.title}</p><p className="text-3xl font-bold tabular-nums text-[#991B1B] dark:text-red-400">{formatTHB(o.totalPaid)}</p></div>
          <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-900 p-4 text-sm space-y-1">
            <p><b>เปิดโดย:</b> {d ? (d.openedBy === o.sellerId ? 'ผู้ขาย' : 'ผู้ซื้อ') + ' ' + name(d.openedBy) : '-'}</p>
            <p><b>สาเหตุ:</b> {d?.reason}</p><p><b>หลักฐาน:</b> {d?.evidenceNotes}</p>
          </div>
          <div><p className="font-semibold text-sm mb-2">ข้อความในห้อง ({o.messages.length})</p>
            <div className="space-y-1 max-h-48 overflow-y-auto text-sm">{o.messages.map((m) => <p key={m.id}><b>{m.senderRole === 'SELLER' ? 'ผู้ขาย' : m.senderRole === 'BUYER' ? 'ผู้ซื้อ' : 'ระบบ'}:</b> {m.text}</p>)}</div></div>
          <div className="fcard" style={{ padding: 0, border: 0, background: 'none' }}>
            <label htmlFor="adm-note">เหตุผลการตัดสิน (บันทึกไว้ให้ทั้งสองฝ่ายเห็น)</label>
            <textarea id="adm-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="อย่างน้อย 10 ตัวอักษร" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={!ok} onClick={() => { onResolve(o.id, 'REFUND_BUYER', note.trim()); setId(null); }} className="py-3.5 rounded-xl border-2 border-[#991B1B] text-[#991B1B] dark:text-red-400 disabled:opacity-40 font-semibold cursor-pointer">คืนเงินผู้ซื้อ</button>
            <button type="button" disabled={!ok} onClick={() => { onResolve(o.id, 'PAYOUT_SELLER', note.trim()); setId(null); }} className="py-3.5 rounded-xl bg-[#991B1B] disabled:bg-zinc-200 disabled:text-zinc-400 text-white font-semibold cursor-pointer">ปล่อยเงินให้ผู้ขาย</button>
          </div>
        </section>
      )}
      {!o && done.length > 0 && <section className="card p-2"><h2 className="px-3 py-2 font-semibold">ตัดสินแล้ว</h2>
        {done.map((x) => <p key={x.id} className="px-3 py-3 border-t border-zinc-100 dark:border-zinc-800 text-sm"><b>{x.orderId}</b> · {x.resolution}</p>)}</section>}
    </div>
  );
}
