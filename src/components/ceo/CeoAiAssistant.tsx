import React, { useEffect, useRef, useState } from 'react';
import { Plus, Send, Sparkles, X } from 'lucide-react';
import type { OrderInvoice, Product, StoreConfig } from '../../types';
import { requestCeoCopilotReply } from '../../utils/aiClient';
import { formatCurrency } from '../../utils/commerce';

interface CeoAiAssistantProps {
  products: Product[];
  orders: OrderInvoice[];
  config: StoreConfig;
  onCreateProduct: (product: Product) => Promise<void> | void;
}

interface CopilotMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  draftProduct?: Product;
  published?: boolean;
}

export const CeoAiAssistant: React.FC<CeoAiAssistantProps> = ({
  products,
  orders,
  config,
  onCreateProduct,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [messages, setMessages] = useState<CopilotMsg[]>([
    {
      id: 'ceo-welcome',
      role: 'assistant',
      text: `Hola CEO. Puedo crear nuevas prendas en tu catálogo al instante, sugerir campañas para TikTok/Instagram o revisar el stock de ${config.storeName}.`,
    },
  ]);

  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, open, busy]);

  const sendPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || busy) return;

    const userMsg: CopilotMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setBusy(true);

    try {
      const response = await requestCeoCopilotReply({
        prompt: clean,
        products,
        orders,
        config,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: response.text,
          draftProduct: response.draftProduct,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handlePublishDraft = async (msgId: string, product: Product) => {
    await onCreateProduct(product);
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, published: true } : m))
    );
  };

  return (
    <div className="fixed bottom-5 right-5 z-30 no-print">
      {open && (
        <div
          data-testid="ceo-ai-panel"
          className="mb-3 w-[340px] sm:w-[390px] rounded-3xl bg-white border border-[#2C221E]/12 shadow-2xl overflow-hidden flex flex-col max-h-[min(560px,calc(100vh-7rem))]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 bg-[#2C221E] text-[#F5F3EE]">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#E6C79C]" aria-hidden="true" />
              <span className="text-xs font-semibold tracking-wide">
                Copiloto IA · CEO
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar asistente IA"
              className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Quick Action Chips */}
          <div className="flex flex-wrap gap-1.5 px-4 py-2.5 bg-[#F5F3EE] border-b border-[#2C221E]/8">
            {[
              'Crea un pijama crema a $14',
              'Idea promoción TikTok',
              'Stock bajo',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void sendPrompt(chip)}
                className="rounded-lg bg-white border border-[#2C221E]/12 px-2.5 py-1 text-[11px] font-medium text-[#2C221E] hover:bg-[#E6C79C]/35 cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#2C221E] text-[#F5F3EE]'
                      : 'bg-[#F5F3EE] text-[#2C221E]'
                  }`}
                >
                  {m.text}
                </div>

                {m.draftProduct && (
                  <div className="mt-2 w-[88%] rounded-2xl border border-[#2C221E]/12 bg-white p-3 space-y-2 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#2C221E] truncate">
                        {m.draftProduct.name}
                      </span>
                      <span className="font-mono-tabular font-semibold text-[#2C221E]">
                        {formatCurrency(m.draftProduct.price)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6E5C52] line-clamp-2">
                      {m.draftProduct.description}
                    </p>
                    <button
                      type="button"
                      disabled={Boolean(m.published)}
                      onClick={() => void handlePublishDraft(m.id, m.draftProduct!)}
                      data-testid="ceo-ai-publish-draft-btn"
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2C221E] py-2 text-[11px] font-medium text-[#F5F3EE] disabled:bg-[#5E755F] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {m.published
                          ? 'Publicada en el catálogo'
                          : 'Publicar prenda en catálogo'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <p className="text-[11px] text-[#6E5C52] italic">
                Analizando catálogo y ventas…
              </p>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendPrompt(input);
            }}
            className="flex items-center gap-2 p-3 border-t border-[#2C221E]/8 bg-white"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ej: Crea un body celeste a $12…"
              data-testid="ceo-ai-input"
              className="flex-1 rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs text-[#2C221E]"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              data-testid="ceo-ai-send"
              aria-label="Enviar consulta a IA"
              className="rounded-xl bg-[#2C221E] p-2 text-[#F5F3EE] disabled:opacity-45 cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        data-testid="ceo-ai-toggle"
        className="inline-flex items-center gap-2 rounded-full bg-[#2C221E] px-5 py-3 text-xs font-semibold text-[#F5F3EE] shadow-lg hover:bg-[#42342E] transition-colors cursor-pointer"
      >
        <Sparkles className="w-4 h-4 text-[#E6C79C]" aria-hidden="true" />
        <span>Preguntar a la IA</span>
      </button>
    </div>
  );
};
