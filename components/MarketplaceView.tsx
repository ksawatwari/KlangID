'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { Listing, User } from '@/types/schema';
import {
  DEMO_MODE,
  calculateFeeSplitBreakdown,
  calculatePlatformFee,
  formatTHB,
  formatTHBCompact,
  formatThaiDateTime,
  GAME_TITLES,
} from '@/lib/escrow';
import MediaPreview from './MediaPreview';

type PriceRangeFilter = 'all' | 'under_2000' | '2000_to_3500' | 'over_3500';

interface MarketplaceViewProps {
  currentUserId: string;
  listings: Listing[];
  usersById: Record<string, User>;
  onCreateOrderFromListing: (listing: Listing) => void;
  onSimulateBuyerOrderForListing: (listing: Listing) => void;
  onChatSeller: (listing: Listing) => void;
  onNavigateToCreate: () => void;
  onNavigateToPolicy: () => void;
  onNavigateToMySelling: () => void;
}

import { BuyNoticeSheet, SellerSheet } from './Sheets';
import GameCombobox from './GameCombobox';

const QUICK_GAME_CATEGORIES = [
  { id: 'ALL', label: 'ทุกเกม' },
  { id: 'Valorant', label: 'Valorant' },
  { id: 'RoV (Arena of Valor)', label: 'RoV' },
  { id: 'Genshin Impact', label: 'Genshin Impact' },
  { id: 'Honkai: Star Rail', label: 'Honkai: Star Rail' },
  { id: 'Free Fire', label: 'Free Fire' },
] as const;

export default function MarketplaceView({
  currentUserId,
  listings,
  usersById,
  onCreateOrderFromListing,
  onSimulateBuyerOrderForListing,
  onChatSeller,
  onNavigateToCreate,
  onNavigateToPolicy,
  onNavigateToMySelling,
}: MarketplaceViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGame, setSelectedGame] = useState<string>('ALL');
  const [priceRange, setPriceRange] = useState<PriceRangeFilter>('all');
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  const availableGames = useMemo(() => {
    const set = new Set<string>(GAME_TITLES);
    listings.forEach((l) => set.add(l.gameTitle));
    return Array.from(set);
  }, [listings]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return listings.filter((listing) => {
      if (listing.status === 'REMOVED') return false;
      if (selectedGame !== 'ALL' && !listing.gameTitle.toLowerCase().includes(selectedGame.toLowerCase())) return false;

      if (priceRange === 'under_2000' && listing.price > 2000) return false;
      if (priceRange === '2000_to_3500' && (listing.price < 2000 || listing.price > 3500))
        return false;
      if (priceRange === 'over_3500' && listing.price <= 3500) return false;

      if (q) {
        const sellerName = usersById[listing.sellerId]?.displayName.toLowerCase() ?? '';
        const matches =
          listing.title.toLowerCase().includes(q) ||
          listing.gameTitle.toLowerCase().includes(q) ||
          listing.description.toLowerCase().includes(q) ||
          listing.gameTitle.toLowerCase().includes(q) ||
          sellerName.includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [listings, searchQuery, selectedGame, priceRange, usersById]);

  const [noticeFor, setNoticeFor] = useState<Listing | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const selectedSeller = selectedListing ? usersById[selectedListing.sellerId] : null;
  const selectedFeeInfo = selectedListing
    ? calculatePlatformFee(
        selectedListing.price,
        selectedSeller?.completedSellerTradesCount ?? 0
      )
    : null;
  const selectedSplitPreview =
    selectedListing && selectedFeeInfo
      ? calculateFeeSplitBreakdown(selectedListing.price, selectedFeeInfo.feeAmount, 50)
      : null;

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedGame('ALL');
    setPriceRange('all');
  };

  const detailImages = selectedListing?.previewImages ?? [];
  const totalDetailImages = detailImages.length;
  const safeImageIdx =
    totalDetailImages > 0 ? Math.min(activeImageIdx, totalDetailImages - 1) : 0;

  const handlePrevImage = () => {
    if (totalDetailImages <= 1) return;
    setActiveImageIdx((prev) => (prev - 1 + totalDetailImages) % totalDetailImages);
  };

  const handleNextImage = () => {
    if (totalDetailImages <= 1) return;
    setActiveImageIdx((prev) => (prev + 1) % totalDetailImages);
  };

  const handleCarouselTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleCarouselTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null || totalDetailImages <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) < 36) return;
    if (deltaX < 0) {
      handleNextImage();
    } else {
      handlePrevImage();
    }
  };

  const MAX_VISIBLE_DOTS = 7;
  const visibleDotIndices = useMemo(() => {
    if (totalDetailImages <= 1) return [];
    if (totalDetailImages <= MAX_VISIBLE_DOTS) {
      return Array.from({ length: totalDetailImages }, (_, idx) => idx);
    }
    let start = Math.max(0, safeImageIdx - Math.floor(MAX_VISIBLE_DOTS / 2));
    if (start + MAX_VISIBLE_DOTS > totalDetailImages) {
      start = Math.max(0, totalDetailImages - MAX_VISIBLE_DOTS);
    }
    return Array.from({ length: MAX_VISIBLE_DOTS }, (_, offset) => start + offset);
  }, [totalDetailImages, safeImageIdx]);

  return (
    <div className="space-y-10">
      {/* Pure Layout-Only Hero Banner (CSS Typography, Crimson/Charcoal Gradients & Crisp Borders — No Image Asset) */}
      <section className="relative rounded-2xl overflow-hidden border border-red-900/35 dark:border-zinc-800 bg-gradient-to-br from-[#1C0A0D] via-[#2B090E] to-[#111115] text-white px-5 py-9 sm:px-10 sm:py-14 lg:py-16">
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,rgba(185,28,28,0.42),transparent_65%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-red-500/40 to-transparent pointer-events-none"
        />

        {/* Centered Hero Content */}
        <div className="relative z-10 max-w-3xl mx-auto text-center flex flex-col items-center space-y-5 sm:space-y-6">
          

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
              ซื้อขายไอดีเกม ปลอดภัย ตรวจรับก่อนปล่อยเงิน
            </h1>
            
          </div>

          {/* Prominent Centered Primary & Secondary CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-1">
            <a
              href="#catalog"
              className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-base font-semibold shadow-lg shadow-red-950/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
            >
              <span>เลือกดูไอดีเกมเลย</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={onNavigateToCreate}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 backdrop-blur-xs text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              ลงขายบัญชีเกม
            </button>
          </div>

          {/* Quick Game Category Pills */}
          <div className="pt-2 flex flex-nowrap items-center gap-2 w-full overflow-x-auto no-scrollbar sm:justify-center -mx-5 px-5 sm:mx-0 sm:px-0">
            {QUICK_GAME_CATEGORIES.map((cat) => {
              const isActive = selectedGame === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedGame(cat.id);
                    const el = document.getElementById('catalog');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#991B1B] border-white shadow-sm'
                      : 'bg-white/10 text-zinc-100 border-white/20 hover:bg-white/20 hover:border-white/35'
                  }`}
                >
                  <Gamepad2 className="w-3.5 h-3.5" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

        </div>
      </section>

      <ul className="trust-strip">
        <li><ShieldCheck className="w-4 h-4" />เงินพักกลางจนกว่าคุณตรวจรับ</li>
        <li><CheckCircle2 className="w-4 h-4" />ตรวจรับได้ 24 ชั่วโมง</li>
        <li><button type="button" onClick={onNavigateToPolicy}>นโยบายป้องกันการดึงรหัสคืน</button></li>
      </ul>

      {/* Catalog Section with Streamlined Single Horizontal Filter Bar */}
      <section id="catalog" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-xl sm:text-2xl font-bold text-[#18181B] dark:text-[#F4F4F5]">
            บัญชีเกมพร้อมขายในตลาด
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
            แสดง {filteredListings.length} รายการ
          </p>
        </div>

        {/* Sleek Single-Row Filter Bar */}
        <div className="p-3 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B] flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาเกม สกิน แรงก์"
              aria-label="ค้นหารายการบัญชีเกม"
              className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
            />
          </div>

          <div className="lg:w-60"><GameCombobox filter value={selectedGame} onChange={setSelectedGame} extra={listings.map((l) => l.gameTitle)} /></div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#FAFAFA] dark:bg-[#0F0F12] border border-[#E4E4E7] dark:border-zinc-800 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'ทุกราคา' },
                { id: 'under_2000', label: '≤ 2,000' },
                { id: '2000_to_3500', label: '2,000–3,500' },
                { id: 'over_3500', label: '> 3,500' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPriceRange(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  priceRange === opt.id
                    ? 'bg-[#991B1B] text-white dark:bg-red-600'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-[#18181B] dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Minimalist 3-Column Game Cards Grid */}
        {filteredListings.length === 0 ? (
          <div className="p-12 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B] text-center space-y-3">
            <p className="text-base font-semibold text-[#18181B] dark:text-[#F4F4F5]">
              ไม่พบบัญชีเกมที่ตรงกับเงื่อนไขการค้นหา
            </p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              ลองล้างตัวกรอง
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              แสดงรายการทั้งหมด
            </button>
          </div>
        ) : (
          <div className="listing-grid grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            {filteredListings.map((listing) => {
              const seller = usersById[listing.sellerId];
              const isReserved = listing.status === 'RESERVED' || listing.status === 'SOLD';

              return (
                <article
                  key={listing.id}
                  onClick={() => {
                    setSelectedListing(listing);
                    setActiveImageIdx(0);
                  }}
                  className="group flex flex-col rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B] overflow-hidden transition-all duration-150 hover:-translate-y-0.5 hover:border-[#991B1B]/45 dark:hover:border-red-500/45 hover:shadow-md cursor-pointer"
                >
                  {/* 1. High-Contrast 16:9 Artwork with Subtle Game Label */}
                  <div className="relative aspect-video w-full bg-zinc-900 overflow-hidden">
                    <MediaPreview imageRef={listing.previewImages[0]} alt={listing.title} />
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-xs text-white text-[11px] font-semibold">
                      {listing.gameTitle}
                    </div>
                    {isReserved && (
                      <div className="absolute inset-0 bg-black/65 flex items-center justify-center p-4">
                        <span className="px-3 py-1.5 rounded-md bg-zinc-900/95 border border-zinc-700 text-xs font-semibold text-amber-300">
                          {listing.status === 'SOLD' ? 'ขายแล้ว' : 'กำลังดำเนินการในระบบกลาง'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 2, 3, 4: Clean 2-Line Title + Minimal Trust Indicator + Prominent Crimson Price */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <h3 className="text-base font-semibold text-[#18181B] dark:text-[#F4F4F5] leading-snug line-clamp-2 group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-colors">
                      {listing.title}
                    </h3>

                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E4E4E7] dark:border-zinc-800">
                      <div className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400 min-w-0">
                        {seller?.verificationStatus === 'VERIFIED' && (
                          <BadgeCheck className="w-4 h-4 text-[#991B1B] dark:text-red-400 shrink-0" />
                        )}
                        <span className="truncate hidden sm:inline">{seller?.displayName ?? 'ผู้ขาย'}</span>
                        <span aria-hidden="true" className="hidden sm:inline">·</span>
                        <span className="tabular-nums shrink-0">
                          {seller?.completedTradesCount ?? 0} ดีล
                        </span>
                      </div>

                      <p className="text-lg font-bold text-[#991B1B] dark:text-red-400 tabular-nums shrink-0">
                        {formatTHBCompact(listing.price)}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Listing Detail & Pre-Checkout Escrow Drawer Modal */}
      {selectedListing && selectedFeeInfo && selectedSplitPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="listing-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedListing(null);
          }}
        >
          <div className="w-full max-w-xl h-full overflow-y-auto bg-white dark:bg-[#18181B] border-l border-[#E4E4E7] dark:border-zinc-800 p-6 sm:p-8 flex flex-col justify-between gap-8">
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#991B1B] dark:text-red-400">
                    {selectedListing.gameTitle}
                  </p>
                  <h2
                    id="listing-drawer-title"
                    className="text-xl font-bold text-[#18181B] dark:text-[#F4F4F5] mt-1 leading-snug"
                  >
                    {selectedListing.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedListing(null)}
                  aria-label="ปิดหน้าต่างรายละเอียด"
                  className="p-2 rounded-lg border border-[#E4E4E7] dark:border-zinc-700 text-zinc-500 hover:text-[#18181B] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Interactive Image Carousel (Clean Single Image OR Multi-Image Arrows + Swipe + Max 7 Windowed Dots) */}
              <div className="space-y-3">
                <div
                  className="relative aspect-video w-full rounded-xl overflow-hidden bg-zinc-900 select-none touch-pan-y"
                  onTouchStart={handleCarouselTouchStart}
                  onTouchEnd={handleCarouselTouchEnd}
                  tabIndex={totalDetailImages > 1 ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (totalDetailImages <= 1) return;
                    if (e.key === 'ArrowLeft') {
                      e.preventDefault();
                      handlePrevImage();
                    } else if (e.key === 'ArrowRight') {
                      e.preventDefault();
                      handleNextImage();
                    }
                  }}
                >
                  <MediaPreview
                    imageRef={detailImages[safeImageIdx] ?? detailImages[0]}
                    alt={`${selectedListing.title} (${safeImageIdx + 1}/${Math.max(1, totalDetailImages)})`}
                  />

                  {totalDetailImages > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={handlePrevImage}
                        aria-label="รูปภาพก่อนหน้า"
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-[#991B1B] text-white backdrop-blur-xs flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={handleNextImage}
                        aria-label="รูปภาพถัดไป"
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-[#991B1B] text-white backdrop-blur-xs flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>

                      <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-xs text-white text-[11px] font-semibold tabular-nums">
                        {safeImageIdx + 1} / {totalDetailImages}
                      </span>
                    </>
                  )}
                </div>

                {totalDetailImages > 1 && (
                  <div className="flex items-center justify-center gap-2 pt-0.5">
                    <div
                      className="flex items-center justify-center gap-1.5"
                      role="tablist"
                      aria-label="เลือกรูปภาพประกอบประกาศ"
                    >
                      {visibleDotIndices.map((imgIdx, pos) => {
                        const isActive = imgIdx === safeImageIdx;
                        const isClippedEdge =
                          totalDetailImages > MAX_VISIBLE_DOTS &&
                          ((pos === 0 && imgIdx > 0) ||
                            (pos === visibleDotIndices.length - 1 &&
                              imgIdx < totalDetailImages - 1));

                        return (
                          <button
                            key={imgIdx}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            aria-label={`ดูรูปภาพที่ ${imgIdx + 1} จาก ${totalDetailImages}`}
                            onClick={() => setActiveImageIdx(imgIdx)}
                            className={`rounded-full transition-all cursor-pointer ${
                              isActive
                                ? 'w-6 h-2 bg-[#991B1B] dark:bg-red-500'
                                : isClippedEdge
                                ? 'w-1.5 h-1.5 bg-zinc-300 dark:bg-zinc-600 hover:bg-zinc-400'
                                : 'w-2 h-2 bg-zinc-300 dark:bg-zinc-600 hover:bg-zinc-400 dark:hover:bg-zinc-500'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Seller Trust Metadata */}
              <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-[#E4E4E7] dark:border-zinc-800 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    {selectedSeller?.displayName ?? 'ไม่ระบุ'}
                  </span>
                  {selectedSeller?.verificationStatus === 'VERIFIED' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#991B1B] dark:text-red-400">
                      <BadgeCheck className="w-4 h-4" />
                      ยืนยันตัวตนแล้ว
                    </span>
                  )}
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  ปิดดีลสำเร็จ {selectedSeller?.completedTradesCount ?? 0} ครั้ง · ข้อพิพาท{' '}
                  {selectedSeller?.disputeCount ?? 0} ครั้ง
                  {selectedSeller && <button type="button" onClick={() => setProfileOpen(true)} className="ml-2 underline text-[#991B1B] dark:text-red-400 font-semibold cursor-pointer">ดูโปรไฟล์</button>}
                </div>
              </div>

              {/* Description & Highlights */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                  รายละเอียดบัญชีเกม
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {selectedListing.description}
                </p>
                {selectedListing.accountHighlights.length > 0 && (
                  <ul className="space-y-1.5 pt-1">
                    {selectedListing.accountHighlights.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#991B1B] dark:text-red-400 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Handover Notes */}
              <div className="pt-4 border-t border-[#E4E4E7] dark:border-zinc-800 space-y-2">
                <h3 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                  เงื่อนไขการส่งมอบและการเปลี่ยนข้อมูลบัญชี
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {selectedListing.handoverNotes}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  ลงประกาศเมื่อ {formatThaiDateTime(selectedListing.createdAt)}
                </p>
              </div>

              {/* Transparent Escrow Fee Breakdown */}
              <div className="p-5 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0F0F12] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5] flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#991B1B] dark:text-red-400" />
                    ค่าธรรมเนียมระบบกลางและการแบ่งจ่าย
                  </h3>
                  {selectedFeeInfo.isLaunchPromo && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#991B1B] dark:text-red-400">
                      <Sparkles className="w-3.5 h-3.5" />
                      โปรผู้ขายใหม่
                    </span>
                  )}
                </div>

                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  ไม่มีค่าลงประกาศ
                </p>

                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-300">
                    <span>ราคาบัญชีเกม</span>
                    <span className="tabular-nums font-medium">
                      {formatTHB(selectedFeeInfo.itemAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-300">
                    <span>
                      ค่าธรรมเนียมรวม
                    </span>
                    <span className="tabular-nums font-medium">
                      {selectedFeeInfo.feeAmount === 0
                        ? 'ฟรี (0 บาท)'
                        : formatTHB(selectedFeeInfo.feeAmount)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#E4E4E7] dark:border-zinc-800 space-y-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    <p className="font-medium text-zinc-700 dark:text-zinc-300">
                      แบ่งคนละครึ่ง (ปรับได้ในห้องคำสั่งซื้อ)
                    </p>
                    <div className="flex items-center justify-between">
                      <span>ยอดผู้ซื้อชำระ (ตัวอย่าง 50%)</span>
                      <span className="tabular-nums font-semibold text-[#991B1B] dark:text-red-400">
                        {formatTHB(selectedSplitPreview.totalBuyerPayment)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>ยอดผู้ขายรับสุทธิ (ตัวอย่าง 50%)</span>
                      <span className="tabular-nums font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                        {formatTHB(selectedSplitPreview.netSellerPayout)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom CTA */}
            <div className="pt-4 border-t border-[#E4E4E7] dark:border-zinc-800 space-y-3">
              {selectedListing.status === 'ACTIVE' ? (
                selectedListing.sellerId === currentUserId ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedListing(null);
                        onNavigateToMySelling();
                      }}
                      className="w-full py-2.5 px-5 rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] hover:border-[#991B1B]/50 hover:text-[#991B1B] dark:hover:text-red-400 text-[#18181B] dark:text-[#F4F4F5] text-sm font-semibold transition-colors cursor-pointer"
                    >
                      จัดการประกาศขายของฉัน (แก้ไข / ลบ)
                    </button>
                    <button hidden={!DEMO_MODE}
                      type="button"
                      onClick={() => {
                        const target = selectedListing;
                        setSelectedListing(null);
                        onSimulateBuyerOrderForListing(target);
                      }}
                      className="w-full py-3 px-5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      จำลองมีผู้ซื้อ
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setNoticeFor(selectedListing);
                    }}
                    className="w-full py-3 px-5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    ซื้อเลย · {formatTHB(selectedListing.price)}
                  </button>
                )
              ) : (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-[#FEF2F2] dark:bg-red-950/40 text-[#991B1B] dark:text-red-300 text-sm">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>รายการนี้ถูกจองหรือขายแล้ว</span>
                </div>
              )}
              {selectedListing.sellerId !== currentUserId && (
                <button type="button" onClick={() => { const t = selectedListing; setSelectedListing(null); onChatSeller(t); }} className="w-full py-3 rounded-lg border-2 border-[#991B1B] dark:border-red-500 text-[#991B1B] dark:text-red-400 text-sm font-semibold cursor-pointer">
                  แชทกับผู้ขาย
                </button>
              )}
              <p className="text-xs text-center text-zinc-500 dark:text-zinc-400">
                {selectedListing.sellerId === currentUserId
                  ? 'ประกาศของคุณ'
                  : 'เงินพักกลางจนกว่าคุณตรวจรับ'}
              </p>
            </div>
          </div>
        </div>
      )}
      {noticeFor && <BuyNoticeSheet listing={noticeFor} onClose={() => setNoticeFor(null)} onConfirm={() => { const t = noticeFor; setNoticeFor(null); setSelectedListing(null); onCreateOrderFromListing(t); }} />}
      {profileOpen && selectedSeller && <SellerSheet seller={selectedSeller} listings={listings.filter((l) => l.sellerId === selectedSeller.id && l.status === 'ACTIVE')} onClose={() => setProfileOpen(false)} />}
    </div>
  );
}
