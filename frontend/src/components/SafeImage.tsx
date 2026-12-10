import React, { useState } from 'react';
import { Home } from 'lucide-react';

interface SafeImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EFEBE2] via-[#E7E0D3] to-[#DDD3C3] dark:from-[#24211D] dark:via-[#1E1B18] dark:to-[#171512] text-[#7A7165] dark:text-[#A3998B] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Home className="w-7 h-7 mb-2 opacity-65 text-[#B08D57]" />
        <span className="text-xs font-medium tracking-wide max-w-[180px] leading-relaxed">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
