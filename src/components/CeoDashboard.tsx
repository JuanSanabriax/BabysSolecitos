import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  Cloud,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Package,
  Plus,
  Search,
  Settings,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  OrderInvoice,
  OrderStatus,
  Product,
  StoreConfig,
  StoreSnapshot,
} from '../types';
import { isProductSoldOut, verifyAdminPin } from '../utils/commerce';
import { isProductLowStock, restockProductSizes } from '../utils/dashboardMetrics';
import { ResumenTab } from './ceo/ResumenTab';
import { InventoryTab } from './ceo/InventoryTab';
import { OrdersTab } from './ceo/OrdersTab';
import { AnalyticsTab } from './ceo/AnalyticsTab';
import { BrandCloudTab } from './ceo/BrandCloudTab';
import { CeoAiAssistant } from './ceo/CeoAiAssistant';

export type CeoTab =
  | 'resumen'
  | 'orders'
  | 'inventory'
  | 'analytics'
  | 'brand';

interface CeoDashboardProps {
  config: StoreConfig;
  products: Product[];
  orders: OrderInvoice[];
  sessionVisits: number;
  cloudUser: User | null;
  cloudBusy: boolean;
  cloudFeedback: { type: 'ok' | 'err'; text: string } | null;
  onExitToStore: () => void;
  onConnectCloud: () => Promise<boolean>;
  onDisconnectCloud: () => Promise<void>;
  onPublishAllToCloud: () => Promise<void>;
  onSaveStoreConfig: (next: StoreConfig) => Promise<void> | void;
  onUpsertProduct: (product: Product, isNew: boolean) => Promise<void> | void;
  onDeleteProduct: (id: string) => Promise<void> | void;
  onRestockProductsBatch: (updatedProducts: Product[]) => Promise<void> | void;
  onReorderProducts: (nextProducts: Product[]) => Promise<void> | void;
  onUpdateOrderStatus: (orderId: string, nextStatus: OrderStatus) => Promise<void> | void;
  onUpdateOrder: (order: OrderInvoice) => Promise<void> | void;
  onDeleteOrder: (orderId: string) => Promise<void> | void;
  onRefreshOrders: () => Promise<void>;
  onApplySnapshot: (snapshot: StoreSnapshot) => Promise<void> | void;
}

const NAV_ITEMS: Array<{
  id: CeoTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'resumen', label: 'Resumen', icon: LayoutDashboard },
  { id: 'orders', label: 'Pedidos y Facturas', icon: FileText },
  { id: 'inventory', label: 'Prendas y Stock', icon: Package },
  { id: 'analytics', label: 'Analítica', icon: BarChart3 },
  { id: 'brand', label: 'Marca y Nube', icon: Settings },
];

export const CeoDashboard: React.FC<CeoDashboardProps> = ({
  config,
  products,
  orders,
  sessionVisits,
  cloudUser,
  cloudBusy,
  cloudFeedback,
  onExitToStore,
  onConnectCloud,
  onDisconnectCloud,
  onPublishAllToCloud,
  onSaveStoreConfig,
  onUpsertProduct,
  onDeleteProduct,
  onRestockProductsBatch,
  onReorderProducts,
  onUpdateOrderStatus,
  onUpdateOrder,
  onDeleteOrder,
  onRefreshOrders,
  onApplySnapshot,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [activeTab, setActiveTab] = useState<CeoTab>('resumen');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] =
    useState<OrderStatus | 'Todos'>('Todos');
  const [openCreateSignal, setOpenCreateSignal] = useState(0);

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'Pendiente').length,
    [orders]
  );

  const formattedDate = useMemo(() => {
    const raw = new Date().toLocaleDateString('es-EC', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, []);

  const clearUrlAdminMarker = () => {
    if (
      window.location.hash === '#admin' ||
      window.location.search.includes('admin=1')
    ) {
      const url = new URL(window.location.href);
      url.hash = '';
      url.searchParams.delete('admin');
      window.history.replaceState(null, '', url.pathname + url.search);
    }
  };

  const handleBackToStore = () => {
    clearUrlAdminMarker();
    onExitToStore();
  };

  const handleLogout = () => {
    setUnlocked(false);
    setPinInput('');
    setPinError('');
    handleBackToStore();
  };

  const handleUnlock = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (verifyAdminPin(pinInput, config.adminPin)) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('PIN incorrecto. Verifica e intenta de nuevo (PIN: 2026).');
    }
  };

  const handleUnlockWithGoogle = async () => {
    setPinError('');
    if (cloudUser?.email === 'juan.sanabria@uees.edu.ec') {
      setUnlocked(true);
      return;
    }
    const ok = await onConnectCloud();
    if (ok) {
      setUnlocked(true);
    }
  };

  const handleRestockSingle = async (productId: string) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const restocked = restockProductSizes(target, 8);
    await onUpsertProduct(restocked, false);
  };

  const handleRestockAllLow = async () => {
    const nextList = products.map((p) =>
      isProductLowStock(p) ? restockProductSizes(p, 8) : p
    );
    await onRestockProductsBatch(nextList);
  };

  const handleToggleProductActive = async (product: Product) => {
    const nextProduct: Product = {
      ...product,
      active: product.active === false ? true : false,
    };
    await onUpsertProduct(nextProduct, false);
  };

  const handleToggleProductSoldOut = async (product: Product) => {
    const currentlySoldOut = isProductSoldOut(product);
    const nextProduct: Product = currentlySoldOut
      ? restockProductSizes({ ...product, soldOut: false }, 6)
      : { ...product, soldOut: true };
    await onUpsertProduct(nextProduct, false);
  };

  const handleToggleProductFeatured = async (product: Product) => {
    const nextProduct: Product = {
      ...product,
      featured: !product.featured,
    };
    await onUpsertProduct(nextProduct, false);
  };

  const handleUpdateMonthlyGoal = async (nextGoal: number) => {
    await onSaveStoreConfig({
      ...config,
      monthlyGoal: nextGoal,
    });
  };

  // 1) Centered Executive Login Screen on Warm Cream #F5F3EE
  if (!unlocked) {
    return (
      <div
        className="min-h-screen bg-[#F5F3EE] flex items-center justify-center p-4 sm:p-6"
        data-testid="ceo-login-screen"
      >
        <div className="w-full max-w-md rounded-3xl bg-white border border-[#2C221E]/8 shadow-[0_24px_60px_rgba(44,34,30,0.08)] p-7 sm:p-9 space-y-6 text-center">
          <div className="flex flex-col items-center space-y-3">
            <img
              src={config.logoUrl || '/assets/babysolecito-sun-boutique.jpg'}
              alt={config.storeName}
              className="w-14 h-14 rounded-full object-cover border border-[#2C221E]/10 shadow-xs"
            />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A67C46]">
                {config.storeName} · CEO Dashboard
              </p>
              <h1 className="font-editorial text-3xl font-medium text-[#2C221E] mt-1">
                Acceso Ejecutivo
              </h1>
              <p className="text-xs text-[#6E5C52] mt-1">
                Ingresa tu PIN para gestionar inventario, facturas, analítica y nube.
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="relative">
              <Lock
                className="w-4 h-4 text-[#8C7A70] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError('');
                }}
                placeholder="PIN ejecutivo (2026)"
                aria-label="PIN de acceso ejecutivo"
                data-testid="admin-pin-input"
                className={`w-full text-center font-mono-tabular text-lg rounded-2xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-10 py-3 text-[#2C221E] focus:outline-none focus:border-[#2C221E] ${
                  pinInput.length > 0 ? 'tracking-[0.4em]' : 'tracking-normal'
                }`}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Borrar', '0', 'Limpiar'].map(
                (key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setPinError('');
                      if (key === 'Borrar') {
                        setPinInput((p) => p.slice(0, -1));
                      } else if (key === 'Limpiar') {
                        setPinInput('');
                      } else {
                        setPinInput((p) => p + key);
                      }
                    }}
                    className="rounded-xl border border-[#2C221E]/10 bg-[#F5F3EE]/55 py-2.5 text-xs font-semibold text-[#2C221E] hover:bg-[#EAE5DC] cursor-pointer"
                  >
                    {key}
                  </button>
                )
              )}
            </div>

            {pinError && (
              <p className="text-xs font-medium text-[#9E3F35]" role="alert">
                {pinError}
              </p>
            )}

            <button
              type="submit"
              data-testid="admin-pin-submit"
              className="w-full rounded-2xl bg-[#2C221E] py-3.5 text-sm font-medium text-[#F5F3EE] hover:bg-[#3F312B] transition-colors cursor-pointer"
            >
              Entrar al Dashboard
            </button>
          </form>

          <div className="space-y-3 pt-2 border-t border-[#2C221E]/8">
            <button
              type="button"
              disabled={cloudBusy}
              onClick={() => void handleUnlockWithGoogle()}
              data-testid="admin-google-unlock"
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#2C221E]/15 bg-white py-2.5 text-xs font-medium text-[#2C221E] hover:bg-[#F5F3EE] disabled:opacity-50 cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5 text-[#A67C46]" aria-hidden="true" />
              <span>
                {cloudBusy
                  ? 'Verificando cuenta…'
                  : cloudUser?.email === 'juan.sanabria@uees.edu.ec'
                    ? 'Entrar directo con Google conectado'
                    : 'Ingresar con cuenta Google del dueño'}
              </span>
            </button>

            {cloudFeedback && (
              <p
                className={`text-xs font-medium ${
                  cloudFeedback.type === 'ok' ? 'text-[#5E755F]' : 'text-[#9E3F35]'
                }`}
              >
                {cloudFeedback.text}
              </p>
            )}

            <button
              type="button"
              onClick={handleBackToStore}
              data-testid="ceo-back-to-store-link"
              className="text-xs font-medium text-[#6E5C52] hover:text-[#2C221E] underline cursor-pointer"
            >
              ← Volver a la tienda
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2) Full-Screen Bento Dashboard (Sidebar Rail + Topbar + Modules + Floating AI)
  return (
    <div
      className="min-h-screen bg-[#F5F3EE] text-[#2C221E] flex flex-col md:flex-row"
      data-testid="ceo-dashboard-shell"
    >
      {/* Desktop Left Sidebar Rail */}
      <aside className="hidden md:flex md:w-20 lg:w-64 md:flex-col md:justify-between bg-white border-r border-[#2C221E]/8 p-4 lg:p-5 shrink-0 sticky top-0 h-screen no-print">
        <div className="space-y-8">
          {/* Logo Header */}
          <div className="flex items-center gap-3 px-1">
            <img
              src={config.logoUrl || '/assets/babysolecito-sun-boutique.jpg'}
              alt={config.storeName}
              className="w-10 h-10 rounded-full object-cover border border-[#2C221E]/10 shrink-0"
            />
            <div className="hidden lg:block min-w-0">
              <p className="font-editorial text-xl font-semibold text-[#2C221E] truncate">
                {config.storeName}
              </p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#A67C46] font-semibold">
                CEO Dashboard
              </p>
            </div>
          </div>

          {/* Nav Links */}
          <nav aria-label="Menú ejecutivo CEO" className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => setActiveTab(item.id)}
                  data-testid={`ceo-nav-${item.id}`}
                  className={`w-full flex items-center justify-center lg:justify-start gap-3 rounded-2xl px-3 lg:px-4 py-3 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2C221E] text-[#F5F3EE] shadow-xs'
                      : 'text-[#5D4C42] hover:bg-[#F5F3EE] hover:text-[#2C221E]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden lg:inline truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Actions */}
        <div className="space-y-1.5 pt-4 border-t border-[#2C221E]/8">
          <button
            type="button"
            title="Ver Tienda"
            onClick={handleBackToStore}
            data-testid="ceo-view-store-btn"
            className="w-full flex items-center justify-center lg:justify-start gap-3 rounded-2xl px-3 lg:px-4 py-2.5 text-xs font-medium text-[#2C221E] bg-[#F5F3EE] hover:bg-[#EAE5DC] cursor-pointer"
          >
            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">Ver Tienda ↗</span>
          </button>

          <button
            type="button"
            title="Cerrar Sesión"
            onClick={handleLogout}
            data-testid="ceo-logout-btn"
            className="w-full flex items-center justify-center lg:justify-start gap-3 rounded-2xl px-3 lg:px-4 py-2.5 text-xs font-medium text-[#6E5C52] hover:bg-[#FDF0ED] hover:text-[#9E3F35] cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header + Slide-Over Navigation Drawer */}
      <div className="md:hidden bg-white border-b border-[#2C221E]/8 px-4 py-3 flex items-center justify-between no-print">
        <div className="flex items-center gap-2.5">
          <img
            src={config.logoUrl || '/assets/babysolecito-sun-boutique.jpg'}
            alt={config.storeName}
            className="w-8 h-8 rounded-full object-cover border border-[#2C221E]/10"
          />
          <span className="font-editorial text-lg font-semibold text-[#2C221E]">
            {config.storeName} · CEO
          </span>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Abrir menú ejecutivo"
          data-testid="ceo-mobile-menu-btn"
          className="p-2 rounded-xl bg-[#F5F3EE] text-[#2C221E] cursor-pointer"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Navegación móvil CEO"
        >
          <div
            className="fixed inset-0 bg-[#2C221E]/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full p-5 flex flex-col justify-between shadow-2xl">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-editorial text-xl font-semibold text-[#2C221E]">
                  {config.storeName} · CEO
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Cerrar menú"
                  className="p-1.5 rounded-lg text-[#6E5C52] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <nav className="space-y-1.5">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 rounded-2xl px-4 py-3 text-xs font-medium cursor-pointer ${
                        active
                          ? 'bg-[#2C221E] text-[#F5F3EE]'
                          : 'text-[#5D4C42] hover:bg-[#F5F3EE]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-2 pt-4 border-t border-[#2C221E]/8">
              <button
                type="button"
                onClick={handleBackToStore}
                className="w-full flex items-center gap-3 rounded-2xl px-4 py-2.5 text-xs font-medium bg-[#F5F3EE] text-[#2C221E] cursor-pointer"
              >
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                <span>Ver Tienda ↗</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 rounded-2xl px-4 py-2.5 text-xs font-medium text-[#9E3F35] hover:bg-[#FDF0ED] cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Cerrar Sesión</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="bg-[#F5F3EE]/95 backdrop-blur-sm border-b border-[#2C221E]/8 px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-20 no-print">
          <div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-medium text-[#2C221E]">
              Hola, CEO · {config.storeName}
            </h1>
            <p className="text-xs text-[#6E5C52]">{formattedDate}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="w-3.5 h-3.5 text-[#8C7A70] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => {
                  const val = e.target.value;
                  setGlobalSearch(val);
                  if (val.trim() && activeTab === 'resumen') {
                    if (/^bs-/i.test(val.trim())) {
                      setActiveTab('orders');
                    }
                  }
                }}
                placeholder="Buscar pedido, cliente o prenda..."
                aria-label="Buscador global"
                data-testid="ceo-global-search"
                className="w-full rounded-xl border border-[#2C221E]/12 bg-white pl-9 pr-3.5 py-2 text-xs text-[#2C221E] focus:outline-none focus:border-[#2C221E]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setOrderStatusFilter(pendingOrdersCount > 0 ? 'Pendiente' : 'Todos');
                setActiveTab('orders');
              }}
              aria-label={`Notificaciones (${pendingOrdersCount} pedidos pendientes)`}
              data-testid="ceo-notifications-btn"
              className="relative p-2.5 rounded-xl bg-white border border-[#2C221E]/12 text-[#2C221E] hover:bg-[#EAE5DC] cursor-pointer"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {pendingOrdersCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-[#9E3F35] text-white text-[10px] font-mono-tabular font-semibold flex items-center justify-center px-1">
                  {pendingOrdersCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('inventory');
                setOpenCreateSignal((n) => n + 1);
              }}
              data-testid="ceo-topbar-new-product-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2C221E] px-4 py-2.5 text-xs font-semibold text-[#F5F3EE] hover:bg-[#42342E] cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Nueva Prenda</span>
            </button>
          </div>
        </header>

        {/* Tab Body */}
        <main className="flex-1 p-5 sm:p-8 pb-24">
          {activeTab === 'resumen' && (
            <ResumenTab
              config={config}
              products={products}
              orders={orders}
              onGoToOrders={(onlyPending) => {
                setOrderStatusFilter(onlyPending ? 'Pendiente' : 'Todos');
                setActiveTab('orders');
              }}
              onGoToInventory={() => setActiveTab('inventory')}
              onRestockProduct={handleRestockSingle}
              onRestockAllLow={handleRestockAllLow}
              onUpdateMonthlyGoal={handleUpdateMonthlyGoal}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryTab
              products={products}
              cloudConnected={Boolean(cloudUser)}
              externalSearch={globalSearch}
              openCreateSignal={openCreateSignal}
              onUpsertProduct={onUpsertProduct}
              onDeleteProduct={onDeleteProduct}
              onToggleProductActive={handleToggleProductActive}
              onToggleProductSoldOut={handleToggleProductSoldOut}
              onToggleProductFeatured={handleToggleProductFeatured}
              onReorderProducts={onReorderProducts}
              onRestockAllLow={handleRestockAllLow}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersTab
              config={config}
              orders={orders}
              cloudConnected={Boolean(cloudUser)}
              externalSearch={globalSearch}
              statusFilter={orderStatusFilter}
              onStatusFilterChange={setOrderStatusFilter}
              onUpdateOrderStatus={onUpdateOrderStatus}
              onUpdateOrder={onUpdateOrder}
              onDeleteOrder={onDeleteOrder}
              onRefreshOrders={onRefreshOrders}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsTab
              products={products}
              orders={orders}
              monthlyGoal={config.monthlyGoal ?? 2500}
              sessionVisits={sessionVisits}
            />
          )}

          {activeTab === 'brand' && (
            <BrandCloudTab
              config={config}
              products={products}
              cloudUser={cloudUser}
              cloudBusy={cloudBusy}
              cloudFeedback={cloudFeedback}
              onConnectCloud={onConnectCloud}
              onDisconnectCloud={onDisconnectCloud}
              onPublishAllToCloud={onPublishAllToCloud}
              onSaveStoreConfig={onSaveStoreConfig}
              onApplySnapshot={onApplySnapshot}
            />
          )}
        </main>
      </div>

      {/* Floating CEO AI Assistant */}
      <CeoAiAssistant
        products={products}
        orders={orders}
        config={config}
        onCreateProduct={(prod) => onUpsertProduct(prod, true)}
      />
    </div>
  );
};
