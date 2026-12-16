import React, { useRef, useState } from 'react';
import { MessageSquareHeart, Send, X } from 'lucide-react';
import type { ChatMessage, Product, StoreConfig } from '../types';
import { requestAdvisorReply } from '../utils/aiClient';

interface AdvisorChatBubbleProps {
  products: Product[];
  config: StoreConfig;
}

const STARTER_QUESTIONS = [
  'Mi bebé tiene 4 meses, ¿qué talla le queda?',
  '¿Cómo funcionan envíos, pagos y facturación?',
  'Busco un body o vestido de algodón para regalar',
];

export const AdvisorChatBubble: React.FC<AdvisorChatBubbleProps> = ({
  products,
  config,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      text: `Hola mamá, soy tu Asesora ${config.storeName}. Pregúntame por tallas según meses o peso, envíos, formas de pago, cuidados del algodón orgánico o cualquier prenda del catálogo.`,
      timestamp: 'Ahora',
    },
  ]);
  const listRef = useRef<HTMLDivElement | null>(null);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: 'Ahora',
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    window.requestAnimationFrame(() => {
      listRef.current?.scrollTo({
        top: listRef.current.scrollHeight,
        behavior: 'smooth',
      });
    });

    const replyText = await requestAdvisorReply({
      message: trimmed,
      history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
      products,
      config,
    });

    const assistantMsg: ChatMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: replyText,
      timestamp: 'Ahora',
    };

    setMessages((prev) => [...prev, assistantMsg]);
    setLoading(false);

    window.requestAnimationFrame(() => {
      listRef.current?.scrollTo({
        top: listRef.current.scrollHeight,
        behavior: 'smooth',
      });
    });
  };

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-40 no-print">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          data-testid="advisor-open-button"
          aria-label="Abrir chat Asesora Babysolecito"
          className="inline-flex items-center gap-2 rounded-full bg-[#3B2D26] px-3.5 py-2.5 sm:px-4 sm:py-3 text-xs sm:text-sm font-medium text-[#FBF8F3] shadow-lg hover:bg-[#4F3D34] transition-colors min-h-[44px] cursor-pointer"
        >
          <MessageSquareHeart
            className="w-4 h-4 text-[#E6C79C]"
            aria-hidden="true"
          />
          <span>Asesora {config.storeName}</span>
        </button>
      ) : (
        <div
          data-testid="advisor-chat-panel"
          role="dialog"
          aria-label={`Asesora ${config.storeName}`}
          className="w-[330px] sm:w-[370px] rounded-2xl bg-[#FBF8F3] border border-[#3B2D26]/15 shadow-2xl overflow-hidden flex flex-col max-h-[520px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-[#3B2D26] text-[#FBF8F3]">
            <div className="flex items-center gap-2">
              <MessageSquareHeart
                className="w-4 h-4 text-[#E6C79C]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-medium">Asesora {config.storeName}</p>
                <p className="text-[11px] text-[#E6C79C]">
                  Tallas, envíos, pagos y catálogo
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar asesora"
              className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={listRef}
            className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FBF8F3]"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${
                  m.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#3B2D26] text-[#FBF8F3]'
                      : 'bg-white border border-[#3B2D26]/10 text-[#3B2D26]'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-3.5 py-2 bg-white border border-[#3B2D26]/10 text-xs text-[#766257]">
                  Buscando recomendación…
                </div>
              </div>
            )}

            {messages.length === 1 && (
              <div className="pt-2 space-y-1.5">
                <p className="text-[11px] text-[#766257]">
                  Consultas frecuentes:
                </p>
                {STARTER_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="block w-full text-left rounded-xl border border-[#3B2D26]/12 bg-white px-3 py-2 text-xs text-[#3B2D26] hover:bg-[#F5EFE6] transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2 p-3 border-t border-[#3B2D26]/10 bg-white"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ej: Mi bebé pesa 6 kg…"
              aria-label="Escribe tu consulta para la asesora"
              className="flex-1 rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs sm:text-sm text-[#3B2D26] focus:outline-none focus:border-[#B88B4E]"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Enviar mensaje"
              className="p-2.5 rounded-xl bg-[#3B2D26] text-[#FBF8F3] disabled:opacity-40 hover:bg-[#4F3D34] transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
