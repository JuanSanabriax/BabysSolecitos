import React from 'react';

interface Props {
  title: string;
  subtitle: string;
}

export const WebGLFallbackCard: React.FC<Props> = ({ title, subtitle }) => {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center rounded-2xl bg-[#F5EFE6] border border-[#3B2D26]/10 p-8 text-center">
      <svg
        viewBox="0 0 64 64"
        className="w-12 h-12 text-[#B88B4E] mb-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        aria-hidden="true"
      >
        <circle cx="32" cy="32" r="12" />
        <path d="M32 8v8M32 48v8M8 32h8M48 32h8M15 15l6 6M43 43l6 6M49 15l-6 6M21 43l-6 6" />
      </svg>
      <p className="font-editorial text-2xl text-[#3B2D26]">{title}</p>
      <p className="text-sm text-[#766257] mt-1 max-w-xs">{subtitle}</p>
    </div>
  );
};
