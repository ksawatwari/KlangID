'use client';
import React from 'react';
import { Home, PlusCircle, MessageCircle, Package, Wallet } from 'lucide-react';
import type { AppTab } from './Navbar';

const ITEMS = [
  ['marketplace', 'ตลาด', Home],
  ['create', 'ลงขาย', PlusCircle],
  ['chat', 'แชท', MessageCircle],
  ['wallet', 'เงิน', Wallet],
  ['orders', 'ออเดอร์', Package],
] as const;

export default function BottomNav({ activeTab, onSelectTab }: { activeTab: AppTab; onSelectTab: (t: AppTab) => void }) {
  return (
    <nav aria-label="เมนูล่าง" className="bottom-nav md:hidden">
      {ITEMS.map(([id, label, Icon]) => (
        <button key={id} type="button" aria-current={activeTab === id ? 'page' : undefined} onClick={() => { onSelectTab(id); window.scrollTo(0, 0); }}>
          <Icon className="w-6 h-6" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
