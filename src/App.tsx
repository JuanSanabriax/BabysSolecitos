import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { COLLECTIONS, getCollectionById } from './data/collections';
import { DEFAULT_PRODUCTS, DEFAULT_STORE_CONFIG } from './data/defaultStore';
import { auth, googleProvider } from './firebase';
import type {
  BabyGender,
  BabySize,
  CartItem,
  CollectionId,
  Product,
  StoreConfig,
  StoreSnapshot,
} from './types';
import { calculateCartTotals } from './utils/commerce';
import {
  deleteProductFromCloud,
  fetchAdminCloudState,
  publishFullCatalogToCloud,
  publishStoreConfigToCloud,
  saveProductToCloud,
  subscribePublicStore,
} from './utils/firebaseStore';
import { HeaderBar } from './components/HeaderBar';
import { HeroSection } from './components/HeroSection';
import { CatalogSection } from './components/CatalogSection';
import { CheckoutSection } from './components/CheckoutSection';
import { CartDrawer } from './components/CartDrawer';
import { AdvisorChatBubble } from './components/AdvisorChatBubble';
import { Footer } from './components/Footer';
import { AdminModal } from './components/AdminModal';

const STORAGE_KEYS = {
  config: 'babysolecito_store_config_v5',
  products: 'babysolecito_products_v5',
  cart: 'babysolecito_cart_v3',
  giftNote: 'babysolecito_gift_note_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [config, setConfig] = useState<StoreConfig>(() => {
    const saved = readStorage(STORAGE_KEYS.config, DEFAULT_STORE_CONFIG);
    return {
      ...DEFAULT_STORE_CONFIG,
      ...saved,
      socialLinks: Array.isArray(saved.socialLinks) ? saved.socialLinks : [],
    };
  });
  const [products, setProducts] = useState<Product[]>(() =>
    readStorage(STORAGE_KEYS.products, DEFAULT_PRODUCTS)
  );
  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    readStorage(STORAGE_KEYS.cart, [])
  );
  const [giftNote, setGiftNote] = useState<string>(() =>
    readStorage(STORAGE_KEYS.giftNote, '')
  );

  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudFeedback, setCloudFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const [activeCollectionId, setActiveCollectionId] = useState<CollectionId>(
    () => products[0]?.collectionId ?? COLLECTIONS[0].id
  );
  const [catalogFilter, setCatalogFilter] = useState<CollectionId | 'todas'>(
    'todas'
  );
  const [genderFilter, setGenderFilter] = useState<BabyGender | 'todos'>(
    'todos'
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);

  const activeCollection = useMemo(
    () => getCollectionById(activeCollectionId),
    [activeCollectionId]
  );

  // Sync page CSS variables smoothly with active collection theme
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--bs-bg', activeCollection.bgHex);
    root.style.setProperty('--bs-surface-warm', activeCollection.surfaceHex);
    root.style.setProperty('--bs-accent', activeCollection.accentHex);
    root.style.setProperty('--bs-accent-deep', activeCollection.accentDeepHex);
    root.style.setProperty('--bs-accent-soft', activeCollection.softTintHex);
  }, [activeCollection]);

  // Persist local cache
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(config));
    } catch {
      // Ignore quota issues
    }
  }, [config]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.products,
        JSON.stringify(products)
      );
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
      window.localStorage.setItem(
        STORAGE_KEYS.giftNote,
        JSON.stringify(giftNote)
      );
    } catch {
      // Ignore quota issues
    }
  }, [giftNote]);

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
        setProducts(cloudProducts);
      },
    });
    return unsubscribe;
  }, []);

  // Firebase Auth listener for store owner
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
    });
    return unsubscribe;
  }, []);

  // Secret #admin / ?admin=1 listener + Ctrl/Cmd+Shift+A shortcut + ?autostart=1 support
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

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      document.getElementById('catalogo')?.scrollIntoView({ behavior: 'auto' });
    }

    return () => {
      window.removeEventListener('hashchange', checkHashOrQuery);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const cartSummary = useMemo(
    () =>
      calculateCartTotals(cartItems, products, config.welcomeDiscountPercent),
    [cartItems, products, config.welcomeDiscountPercent]
  );

  const handleEnterShop = () => {
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCatalogFilterChange = (filter: CollectionId | 'todas') => {
    setCatalogFilter(filter);
    if (filter !== 'todas') {
      setActiveCollectionId(filter);
    }
  };

  const handleAddToCart = (product: Product, size: BabySize) => {
    setCartItems((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === product.id && i.size === size
      );
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { productId: product.id, size, quantity: 1 }];
    });
  };

  const handleUpdateQuantity = (
    productId: string,
    size: BabySize,
    delta: number
  ) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.size === size
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string, size: BabySize) => {
    setCartItems((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.size === size)
      )
    );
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
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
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

  return (
    <div
      className="min-h-screen flex flex-col transition-colors duration-700"
      data-active-collection={activeCollection.id}
    >
      <HeaderBar
        storeName={config.storeName}
        itemCount={cartSummary.itemCount}
        onOpenCart={() => setCartOpen(true)}
        onSelectGenderSection={setGenderFilter}
      />

      <main className="flex-1">
        <HeroSection
          storeName={config.storeName}
          headline={config.heroHeadline}
          subheadline={config.heroSubheadline}
          welcomeDiscountPercent={config.welcomeDiscountPercent}
          promoBanner={config.promoBanner}
          productCount={products.length}
          onEnterShop={handleEnterShop}
        />

        <CatalogSection
          products={products}
          activeCollectionFilter={catalogFilter}
          onFilterChange={handleCatalogFilterChange}
          activeGenderFilter={genderFilter}
          onGenderFilterChange={setGenderFilter}
          onAddToCart={handleAddToCart}
        />

        <CheckoutSection
          storeName={config.storeName}
          editorialQuote={config.editorialQuote}
          whatsappNumber={config.whatsappNumber}
          summary={cartSummary}
          giftNote={giftNote}
          onGiftNoteChange={setGiftNote}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
        />
      </main>

      <Footer
        storeName={config.storeName}
        whatsappNumber={config.whatsappNumber}
        socialLinks={config.socialLinks ?? []}
        onSecretTrigger={() => setAdminOpen(true)}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        storeName={config.storeName}
        whatsappNumber={config.whatsappNumber}
        summary={cartSummary}
        giftNote={giftNote}
        onGiftNoteChange={setGiftNote}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
      />

      {!adminOpen && <AdvisorChatBubble products={products} config={config} />}

      <AdminModal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        config={config}
        products={products}
        cloudUser={cloudUser}
        cloudBusy={cloudBusy}
        cloudFeedback={cloudFeedback}
        onConnectCloud={handleConnectCloud}
        onDisconnectCloud={handleDisconnectCloud}
        onPublishAllToCloud={handlePublishAllToCloud}
        onSaveStoreConfig={handleSaveStoreConfig}
        onUpsertProduct={handleUpsertProduct}
        onDeleteProduct={handleDeleteProduct}
        onApplySnapshot={handleApplySnapshot}
      />
    </div>
  );
}
