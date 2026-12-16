import React, { useMemo } from 'react';
import {
  Activity,
  DollarSign,
  MapPin,
  Receipt,
  ShoppingBag,
} from 'lucide-react';
import type { OrderInvoice, Product } from '../../types';
import { formatCurrency } from '../../utils/commerce';
import {
  computeCityBreakdown,
  computeDashboardMetrics,
  computeTrafficSourcesBreakdown,
} from '../../utils/dashboardMetrics';

interface AnalyticsTabProps {
  products: Product[];
  orders: OrderInvoice[];
  monthlyGoal: number;
  sessionVisits: number;
}

export const AnalyticsTab: React.FC<AnalyticsTabProps> = ({
  products,
  orders,
  monthlyGoal,
  sessionVisits,
}) => {
  const kpis = useMemo(
    () => computeDashboardMetrics(products, orders, monthlyGoal, sessionVisits),
    [products, orders, monthlyGoal, sessionVisits]
  );

  const traffic = useMemo(() => computeTrafficSourcesBreakdown(orders), [orders]);
  const cities = useMemo(() => computeCityBreakdown(orders), [orders]);

  const totalTrafficOrders = traffic.reduce((sum, t) => sum + t.count, 0);

  // Donut arc segments (strokeDasharray over 2*pi*54 = 339.29)
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const donutSegments = useMemo(() => {
    let offset = 0;
    return traffic
      .filter((item) => item.count > 0)
      .map((item) => {
        const fraction =
          totalTrafficOrders > 0 ? item.count / totalTrafficOrders : 0;
        const length = fraction * circumference;
        const seg = {
          ...item,
          dashArray: `${length.toFixed(2)} ${(circumference - length).toFixed(2)}`,
          dashOffset: -offset,
        };
        offset += length;
        return seg;
      });
  }, [traffic, totalTrafficOrders, circumference]);

  const maxCityCount = Math.max(1, ...cities.map((c) => c.count));

  return (
    <div className="space-y-6" data-testid="ceo-tab-analytics">
      {/* 4 Top KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {[
          {
            label: 'Ingresos',
            value: formatCurrency(kpis.totalRevenue),
            note: `${kpis.validOrdersCount} pedidos válidos`,
            icon: DollarSign,
          },
          {
            label: 'Órdenes',
            value: String(kpis.totalOrders),
            note: `${kpis.pendingOrdersCount} pendientes`,
            icon: ShoppingBag,
          },
          {
            label: 'Tasa de Conversión',
            value: `${kpis.conversionRate.toFixed(1)}%`,
            note:
              sessionVisits > 0
                ? `${sessionVisits} visitas registradas`
                : 'Según sesiones activas',
            icon: Activity,
          },
          {
            label: 'Ticket Promedio',
            value: formatCurrency(kpis.avgTicket),
            note: 'Promedio por factura',
            icon: Receipt,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-2xl bg-white p-6 shadow-sm border border-[#2C221E]/8 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6E5C52]">
                  {item.label}
                </span>
                <div className="w-9 h-9 rounded-xl bg-[#F5F3EE] flex items-center justify-center text-[#2C221E]">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#2C221E]">
                {item.value}
              </p>
              <p className="text-[11px] text-[#766257]">{item.note}</p>
            </div>
          );
        })}
      </div>

      {/* 2-Column Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Donut Chart: Fuentes de Tráfico */}
        <div className="lg:col-span-6 rounded-2xl bg-white p-6 shadow-sm border border-[#2C221E]/8 space-y-5">
          <div>
            <h3 className="font-editorial text-2xl font-medium text-[#2C221E]">
              Fuentes de Tráfico
            </h3>
            <p className="text-xs text-[#6E5C52]">
              Origen de tus pedidos por canal digital (TikTok, Instagram, WhatsApp y Directo)
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-7">
            <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
              <svg
                className="w-40 h-40 -rotate-90"
                viewBox="0 0 140 140"
                role="img"
                aria-label="Gráfico de dona de fuentes de tráfico"
              >
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#F0ECE4"
                  strokeWidth="18"
                />
                {donutSegments.map((seg) => (
                  <circle
                    key={seg.source}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={seg.colorHex}
                    strokeWidth="18"
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                  />
                ))}
              </svg>
              <div className="absolute text-center">
                <p className="font-mono-tabular text-xl font-semibold text-[#2C221E]">
                  {totalTrafficOrders}
                </p>
                <p className="text-[10px] uppercase tracking-wider text-[#6E5C52]">
                  Órdenes
                </p>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              {traffic.map((row) => (
                <div
                  key={row.source}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#F5F3EE]/70 px-3.5 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: row.colorHex }}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-[#2C221E]">
                      {row.source}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono-tabular">
                    <span className="text-[#6E5C52]">{row.count} ped.</span>
                    <span className="font-semibold text-[#2C221E] w-10 text-right">
                      {row.sharePercent}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* City Breakdown: Pedidos por Ciudad */}
        <div className="lg:col-span-6 rounded-2xl bg-white p-6 shadow-sm border border-[#2C221E]/8 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-editorial text-2xl font-medium text-[#2C221E]">
                Pedidos por Ciudad
              </h3>
              <p className="text-xs text-[#6E5C52]">
                Distribución logística en Guayaquil, Quito, Cuenca y otras ciudades
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#F5F3EE] flex items-center justify-center text-[#2C221E]">
              <MapPin className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>

          <div className="space-y-4">
            {cities.map((c) => {
              const barWidth =
                c.count > 0 ? Math.max(8, Math.round((c.count / maxCityCount) * 100)) : 0;
              return (
                <div key={c.city} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#2C221E]">{c.city}</span>
                    <span className="font-mono-tabular text-[#6E5C52]">
                      {c.count} {c.count === 1 ? 'pedido' : 'pedidos'} ·{' '}
                      <strong className="text-[#2C221E]">
                        {formatCurrency(c.revenue)}
                      </strong>{' '}
                      ({c.sharePercent}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#F0ECE4] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2C221E] transition-all duration-300"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
