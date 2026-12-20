'use client';
import React from 'react';
import { formatTHB } from '@/lib/escrow';
import type { Transaction } from '@/types/schema';

export default function WalletView({ available, held, transactions, onWithdraw }: { available: number; held: number; transactions: Transaction[]; onWithdraw: () => void }) {
  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold">กระเป๋าเงิน</h1>
      <div className="rounded-3xl bg-zinc-900 dark:bg-zinc-800 text-white p-6">
        <p className="text-sm text-zinc-300">ยอดใช้ได้</p>
        <p className="text-4xl font-bold tabular-nums mt-1">{formatTHB(available)}</p>
        <button type="button" onClick={onWithdraw} disabled={available < 100} className="mt-4 w-full py-3 rounded-xl bg-white text-zinc-900 font-semibold disabled:opacity-40 cursor-pointer">ถอนเงิน</button>
        <p className="mt-4 pt-4 border-t border-white/15 text-sm text-zinc-300 flex justify-between"><span>พักในระบบ (ยังไม่ใช่ยอดใช้ได้)</span><b className="tabular-nums text-white">{formatTHB(held)}</b></p>
      </div>
      <section className="card p-2">
        <h2 className="px-3 py-2 font-semibold">ประวัติรายการ</h2>
        {!transactions.length && <p className="px-3 py-8 text-center text-sm text-zinc-500">ยังไม่มีรายการ</p>}
        {transactions.map((t) => (
          <div key={t.id} className="flex items-center justify-between gap-3 px-3 py-3 border-t border-zinc-100 dark:border-zinc-800">
            <div className="min-w-0"><p className="text-sm truncate">{t.description}</p><p className="text-xs text-zinc-500">{new Date(t.createdAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}</p></div>
            <p className={'font-semibold tabular-nums shrink-0 ' + (t.type === 'HOLD' ? 'text-zinc-500' : t.type === 'FEE' || t.type === 'WITHDRAW' ? 'text-[#991B1B]' : 'text-emerald-700 dark:text-emerald-400')}>{t.type === 'HOLD' ? 'พัก ' : t.type === 'FEE' || t.type === 'WITHDRAW' ? '− ' : '+ '}{formatTHB(t.amount)}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
