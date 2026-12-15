import React, { useRef } from 'react';
import { Globe, Lock, MessageCircle } from 'lucide-react';
import type { SocialLink, SocialPlatform } from '../types';
import { buildWhatsAppUrl } from '../utils/commerce';

interface FooterProps {
  storeName: string;
  whatsappNumber: string;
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
  socialLinks,
  onSecretTrigger,
}) => {
  const clicksRef = useRef<number[]>([]);

  const handleCopyrightClick = () => {
    const now = Date.now();
    const recent = clicksRef.current.filter((t) => now - t < 4000);
    recent.push(now);
    clicksRef.current = recent;
    if (recent.length >= 3) {
      clicksRef.current = [];
      onSecretTrigger();
    }
  };

  const whatsappHref = buildWhatsAppUrl(
    whatsappNumber,
    `Hola ${storeName} ✨ Quisiera más información sobre sus prendas.`
  );

  return (
    <footer className="py-12 bg-[#F5EFE6] border-t border-[#3B2D26]/10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-5 text-xs text-[#766257]">
        <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4">
          <span className="font-editorial text-lg font-medium text-[#3B2D26]">
            {storeName}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span>Suavidad orgánica para los primeros abrazos</span>
        </div>

        {/* Icon-Only Social & WhatsApp Links (zero visible phone numbers) */}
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#3B2D26]/15 bg-white/85 text-[#3B2D26] hover:bg-[#3B2D26] hover:text-[#FBF8F3] transition-colors"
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#3B2D26]/15 bg-white/85 text-[#3B2D26] hover:bg-[#3B2D26] hover:text-[#FBF8F3] transition-colors"
            >
              <SocialPlatformIcon platform={link.platform} />
            </a>
          ))}

          <button
            type="button"
            onClick={handleCopyrightClick}
            data-testid="footer-copyright"
            className="ml-2 text-xs text-[#766257] select-none cursor-pointer bg-transparent border-0 p-1"
          >
            © 2026 {storeName}
          </button>

          <button
            type="button"
            onClick={onSecretTrigger}
            data-testid="footer-admin-lock"
            aria-label="Acceso propietario"
            title="Modo administrador"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#766257]/55 hover:text-[#3B2D26] hover:bg-white/80 transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  );
};
