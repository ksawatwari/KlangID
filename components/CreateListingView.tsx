'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import {
  calculatePlatformFee,
  formatTHB,
  formatTHBCompact,
  GAME_TITLES,
  MIN_LISTING_PRICE_THB,
} from '@/lib/escrow';
import {
  compressImageToWebP,
  formatFileSize,
  type CompressedImageResult,
} from '@/lib/image-compression';

import GameCombobox from './GameCombobox';

const MAX_LISTING_IMAGES = 20;
const SOFT_HIGH_VALUE_THRESHOLD_THB = 20000;

interface CreateListingViewProps {
  sellerCompletedDeals: number;
  onCreateListing: (input: {
    gameTitle: string;
    title: string;
    description: string;
    price: number;
    previewImages: string[];
    handoverNotes: string;
    accountHighlights: string[];
  }) => void;
  onCancel: () => void;
}

export default function CreateListingView({
  sellerCompletedDeals,
  onCreateListing,
  onCancel,
}: CreateListingViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageSectionRef = useRef<HTMLDivElement | null>(null);

  const [gameTitle, setGameTitle] = useState<string>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [uploadedImages, setUploadedImages] = useState<CompressedImageResult[]>([]);
  const [coverImageId, setCoverImageId] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [imageMissingError, setImageMissingError] = useState(false);

  const [highlightsInput, setHighlightsInput] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const numericPrice = useMemo(() => {
    const cleaned = priceInput.replace(/[^\d]/g, '');
    if (!cleaned) return 0;
    const parsed = Number.parseInt(cleaned, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [priceInput]);

  const feeInfo = useMemo(
    () => calculatePlatformFee(numericPrice, sellerCompletedDeals),
    [numericPrice, sellerCompletedDeals]
  );


  const compressionStats = useMemo(() => {
    const originalTotal = uploadedImages.reduce((sum, img) => sum + img.originalBytes, 0);
    const compressedTotal = uploadedImages.reduce((sum, img) => sum + img.compressedBytes, 0);
    const savedPercent =
      originalTotal > 0
        ? Math.max(0, Math.round(((originalTotal - compressedTotal) / originalTotal) * 100))
        : 0;
    return { originalTotal, compressedTotal, savedPercent };
  }, [uploadedImages]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);

    const remainingSlots = MAX_LISTING_IMAGES - uploadedImages.length;
    if (remainingSlots <= 0) {
      setUploadError(`อัปโหลดรูปภาพได้สูงสุด ${MAX_LISTING_IMAGES} รูปต่อประกาศ`);
      return;
    }

    const imageFiles = Array.from(fileList)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, remainingSlots);

    if (imageFiles.length === 0) {
      setUploadError('กรุณาเลือกรูปเท่านั้น (JPG, PNG, WebP)');
      return;
    }

    if (fileList.length > remainingSlots) {
      setUploadError(
        `เลือกได้อีก ${remainingSlots} รูปเท่านั้น ระบบจะนำเข้าเฉพาะ ${remainingSlots} รูปแรก`
      );
    }

    setIsCompressing(true);
    try {
      const results: CompressedImageResult[] = [];
      for (const file of imageFiles) {
        const compressed = await compressImageToWebP(file);
        results.push(compressed);
      }

      setUploadedImages((prev) => {
        const next = [...prev, ...results];
        if (!coverImageId && next.length > 0) {
          setCoverImageId(next[0].id);
        }
        return next;
      });
      if (results.length > 0) {
        setImageMissingError(false);
        setFormError(null);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบีบอัดรูปภาพ'
      );
    } finally {
      setIsCompressing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveImage = (id: string) => {
    setUploadedImages((prev) => {
      const next = prev.filter((img) => img.id !== id);
      if (coverImageId === id) {
        setCoverImageId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setImageMissingError(false);

    if (uploadedImages.length === 0) {
      setImageMissingError(true);
      setFormError('ต้องมีอย่างน้อย 1 รูป');
      imageSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!gameTitle.trim()) {
      setFormError('กรุณาเลือกหรือพิมพ์ชื่อเกม');
      return;
    }
    if (!title.trim() || title.trim().length < 6) {
      setFormError('กรุณาระบุหัวข้อประกาศอย่างน้อย 6 ตัวอักษร');
      return;
    }
    if (!description.trim() || description.trim().length < 15) {
      setFormError('กรุณาอธิบายรายละเอียดอย่างน้อย 15 ตัวอักษร');
      return;
    }
    if (numericPrice < MIN_LISTING_PRICE_THB) {
      setFormError(`กรุณากำหนดราคาขายขั้นต่ำ ${MIN_LISTING_PRICE_THB}`);
      return;
    }
    if (!handoverNotes.trim()) {
      setFormError('กรุณาระบุขั้นตอนการส่งมอบและการเปลี่ยนรหัสผ่านสำหรับผู้ซื้อ');
      return;
    }

    const orderedImages = [...uploadedImages].sort((a, b) => {
      if (a.id === coverImageId) return -1;
      if (b.id === coverImageId) return 1;
      return 0;
    });

    const highlights = highlightsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);

    onCreateListing({
      gameTitle,
      title: title.trim(),
      description: description.trim(),
      price: numericPrice,
      previewImages: orderedImages.map((img) => img.dataUrl),
      handoverNotes: handoverNotes.trim(),
      accountHighlights: highlights,
    });
  };

  const netIfSellerPaysAll = Math.max(0, numericPrice - feeInfo.feeAmount);

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-8">
      <div className="space-y-1.5">
        
        <h1 className="text-2xl sm:text-3xl font-bold text-[#18181B] dark:text-[#F4F4F5]">
          ลงขายไอดี
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">ลงฟรี จ่ายค่าธรรมเนียมเมื่อขายได้</p>
      </div>

      {feeInfo.isLaunchPromo && (
        <p className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FEF2F2] dark:bg-red-950/35 text-sm font-semibold text-[#991B1B] dark:text-red-300">
          <Sparkles className="w-4 h-4 shrink-0" />
          โปรผู้ขายใหม่ เหลือ {feeInfo.promoRemainingDeals} ดีล
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-4">
          <section className="fcard"><h2 className="fh"><b>1</b>รูปภาพ</h2>{/* Multi-Image Upload with Client-Side WebP Compression & Minimum 1 Image Enforcement */}
          <div ref={imageSectionRef} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200">
                1–{MAX_LISTING_IMAGES} รูป
              </label>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  imageMissingError && uploadedImages.length === 0
                    ? 'text-[#991B1B] dark:text-red-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {uploadedImages.length} / {MAX_LISTING_IMAGES} รูป
              </span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void handleFilesSelected(e.dataTransfer.files);
              }}
              className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                isDragging || (imageMissingError && uploadedImages.length === 0)
                  ? 'border-[#991B1B] bg-[#FEF2F2] dark:border-red-500 dark:bg-red-950/30'
                  : 'border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => void handleFilesSelected(e.target.files)}
                className="sr-only"
                id="listing-images-input"
              />

              <div className="flex flex-col items-center space-y-2">
                {isCompressing ? (
                  <Loader2 className="w-7 h-7 text-[#991B1B] dark:text-red-400 animate-spin" />
                ) : (
                  <ImagePlus className="w-7 h-7 text-[#991B1B] dark:text-red-400" />
                )}
                <p className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                  {isCompressing
                    ? 'กำลังย่อรูป…'
                    : 'เพิ่มรูปบัญชี'}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  ย่อเป็น WebP ให้อัตโนมัติ
                </p>
                <button
                  type="button"
                  disabled={isCompressing || uploadedImages.length >= MAX_LISTING_IMAGES}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  เลือกรูป
                </button>
              </div>
            </div>

            {imageMissingError && uploadedImages.length === 0 && (
              <p
                role="alert"
                className="text-xs text-[#991B1B] dark:text-red-400 font-semibold flex items-center gap-1.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>ต้องมีอย่างน้อย 1 รูป</span>
              </p>
            )}

            {uploadError && (
              <p className="text-xs text-[#991B1B] dark:text-red-400 font-medium">
                {uploadError}
              </p>
            )}

            {uploadedImages.length > 0 && (
              <div className="px-4 py-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-[#FEF2F2] dark:bg-red-950/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#991B1B] dark:text-red-300">
                  แตะ “ตั้งเป็นรูปปก” ใต้รูป
                </span>
                <span className="tabular-nums text-zinc-700 dark:text-zinc-300">
                  จาก {formatFileSize(compressionStats.originalTotal)} เหลือ{' '}
                  <strong>{formatFileSize(compressionStats.compressedTotal)}</strong>{' '}
                  (ประหยัด {compressionStats.savedPercent}%)
                </span>
              </div>
            )}

            {uploadedImages.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                {uploadedImages.map((img) => {
                  const isCover = img.id === coverImageId;
                  return (
                    <div
                      key={img.id}
                      className={`group rounded-xl border overflow-hidden bg-white dark:bg-[#0F0F12] transition-all ${
                        isCover
                          ? 'border-[#991B1B] dark:border-red-500 ring-2 ring-[#991B1B]/25'
                          : 'border-[#E4E4E7] dark:border-zinc-800'
                      }`}
                    >
                      <div className="relative aspect-video bg-zinc-900 overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.dataUrl}
                          alt={img.fileName}
                          className="w-full h-full object-cover"
                        />
                        {isCover && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#991B1B] text-white text-[10px] font-semibold">
                            รูปปก
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(img.id)}
                          aria-label={`ลบรูป ${img.fileName}`}
                          className="absolute top-2 right-2 p-1.5 rounded-md bg-black/70 hover:bg-[#991B1B] text-white transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="p-2 flex items-center justify-between gap-2 text-[11px]">
                        <span className="tabular-nums text-zinc-500 dark:text-zinc-400 truncate">
                          {formatFileSize(img.compressedBytes)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setCoverImageId(img.id)}
                          className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap cursor-pointer ${
                            isCover
                              ? 'text-[#991B1B] dark:text-red-400'
                              : 'text-zinc-600 dark:text-zinc-300 hover:text-[#991B1B] dark:hover:text-red-400'
                          }`}
                        >
                          <Star className={`w-3 h-3 ${isCover ? 'fill-current' : ''}`} />
                          <span>{isCover ? 'รูปปกหลัก' : 'ตั้งเป็นรูปปก'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          </section>
          <section className="fcard"><h2 className="fh"><b>2</b>เกมและราคา</h2>{/* Game & Free Price Input (Min 70 THB) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label
                htmlFor="listing-game"
                className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200"
              >
                ชื่อเกม
              </label>
              <GameCombobox value={gameTitle} onChange={setGameTitle} />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="listing-price"
                className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200"
              >
                ราคา (บาท)
              </label>
              <input
                id="listing-price"
                type="text"
                inputMode="numeric"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value.replace(/[^\d]/g, ''))}
                placeholder={`ขั้นต่ำ ${MIN_LISTING_PRICE_THB}`}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
              />
              {numericPrice > 0 && numericPrice < MIN_LISTING_PRICE_THB && (
                <p className="text-xs text-[#991B1B] dark:text-red-400 font-medium">
                  ขั้นต่ำ {MIN_LISTING_PRICE_THB} บาท
                </p>
              )}
              {numericPrice >= SOFT_HIGH_VALUE_THRESHOLD_THB && (
                <p className="text-xs text-amber-700 dark:text-amber-400 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>ราคาสูง แนะนำแนบหลักฐานการเติมเงิน</span>
                </p>
              )}
            </div>
          </div>

          </section>
          <section className="fcard"><h2 className="fh"><b>3</b>รายละเอียด</h2><div className="space-y-2">
            <label
              htmlFor="listing-title"
              className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200"
            >
              หัวข้อ
            </label>
            <input
              id="listing-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น Valorant Immortal 1 · สกิน 8 ชิ้น"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="listing-description"
              className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200"
            >
              รายละเอียด
            </label>
            <textarea
              id="listing-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="แรงก์ เลเวล สกิน และสถานะไอดี"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="listing-highlights"
              className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200"
            >
              จุดเด่น (คั่นด้วย ,)
            </label>
            <input
              id="listing-highlights"
              type="text"
              value={highlightsInput}
              onChange={(e) => setHighlightsInput(e.target.value)}
              placeholder="เซิร์ฟไทย, มีอีเมลแรก"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="listing-handover"
              className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200"
            >
              วิธีส่งมอบ
            </label>
            <textarea
              id="listing-handover"
              placeholder="เช่น ส่งรหัสในแชท แล้วช่วยเปลี่ยนอีเมล"
              rows={3}
              value={handoverNotes}
              onChange={(e) => setHandoverNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
            />
          </div>

          </section>
          <details className="text-xs text-zinc-500 dark:text-zinc-400">
            <summary className="cursor-pointer font-semibold text-[#991B1B] dark:text-red-400">ดูวิธีคิดค่าธรรมเนียม</summary>
            <ul className="mt-2 space-y-1">
              <li>2,000 บาทแรก 5%</li>
              <li>ส่วน 2,000–5,000 บาท 4%</li>
              <li>ส่วนเกิน 5,000 บาท 3%</li>
              <li>ขั้นต่ำ 10 บาท</li>
              <li>ผู้ขายใหม่ 2 ดีลแรก: ต่ำกว่า 500 ฟรี, ตั้งแต่ 500 คิด 1% (ไม่มีขั้นต่ำ)</li>
            </ul>
          </details>

          {formError && (
            <div className="p-3.5 rounded-lg border border-red-300 dark:border-red-800 bg-[#FEF2F2] dark:bg-red-950/40 text-sm text-[#991B1B] dark:text-red-300">
              {formError}
            </div>
          )}
        </div>

        <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-700 bg-white dark:bg-[#18181B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="tabular-nums">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">คุณได้รับ</p>
            <p className="text-2xl font-bold text-[#991B1B] dark:text-red-400">{formatTHB(netIfSellerPaysAll)}</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">หักค่าธรรมเนียม {formatTHBCompact(feeInfo.feeAmount)}</p>
          </div>

          <div className="flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-lg border border-[#E4E4E7] dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isCompressing}
              className="px-5 py-2.5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              เผยแพร่
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
