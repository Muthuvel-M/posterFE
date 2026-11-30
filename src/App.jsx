import React, { useState, useEffect, lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { CartProvider, useCart } from './context/CartContext';
import { CatalogProvider, useCatalog } from './context/CatalogContext';
import { BottomNav } from './components/BottomNav';
import { PayModal } from './components/PayModal';
import { ReceiptModal } from './components/ReceiptModal';
import { Login } from './pages/Login';
import { HomeBento } from './pages/HomeBento';
import { Checkout } from './pages/Checkout';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  isCharutaahEmail,
  isGallaUser,
  GALLA_BRAND,
  GALLA_TAGLINE,
  hasInstagramConfigured,
} from './utils/businessConfig';
import crochetImg from './assets/crochet.jpeg';

// Lazy load secondary pages for ultra-lightweight initial mobile bundle
const Dashboard = lazy(() => import('./pages/Dashboard').then(m => ({ default: m.Dashboard })));
const Inventory = lazy(() => import('./pages/Inventory').then(m => ({ default: m.Inventory })));
const Products = lazy(() => import('./pages/Products').then(m => ({ default: m.Products })));
const Customers = lazy(() => import('./pages/Customers').then(m => ({ default: m.Customers })));
const SalesHistory = lazy(() => import('./pages/SalesHistory').then(m => ({ default: m.SalesHistory })));
const Settings = lazy(() => import('./pages/Settings').then(m => ({ default: m.Settings })));
const Customization = lazy(() => import('./pages/Customization').then(m => ({ default: m.Customization })));
const Expenses = lazy(() => import('./pages/Expenses').then(m => ({ default: m.Expenses })));
const IncomeSplits = lazy(() => import('./pages/IncomeSplits').then(m => ({ default: m.IncomeSplits })));
const Onboarding = lazy(() => import('./pages/Onboarding').then(m => ({ default: m.Onboarding })));

// Lazy load conditional dialogs
const InstantQRModal = lazy(() => import('./components/InstantQRModal').then(m => ({ default: m.InstantQRModal })));
const InstagramQRModal = lazy(() => import('./components/InstagramQRModal').then(m => ({ default: m.InstagramQRModal })));
const ProductModal = lazy(() => import('./components/ProductModal').then(m => ({ default: m.ProductModal })));
const RawMaterialModal = lazy(() => import('./components/RawMaterialModal').then(m => ({ default: m.RawMaterialModal })));

const PageLoadingFallback = () => (
  <div className="max-w-xl mx-auto px-4 py-8 space-y-4 animate-pulse">
    <div className="h-8 w-48 bg-zinc-800/60 rounded-2xl" />
    <div className="h-36 w-full bg-zinc-800/40 rounded-3xl" />
    <div className="h-24 w-full bg-zinc-800/30 rounded-2xl" />
  </div>
);

const MainLayout = () => {
  const { user, isAuthenticated, loading } = useAuth();
  const { showReceipt } = useCart();
  const { settings, customers, updateSettingsLocally, addCustomerLocally, updateProductLocally } = useCatalog();

  const [activeTab, setActiveTab] = useState('checkout'); // New Sale as default
  const [isInstantQROpen, setIsInstantQROpen] = useState(false);
  const [isInstagramQROpen, setIsInstagramQROpen] = useState(false);
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isRawMaterialOpen, setIsRawMaterialOpen] = useState(false);

  const isGalla = isGallaUser(user?.email);
  const settingsLoading = isGalla && settings === null;
  // BE does not persist onboardingCompleted — local merge fills it in.
  const needsOnboarding = isGalla && settings && settings.onboardingCompleted !== true;
  const gallaHasInstagram = isGalla && hasInstagramConfigured(settings);
  const featuresEnabled = {
    customOrders: settings?.features?.customOrders !== false,
    crm: settings?.features?.crm !== false,
  };

  // Dynamic favicon, app title and brand theme class (Galla vs legacy)
  useEffect(() => {
    const isCharutaah = isCharutaahEmail(user?.email);
    const galla = isGallaUser(user?.email);
    const linkIcon = document.querySelector("link[rel*='icon']");
    const linkApple = document.querySelector("link[rel*='apple-touch-icon']");
    const logo = settings?.logoUrl || '/logo.png';
    const bizName = settings?.businessName?.trim();

    document.documentElement.classList.toggle('brand-galla', Boolean(galla));
    document.body.classList.toggle('brand-galla', Boolean(galla));

    if (isCharutaah) {
      document.title = 'Charutaah - POS';
      if (linkIcon) linkIcon.href = crochetImg;
      if (linkApple) linkApple.href = crochetImg;
    } else if (galla) {
      document.title = bizName
        ? `${bizName} · ${GALLA_BRAND}`
        : `${GALLA_BRAND} - ${GALLA_TAGLINE}`;
      if (linkIcon) linkIcon.href = logo;
      if (linkApple) linkApple.href = logo;
    } else {
      document.title = 'AuraFrame POS - Posters & Frames Management';
      if (linkIcon) linkIcon.href = logo;
      if (linkApple) linkApple.href = logo;
    }

    return () => {
      document.documentElement.classList.remove('brand-galla');
      document.body.classList.remove('brand-galla');
    };
  }, [user, settings?.logoUrl, settings?.businessName]);

  // Block income-splits tab for Galla users; redirect disabled modules
  useEffect(() => {
    if (isGalla && activeTab === 'income-splits') {
      setActiveTab('home');
    }
    if (activeTab === 'customers' && !featuresEnabled.crm) {
      setActiveTab('home');
    }
    if (activeTab === 'customization' && !featuresEnabled.customOrders) {
      setActiveTab('home');
    }
  }, [isGalla, activeTab, featuresEnabled.crm, featuresEnabled.customOrders]);

  if (loading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#0c0c0e] app-safe-top">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-bold text-zinc-400">
            Loading {isGallaUser(user?.email) ? GALLA_BRAND : 'POS'}...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  if (settingsLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#0c0c0e] app-safe-top">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-bold text-zinc-400">Preparing your shop...</span>
        </div>
      </div>
    );
  }

  if (needsOnboarding) {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <Onboarding
          settings={settings}
          onComplete={(updated) => {
            updateSettingsLocally(updated);
          }}
        />
      </Suspense>
    );
  }

  const openReceipt = (sale) => {
    if (isGalla) return;
    showReceipt(sale);
  };

  return (
    <div
      className={`min-h-screen bg-[#0c0c0e] text-slate-100 flex flex-col selection:text-black ${
        isGalla
          ? 'brand-galla selection:bg-emerald-400'
          : 'selection:bg-amber-400'
      }`}
    >
      {/* Main Screen Router — safe-area clears status bar on all tabs */}
      <main className="flex-1 w-full app-safe-top">
        <ErrorBoundary onNavigateHome={() => setActiveTab('home')}>
          <div key={activeTab} className="animate-tab-slide">
            {activeTab === 'home' && (
              <HomeBento
                user={user}
                settings={settings}
                onNavigate={(tab) => setActiveTab(tab)}
                onOpenAddProduct={() => setIsAddProductOpen(true)}
                onOpenRawMaterial={() => setIsRawMaterialOpen(true)}
                onOpenInstantQR={() => setIsInstantQROpen(true)}
                onOpenInstagramQR={() => setIsInstagramQROpen(true)}
                onOpenReceipt={openReceipt}
              />
            )}
            {activeTab === 'checkout' && (
              <Checkout
                customers={customers}
                onCustomerCreated={addCustomerLocally}
                onOpenAddProduct={() => setIsAddProductOpen(true)}
                onNavigate={(tab) => setActiveTab(tab)}
              />
            )}
            {activeTab === 'dashboard' && (
              <Suspense fallback={<PageLoadingFallback />}>
                <Dashboard
                  onOpenReceipt={openReceipt}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              </Suspense>
            )}
            {activeTab === 'inventory' && (
              <Suspense fallback={<PageLoadingFallback />}>
                <Inventory
                  onProductUpdated={updateProductLocally}
                  onNavigateToProducts={() => setActiveTab('products')}
                  onOpenAddProduct={() => setIsAddProductOpen(true)}
                />
              </Suspense>
            )}
            {activeTab === 'products' && (
              <Suspense fallback={<PageLoadingFallback />}>
                <Products
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              </Suspense>
            )}
            {activeTab === 'customers' && featuresEnabled.crm && (
              <Suspense fallback={<PageLoadingFallback />}>
                <Customers
                  onOpenReceipt={openReceipt}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              </Suspense>
            )}
            {activeTab === 'sales' && (
              <Suspense fallback={<PageLoadingFallback />}>
                <SalesHistory
                  settings={settings}
                  onOpenReceipt={openReceipt}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              </Suspense>
            )}
            {activeTab === 'settings' && (
              <Suspense fallback={<PageLoadingFallback />}>
                <Settings
                  user={user}
                  settings={settings}
                  onSettingsUpdated={updateSettingsLocally}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              </Suspense>
            )}
            {activeTab === 'customization' && featuresEnabled.customOrders && (
              <Suspense fallback={<PageLoadingFallback />}>
                <Customization
                  settings={settings}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              </Suspense>
            )}
            {activeTab === 'expenses' && (
              <Suspense fallback={<PageLoadingFallback />}>
                <Expenses onNavigate={(tab) => setActiveTab(tab)} />
              </Suspense>
            )}
            {activeTab === 'income-splits' && !isGalla && (
              <Suspense fallback={<PageLoadingFallback />}>
                <IncomeSplits onNavigate={(tab) => setActiveTab(tab)} />
              </Suspense>
            )}
          </div>
        </ErrorBoundary>
      </main>

      {/* Global Modals */}
      <PayModal
        settings={settings}
        onSaleSuccess={() => { }}
        onNavigate={(tab) => setActiveTab(tab)}
      />
      {!isGalla && <ReceiptModal settings={settings} />}

      <Suspense fallback={null}>
        {isInstantQROpen && (
          <InstantQRModal
            isOpen={isInstantQROpen}
            onClose={() => setIsInstantQROpen(false)}
            settings={settings}
          />
        )}
        {isInstagramQROpen && (!isGalla || gallaHasInstagram) && (
          <InstagramQRModal
            isOpen={isInstagramQROpen}
            onClose={() => setIsInstagramQROpen(false)}
            settings={settings}
            user={user}
            onNavigate={(tab) => {
              setIsInstagramQROpen(false);
              setActiveTab(tab);
            }}
          />
        )}
        {isAddProductOpen && (
          <ProductModal
            isOpen={isAddProductOpen}
            onClose={() => setIsAddProductOpen(false)}
            onSaveSuccess={updateProductLocally}
            onNavigate={(tab) => {
              setIsAddProductOpen(false);
              setActiveTab(tab);
            }}
          />
        )}
        {isRawMaterialOpen && (
          <RawMaterialModal
            isOpen={isRawMaterialOpen}
            onClose={() => setIsRawMaterialOpen(false)}
            onSaveSuccess={() => {}}
          />
        )}
      </Suspense>

      {/* Mobile Bottom Navigation — visible on New Sale (checkout) for all businesses */}
      {activeTab !== 'customization' && (
        <BottomNav
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <CatalogProvider>
            <CartProvider>
              <MainLayout />
            </CartProvider>
          </CatalogProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
