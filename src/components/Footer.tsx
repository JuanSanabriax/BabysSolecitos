import React, { useRef } from 'react';
import { Globe, MessageCircle } from 'lucide-react';
import type { SocialLink, SocialPlatform } from '../types';
import { buildWhatsAppUrl } from '../utils/commerce';

interface FooterProps {
  storeName: string;
  whatsappNumber: string;
  editorialQuote?: string;
  socialLinks: SocialLink[];
  onSecretTrigger: () => void;
}

const SocialPlatformIcon: React.FC<{ platform: SocialPlatform }> = ({ platform }) => {
  if (platform === 'instagram') {
    return (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  if (platform === 'tiktok') {
    return (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.7a8.18 8.18 0 0 0 4.78 1.52V6.77a4.85 4.85 0 0 1-1.01-.08z" />
      </svg>
    );
  }
  if (platform === 'facebook') {
    return (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M15.12 5.32H17V2.14A26.11 26.11 0 0 0 14.26 2c-2.72 0-4.58 1.66-4.58 4.7v2.62H6.61v3.56h3.07V22h3.68v-9.12h3.06l.46-3.56h-3.52V6.65c0-1.05.29-1.73 1.76-1.73z" />
      </svg>
    );
  }
  if (platform === 'youtube') {
    return (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.52 3.5 12 3.5 12 3.5s-7.52 0-9.38.55A3.02 3.02 0 0 0 .5 6.19 31.3 31.3 0 0 0 0 12a31.3 31.3 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.86.55 9.38.55 9.38.55s7.52 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14A31.3 31.3 0 0 0 24 12a31.3 31.3 0 0 0-.5-5.81zM9.6 15.6V8.4l6.27 3.6-6.27 3.6z" />
      </svg>
    );
  }
  return <Globe className="w-4 h-4" aria-hidden="true" />;
};

export const Footer: React.FC<FooterProps> = ({
  storeName,
  whatsappNumber,
  editorialQuote,
  socialLinks,
  onSecretTrigger,
}) => {
  const clicksRef = useRef<number[]>([]);

  // 100% hidden CEO entry: 5 consecutive clicks within 5 seconds on "© 2026 Babysolecito"
  const handleCopyrightClick = () => {
    const now = Date.now();
    const recent = clicksRef.current.filter((t) => now - t < 5000);
    recent.push(now);
    clicksRef.current = recent;
    if (recent.length >= 5) {
      clicksRef.current = [];
      onSecretTrigger();
    }
  };

  const whatsappHref = buildWhatsAppUrl(
    whatsappNumber,
    `Hola ${storeName} ✨ Quisiera más información sobre sus prendas.`
  );

  return (
    <footer className="py-12 pb-28 sm:pb-14 bg-[#F5EFE6] border-t border-[#3B2D26]/10 no-print">
      <div className="mx-auto max-w-7xl px-5 sm:px-10 flex flex-col sm:flex-row items-center justify-between gap-5 text-xs text-[#766257]">
        <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 text-center sm:text-left">
          <span className="font-editorial text-lg font-medium text-[#3B2D26]">
            {storeName}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span>
            {editorialQuote?.trim() ||
              'Algodón orgánico certificado para sus primeros abrazos'}
          </span>
        </div>

        {/* Icon-Only Social & WhatsApp Links + 100% hidden copyright admin trigger (NO visible lock/admin button) */}
        <div
          className="flex items-center gap-2.5"
          data-testid="footer-social-icons"
          aria-label="Redes sociales y contacto"
        >
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="footer-whatsapp-link"
            aria-label="WhatsApp"
            title="WhatsApp"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#3B2D26]/15 bg-white/90 text-[#3B2D26] hover:bg-[#3B2D26] hover:text-[#FBF8F3] transition-colors"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
          </a>

          {socialLinks.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              data-testid={`footer-social-${link.platform}`}
              aria-label={link.label}
              title={link.label}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#3B2D26]/15 bg-white/90 text-[#3B2D26] hover:bg-[#3B2D26] hover:text-[#FBF8F3] transition-colors"
            >
              <SocialPlatformIcon platform={link.platform} />
            </a>
          ))}

          <button
            type="button"
            onClick={handleCopyrightClick}
            data-testid="footer-copyright"
            className="ml-2 text-xs text-[#766257] select-none cursor-default bg-transparent border-0 p-1"
          >
            © 2026 {storeName}
          </button>
        </div>
      </div>
    </footer>
  );
};
