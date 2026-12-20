'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ShieldCheck } from 'lucide-react';
import { resolveListingImage } from '@/lib/media';

interface MediaPreviewProps {
  imageRef?: string;
  alt: string;
  className?: string;
  priority?: boolean;
}

export default function MediaPreview({
  imageRef,
  alt,
  className = '',
  priority = false,
}: MediaPreviewProps) {
  const [hasError, setHasError] = useState(false);
  const resolved = resolveListingImage(imageRef);

  if (!resolved || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 p-4 text-center ${className}`}
      >
        <ShieldCheck className="w-8 h-8 mb-2 opacity-60" />
        <span className="text-xs font-medium line-clamp-2 max-w-[14rem]">{alt}</span>
      </div>
    );
  }

  if (typeof resolved === 'string') {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={resolved}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <Image
      src={resolved}
      alt={alt}
      fill
      priority={priority}
      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`object-cover ${className}`}
    />
  );
}
