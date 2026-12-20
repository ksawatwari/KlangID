'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  ImagePlus,
  Loader2,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Listing } from '@/types/schema';
import {
  calculatePlatformFee,
  formatTHB,
  formatTHBCompact,
  GAME_TITLES,
  MIN_LISTING_PRICE_THB,
} from '@/lib/escrow';
import { compressImageToWebP, formatFileSize } from '@/lib/image-compression';
import MediaPreview from './MediaPreview';

import GameCombobox from './GameCombobox';

const MAX_LISTING_IMAGES = 20;
const SOFT_HIGH_VALUE_THRESHOLD_THB = 20000;

interface EditableImageItem {
  id: string;
  imageRef: string;
  fileName: string;
  compressedBytes: number | null;
}

export interface UpdateListingPayload {
  gameTitle: string;
  title: string;
  description: string;
  price: number;
  previewImages: string[];
  handoverNotes: string;
  accountHighlights: string[];
}

interface EditListingModalProps {
  listing: Listing;
  sellerCompletedDeals: number;
  onSave: (listingId: string, updates: UpdateListingPayload) => void;
  onClose: () => void;
}

export default function EditListingModal({
  listing,
  sellerCompletedDeals,
  onSave,
  onClose,
}: EditListingModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageSectionRef = useRef<HTMLDivElement | null>(null);

  const initialImages = useMemo<EditableImageItem[]>(
    () =>
      listing.previewImages.map((ref, idx) => ({
        id: `existing_${idx}_${ref.slice(0, 16)}`,
        imageRef: ref,
        fileName: `รูปภาพที่ ${idx + 1}`,
        compressedBytes: null,
      })),
    [listing.previewImages]
  );

  const [gameTitle, setGameTitle] = useState<string>(listing.gameTitle);
  const [title, setTitle] = useState(listing.title);
  const [description, setDescription] = useState(listing.description);
  const [priceInput, setPriceInput] = useState(String(listing.price));
  const [highlightsInput, setHighlightsInput] = useState(
    listing.accountHighlights.join(', ')
  );
  const [handoverNotes, setHandoverNotes] = useState(listing.handoverNotes);

  const [images, setImages] = useState<EditableImageItem[]>(initialImages);
  const [coverImageId, setCoverImageId] = useState<string | null>(
    initialImages[0]?.id ?? null
  );
  const [isCompressing, setIsCompressing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [imageMissingError, setImageMissingError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const gameOptions = useMemo(() => {
    const list = new Set<string>(GAME_TITLES);
    if (listing.gameTitle) list.add(listing.gameTitle);
    return Array.from(list);
  }, [listing.gameTitle]);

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

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);

    const remainingSlots = MAX_LISTING_IMAGES - images.length;
    if (remainingSlots <= 0) {
      setUploadError(`อัปโหลดรูปภาพได้สูงสุด ${MAX_LISTING_IMAGES} รูปต่อประกาศ`);
      return;
    }

    const imageFiles = Array.from(fileList)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, remainingSlots);

    if (imageFiles.length === 0) {
      setUploadError('กรุณาเลือกไฟล์รูปภาพเท่านั้น (JPG, PNG, WebP)');
      return;
    }

    if (fileList.length > remainingSlots) {
      setUploadError(
        `เพิ่มได้อีก ${remainingSlots} รูปเท่านั้น ระบบจะนำเข้าเฉพาะ ${remainingSlots} รูปแรก`
      );
    }

    setIsCompressing(true);
    try {
      const added: EditableImageItem[] = [];
      for (const file of imageFiles) {
        const compressed = await compressImageToWebP(file);
        added.push({
          id: compressed.id,
          imageRef: compressed.dataUrl,
          fileName: compressed.fileName,
          compressedBytes: compressed.compressedBytes,
        });
      }

      setImages((prev) => {
        const next = [...prev, ...added];
        if (!coverImageId && next.length > 0) {
          setCoverImageId(next[0].id);
        }
        return next;
      });
      if (added.length > 0) {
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
    setImages((prev) => {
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

    if (images.length === 0) {
      setImageMissingError(true);
      setFormError('กรุณามีรูปภาพบัญชีเกมอย่างน้อย 1 รูป ก่อนบันทึกการแก้ไข');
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
      setFormError('กรุณาอธิบายรายละเอียดบัญชีเกมอย่างน้อย 15 ตัวอักษร');
      return;
    }
    if (numericPrice < MIN_LISTING_PRICE_THB) {
      setFormError(`กรุณากำหนดราคาขายขั้นต่ำ ${MIN_LISTING_PRICE_THB} บาท`);
      return;
    }
    if (!handoverNotes.trim()) {
      setFormError('กรุณาระบุขั้นตอนการส่งมอบและการเปลี่ยนรหัสผ่านสำหรับผู้ซื้อ');
      return;
    }

    const orderedImages = [...images].sort((a, b) => {
      if (a.id === coverImageId) return -1;
      if (b.id === coverImageId) return 1;
      return 0;
    });

    const highlights = highlightsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);

    onSave(listing.id, {
      gameTitle,
      title: title.trim(),
      description: description.trim(),
      price: numericPrice,
      previewImages: orderedImages.map((img) => img.imageRef),
      handoverNotes: handoverNotes.trim(),
      accountHighlights: highlights,
    });
  };

  const netIfSellerPaysAll = Math.max(0, numericPrice - feeInfo.feeAmount);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-listing-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#E4E4E7] dark:border-zinc-800 bg-white dark:bg-[#18181B] shadow-2xl">
        {/* Modal Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-4 px-6 py-4 border-b border-[#E4E4E7] dark:border-zinc-800 bg-white/95 dark:bg-[#18181B]/95 backdrop-blur-sm">
          <div>
            <p className="text-xs font-semibold text-[#991B1B] dark:text-red-400">
              จัดการประกาศขายของคุณ
            </p>
            <h2
              id="edit-listing-title"
              className="text-lg sm:text-xl font-bold text-[#18181B] dark:text-[#F4F4F5]"
            >
              แก้ไขรายละเอียดประกาศ
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างแก้ไขประกาศ"
            className="p-2 rounded-lg border border-[#E4E4E7] dark:border-zinc-700 text-zinc-500 hover:text-[#18181B] dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="edit-listing-game"
                className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200"
              >
                ชื่อเกม
              </label>
              <GameCombobox value={gameTitle} onChange={setGameTitle} />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-listing-price"
                className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200"
              >
                ราคาตั้งขาย (บาท · ขั้นต่ำ {MIN_LISTING_PRICE_THB} บาท)
              </label>
              <input
                id="edit-listing-price"
                type="text"
                inputMode="numeric"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value.replace(/[^\d]/g, ''))}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
              />
              {numericPrice > 0 && numericPrice < MIN_LISTING_PRICE_THB && (
                <p className="text-xs text-[#991B1B] dark:text-red-400 font-medium">
                  ราคาตั้งขายขั้นต่ำต้องไม่น้อยกว่า {MIN_LISTING_PRICE_THB} บาท
                </p>
              )}
              {numericPrice >= SOFT_HIGH_VALUE_THRESHOLD_THB && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  รายการมูลค่าสูง แนะนำแนบหลักฐานประวัติเติมเงินในภาพประกอบ
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edit-listing-title-input"
              className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200"
            >
              หัวข้อประกาศขาย
            </label>
            <input
              id="edit-listing-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edit-listing-desc"
              className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200"
            >
              รายละเอียดบัญชีเกม
            </label>
            <textarea
              id="edit-listing-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edit-listing-highlights"
              className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200"
            >
              จุดเด่นสำคัญ (คั่นด้วยเครื่องหมายจุลภาค ,)
            </label>
            <input
              id="edit-listing-highlights"
              type="text"
              value={highlightsInput}
              onChange={(e) => setHighlightsInput(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
            />
          </div>

          {/* Image Management (1 to 20 Images + Cover Selection + Client-Side WebP Compression) */}
          <div ref={imageSectionRef} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200">
                จัดการรูปภาพบัญชีเกม (บังคับอย่างน้อย 1 รูป · สูงสุด {MAX_LISTING_IMAGES} รูป)
              </label>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  imageMissingError && images.length === 0
                    ? 'text-[#991B1B] dark:text-red-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {images.length} / {MAX_LISTING_IMAGES} รูป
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
              className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                isDragging || (imageMissingError && images.length === 0)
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
              />

              <div className="flex flex-col items-center space-y-2">
                {isCompressing ? (
                  <Loader2 className="w-6 h-6 text-[#991B1B] dark:text-red-400 animate-spin" />
                ) : (
                  <ImagePlus className="w-6 h-6 text-[#991B1B] dark:text-red-400" />
                )}
                <p className="text-xs sm:text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                  {isCompressing
                    ? 'กำลังย่อขนาดและบีบอัดรูปภาพเป็น WebP...'
                    : 'เพิ่มรูปภาพใหม่ หรือลากไฟล์มาวางที่นี่'}
                </p>
                <button
                  type="button"
                  disabled={isCompressing || images.length >= MAX_LISTING_IMAGES}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  เพิ่มรูปภาพ
                </button>
              </div>
            </div>

            {imageMissingError && images.length === 0 && (
              <p
                role="alert"
                className="text-xs text-[#991B1B] dark:text-red-400 font-semibold flex items-center gap-1.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>กรุณามีรูปภาพบัญชีเกมอย่างน้อย 1 รูป ก่อนบันทึกการแก้ไข</span>
              </p>
            )}

            {uploadError && (
              <p className="text-xs text-[#991B1B] dark:text-red-400 font-medium">
                {uploadError}
              </p>
            )}

            {images.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                {images.map((img) => {
                  const isCover = img.id === coverImageId;
                  return (
                    <div
                      key={img.id}
                      className={`rounded-xl border overflow-hidden bg-white dark:bg-[#0F0F12] transition-all ${
                        isCover
                          ? 'border-[#991B1B] dark:border-red-500 ring-2 ring-[#991B1B]/25'
                          : 'border-[#E4E4E7] dark:border-zinc-800'
                      }`}
                    >
                      <div className="relative aspect-video bg-zinc-900 overflow-hidden">
                        <MediaPreview imageRef={img.imageRef} alt={img.fileName} />
                        {isCover && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#991B1B] text-white text-[10px] font-semibold">
                            รูปปก
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(img.id)}
                          aria-label={`ลบรูป ${img.fileName}`}
                          className="absolute top-2 right-2 p-1.5 rounded-md bg-black/75 hover:bg-[#991B1B] text-white transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="p-2 flex items-center justify-between gap-2 text-[11px]">
                        <span className="tabular-nums text-zinc-500 dark:text-zinc-400 truncate">
                          {img.compressedBytes !== null
                            ? formatFileSize(img.compressedBytes)
                            : 'รูปเดิม'}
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

          <div className="space-y-1.5">
            <label
              htmlFor="edit-listing-handover"
              className="block text-sm font-semibold text-[#18181B] dark:text-zinc-200"
            >
              ขั้นตอนการส่งมอบและการเปลี่ยนข้อมูลความปลอดภัย
            </label>
            <textarea
              id="edit-listing-handover"
              rows={2}
              value={handoverNotes}
              onChange={(e) => setHandoverNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E4E4E7] dark:border-zinc-700 bg-[#FAFAFA] dark:bg-[#0F0F12] text-[#18181B] dark:text-[#F4F4F5] focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
            />
          </div>

          {/* Live Fee Preview */}
          <div className="p-4 rounded-xl border border-[#E4E4E7] dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0F0F12] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <Calculator className="w-4 h-4 text-[#991B1B] dark:text-red-400 shrink-0" />
              <div className="space-y-0.5">
                <p className="font-semibold text-[#18181B] dark:text-[#F4F4F5] tabular-nums">
                  ตั้งขาย {formatTHBCompact(feeInfo.itemAmount)} · ค่าธรรมเนียมระบบ{' '}
                  {formatTHBCompact(feeInfo.feeAmount)}
                </p>
                <p className="text-zinc-500 dark:text-zinc-400">{feeInfo.tierLabel}</p>
              </div>
            </div>
            <p className="text-sm font-bold text-[#991B1B] dark:text-red-400 tabular-nums">
              รับสุทธิ (หากออกค่าธรรมเนียมเอง): {formatTHB(netIfSellerPaysAll)}
            </p>
          </div>

          {formError && (
            <div className="p-3.5 rounded-lg border border-red-300 dark:border-red-800 bg-[#FEF2F2] dark:bg-red-950/40 text-sm text-[#991B1B] dark:text-red-300">
              {formError}
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E4E4E7] dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-[#E4E4E7] dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isCompressing}
              className="px-5 py-2.5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-600 dark:hover:bg-red-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              บันทึกการแก้ไข
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
