import React from 'react';
import { computeGarmentColorVisual } from '../utils/commerce';

interface GarmentImagePreviewProps {
  src: string;
  alt: string;
  baseHex: string;
  selectedHex: string;
  isOriginalColor?: boolean;
  zoomed?: boolean;
  loading?: 'lazy' | 'eager';
  className?: string;
}

export const GarmentImagePreview: React.FC<GarmentImagePreviewProps> = ({
  src,
  alt,
  baseHex,
  selectedHex,
  isOriginalColor = true,
  zoomed = false,
  loading = 'eager',
  className = '',
}) => {
  const visual = computeGarmentColorVisual(baseHex, selectedHex, isOriginalColor);

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-[#F5EFE6] ${className}`}
      data-color-hex={visual.tintHex}
      data-color-shifted={visual.isShifted ? 'true' : 'false'}
    >
      {src ? (
        <img
          src={src}
          alt={alt}
          loading={loading}
          className={`w-full h-full object-cover object-center transition-all duration-500 ease-out ${
            zoomed ? 'scale-[1.28]' : 'scale-100'
          }`}
          style={{
            filter: visual.isShifted ? visual.filter : undefined,
          }}
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center transition-colors duration-300"
          style={{ backgroundColor: visual.tintHex || '#F5EFE6' }}
        >
          <span className="font-editorial text-sm text-[#3B2D26]/75 px-4 text-center">
            {alt}
          </span>
        </div>
      )}

      {visual.isShifted && src && (
        <>
          {/* Center-weighted studio color-grade mask that shifts garment hue while keeping outer studio borders clean */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-all duration-500 ease-out"
            style={{
              backgroundColor: visual.tintHex,
              opacity: visual.tintOpacity,
              mixBlendMode: visual.blendMode,
              WebkitMaskImage:
                'radial-gradient(ellipse 68% 72% at 50% 50%, rgba(0,0,0,0.96) 35%, rgba(0,0,0,0.48) 62%, transparent 86%)',
              maskImage:
                'radial-gradient(ellipse 68% 72% at 50% 50%, rgba(0,0,0,0.96) 35%, rgba(0,0,0,0.48) 62%, transparent 86%)',
            }}
          />
          {/* Soft ambient halo reflecting the chosen colorway */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-500"
            style={{
              background: `radial-gradient(circle at 50% 50%, transparent 56%, ${visual.tintHex}24 100%)`,
            }}
          />
        </>
      )}
    </div>
  );
};
