import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { DEFAULT_PRODUCTS, DEFAULT_STORE_CONFIG } from './data/defaultStore';
import { auth, googleProvider } from './firebase';
import type {
  BabySize,
  CartItem,
  HeaderCategoryTab,
  OrderInvoice,
  OrderStatus,
  Product,
  StoreConfig,
  StoreSnapshot,
} from './types';
import {
  calculateCartTotals,
  deductInventoryForOrder,
  sortProductsByPriority,
  upgradeLegacyDefaultOrder,
  validateCouponCode,
} from './utils/commerce';
import {
  createOrderInCloud,
  deleteOrderFromCloud,
  deleteProductFromCloud,
  fetchAdminCloudState,
  fetchAdminOrders,
  publishFullCatalogToCloud,
  publishStoreConfigToCloud,
  saveProductToCloud,
  subscribeAdminOrders,
  subscribePublicStore,
  syncProductsBatchToCloud,
  updateOrderInCloud,
  updateOrderStatusInCloud,
} from './utils/firebaseStore';
import { detectTrafficSource } from './utils/dashboardMetrics';
import { HeaderBar } from './components/HeaderBar';
import { HeroSection } from './components/HeroSection';
import { CatalogSection } from './components/CatalogSection';
import { ProductDetailView } from './components/ProductDetailView';
import { CheckoutInvoiceView } from './components/CheckoutInvoiceView';
import { CartDrawer } from './components/CartDrawer';
import { AdvisorChatBubble } from './components/AdvisorChatBubble';
import { Footer } from './components/Footer';
import { CeoDashboard } from './components/CeoDashboard';

const STORAGE_KEYS = {
  config: 'babysolecito_store_config_v6',
  products: 'babysolecito_products_v6',
  brandSortMigration: 'babysolecito_brand_sort_v2',
  cart: 'babysolecito_cart_v3',
  giftNote: 'babysolecito_gift_note_v1',
  favorites: 'babysolecito_favorites_v1',
  orders: 'babysolecito_orders_v1',
  visits: 'babysolecito_visits_v1',
  trafficSession: 'babysolecito_traffic_source_v1',
};

type ViewMode = 'storefront' | 'product' | 'checkout';

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readInitialProducts(): Product[] {
  const saved = readStorage<Product[]>(STORAGE_KEYS.products, DEFAULT_PRODUCTS);
  try {
    if (window.localStorage.getItem(STORAGE_KEYS.brandSortMigration) === 'done') {
      return upgradeLegacyDefaultOrder(saved, DEFAULT_PRODUCTS).products;
    }
    const { products: migrated } = upgradeLegacyDefaultOrder(saved, DEFAULT_PRODUCTS);
    window.localStorage.setItem(STORAGE_KEYS.brandSortMigration, 'done');
    return migrated;
  } catch {
    return saved;
  }
}

export default function App() {
  const [config, setConfig] = useState<StoreConfig>(() => {
    const saved = readStorage(STORAGE_KEYS.config, DEFAULT_STORE_CONFIG);
    return {
      ...DEFAULT_STORE_CONFIG,
      ...saved,
      logoUrl:
        !saved.logoUrl ||
        saved.logoUrl === '/assets/babysolecito-logo.jpg' ||
        saved.logoUrl === '/assets/babysolecito-sun-logo.jpg'
          ? DEFAULT_STORE_CONFIG.logoUrl
          : saved.logoUrl,
      coupons:
        Array.isArray(saved.coupons) && saved.coupons.length > 0
          ? saved.coupons
          : DEFAULT_STORE_CONFIG.coupons,
      socialLinks: Array.isArray(saved.socialLinks) ? saved.socialLinks : [],
    };
  });

  const [products, setProducts] = useState<Product[]>(() =>
    readInitialProducts()
  );
  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    readStorage(STORAGE_KEYS.cart, [])
  );
  const [giftNote, setGiftNote] = useState<string>(() =>
    readStorage(STORAGE_KEYS.giftNote, '')
  );
  const [favorites, setFavorites] = useState<string[]>(() =>
    readStorage(STORAGE_KEYS.favorites, [])
  );
  const [orders, setOrders] = useState<OrderInvoice[]>(() =>
    readStorage(STORAGE_KEYS.orders, [])
  );

  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudFeedback, setCloudFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('storefront');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedProductColorIdx, setSelectedProductColorIdx] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<HeaderCategoryTab>('todo');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [sessionVisits, setSessionVisits] = useState<number>(() =>
    readStorage(STORAGE_KEYS.visits, 1)
  );
  const [trafficSource, setTrafficSource] = useState(() =>
    detectTrafficSource(
      typeof window !== 'undefined' ? window.location.search : '',
      typeof document !== 'undefined' ? document.referrer : ''
    )
  );

  const publicProducts = useMemo(
    () => sortProductsByPriority(products.filter((p) => p.active !== false)),
    [products]
  );

  const selectedProduct = useMemo(
    () => publicProducts.find((p) => p.id === selectedProductId) ?? null,
    [publicProducts, selectedProductId]
  );

  useEffect(() => {
    try {
      const existingSource = window.sessionStorage.getItem(
        STORAGE_KEYS.trafficSession
      );
      if (
        existingSource === 'TikTok' ||
        existingSource === 'Instagram' ||
        existingSource === 'WhatsApp' ||
        existingSource === 'Directo'
      ) {
        setTrafficSource(existingSource);
      } else {
        const detected = detectTrafficSource(
          window.location.search,
          document.referrer
        );
        window.sessionStorage.setItem(STORAGE_KEYS.trafficSession, detected);
        setTrafficSource(detected);

        const nextVisits = readStorage<number>(STORAGE_KEYS.visits, 0) + 1;
        window.localStorage.setItem(
          STORAGE_KEYS.visits,
          JSON.stringify(nextVisits)
        );
        setSessionVisits(nextVisits);
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  // Persist local caches
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(config));
    } catch {
      // Ignore quota issues
    }
  }, [config]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.products, JSON.stringify(products));
    } catch {
      // Ignore quota issues
    }
  }, [products]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(cartItems));
    } catch {
      // Ignore quota issues
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.giftNote, JSON.stringify(giftNote));
    } catch {
      // Ignore quota issues
    }
  }, [giftNote]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favorites));
    } catch {
      // Ignore quota issues
    }
  }, [favorites]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
    } catch {
      // Ignore quota issues
    }
  }, [orders]);

  // Real-time Firestore listener for all visitors & customers
  useEffect(() => {
    const unsubscribe = subscribePublicStore({
      onConfig: (publicConfig) => {
        setConfig((prev) => ({
          ...prev,
          ...publicConfig,
          adminPin: prev.adminPin,
        }));
      },
      onProducts: (cloudProducts) => {
        const { products: upgradedProducts, upgraded } = upgradeLegacyDefaultOrder(
          cloudProducts,
          DEFAULT_PRODUCTS
        );
        setProducts(upgradedProducts);
        if (upgraded && auth.currentUser?.email === 'juan.sanabria@uees.edu.ec') {
          void syncProductsBatchToCloud(upgradedProducts).catch(() => {});
        }
      },
    });
    return unsubscribe;
  }, []);

  // Firebase Auth listener for store owner + real-time orders sync when signed in
  useEffect(() => {
    let unsubOrders: (() => void) | null = null;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      if (unsubOrders) {
        unsubOrders();
        unsubOrders = null;
      }
      if (user?.email === 'juan.sanabria@uees.edu.ec') {
        unsubOrders = subscribeAdminOrders((cloudOrders) => {
          setOrders((localOrders) => {
            const merged = new Map<string, OrderInvoice>();
            localOrders.forEach((o) => merged.set(o.id, o));
            cloudOrders.forEach((o) => merged.set(o.id, o));
            return Array.from(merged.values()).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
          });
        });
      }
    });
    return () => {
      unsubscribe();
      if (unsubOrders) unsubOrders();
    };
  }, []);

  // Secret #admin / ?admin=1 listener + Ctrl/Cmd+Shift+A shortcut
  useEffect(() => {
    const checkHashOrQuery = () => {
      const params = new URLSearchParams(window.location.search);
      if (window.location.hash === '#admin' || params.get('admin') === '1') {
        setAdminOpen(true);
      }
    };
    checkHashOrQuery();
    window.addEventListener('hashchange', checkHashOrQuery);

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAdminOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('hashchange', checkHashOrQuery);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const activeCoupon = useMemo(
    () => validateCouponCode(appliedCouponCode, config.coupons ?? []),
    [appliedCouponCode, config.coupons]
  );

  const bagSummary = useMemo(
    () =>
      calculateCartTotals(
        cartItems,
        products,
        config.welcomeDiscountPercent,
        activeCoupon?.discountPercent ?? 0,
        config.shippingCost,
        false
      ),
    [cartItems, products, config.welcomeDiscountPercent, activeCoupon, config.shippingCost]
  );

  const invoiceSummary = useMemo(
    () =>
      calculateCartTotals(
        cartItems,
        products,
        config.welcomeDiscountPercent,
        activeCoupon?.discountPercent ?? 0,
        config.shippingCost,
        true
      ),
    [cartItems, products, config.welcomeDiscountPercent, activeCoupon, config.shippingCost]
  );

  const handleToggleFavorite = (productId: string) => {
    setFavorites((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleNavigateHome = () => {
    setViewMode('storefront');
    setSelectedProductId(null);
    setFavoritesOnly(false);
    setActiveTab('todo');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectNavTab = (tab: HeaderCategoryTab) => {
    setActiveTab(tab);
    setFavoritesOnly(false);
    setViewMode('storefront');
    window.setTimeout(() => {
      document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleToggleFavoritesView = () => {
    setFavoritesOnly((prev) => !prev);
    setViewMode('storefront');
    window.setTimeout(() => {
      document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleSelectProduct = (product: Product, initialColorIdx = 0) => {
    setSelectedProductId(product.id);
    setSelectedProductColorIdx(initialColorIdx);
    setViewMode('product');
  };

  const handleAddToCart = (
    product: Product,
    size: BabySize,
    color?: { name: string; hex: string }
  ) => {
    setCartItems((prev) => {
      const targetColorName = color?.name?.trim() || undefined;
      const idx = prev.findIndex(
        (i) =>
          i.productId === product.id &&
          i.size === size &&
          (i.colorName || undefined) === targetColorName
      );
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          size,
          quantity: 1,
          colorName: targetColorName,
          colorHex: color?.hex,
        },
      ];
    });
  };

  const handleUpdateQuantity = (
    productId: string,
    size: BabySize,
    delta: number,
    colorName?: string
  ) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.productId === productId &&
          item.size === size &&
          (!colorName || (item.colorName || '') === colorName || !item.colorName)
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (
    productId: string,
    size: BabySize,
    colorName?: string
  ) => {
    setCartItems((prev) =>
      prev.filter(
        (item) =>
          !(
            item.productId === productId &&
            item.size === size &&
            (!colorName || (item.colorName || '') === colorName || !item.colorName)
          )
      )
    );
  };

  const handleSubmitOrder = async (order: OrderInvoice) => {
    const attributedOrder: OrderInvoice = {
      ...order,
      trafficSource: order.trafficSource ?? trafficSource,
    };
    setOrders((prev) => [attributedOrder, ...prev]);
    setCartItems([]);
    setAppliedCouponCode('');
    setGiftNote('');
    try {
      await createOrderInCloud(attributedOrder);
    } catch {
      // Order remains persisted locally & dispatched to WhatsApp if offline
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, nextStatus: OrderStatus) => {
    const existing = orders.find((o) => o.id === orderId);
    const shouldDeductStock =
      existing && existing.status !== 'Pagado' && nextStatus === 'Pagado';

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, status: nextStatus, updatedAt: new Date().toISOString() }
          : o
      )
    );

    if (shouldDeductStock && existing) {
      const updatedProducts = deductInventoryForOrder(products, existing.items);
      setProducts(updatedProducts);
      if (cloudUser) {
        for (const item of existing.items) {
          const idx = updatedProducts.findIndex((p) => p.id === item.productId);
          if (idx >= 0) {
            void saveProductToCloud(updatedProducts[idx], idx).catch(() => {});
          }
        }
      }
    }

    if (cloudUser) {
      try {
        await updateOrderStatusInCloud(orderId, nextStatus);
      } catch {
        setCloudFeedback({
          type: 'err',
          text: 'Estado actualizado localmente, pero falló la sincronización en la nube.',
        });
      }
    }
  };

  const handleUpdateOrder = async (updatedOrder: OrderInvoice) => {
    const existing = orders.find((o) => o.id === updatedOrder.id);
    const shouldDeductStock =
      existing &&
      existing.status !== 'Pagado' &&
      updatedOrder.status === 'Pagado';

    const stamped: OrderInvoice = {
      ...updatedOrder,
      updatedAt: new Date().toISOString(),
    };

    setOrders((prev) =>
      prev.map((o) => (o.id === stamped.id ? stamped : o))
    );

    if (shouldDeductStock && existing) {
      const updatedProducts = deductInventoryForOrder(products, stamped.items);
      setProducts(updatedProducts);
      if (cloudUser) {
        for (const item of stamped.items) {
          const idx = updatedProducts.findIndex((p) => p.id === item.productId);
          if (idx >= 0) {
            void saveProductToCloud(updatedProducts[idx], idx).catch(() => {});
          }
        }
      }
    }

    if (cloudUser) {
      try {
        await updateOrderInCloud(stamped);
      } catch {
        setCloudFeedback({
          type: 'err',
          text: 'Factura actualizada localmente, pero falló la sincronización en la nube.',
        });
      }
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    if (cloudUser) {
      try {
        await deleteOrderFromCloud(orderId);
      } catch {
        setCloudFeedback({
          type: 'err',
          text: 'Factura eliminada localmente, pero falló al eliminar de la nube.',
        });
      }
    }
  };

  const handleRefreshOrders = async () => {
    if (!cloudUser) return;
    try {
      const cloudOrders = await fetchAdminOrders();
      setOrders((localOrders) => {
        const merged = new Map<string, OrderInvoice>();
        localOrders.forEach((o) => merged.set(o.id, o));
        cloudOrders.forEach((o) => merged.set(o.id, o));
        return Array.from(merged.values()).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        );
      });
    } catch {
      setCloudFeedback({
        type: 'err',
        text: 'No se pudieron actualizar los pedidos desde la nube.',
      });
    }
  };

  const handleConnectCloud = async (): Promise<boolean> => {
    setCloudBusy(true);
    setCloudFeedback(null);
    let signedInEmail: string | null = null;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      signedInEmail = cred.user?.email ?? null;
      if (cred.user) {
        const cloudState = await fetchAdminCloudState();
        if (!cloudState.hasPublicStore || !cloudState.hasProducts) {
          await publishFullCatalogToCloud(config, products);
          setCloudFeedback({
            type: 'ok',
            text: 'Cuenta conectada y catálogo publicado automáticamente en la nube.',
          });
        } else {
          if (cloudState.adminPin) {
            setConfig((prev) => ({ ...prev, adminPin: cloudState.adminPin! }));
          }
          setCloudFeedback({
            type: 'ok',
            text: 'Cuenta conectada. Tus próximas ediciones se publican en vivo.',
          });
        }
        return true;
      }
      return false;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      if (code === 'auth/popup-blocked') {
        setCloudFeedback({
          type: 'err',
          text: 'Tu navegador bloqueó la ventana emergente de Google. Permite ventanas emergentes o abre la tienda en una pestaña nueva.',
        });
      } else if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        setCloudFeedback({
          type: 'err',
          text: 'Cerraste la ventana de Google antes de terminar. Intenta de nuevo.',
        });
      } else if (signedInEmail && signedInEmail !== 'juan.sanabria@uees.edu.ec') {
        setCloudFeedback({
          type: 'err',
          text: `Iniciaste sesión con ${signedInEmail}. Debes usar la cuenta del dueño: juan.sanabria@uees.edu.ec.`,
        });
      } else {
        setCloudFeedback({
          type: 'err',
          text: 'No pudimos conectar con Google. Usa la cuenta juan.sanabria@uees.edu.ec o abre la página en una pestaña nueva.',
        });
      }
      return false;
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDisconnectCloud = async () => {
    setCloudBusy(true);
    try {
      await signOut(auth);
      setCloudFeedback({
        type: 'ok',
        text: 'Sesión de nube desconectada.',
      });
    } finally {
      setCloudBusy(false);
    }
  };

  const handlePublishAllToCloud = async () => {
    if (!cloudUser) return;
    setCloudBusy(true);
    setCloudFeedback(null);
    try {
      await publishFullCatalogToCloud(config, products);
      setCloudFeedback({
        type: 'ok',
        text: 'Catálogo completo y ajustes publicados en la nube.',
      });
    } catch {
      setCloudFeedback({
        type: 'err',
        text: 'No se pudo publicar en la nube. Verifica que iniciaste sesión con la cuenta del dueño.',
      });
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSaveStoreConfig = async (next: StoreConfig) => {
    setConfig(next);
    if (cloudUser) {
      try {
        await publishStoreConfigToCloud(next);
      } catch {
        setCloudFeedback({
          type: 'err',
          text: 'Guardado localmente, pero falló la publicación en la nube.',
        });
      }
    }
  };

  const handleUpsertProduct = async (product: Product, isNew: boolean) => {
    let sortOrder = 0;
    let nextProducts: Product[];
    if (isNew) {
      nextProducts = [product, ...products];
      sortOrder = 0;
    } else {
      const idx = products.findIndex((p) => p.id === product.id);
      sortOrder = idx >= 0 ? idx : products.length;
      nextProducts = products.map((p) => (p.id === product.id ? product : p));
    }
    setProducts(nextProducts);
    if (cloudUser) {
      try {
        await saveProductToCloud(product, sortOrder);
      } catch {
        setCloudFeedback({
          type: 'err',
          text: 'Prenda guardada localmente, pero falló la publicación en la nube.',
        });
      }
    }
  };

  const handleDeleteProduct = async (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    if (cloudUser) {
      try {
        await deleteProductFromCloud(id);
      } catch {
        setCloudFeedback({
          type: 'err',
          text: 'Prenda quitada localmente, pero falló al eliminar de la nube.',
        });
      }
    }
  };

  const handleRestockProductsBatch = async (updatedProducts: Product[]) => {
    setProducts(updatedProducts);
    if (cloudUser) {
      try {
        await syncProductsBatchToCloud(updatedProducts);
      } catch {
        setCloudFeedback({
          type: 'err',
          text: 'Stock actualizado localmente, pero falló la sincronización en la nube.',
        });
      }
    }
  };

  const handleApplySnapshot = async (snapshot: StoreSnapshot) => {
    setConfig(snapshot.config);
    if (snapshot.products.length > 0) {
      setProducts(snapshot.products);
    }
    if (cloudUser) {
      try {
        await publishFullCatalogToCloud(snapshot.config, snapshot.products);
      } catch {
        setCloudFeedback({
          type: 'err',
          text: 'Respaldo restaurado localmente, pero falló la sincronización en la nube.',
        });
      }
    }
  };

  if (adminOpen) {
    return (
      <CeoDashboard
        config={config}
        products={products}
        orders={orders}
        sessionVisits={sessionVisits}
        cloudUser={cloudUser}
        cloudBusy={cloudBusy}
        cloudFeedback={cloudFeedback}
        onExitToStore={() => setAdminOpen(false)}
        onConnectCloud={handleConnectCloud}
        onDisconnectCloud={handleDisconnectCloud}
        onPublishAllToCloud={handlePublishAllToCloud}
        onSaveStoreConfig={handleSaveStoreConfig}
        onUpsertProduct={handleUpsertProduct}
        onDeleteProduct={handleDeleteProduct}
        onRestockProductsBatch={handleRestockProductsBatch}
        onReorderProducts={handleRestockProductsBatch}
        onUpdateOrderStatus={handleUpdateOrderStatus}
        onUpdateOrder={handleUpdateOrder}
        onDeleteOrder={handleDeleteOrder}
        onRefreshOrders={handleRefreshOrders}
        onApplySnapshot={handleApplySnapshot}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF8F3] text-[#3B2D26]">
      {config.promoBanner?.trim() && (
        <div
          data-testid="store-promo-banner"
          className="bg-[#3B2D26] text-[#FBF8F3] text-xs text-center py-2 px-4 tracking-wide no-print"
        >
          {config.promoBanner.trim()}
        </div>
      )}

      <HeaderBar
        storeName={config.storeName}
        logoUrl={config.logoUrl}
        itemCount={bagSummary.itemCount}
        favoritesCount={favorites.length}
        favoritesActive={favoritesOnly}
        activeTab={activeTab}
        searchQuery={searchQuery}
        onSelectTab={handleSelectNavTab}
        onSearchChange={(q) => {
          setSearchQuery(q);
          if (viewMode !== 'storefront') setViewMode('storefront');
        }}
        onToggleFavoritesOnly={handleToggleFavoritesView}
        onOpenCart={() => setCartOpen(true)}
        onNavigateHome={handleNavigateHome}
      />

      <main className="flex-1">
        {viewMode === 'storefront' && (
          <div className="space-y-4 pb-20">
            <HeroSection
              storeName={config.storeName}
              headline={config.heroHeadline}
              subheadline={config.heroSubheadline}
              heroImageUrl={config.heroImageUrl}
              onEnterShop={() =>
                document
                  .getElementById('catalogo')
                  ?.scrollIntoView({ behavior: 'smooth' })
              }
            />

            <CatalogSection
              products={publicProducts}
              activeTab={activeTab}
              searchQuery={searchQuery}
              favoritesOnly={favoritesOnly}
              favoriteIds={favorites}
              onToggleFavorite={handleToggleFavorite}
              onSelectProduct={handleSelectProduct}
              onResetFilters={() => {
                setActiveTab('todo');
                setSearchQuery('');
                setFavoritesOnly(false);
              }}
            />
          </div>
        )}

        {viewMode === 'product' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            initialColorIdx={selectedProductColorIdx}
            config={config}
            isFavorite={favorites.includes(selectedProduct.id)}
            onToggleFavorite={handleToggleFavorite}
            onBack={() => {
              setViewMode('storefront');
              setSelectedProductId(null);
            }}
            onAddToCart={handleAddToCart}
            onOpenCart={() => setCartOpen(true)}
          />
        )}

        {viewMode === 'checkout' && (
          <CheckoutInvoiceView
            config={config}
            summary={invoiceSummary}
            giftNote={giftNote}
            appliedCouponCode={activeCoupon?.code ?? ''}
            onApplyCouponCode={setAppliedCouponCode}
            onGiftNoteChange={setGiftNote}
            onBackToCatalog={() => {
              setViewMode('storefront');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSubmitOrder={handleSubmitOrder}
          />
        )}
      </main>

      {viewMode !== 'product' && (
        <Footer
          storeName={config.storeName}
          whatsappNumber={config.whatsappNumber}
          editorialQuote={config.editorialQuote}
          socialLinks={config.socialLinks ?? []}
          onSecretTrigger={() => setAdminOpen(true)}
        />
      )}

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        summary={bagSummary}
        giftNote={giftNote}
        onGiftNoteChange={setGiftNote}
        coupons={config.coupons ?? []}
        appliedCouponCode={activeCoupon?.code ?? ''}
        onApplyCouponCode={setAppliedCouponCode}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setViewMode('checkout');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {viewMode === 'storefront' && (
        <AdvisorChatBubble products={publicProducts} config={config} />
      )}
    </div>
  );
}
