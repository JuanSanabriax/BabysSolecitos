import React, { useMemo, useState } from 'react';
import {
  Image as ImageIcon,
  Pencil,
  Printer,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  OrderInvoice,
  OrderStatus,
  PaymentMethod,
  StoreConfig,
} from '../../types';
import { formatCurrency } from '../../utils/commerce';
import { PrintableOfficialInvoice } from '../CheckoutInvoiceView';

interface OrdersTabProps {
  config: StoreConfig;
  orders: OrderInvoice[];
  cloudConnected: boolean;
  externalSearch: string;
  statusFilter: OrderStatus | 'Todos';
  onStatusFilterChange: (next: OrderStatus | 'Todos') => void;
  onUpdateOrderStatus: (orderId: string, nextStatus: OrderStatus) => Promise<void> | void;
  onUpdateOrder: (order: OrderInvoice) => Promise<void> | void;
  onDeleteOrder: (orderId: string) => Promise<void> | void;
  onRefreshOrders: () => Promise<void>;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Pendiente',
  'Pagado',
  'Enviado',
  'Entregado',
  'Cancelado',
];

const STATUS_BADGE: Record<OrderStatus, string> = {
  Pendiente: 'bg-[#FDF4E7] text-[#9A5B13]',
  Pagado: 'bg-[#EBF3EC] text-[#466348]',
  Enviado: 'bg-[#EAF1F8] text-[#2B547E]',
  Entregado: 'bg-[#2C221E] text-[#F5F3EE]',
  Cancelado: 'bg-[#FDF0ED] text-[#9E3F35]',
};

export const OrdersTab: React.FC<OrdersTabProps> = ({
  config,
  orders,
  cloudConnected,
  externalSearch,
  statusFilter,
  onStatusFilterChange,
  onUpdateOrderStatus,
  onUpdateOrder,
  onDeleteOrder,
  onRefreshOrders,
}) => {
  const [localSearch, setLocalSearch] = useState('');
  const [previewOrder, setPreviewOrder] = useState<OrderInvoice | null>(null);
  const [editingOrder, setEditingOrder] = useState<OrderInvoice | null>(null);
  const [savedMsg, setSavedMsg] = useState('');

  const queryText = (localSearch || externalSearch).trim().toLowerCase();

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'Todos' && o.status !== statusFilter) return false;
      if (queryText) {
        const hay =
          `${o.orderNumber} ${o.customerName} ${o.taxId} ${o.city} ${o.phone}`.toLowerCase();
        if (!hay.includes(queryText)) return false;
      }
      return true;
    });
  }, [orders, statusFilter, queryText]);

  if (previewOrder) {
    return (
      <div className="max-w-3xl mx-auto space-y-5" data-testid="ceo-invoice-preview">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <button
            type="button"
            onClick={() => setPreviewOrder(null)}
            className="text-xs font-medium text-[#5D4C42] hover:text-[#2C221E] underline cursor-pointer"
          >
            ← Volver a la lista de pedidos
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            data-testid="ceo-print-invoice-pdf-btn"
            className="inline-flex items-center gap-2 rounded-xl bg-[#2C221E] px-5 py-2.5 text-xs font-medium text-[#F5F3EE] hover:bg-[#42342E] cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Imprimir / Guardar PDF</span>
          </button>
        </div>

        <PrintableOfficialInvoice order={previewOrder} config={config} />
      </div>
    );
  }

  if (editingOrder) {
    const recomputedTotal =
      Math.round(
        Math.max(
          0,
          editingOrder.subtotal -
            editingOrder.discountAmount +
            editingOrder.shippingCost
        ) * 100
      ) / 100;

    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const finalOrder: OrderInvoice = {
            ...editingOrder,
            total: recomputedTotal,
            updatedAt: new Date().toISOString(),
          };
          await onUpdateOrder(finalOrder);
          setSavedMsg(`Factura ${finalOrder.orderNumber} actualizada correctamente.`);
          setEditingOrder(null);
        }}
        className="max-w-3xl mx-auto rounded-2xl bg-white border border-[#2C221E]/10 p-6 shadow-sm space-y-5"
        data-testid="ceo-order-edit-form"
      >
        <div className="flex items-center justify-between border-b border-[#2C221E]/10 pb-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#766257]">
              Editar Factura Oficial
            </p>
            <h3 className="font-editorial text-2xl text-[#2C221E]">
              {editingOrder.orderNumber}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setEditingOrder(null)}
            className="text-xs font-medium text-[#5D4C42] underline cursor-pointer"
          >
            Cancelar
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Cliente / Razón Social
            </label>
            <input
              type="text"
              value={editingOrder.customerName}
              onChange={(e) =>
                setEditingOrder((o) =>
                  o ? { ...o, customerName: e.target.value } : o
                )
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs text-[#2C221E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Cédula / RUC
            </label>
            <input
              type="text"
              value={editingOrder.taxId}
              onChange={(e) =>
                setEditingOrder((o) => (o ? { ...o, taxId: e.target.value } : o))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs font-mono-tabular text-[#2C221E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Teléfono WhatsApp
            </label>
            <input
              type="text"
              value={editingOrder.phone}
              onChange={(e) =>
                setEditingOrder((o) => (o ? { ...o, phone: e.target.value } : o))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs font-mono-tabular text-[#2C221E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Ciudad
            </label>
            <input
              type="text"
              value={editingOrder.city}
              onChange={(e) =>
                setEditingOrder((o) => (o ? { ...o, city: e.target.value } : o))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs text-[#2C221E]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Dirección exacta
            </label>
            <input
              type="text"
              value={editingOrder.address}
              onChange={(e) =>
                setEditingOrder((o) => (o ? { ...o, address: e.target.value } : o))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs text-[#2C221E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Estado
            </label>
            <select
              value={editingOrder.status}
              onChange={(e) =>
                setEditingOrder((o) =>
                  o ? { ...o, status: e.target.value as OrderStatus } : o
                )
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs text-[#2C221E]"
            >
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Método de pago
            </label>
            <select
              value={editingOrder.paymentMethod}
              onChange={(e) =>
                setEditingOrder((o) =>
                  o
                    ? { ...o, paymentMethod: e.target.value as PaymentMethod }
                    : o
                )
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs text-[#2C221E]"
            >
              <option value="transferencia">Transferencia</option>
              <option value="tarjeta">Tarjeta / Link</option>
              <option value="contraentrega">Contra Entrega</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Costo de envío (USD)
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={editingOrder.shippingCost}
              onChange={(e) =>
                setEditingOrder((o) =>
                  o
                    ? {
                        ...o,
                        shippingCost: Math.max(0, parseFloat(e.target.value) || 0),
                      }
                    : o
                )
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs font-mono-tabular text-[#2C221E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Descuento (USD)
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={editingOrder.discountAmount}
              onChange={(e) =>
                setEditingOrder((o) =>
                  o
                    ? {
                        ...o,
                        discountAmount: Math.max(0, parseFloat(e.target.value) || 0),
                      }
                    : o
                )
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs font-mono-tabular text-[#2C221E]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-[#2C221E]/10">
          <p className="text-xs font-mono-tabular text-[#5D4C42]">
            Total factura:{' '}
            <strong className="text-sm text-[#2C221E]">
              {formatCurrency(recomputedTotal)}
            </strong>
          </p>
          <button
            type="submit"
            className="rounded-xl bg-[#2C221E] px-5 py-2.5 text-xs font-medium text-[#F5F3EE] cursor-pointer"
          >
            Guardar factura
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5" data-testid="ceo-tab-orders">
      {/* Status Filter Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {(['Todos', ...ORDER_STATUSES] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => onStatusFilterChange(status)}
              data-testid={`ceo-order-filter-${status.toLowerCase()}`}
              className={`rounded-full px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === status
                  ? 'bg-[#2C221E] text-[#F5F3EE]'
                  : 'bg-white text-[#5D4C42] border border-[#2C221E]/10 hover:text-[#2C221E]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search
              className="w-3.5 h-3.5 text-[#8C7A70] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Buscar BS-2026, cliente o RUC..."
              data-testid="ceo-orders-search"
              className="w-full rounded-xl border border-[#2C221E]/12 bg-white pl-9 pr-3.5 py-2 text-xs text-[#2C221E]"
            />
          </div>

          {cloudConnected && (
            <button
              type="button"
              onClick={() => void onRefreshOrders()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2C221E]/15 bg-white px-3.5 py-2 text-xs font-medium text-[#2C221E] hover:bg-[#F5F3EE] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Actualizar</span>
            </button>
          )}
        </div>
      </div>

      {savedMsg && (
        <p className="text-xs font-medium text-[#5E755F]">{savedMsg}</p>
      )}

      {/* Orders List / Table */}
      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl bg-white p-12 text-center border border-[#2C221E]/8 space-y-2">
          <p className="font-editorial text-2xl text-[#2C221E]">
            Aún no hay pedidos en este filtro
          </p>
          <p className="text-xs text-[#6E5C52]">
            Cada pedido confirmado en el checkout oficial aparece aquí en vivo con su factura PDF y comprobante.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              data-testid={`ceo-order-row-${order.orderNumber}`}
              className="rounded-2xl bg-white border border-[#2C221E]/8 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular text-sm font-semibold text-[#2C221E]">
                    {order.orderNumber}
                  </span>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE[order.status]}`}
                  >
                    {order.status}
                  </span>
                  <span className="text-xs text-[#6E5C52]">
                    · {new Date(order.createdAt).toLocaleDateString('es-EC')}
                  </span>
                  {order.trafficSource && (
                    <span className="rounded-lg bg-[#F5F3EE] px-2 py-0.5 text-[11px] text-[#5D4C42]">
                      {order.trafficSource}
                    </span>
                  )}
                  {order.paymentMethod === 'transferencia' &&
                    order.transferReceiptUrl && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#EBF3EC] px-2 py-0.5 text-[11px] font-medium text-[#466348]">
                        <ImageIcon className="w-3 h-3" aria-hidden="true" />
                        Comprobante adjunto
                      </span>
                    )}
                </div>

                <p className="text-xs text-[#2C221E]">
                  <strong>{order.customerName}</strong> ·{' '}
                  <span className="font-mono-tabular">RUC/CI: {order.taxId}</span> ·{' '}
                  {order.city || 'Ecuador'}
                  {order.phone ? ` · Tel: ${order.phone}` : ''}
                </p>

                <p className="text-xs text-[#6E5C52]">
                  {order.items
                    .map((i) => `${i.name} (${i.size}, ${i.colorName} × ${i.quantity})`)
                    .join(', ')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <span className="font-mono-tabular text-base font-semibold text-[#2C221E] mr-2">
                  {formatCurrency(order.total)}
                </span>

                <select
                  aria-label={`Cambiar estado ${order.orderNumber}`}
                  value={order.status}
                  onChange={(e) =>
                    void onUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                  }
                  className="rounded-xl border border-[#2C221E]/18 bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#2C221E]"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setSavedMsg('');
                    setEditingOrder({ ...order });
                  }}
                  aria-label={`Editar pedido ${order.orderNumber}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#2C221E]/18 bg-white px-3 py-1.5 text-xs font-medium text-[#2C221E] hover:bg-[#F5F3EE] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Editar</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewOrder(order)}
                  data-testid={`ceo-view-invoice-${order.orderNumber}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2C221E] px-3.5 py-1.5 text-xs font-medium text-[#F5F3EE] hover:bg-[#42342E] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ver / Imprimir Factura PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => void onDeleteOrder(order.id)}
                  aria-label={`Eliminar pedido ${order.orderNumber}`}
                  className="p-2 rounded-xl text-[#8C7A70] hover:text-[#9E3F35] hover:bg-[#FDF0ED] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
