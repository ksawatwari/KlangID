'use client';

import React, { useState } from 'react';
import { DEMO_MODE } from '@/lib/escrow';
import { Menu, Moon, Sun, X } from 'lucide-react';

export type AppTab = 'marketplace' | 'create' | 'chat' | 'wallet' | 'orders' | 'policy' | 'faq' | 'admin';

interface NavbarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  activeOrderCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
}

export default function Navbar({
  activeTab,
  onSelectTab,
  activeOrderCount,
  isDark,
  onToggleTheme,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'marketplace', label: 'ตลาดไอดี' },
    { id: 'create', label: 'ลงขายบัญชี' },
    { id: 'chat', label: 'แชท' },
    { id: 'wallet', label: 'กระเป๋าเงิน' },
    {
      id: 'orders',
      label: activeOrderCount > 0 ? `ห้องคำสั่งซื้อ (${activeOrderCount})` : 'ห้องคำสั่งซื้อ',
    },
    { id: 'faq', label: 'คำถามที่พบบ่อย' },
    ...(DEMO_MODE ? [{ id: 'admin' as AppTab, label: 'แอดมิน (ทดสอบ)' }] : []),
    { id: 'policy', label: 'นโยบายความปลอดภัย' },
  ];

  const handleNavClick = (tab: AppTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E4E4E7] dark:border-zinc-800 bg-white/95 dark:bg-[#0F0F12]/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('marketplace')}
          className="text-xl font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5] whitespace-nowrap shrink-0 hover:text-[#991B1B] dark:hover:text-red-400 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#991B1B] rounded"
        >
          คลัง<span className="text-[#991B1B] dark:text-red-500">ไอดี</span>
        </button>

        {/* Zone 2: Concise single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="เมนูหลัก">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#991B1B] rounded ${
                  isActive
                    ? 'text-[#991B1B] dark:text-red-400 font-semibold'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-[#18181B] dark:hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#991B1B] dark:bg-red-500"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary theme toggle action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#18181B] text-[#18181B] dark:text-[#F4F4F5] hover:border-[#991B1B]/40 hover:bg-[#FEF2F2] dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#991B1B]"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-[#991B1B]" />
            )}
            <span>{isDark ? 'โหมดสว่าง' : 'โหมดมืด'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E4E4E7] dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#0F0F12] px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#FEF2F2] dark:bg-red-950/40 text-[#991B1B] dark:text-red-400 font-semibold'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
