import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Clock,
  DollarSign,
  PackageCheck,
  Pencil,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import type { OrderInvoice, Product, StoreConfig } from '../../types';
import { formatCurrency } from '../../utils/commerce';
import {
  buildRecentActivityFeed,
  computeDashboardMetrics,
  computeTopSellingProducts,
  computeWeeklySalesSeries,
  getProductTotalStock,
} from '../../utils/dashboardMetrics';

interface ResumenTabProps {
  config: StoreConfig;
  products: Product[];
  orders: OrderInvoice[];
  onGoToOrders: (onlyPending?: boolean) => void;
  onGoToInventory: () => void;
  onRestockProduct: (productId: string) => Promise<void> | void;
  onRestockAllLow: () => Promise<void> | void;
  onUpdateMonthlyGoal: (nextGoal: number) => Promise<void> | void;
}

const SPARKLINES: Record<string, string> = {
  revenue: 'M 2 22 C 16 20, 26 12, 42 14 C 58 16, 70 6, 88 4',
  orders: 'M 2 20 C 18 18, 30 22, 46 13 C 62 6, 74 10, 88 5',
  products: 'M 2 14 C 20 14, 34 11, 50 11 C 66 11, 76 8, 88 7',
  pending: 'M 2 10 C 18 14, 32 9, 48 16 C 64 20, 74 13, 88 15',
};

export const ResumenTab: React.FC<ResumenTabProps> = ({
  config,
  products,
  orders,
  onGoToOrders,
  onGoToInventory,
  onRestockProduct,
  onRestockAllLow,
  onUpdateMonthlyGoal,
}) => {
  const [activityFilter, setActivityFilter] = useState<'Todos' | 'Pedidos' | 'Stock'>('Todos');
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(config.monthlyGoal ?? 2500));

  const kpis = useMemo(
    () => computeDashboardMetrics(products, orders, config.monthlyGoal ?? 2500),
    [products, orders, config.monthlyGoal]
  );

  const weeklySeries = useMemo(() => computeWeeklySalesSeries(orders), [orders]);
  const topProducts = useMemo(
    () => computeTopSellingProducts(products, orders, 4),
    [products, orders]
  );
  const activityItems = useMemo(
    () => buildRecentActivityFeed(orders, products, activityFilter),
    [orders, products, activityFilter]
  );

  // Smooth SVG sales curve coordinates
  const chartGeometry = useMemo(() => {
    const width = 560;
    const height = 190;
    const padX = 24;
    const padTop = 18;
    const padBottom = 26;
    const maxRev = Math.max(
      100,
      ...weeklySeries.map((d) => d.revenue)
    );
    const usableW = width - padX * 2;
    const usableH = height - padTop - padBottom;

    const coords = weeklySeries.map((pt, i) => {
      const x =
        weeklySeries.length > 1
          ? padX + (i / (weeklySeries.length - 1)) * usableW
          : width / 2;
      const y = padTop + usableH - (pt.revenue / maxRev) * usableH;
      return { ...pt, x, y };
    });

    if (coords.length === 0) {
      return { linePath: '', areaPath: '', coords: [], width, height, padBottom };
    }

    let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[i];
      const p1 = coords[i + 1];
      const midX = ((p0.x + p1.x) / 2).toFixed(1);
      d += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    const baseY = height - padBottom;
    const areaPath = `${d} L ${coords[coords.length - 1].x.toFixed(1)} ${baseY} L ${coords[0].x.toFixed(1)} ${baseY} Z`;

    return { linePath: d, areaPath, coords, width, height, padBottom };
  }, [weeklySeries]);

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Math.max(100, Math.round((parseFloat(goalDraft) || 2500) * 100) / 100);
    await onUpdateMonthlyGoal(numeric);
    setEditingGoal(false);
  };

  // Monthly goal circular arc math
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (kpis.goalProgressPercent / 100) * circumference;

  const pendingLabel =
    kpis.pendingOrdersCount === 1
      ? '1 pedido pendiente por gestionar'
      : `${kpis.pendingOrdersCount} pedidos pendientes por gestionar`;

  return (
    <div className="space-y-6" data-testid="ceo-tab-resumen">
      {/* Top Executive Banner */}
      <div className="rounded-3xl bg-[#2C221E] text-[#F5F3EE] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1.5">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#E6C79C] font-semibold">
            Pulso Ejecutivo · {config.storeName}
          </p>
          <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#F5F3EE]">
            Tu tienda está teniendo una gran semana · {pendingLabel}
          </h2>
          <p className="text-xs sm:text-sm text-[#D9CBB9]">
            {kpis.activeProductsCount} prendas activas en vitrina · Ticket promedio{' '}
            <span className="font-mono-tabular text-[#F5F3EE] font-medium">
              {formatCurrency(kpis.avgTicket)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onGoToOrders(kpis.pendingOrdersCount > 0)}
          data-testid="ceo-banner-review-orders"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5F3EE] px-5 py-3 text-xs font-semibold text-[#2C221E] hover:bg-[#E6C79C] transition-colors shrink-0 cursor-pointer"
        >
          <span>Revisar pedidos</span>
          <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* 4 White KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {[
          {
            id: 'revenue',
            label: 'Ingresos Totales ($)',
            value: formatCurrency(kpis.totalRevenue),
            badge: kpis.validOrdersCount > 0 ? `+${kpis.validOrdersCount} facturas` : 'Listo para vender',
            positive: true,
            icon: DollarSign,
            spark: SPARKLINES.revenue,
            stroke: '#5E755F',
          },
          {
            id: 'orders',
            label: 'Pedidos Totales',
            value: String(kpis.totalOrders),
            badge: `${kpis.validOrdersCount} confirmados`,
            positive: true,
            icon: ShoppingBag,
            spark: SPARKLINES.orders,
            stroke: '#2C221E',
          },
          {
            id: 'products',
            label: 'Productos Activos',
            value: String(kpis.activeProductsCount),
            badge:
              kpis.pausedProductsCount > 0
                ? `${kpis.pausedProductsCount} pausados`
                : 'Catálogo completo',
            positive: kpis.pausedProductsCount === 0,
            icon: PackageCheck,
            spark: SPARKLINES.products,
            stroke: '#B88B4E',
          },
          {
            id: 'pending',
            label: 'Pendientes de Pago',
            value: String(kpis.pendingOrdersCount),
            badge:
              kpis.pendingOrdersCount > 0
                ? 'Requiere verificación'
                : 'Todo al día',
            positive: kpis.pendingOrdersCount === 0,
            icon: Clock,
            spark: SPARKLINES.pending,
            stroke: kpis.pendingOrdersCount > 0 ? '#9E3F35' : '#5E755F',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.id}
              data-testid={`ceo-kpi-${kpi.id}`}
              className="rounded-2xl bg-white p-6 shadow-sm border border-[#2C221E]/8 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F5F3EE] flex items-center justify-center text-[#2C221E]">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <span
                  className={`inline-flex items-center rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                    kpi.positive
                      ? 'bg-[#EBF3EC] text-[#466348]'
                      : 'bg-[#FDF0ED] text-[#9E3F35]'
                  }`}
                >
                  {kpi.badge}
                </span>
              </div>

              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#6E5C52]">{kpi.label}</p>
                  <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#2C221E] mt-1 tracking-tight">
                    {kpi.value}
                  </p>
                </div>

                <svg
                  viewBox="0 0 90 28"
                  className="w-20 h-7 shrink-0"
                  aria-hidden="true"
                >
                  <path
                    d={kpi.spark}
                    fill="none"
                    stroke={kpi.stroke}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle 2-Column Bento Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Wide Column: Sales Curve + Monthly Goal */}
        <div className="xl:col-span-7 space-y-6">
          {/* Smooth Sales Performance Curve */}
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-[#2C221E]/8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-editorial text-2xl font-medium text-[#2C221E]">
                  Rendimiento de Ventas
                </h3>
                <p className="text-xs text-[#6E5C52]">
                  Ingresos diarios registrados en los últimos 7 días
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#F5F3EE] px-3 py-1.5 text-xs font-mono-tabular font-semibold text-[#2C221E]">
                <TrendingUp className="w-3.5 h-3.5 text-[#5E755F]" aria-hidden="true" />
                <span>{formatCurrency(kpis.totalRevenue)} acumulados</span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
                className="w-full h-48 min-w-[380px]"
                role="img"
                aria-label="Gráfica de rendimiento de ventas de los últimos 7 días"
              >
                <defs>
                  <linearGradient id="ceoSalesArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#B88B4E" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#B88B4E" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {[0.25, 0.5, 0.75].map((ratio) => {
                  const y =
                    18 +
                    (chartGeometry.height - 18 - chartGeometry.padBottom) * ratio;
                  return (
                    <line
                      key={ratio}
                      x1="20"
                      x2={chartGeometry.width - 20}
                      y1={y}
                      y2={y}
                      stroke="#2C221E"
                      strokeOpacity="0.06"
                      strokeDasharray="4 4"
                    />
                  );
                })}

                {chartGeometry.areaPath && (
                  <path d={chartGeometry.areaPath} fill="url(#ceoSalesArea)" />
                )}
                {chartGeometry.linePath && (
                  <path
                    d={chartGeometry.linePath}
                    fill="none"
                    stroke="#2C221E"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                )}

                {chartGeometry.coords.map((pt) => (
                  <g key={pt.isoDate}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="4"
                      fill="#FFFFFF"
                      stroke="#2C221E"
                      strokeWidth="2"
                    />
                    <text
                      x={pt.x}
                      y={chartGeometry.height - 6}
                      textAnchor="middle"
                      fontSize="11"
                      fill="#6E5C52"
                    >
                      {pt.dayLabel}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>

          {/* Monthly Goal Card with Circular Arc & Inline Edit */}
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-[#2C221E]/8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                <svg className="w-28 h-28 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke="#F0ECE4"
                    strokeWidth="10"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke="#2C221E"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                  />
                </svg>
                <span className="absolute font-mono-tabular text-lg font-semibold text-[#2C221E]">
                  {kpis.goalProgressPercent}%
                </span>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#766257]">
                  Meta Mensual
                </p>
                <p className="font-mono-tabular text-2xl font-semibold text-[#2C221E]">
                  {formatCurrency(kpis.totalRevenue)}{' '}
                  <span className="text-sm font-normal text-[#766257]">
                    / {formatCurrency(kpis.monthlyGoal)}
                  </span>
                </p>
                <p className="text-xs text-[#6E5C52]">
                  {kpis.totalRevenue >= kpis.monthlyGoal
                    ? 'Meta mensual superada. Excelente ritmo comercial.'
                    : `Faltan ${formatCurrency(Math.max(0, kpis.monthlyGoal - kpis.totalRevenue))} para alcanzar tu objetivo.`}
                </p>
              </div>
            </div>

            {editingGoal ? (
              <form
                onSubmit={(e) => void handleSaveGoal(e)}
                className="flex items-center gap-2 shrink-0"
              >
                <input
                  type="number"
                  min="100"
                  step="50"
                  aria-label="Nueva meta mensual en USD"
                  data-testid="ceo-goal-input"
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  className="w-28 rounded-xl border border-[#2C221E]/20 bg-[#F5F3EE] px-3 py-2 text-xs font-mono-tabular text-[#2C221E]"
                />
                <button
                  type="submit"
                  data-testid="ceo-goal-save"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#2C221E] px-3.5 py-2 text-xs font-medium text-[#F5F3EE] cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Guardar</span>
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setGoalDraft(String(kpis.monthlyGoal));
                  setEditingGoal(true);
                }}
                data-testid="ceo-goal-edit-btn"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2C221E]/18 bg-[#F5F3EE] px-4 py-2 text-xs font-medium text-[#2C221E] hover:bg-[#EAE5DC] shrink-0 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Editar meta</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Top Productos + Actividad Reciente */}
        <div className="xl:col-span-5 space-y-6">
          {/* Top Productos */}
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-[#2C221E]/8 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-2xl font-medium text-[#2C221E]">
                Top Productos
              </h3>
              <button
                type="button"
                onClick={onGoToInventory}
                className="text-xs font-medium text-[#6E5C52] hover:text-[#2C221E] cursor-pointer"
              >
                Ver catálogo →
              </button>
            </div>

            <div className="space-y-3">
              {topProducts.map((item) => (
                <div
                  key={item.productId}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#F5F3EE]/65 p-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-lg bg-white overflow-hidden shrink-0 border border-[#2C221E]/8">
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#2C221E] truncate">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[#6E5C52] font-mono-tabular">
                        {formatCurrency(item.price)} ·{' '}
                        {item.unitsSold > 0
                          ? `${item.unitsSold} vendidas`
                          : 'Destacada en vitrina'}
                      </p>
                    </div>
                  </div>

                  <span className="font-mono-tabular text-xs font-semibold text-[#2C221E] shrink-0">
                    {item.unitsSold > 0 ? formatCurrency(item.revenue) : 'Activa'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Actividad Reciente with Todos / Pedidos / Stock tabs */}
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-[#2C221E]/8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-editorial text-2xl font-medium text-[#2C221E]">
                Actividad Reciente
              </h3>

              <div className="inline-flex rounded-xl bg-[#F5F3EE] p-1 gap-1">
                {(['Todos', 'Pedidos', 'Stock'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActivityFilter(tab)}
                    data-testid={`ceo-activity-tab-${tab.toLowerCase()}`}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      activityFilter === tab
                        ? 'bg-[#2C221E] text-[#F5F3EE]'
                        : 'text-[#6E5C52] hover:text-[#2C221E]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {activityItems.length === 0 ? (
              <div className="rounded-xl bg-[#F5F3EE]/70 p-6 text-center text-xs text-[#6E5C52]">
                Sin alertas recientes en esta vista. Cada compra nueva aparecerá aquí en vivo.
              </div>
            ) : (
              <ul className="space-y-2.5">
                {activityItems.map((act) => (
                  <li
                    key={act.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#2C221E]/8 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#2C221E] truncate">
                        {act.title}
                      </p>
                      <p className="text-[11px] text-[#6E5C52] truncate">
                        {act.subtitle}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                        act.tone === 'success'
                          ? 'bg-[#EBF3EC] text-[#466348]'
                          : act.tone === 'warning'
                            ? 'bg-[#FDF0ED] text-[#9E3F35]'
                            : 'bg-[#F5F3EE] text-[#5D4C42]'
                      }`}
                    >
                      {act.badge}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Low Stock Alert + 1-Click Restock */}
      <div
        className="rounded-2xl bg-white p-6 shadow-sm border border-[#2C221E]/8 space-y-4"
        data-testid="ceo-low-stock-strip"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              className={`w-5 h-5 ${
                kpis.lowStockProducts.length > 0 ? 'text-[#B45309]' : 'text-[#5E755F]'
              }`}
              aria-hidden="true"
            />
            <div>
              <h3 className="font-editorial text-2xl font-medium text-[#2C221E]">
                Stock Bajo
              </h3>
              <p className="text-xs text-[#6E5C52]">
                {kpis.lowStockProducts.length > 0
                  ? `${kpis.lowStockProducts.length} prenda${kpis.lowStockProducts.length === 1 ? '' : 's'} con menos de 5 unidades por talla.`
                  : 'Todo tu catálogo mantiene inventario saludable (5+ unidades por talla).'}
              </p>
            </div>
          </div>

          {kpis.lowStockProducts.length > 0 && (
            <button
              type="button"
              onClick={() => void onRestockAllLow()}
              data-testid="ceo-resumen-restock-all"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2C221E] px-4 py-2 text-xs font-medium text-[#F5F3EE] hover:bg-[#42342E] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reabastecer todo</span>
            </button>
          )}
        </div>

        {kpis.lowStockProducts.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {kpis.lowStockProducts.slice(0, 6).map((p) => {
              const total = getProductTotalStock(p);
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#F5F3EE]/80 border border-[#2C221E]/10 p-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-white overflow-hidden shrink-0">
                      {p.imageUrl && (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#2C221E] truncate">
                        {p.name}
                      </p>
                      <p className="text-[11px] font-mono-tabular text-[#9E3F35]">
                        {total} u. restantes
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onRestockProduct(p.id)}
                    data-testid={`ceo-quick-restock-${p.id}`}
                    className="rounded-lg bg-white border border-[#2C221E]/20 px-2.5 py-1.5 text-[11px] font-semibold text-[#2C221E] hover:bg-[#2C221E] hover:text-[#F5F3EE] transition-colors shrink-0 cursor-pointer"
                  >
                    Reponer +8
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
