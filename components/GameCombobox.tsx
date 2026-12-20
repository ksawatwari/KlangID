'use client';
import React, { useState } from 'react';
import { GAME_CATALOG, OTHER_GAME, ALL_GAMES } from '@/lib/games';

const box = 'w-full px-3 py-2 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] focus:outline-none focus:ring-2 focus:ring-[#991B1B]';
const item = 'block w-full text-left px-3 py-1.5 text-sm hover:bg-[#FEF2F2] dark:hover:bg-red-950/40 cursor-pointer';

export default function GameCombobox({ value, onChange, filter = false, extra = [] }: { value: string; onChange: (v: string) => void; filter?: boolean; extra?: string[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [custom, setCustom] = useState(!filter && !!value && !ALL_GAMES.includes(value));
  const needle = q.trim().toLowerCase();
  const sellerGames = [...new Set(extra)].filter((n) => n && !ALL_GAMES.includes(n) && n.toLowerCase().includes(needle));
  const pick = (v: string) => {
    setCustom(v === OTHER_GAME);
    onChange(v === OTHER_GAME ? '' : v);
    setOpen(false);
    setQ('');
  };
  const label = custom ? OTHER_GAME : value === 'ALL' ? 'ดูเกมทั้งหมด' : value || 'เลือกเกม';
  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={box + ' text-left flex justify-between gap-2 cursor-pointer'}>
        <span className="truncate">{label}</span><span aria-hidden>▾</span>
      </button>
      {open && (
        <div tabIndex={-1} className="absolute z-30 mt-1 w-full min-w-[260px] max-h-72 overflow-y-auto rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-[#18181B] shadow-lg">
          <div className="sticky top-0 p-2 bg-white dark:bg-[#18181B]">
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาชื่อเกมหรือแนวเกม" className={box} />
          </div>
          {filter && <button type="button" className={item} onClick={() => pick('ALL')}>ทุกเกม</button>}
          {GAME_CATALOG.map((c) => {
            const list = c.games.filter((n) => (c.genre + ' ' + n).toLowerCase().includes(needle));
            return list.length ? (
              <div key={c.genre}>
                <p className="px-3 pt-2 pb-1 text-xs font-bold text-[#991B1B] dark:text-red-400">{c.genre}</p>
                {list.map((n) => <button type="button" key={n} className={item} onClick={() => pick(n)}>{n}</button>)}
              </div>
            ) : null;
          })}
          {sellerGames.length > 0 && <div><p className="px-3 pt-2 pb-1 text-xs font-bold text-[#991B1B] dark:text-red-400">เกมที่ผู้ขายลงไว้</p>{sellerGames.map((n) => <button type="button" key={n} className={item} onClick={() => pick(n)}>{n}</button>)}</div>}
          {!filter && <button type="button" className={item + ' font-semibold'} onClick={() => pick(OTHER_GAME)}>{OTHER_GAME}</button>}
          {needle && ![...ALL_GAMES, ...extra].some((n) => n.toLowerCase() === needle) && (
            <button type="button" className={item + ' font-bold text-[#991B1B] dark:text-red-400'} onClick={() => { setCustom(false); onChange(q.trim()); setOpen(false); setQ(''); }}>{filter ? 'ค้นหาเกม' : 'ใช้ชื่อ'} “{q.trim()}”</button>
          )}
        </div>
      )}
      {custom && <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="พิมพ์ชื่อเกม" aria-label="ชื่อเกม" className={box + ' mt-2'} />}
    </div>
  );
}
