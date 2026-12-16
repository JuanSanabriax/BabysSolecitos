import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  CreditCard,
  FileText,
  Image as ImageIcon,
  Landmark,
  MessageCircle,
  Printer,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import type {
  BillingType,
  OrderInvoice,
  OrderLineItem,
  PaymentMethod,
  StoreConfig,
} from '../types';
import {
  buildWhatsAppInvoiceMessage,
  buildWhatsAppUrl,
  formatCurrency,
  generateOrderNumber,
  inferColorName,
  validateCouponCode,
  type CartSummary,
} from '../utils/commerce';
import { compressImageFile } from '../utils/imageCompress';

export const PrintableOfficialInvoice: React.FC<{
  order: OrderInvoice;
  config: StoreConfig;
  isDraft?: boolean;
}> = ({ order, config, isDraft = false }) => {
  const paymentLabels: Record<PaymentMethod, string> = {
    transferencia: 'Transferencia Bancaria',
    tarjeta: 'Tarjeta / Link de Pago',
    contraentrega: 'Pago Contra Entrega',
  };

  return (
    <div
      id="official-invoice-print"
      className="rounded-2xl bg-white border border-[#3B2D26]/15 p-6 sm:p-8 text-[#1C1613] shadow-sm space-y-6"
    >
      {/* Invoice Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#3B2D26]/12">
        <div className="flex items-center gap-3">
          <img
            src={config.logoUrl || '/assets/babysolecito-sun-boutique.jpg'}
            alt={config.storeName}
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-full object-cover border border-[#3B2D26]/10"
          />
          <div>
            <h3 className="font-editorial text-2xl font-medium text-[#1C1613]">
              {config.storeName}
            </h3>
            <p className="text-[11px] text-[#6E5C52] font-mono-tabular">
              RUC: {config.businessRuc}
            </p>
            <p className="text-[11px] text-[#6E5C52]">{config.businessAddress}</p>
          </div>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#766257]">
            {isDraft ? 'Vista Previa de Factura' : 'Comprobante / Factura Oficial'}
          </p>
          <p
            className="font-mono-tabular text-base font-semibold text-[#1C1613]"
            data-testid="invoice-order-number"
          >
            {order.orderNumber}
          </p>
          <p className="text-[11px] text-[#6E5C52] font-mono-tabular">
            {new Date(order.createdAt).toLocaleDateString('es-EC', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          </p>
        </div>
      </div>

      {/* Customer & Delivery Data */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="space-y-1">
          <p className="font-semibold uppercase tracking-[0.1em] text-[#766257] text-[10px]">
            Facturar a
          </p>
          <p className="font-medium text-[#1C1613]">
            {order.customerName || 'Consumidor Final'}
          </p>
          <p className="font-mono-tabular text-[#5D4C42]">
            {order.billingType === 'consumidor-final'
              ? 'Consumidor Final · 9999999999999'
              : `Cédula / RUC: ${order.taxId || 'Pendiente'}`}
          </p>
          {order.email && <p className="text-[#5D4C42]">{order.email}</p>}
          {order.phone && <p className="font-mono-tabular text-[#5D4C42]">Tel: {order.phone}</p>}
        </div>

        <div className="space-y-1">
          <p className="font-semibold uppercase tracking-[0.1em] text-[#766257] text-[10px]">
            Entrega y Pago
          </p>
          <p className="text-[#1C1613]">
            {order.city || 'Ciudad'} · {order.address || 'Dirección de entrega'}
          </p>
          {order.reference && (
            <p className="text-[#5D4C42]">Ref: {order.reference}</p>
          )}
          <p className="text-[#5D4C42]">Pago: {paymentLabels[order.paymentMethod]}</p>
        </div>
      </div>

      {/* Itemized Table */}
      <div className="overflow-x-auto border-y border-[#3B2D26]/12">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#3B2D26]/10 text-[11px] uppercase tracking-[0.08em] text-[#766257]">
              <th className="py-2.5 pr-3 font-medium">Prenda</th>
              <th className="py-2.5 px-2 font-medium text-center">Cant.</th>
              <th className="py-2.5 pl-2 font-medium text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#3B2D26]/8">
            {order.items.map((item, idx) => (
              <tr key={`${item.productId}-${item.size}-${idx}`}>
                <td className="py-2.5 pr-3">
                  <p className="font-medium text-[#1C1613]">{item.name}</p>
                  <p className="text-[11px] text-[#6E5C52]">
                    Talla {item.size} · {item.colorName} (
                    <span className="font-price-editorial text-xs font-medium">
                      {formatCurrency(item.unitPrice)}
                    </span>
                    )
                  </p>
                </td>
                <td className="py-2.5 px-2 text-center font-mono-tabular">
                  {item.quantity}
                </td>
                <td className="py-2.5 pl-2 text-right font-price-editorial text-base font-semibold text-[#1C1613]">
                  {formatCurrency(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="space-y-1.5 text-xs sm:text-sm">
        <div className="flex justify-between items-baseline text-[#5D4C42]">
          <span>Subtotal prendas</span>
          <span className="font-price-editorial text-base font-medium text-[#1C1613]">
            {formatCurrency(order.subtotal)}
          </span>
        </div>
        {order.discountAmount > 0 && (
          <div className="flex justify-between items-baseline text-[#5E755F]">
            <span>
              Descuento promocional{order.couponCode ? ` (${order.couponCode})` : ''}
            </span>
            <span className="font-price-editorial text-base font-medium">
              -{formatCurrency(order.discountAmount)}
            </span>
          </div>
        )}
        <div className="flex justify-between items-baseline text-[#5D4C42]">
          <span>Envío asegurado</span>
          <span className="font-price-editorial text-base font-medium text-[#1C1613]">
            {formatCurrency(order.shippingCost)}
          </span>
        </div>
        <div className="flex justify-between items-baseline text-base font-semibold text-[#1C1613] pt-2 border-t border-[#3B2D26]/12">
          <span>TOTAL</span>
          <span
            className="font-price-editorial text-2xl font-semibold text-[#1C1613]"
            data-testid="invoice-grand-total"
          >
            {formatCurrency(order.total)}
          </span>
        </div>
      </div>

      {order.giftNote.trim() && (
        <div className="rounded-xl bg-[#FBF8F3] border border-[#3B2D26]/10 p-3 text-xs text-[#5D4C42]">
          <strong>Dedicatoria:</strong> {order.giftNote}
        </div>
      )}

      {order.paymentMethod === 'transferencia' && order.transferReceiptUrl && (
        <div className="rounded-xl bg-[#FBF8F3] border border-[#3B2D26]/12 p-3 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5E755F]">
            Comprobante de transferencia adjuntado
          </p>
          <img
            src={order.transferReceiptUrl}
            alt="Comprobante de transferencia"
            className="max-h-40 rounded-lg border border-[#3B2D26]/10 object-contain bg-white"
          />
        </div>
      )}

      <p className="text-[11px] text-[#766257] pt-2 border-t border-[#3B2D26]/10">
        Documento comercial oficial emitido por {config.storeName}. Gracias por confiar la primera ropita de tu bebé a nuestras manos.
      </p>
    </div>
  );
};

interface CheckoutInvoiceViewProps {
  config: StoreConfig;
  summary: CartSummary;
  giftNote: string;
  appliedCouponCode: string;
  onApplyCouponCode: (code: string) => void;
  onGiftNoteChange: (note: string) => void;
  onBackToCatalog: () => void;
  onSubmitOrder: (order: OrderInvoice) => Promise<void>;
}

export const CheckoutInvoiceView: React.FC<CheckoutInvoiceViewProps> = ({
  config,
  summary,
  giftNote,
  appliedCouponCode,
  onApplyCouponCode,
  onGiftNoteChange,
  onBackToCatalog,
  onSubmitOrder,
}) => {
  const [billingType, setBillingType] = useState<BillingType>('consumidor-final');
  const [customerName, setCustomerName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [reference, setReference] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transferencia');
  const [transferReceiptUrl, setTransferReceiptUrl] = useState('');
  const [receiptInfo, setReceiptInfo] = useState('');
  const receiptInputRef = useRef<HTMLInputElement | null>(null);
  const [couponInput, setCouponInput] = useState(appliedCouponCode);
  const [couponError, setCouponError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderInvoice | null>(null);

  const lineItemsForOrder: OrderLineItem[] = useMemo(
    () =>
      summary.lineItems.map((l) => ({
        productId: l.product.id,
        name: l.product.name,
        size: l.size,
        colorName: l.colorName || inferColorName(l.product.garmentColor, l.product.colorName),
        quantity: l.quantity,
        unitPrice: l.product.price,
        lineTotal: l.lineTotal,
        imageUrl: l.product.imageUrl,
      })),
    [summary.lineItems]
  );

  const previewOrder: OrderInvoice = useMemo(
    () => ({
      id: 'preview',
      orderNumber: 'BS-BORRADOR',
      status: 'Pendiente',
      billingType,
      customerName: customerName.trim() || 'Consumidor Final',
      taxId: billingType === 'consumidor-final' ? '9999999999999' : taxId.trim(),
      email: email.trim(),
      phone: phone.trim(),
      city: city.trim(),
      address: address.trim(),
      reference: reference.trim(),
      giftNote,
      paymentMethod,
      transferReceiptUrl: paymentMethod === 'transferencia' ? transferReceiptUrl : '',
      couponCode: appliedCouponCode,
      subtotal: summary.subtotal,
      discountAmount: summary.discountAmount,
      shippingCost: summary.shippingCost,
      total: summary.total,
      items: lineItemsForOrder,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    [
      billingType,
      customerName,
      taxId,
      email,
      phone,
      city,
      address,
      reference,
      giftNote,
      paymentMethod,
      transferReceiptUrl,
      appliedCouponCode,
      summary,
      lineItemsForOrder,
    ]
  );

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    try {
      const { dataUrl, sizeKb } = await compressImageFile(file, 220 * 1024);
      setTransferReceiptUrl(dataUrl);
      setReceiptInfo(`Comprobante adjuntado (${sizeKb} KB).`);
    } catch {
      setFormError('No pudimos procesar la imagen del comprobante. Intenta con otra captura.');
    }
  };

  const handleApplyCoupon = () => {
    const clean = couponInput.trim().toUpperCase();
    if (!clean) {
      onApplyCouponCode('');
      setCouponError('');
      return;
    }
    const found = validateCouponCode(clean, config.coupons ?? []);
    if (!found) {
      setCouponError('Cupón no válido o inactivo.');
      return;
    }
    setCouponError('');
    onApplyCouponCode(found.code);
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (lineItemsForOrder.length === 0) {
      setFormError('Tu bolsa está vacía. Agrega al menos una prenda.');
      return;
    }
    if (customerName.trim().length < 2) {
      setFormError('Ingresa tu nombre completo o Razón Social.');
      return;
    }
    if (billingType === 'datos-factura') {
      if (taxId.trim().length < 10) {
        setFormError('Ingresa una Cédula o RUC válido (mínimo 10 dígitos).');
        return;
      }
      if (phone.trim().length < 7) {
        setFormError('Para factura con datos, el teléfono / WhatsApp de contacto es obligatorio.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setFormError('Para factura con datos, ingresa un correo electrónico válido.');
        return;
      }
    }
    if (city.trim().length < 2 || address.trim().length < 5) {
      setFormError('Ingresa tu ciudad y dirección exacta de entrega.');
      return;
    }
    if (paymentMethod === 'transferencia' && !transferReceiptUrl) {
      setFormError(
        'Adjunta la captura del comprobante de transferencia para finalizar tu compra.'
      );
      return;
    }

    setSubmitting(true);
    const nowIso = new Date().toISOString();
    const orderNumber = generateOrderNumber();
    const newOrder: OrderInvoice = {
      ...previewOrder,
      id: `${orderNumber.toLowerCase()}-${Date.now().toString().slice(-4)}`,
      orderNumber,
      status: 'Pendiente',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    // Launch WhatsApp dispatch chat immediately inside the click gesture without window.open
    const waHref = buildWhatsAppUrl(
      config.whatsappNumber,
      buildWhatsAppInvoiceMessage(newOrder, config.storeName)
    );
    const launchAnchor = document.createElement('a');
    launchAnchor.href = waHref;
    launchAnchor.target = '_blank';
    launchAnchor.rel = 'noopener noreferrer';
    launchAnchor.style.display = 'none';
    document.body.appendChild(launchAnchor);
    launchAnchor.click();
    document.body.removeChild(launchAnchor);

    try {
      await onSubmitOrder(newOrder);
      setConfirmedOrder(newOrder);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const waMessage = buildWhatsAppInvoiceMessage(confirmedOrder, config.storeName);
    const waHref = buildWhatsAppUrl(config.whatsappNumber, waMessage);

    return (
      <section
        className="mx-auto max-w-4xl px-5 sm:px-10 py-10 pb-28 space-y-8"
        data-testid="invoice-confirmation-view"
      >
        <div className="rounded-2xl bg-[#F5EFE6] border border-[#3B2D26]/12 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-7 h-7 text-[#5E755F] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5E755F]">
                Pedido confirmado y listo para agendar despacho
              </p>
              <h1 className="font-editorial text-3xl font-medium text-[#3B2D26] mt-1">
                Orden {confirmedOrder.orderNumber}
              </h1>
              <p className="text-xs sm:text-sm text-[#5D4C42] mt-1">
                Si no se abrió el chat de WhatsApp automáticamente, presiona el botón de abajo para coordinar despacho, agenda y entrega inmediata.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToCatalog}
            className="text-xs font-medium text-[#3B2D26] underline cursor-pointer shrink-0"
          >
            Volver a la tienda
          </button>
        </div>

        {/* Action Buttons (Print PDF + Send Invoice to WhatsApp with NO visible number) */}
        <div className="flex flex-col sm:flex-row gap-3 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            data-testid="print-invoice-pdf-btn"
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-full border border-[#3B2D26] bg-white px-6 py-3.5 text-sm font-medium text-[#3B2D26] hover:bg-[#F5EFE6] transition-colors min-h-[48px] cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Descargar / Imprimir Factura (PDF)</span>
          </button>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="send-invoice-whatsapp-btn"
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#3B2D26] px-6 py-3.5 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] transition-colors shadow-sm min-h-[48px]"
          >
            <MessageCircle className="w-4 h-4 text-[#E6C79C]" aria-hidden="true" />
            <span>Abrir Chat de WhatsApp</span>
          </a>
        </div>

        <PrintableOfficialInvoice order={confirmedOrder} config={config} />
      </section>
    );
  }

  return (
    <section
      className="mx-auto max-w-7xl px-5 sm:px-10 py-8 sm:py-12 pb-28"
      data-testid="checkout-invoice-view"
    >
      <div className="mb-8 flex items-center justify-between gap-4 no-print">
        <button
          type="button"
          onClick={onBackToCatalog}
          data-testid="checkout-back-btn"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5D4C42] hover:text-[#3B2D26] cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span>Seguir comprando</span>
        </button>

        <span className="text-xs font-medium uppercase tracking-[0.14em] text-[#766257]">
          Checkout & Facturación Oficial
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Column: Customer Billing, Delivery & Payment Form */}
        <form
          onSubmit={(e) => void handleConfirm(e)}
          className="lg:col-span-7 space-y-6 no-print"
        >
          <div className="rounded-2xl bg-white border border-[#3B2D26]/12 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#A67C46]" aria-hidden="true" />
              <h1 className="font-editorial text-2xl font-medium text-[#3B2D26]">
                1. Datos de Facturación
              </h1>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setBillingType('consumidor-final')}
                className={`py-2.5 px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                  billingType === 'consumidor-final'
                    ? 'bg-[#3B2D26] text-[#FBF8F3] border-[#3B2D26]'
                    : 'bg-[#FBF8F3] text-[#5D4C42] border-[#3B2D26]/15'
                }`}
              >
                Consumidor Final
              </button>
              <button
                type="button"
                onClick={() => setBillingType('datos-factura')}
                data-testid="billing-type-ruc"
                className={`py-2.5 px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                  billingType === 'datos-factura'
                    ? 'bg-[#3B2D26] text-[#FBF8F3] border-[#3B2D26]'
                    : 'bg-[#FBF8F3] text-[#5D4C42] border-[#3B2D26]/15'
                }`}
              >
                Con Cédula o RUC
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className={billingType === 'consumidor-final' ? 'sm:col-span-2' : ''}>
                <label
                  htmlFor="chk-name"
                  className="block text-xs font-medium text-[#5D4C42] mb-1"
                >
                  {billingType === 'datos-factura'
                    ? 'Nombre completo o Razón Social *'
                    : 'Nombre de quien recibe *'}
                </label>
                <input
                  id="chk-name"
                  data-testid="checkout-name-input"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ej: María José Andrade"
                  className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2.5 text-sm text-[#3B2D26]"
                />
              </div>

              {billingType === 'datos-factura' && (
                <div>
                  <label
                    htmlFor="chk-taxid"
                    className="block text-xs font-medium text-[#5D4C42] mb-1"
                  >
                    Cédula o RUC *
                  </label>
                  <input
                    id="chk-taxid"
                    data-testid="checkout-taxid-input"
                    type="text"
                    required
                    value={taxId}
                    onChange={(e) => setTaxId(e.target.value)}
                    placeholder="Ej: 0912345678001"
                    className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2.5 text-sm font-mono-tabular text-[#3B2D26]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="chk-phone"
                  className="block text-xs font-medium text-[#5D4C42] mb-1"
                >
                  {billingType === 'datos-factura'
                    ? 'Teléfono / WhatsApp de contacto *'
                    : 'Teléfono / WhatsApp de contacto (opcional)'}
                </label>
                <input
                  id="chk-phone"
                  data-testid="checkout-phone-input"
                  type="tel"
                  required={billingType === 'datos-factura'}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ej: 0991234567"
                  className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2.5 text-sm font-mono-tabular text-[#3B2D26]"
                />
              </div>

              <div>
                <label
                  htmlFor="chk-email"
                  className="block text-xs font-medium text-[#5D4C42] mb-1"
                >
                  {billingType === 'datos-factura'
                    ? 'Correo electrónico (obligatorio para factura) *'
                    : 'Correo electrónico (opcional)'}
                </label>
                <input
                  id="chk-email"
                  data-testid="checkout-email-input"
                  type="email"
                  required={billingType === 'datos-factura'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@ejemplo.com"
                  className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2.5 text-sm text-[#3B2D26]"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#3B2D26]/12 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#A67C46]" aria-hidden="true" />
              <h2 className="font-editorial text-2xl font-medium text-[#3B2D26]">
                2. Dirección de Entrega
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="chk-city"
                  className="block text-xs font-medium text-[#5D4C42] mb-1"
                >
                  Ciudad *
                </label>
                <input
                  id="chk-city"
                  data-testid="checkout-city-input"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ej: Tu ciudad o cantón de entrega"
                  className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2.5 text-sm text-[#3B2D26]"
                />
              </div>

              <div>
                <label
                  htmlFor="chk-ref"
                  className="block text-xs font-medium text-[#5D4C42] mb-1"
                >
                  Referencia / Horario
                </label>
                <input
                  id="chk-ref"
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Ej: Casa blanca frente al parque"
                  className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2.5 text-sm text-[#3B2D26]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="chk-address"
                  className="block text-xs font-medium text-[#5D4C42] mb-1"
                >
                  Dirección exacta *
                </label>
                <input
                  id="chk-address"
                  data-testid="checkout-address-input"
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Calle principal, avenida, urbanización y número"
                  className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2.5 text-sm text-[#3B2D26]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="chk-gift"
                  className="block text-xs font-medium text-[#5D4C42] mb-1"
                >
                  Nota de regalo / dedicatoria (opcional)
                </label>
                <input
                  id="chk-gift"
                  type="text"
                  value={giftNote}
                  onChange={(e) => onGiftNoteChange(e.target.value)}
                  placeholder="Mensaje especial impreso en tu paquete"
                  className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2.5 text-sm text-[#3B2D26]"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#3B2D26]/12 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#A67C46]" aria-hidden="true" />
              <h2 className="font-editorial text-2xl font-medium text-[#3B2D26]">
                3. Método de Pago y Cupón
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'transferencia', label: 'Transferencia Bancaria', icon: Landmark },
                  { id: 'tarjeta', label: 'Tarjeta / Link', icon: CreditCard },
                  { id: 'contraentrega', label: 'Contra Entrega', icon: Truck },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id)}
                    className={`flex items-center gap-2 rounded-xl border px-3.5 py-3 text-xs font-medium text-left cursor-pointer ${
                      active
                        ? 'bg-[#3B2D26] text-[#FBF8F3] border-[#3B2D26]'
                        : 'bg-[#FBF8F3] text-[#3B2D26] border-[#3B2D26]/15'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {paymentMethod === 'transferencia' && (
              <div className="rounded-xl bg-[#FBF8F3] border border-[#3B2D26]/12 p-4 space-y-3 text-xs text-[#5D4C42]">
                <div>
                  <p className="font-medium text-[#3B2D26] mb-1">
                    Datos bancarios oficiales:
                  </p>
                  <p>{config.bankDetails}</p>
                </div>

                <div
                  className="pt-3 border-t border-[#3B2D26]/10 space-y-2.5"
                  data-testid="checkout-transfer-receipt-box"
                >
                  <p className="font-medium text-[#3B2D26]">
                    Adjunta la captura del comprobante de transferencia *
                  </p>
                  <input
                    ref={receiptInputRef}
                    data-testid="checkout-transfer-receipt-input"
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleReceiptUpload(e)}
                    className="hidden"
                  />

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => receiptInputRef.current?.click()}
                      data-testid="checkout-transfer-receipt-btn"
                      className="inline-flex items-center gap-2 rounded-xl border border-[#3B2D26]/25 bg-white px-4 py-2 text-xs font-medium text-[#3B2D26] hover:bg-[#F5EFE6] cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {transferReceiptUrl
                          ? 'Cambiar captura del comprobante'
                          : 'Subir captura del comprobante'}
                      </span>
                    </button>

                    {transferReceiptUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setTransferReceiptUrl('');
                          setReceiptInfo('');
                        }}
                        className="inline-flex items-center gap-1 text-xs text-[#9E3F35] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Quitar</span>
                      </button>
                    )}
                  </div>

                  {transferReceiptUrl ? (
                    <div className="flex items-center gap-3 rounded-xl bg-white border border-[#3B2D26]/12 p-2.5">
                      <img
                        src={transferReceiptUrl}
                        alt="Vista previa del comprobante de transferencia"
                        data-testid="checkout-transfer-receipt-preview"
                        className="w-16 h-16 rounded-lg object-cover border border-[#3B2D26]/10 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#5E755F] flex items-center gap-1">
                          <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{receiptInfo || 'Comprobante adjuntado'}</span>
                        </p>
                        <p className="text-[11px] text-[#766257] mt-0.5">
                          Quedará guardado en tu orden y listo al abrir WhatsApp.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#766257]">
                      Al presionar Finalizar compra se abrirá WhatsApp para agendar, despachar y entregar tu pedido.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Coupon row */}
            <div className="flex items-center gap-2 pt-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Código promocional"
                className="flex-1 rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-xs text-[#3B2D26] uppercase placeholder:normal-case"
              />
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="rounded-xl border border-[#3B2D26] px-4 py-2 text-xs font-medium text-[#3B2D26] hover:bg-[#F5EFE6] cursor-pointer"
              >
                Aplicar cupón
              </button>
            </div>
            {couponError && <p className="text-xs text-[#9E3F35]">{couponError}</p>}
          </div>

          {formError && (
            <p className="text-xs font-medium text-[#9E3F35]" role="alert">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || lineItemsForOrder.length === 0}
            data-testid="checkout-submit-order-btn"
            className="w-full inline-flex items-center justify-center gap-2.5 rounded-full bg-[#3B2D26] px-7 py-4 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] disabled:opacity-45 transition-colors shadow-md min-h-[52px] cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 text-[#E6C79C]" aria-hidden="true" />
            <span>
              {submitting ? 'Procesando pedido…' : 'Finalizar compra'}
            </span>
          </button>
        </form>

        {/* Right Column: Live Official Invoice Preview */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <PrintableOfficialInvoice order={previewOrder} config={config} isDraft />
        </div>
      </div>
    </section>
  );
};
