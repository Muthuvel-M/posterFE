import React from 'react';
import {
  TrendingUp,
  Users,
  Package,
  QrCode,
  ArrowRight,
  Sparkles,
  Check,
  AlertTriangle,
  ChevronRight,
  IndianRupee,
  Calendar,
  Box,
  Palette,
  Banknote,
  TrendingDown,
  PieChart,
} from 'lucide-react';
import { InstagramIcon } from '../components/InstagramIcon';
import { useCatalog } from '../context/CatalogContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime, generateWhatsAppReceiptUrl } from '../utils/formatters';
import {
  isCharutaahEmail,
  isGallaUser,
  getBusinessBranding,
  hasInstagramConfigured,
} from '../utils/businessConfig';

export const HomeBento = ({
  user,
  settings,
  onNavigate,
  onOpenAddProduct,
  onOpenRawMaterial,
  onOpenInstantQR,
  onOpenReceipt,
  onOpenInstagramQR,
}) => {
  const { showToast } = useToast();
  const { products, todaySummary, recentSales, dashboardCounts } = useCatalog();
  const customStats = dashboardCounts?.customOrders || {
    total: 0,
    inProduction: 0,
    readyForPickup: 0,
  };
  const cashInHand = dashboardCounts?.cashInHand ?? 0;
  const features = {
    customOrders: settings?.features?.customOrders !== false,
    crm: settings?.features?.crm !== false,
  };

  // Dynamic time-based greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'GOOD MORNING';
    if (hour < 17) return 'GOOD AFTERNOON';
    return 'GOOD EVENING';
  };

  const activeProductsCount = products.length;
  const lowStockCount = products.filter((p) => (p.stock || 0) <= (p.lowStockThreshold ?? 10)).length;

  const isCharutaah = isCharutaahEmail(user?.email);
  const isGalla = isGallaUser(user?.email);
  const branding = getBusinessBranding(user?.email, settings);
  const rawGreetingName = (branding.businessName || '').trim();
  const userName =
    !rawGreetingName ||
    /muthuvel/i.test(rawGreetingName) ||
    rawGreetingName === 'AuraFrame26' ||
    rawGreetingName === 'AuraFrame'
      ? isGalla
        ? 'Store Owner!'
        : isCharutaah
          ? 'Charutaah'
          : 'AuraFrame26'
      : rawGreetingName;

  const charutaahHasInsta = isCharutaah
    ? Boolean(settings?.instagramUrl && !settings.instagramUrl.includes('aura.frame') && settings.instagramUrl.trim() !== '')
    : true;
  const showInstagramBtn = isGalla ? hasInstagramConfigured(settings) : true;

  const handleInstagramClick = () => {
    if (isGalla && !hasInstagramConfigured(settings)) {
      return;
    }
    if (isCharutaah && !charutaahHasInsta) {
      showToast('Please add your Instagram link in Settings', 'info');
      if (onNavigate) {
        onNavigate('settings');
      }
      return;
    }
    onOpenInstagramQR();
  };

  if (isGalla) {
    const gallaShopName =
      !rawGreetingName ||
      /muthuvel/i.test(rawGreetingName) ||
      rawGreetingName === 'AuraFrame26' ||
      rawGreetingName === 'AuraFrame'
        ? 'Your shop'
        : rawGreetingName;
    const todayRevenue = todaySummary?.revenue ?? 0;
    const todayCount = todaySummary?.count ?? 0;

    const actionRows = [
      {
        key: 'add-product',
        title: 'Add product',
        hint: 'Add an item to your catalog',
        Icon: Package,
        onClick: onOpenAddProduct,
      },
      {
        key: 'stock-intake',
        title: 'Record purchase',
        hint: 'Log a supplies expense (does not change stock)',
        Icon: Box,
        onClick: onOpenRawMaterial,
      },
      features.crm && {
        key: 'customers',
        title: 'Customers',
        hint: 'View profiles and past purchases',
        Icon: Users,
        onClick: () => onNavigate('customers'),
      },
      features.customOrders && {
        key: 'custom-orders',
        title: 'Custom orders',
        hint:
          customStats.total > 0
            ? `${customStats.total} open · deposits and pickup status`
            : 'Track deposits and pickup status',
        Icon: Palette,
        onClick: () => onNavigate('customization'),
      },
      {
        key: 'expenses',
        title: 'Expenses & cash',
        hint: 'Log spending and check the cash drawer',
        Icon: Banknote,
        onClick: () => onNavigate('expenses'),
      },
      {
        key: 'upi-qr',
        title: 'Instant UPI QR',
        hint: 'Show your QR, customer enters the amount',
        Icon: QrCode,
        onClick: onOpenInstantQR,
      },
    ].filter(Boolean);

    return (
      <div className="min-h-full bg-[#0c0c0e] text-white">
        <div className="max-w-xl mx-auto px-4 sm:px-6 pt-6 pb-32 space-y-7">
          {/* Header */}
          <header className="flex items-center justify-between gap-3 animate-card-in stagger-1 motion-reduce:animate-none">
            <div className="min-w-0">
              <span className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                {getGreeting()}
              </span>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white truncate">
                {gallaShopName}
              </h1>
            </div>

            {showInstagramBtn && (
              <button
                onClick={handleInstagramClick}
                className="w-11 h-11 shrink-0 rounded-full bg-[#141418] border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 flex items-center justify-center active:scale-95 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
                title="View Instagram Profile QR"
                aria-label="View Instagram Profile QR"
              >
                <InstagramIcon className="w-5 h-5" />
              </button>
            )}
          </header>

          {/* Today till strip */}
          <section
            aria-label="Today's till"
            className="animate-card-in stagger-3 motion-reduce:animate-none"
          >
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="w-full text-left rounded-3xl bg-[#141418] border border-zinc-800/80 overflow-hidden active:scale-[0.99] transition-transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
            >
              <div className="px-5 pt-5 pb-4 border-l-[3px] border-emerald-500">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    Today&apos;s sales
                  </span>
                  <span className="flex items-center gap-0.5 text-xs font-medium text-zinc-500">
                    Analytics
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="mt-2 text-5xl font-black tracking-tight tabular-nums text-white leading-none">
                  {formatCurrency(todayRevenue)}
                </div>
                <p className="mt-2 text-sm text-zinc-400">
                  {todayCount === 0
                    ? 'No sales yet today'
                    : `${todayCount} ${todayCount === 1 ? 'sale' : 'sales'} so far`}
                </p>
              </div>

              <div className="flex items-center justify-between px-5 py-3.5 border-t border-zinc-800/80 bg-black/20">
                <div className="flex items-center gap-2 text-sm text-zinc-400">
                  <Banknote className="w-4 h-4 text-emerald-400" />
                  Cash in hand
                </div>
                <div className="flex items-center gap-2">
                  {cashInHand > 0 && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse"
                    />
                  )}
                  <span
                    className={`text-lg font-bold tabular-nums ${
                      cashInHand > 0 ? 'text-emerald-300' : 'text-zinc-300'
                    }`}
                  >
                    {formatCurrency(cashInHand)}
                  </span>
                </div>
              </div>
            </button>
          </section>

          {/* Actions */}
          <section
            aria-label="Shop tools"
            className="animate-card-in stagger-5 motion-reduce:animate-none"
          >
            <div className="space-y-2">
              {actionRows.map(({ key, title, hint, Icon, onClick }) => (
                <button
                  key={key}
                  type="button"
                  onClick={onClick}
                  className="w-full flex items-center gap-3.5 px-3.5 py-3 rounded-2xl bg-[#141418] border border-zinc-800/70 hover:border-zinc-700 hover:bg-[#18181d] text-left active:scale-[0.98] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
                >
                  <span className="w-10 h-10 shrink-0 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-white">{title}</span>
                    <span className="block text-xs text-zinc-500 mt-0.5 truncate">{hint}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0 text-zinc-600" />
                </button>
              ))}
            </div>
          </section>

          {/* Recent sales */}
          <section
            aria-label="Recent sales"
            className="space-y-2.5 animate-card-in stagger-7 motion-reduce:animate-none"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                Recent sales
              </h2>
              <button
                onClick={() => onNavigate('sales')}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-0.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 rounded"
              >
                <span>See all</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#141418] border border-zinc-800/70 overflow-hidden">
              {recentSales.length === 0 ? (
                <div className="px-4 py-6 text-center">
                  <p className="text-sm font-medium text-zinc-300">No sales yet</p>
                  <p className="text-xs text-zinc-500 mt-1">
                    Tap Sell in the bottom bar to ring up your first sale.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-zinc-800/70">
                  {recentSales.slice(0, 3).map((sale) => {
                    const customerName = sale.customerSnapshot?.name || 'Walk-in customer';
                    const shareSale = () => {
                      const waUrl = generateWhatsAppReceiptUrl(sale, settings);
                      if (waUrl) {
                        window.open(waUrl, '_blank', 'noopener,noreferrer');
                      } else {
                        showToast('Could not build share link', 'error');
                      }
                    };
                    return (
                      <li key={sale._id}>
                        <button
                          type="button"
                          onClick={shareSale}
                          className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-zinc-800/40 active:bg-zinc-800/60 transition-colors cursor-pointer focus:outline-none focus-visible:bg-zinc-800/50"
                          aria-label={`Share ${customerName} sale on WhatsApp`}
                        >
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-white truncate">
                              {customerName}
                            </span>
                            <span className="block text-xs text-zinc-500 mt-0.5">
                              {formatDateTime(sale.createdAt)}
                            </span>
                          </span>
                          <span className="text-right shrink-0">
                            <span className="block text-sm font-bold tabular-nums text-white">
                              {formatCurrency(sale.total)}
                            </span>
                            <span className="block text-[11px] uppercase tracking-wider text-zinc-500 mt-0.5">
                              {sale.paymentMethod} · Share
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          {/* Catalog health */}
          <section
            aria-label="Catalog health"
            className="animate-card-in stagger-9 motion-reduce:animate-none"
          >
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="w-full grid grid-cols-2 divide-x divide-zinc-800/70 rounded-2xl bg-[#141418] border border-zinc-800/70 text-left active:scale-[0.99] transition-transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
            >
              <span className="px-4 py-3.5 block">
                <span className="block text-xl font-bold tabular-nums text-white leading-none">
                  {activeProductsCount}
                </span>
                <span className="block text-xs text-zinc-500 mt-1.5">Active products</span>
              </span>
              <span className="px-4 py-3.5 block">
                <span
                  className={`block text-xl font-bold tabular-nums leading-none ${
                    lowStockCount === 0 ? 'text-white' : 'text-amber-300'
                  }`}
                >
                  {lowStockCount}
                </span>
                <span className="flex items-center gap-1 text-xs text-zinc-500 mt-1.5">
                  {lowStockCount === 0 ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400 stroke-[3]" /> Stock looks healthy
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3 h-3 text-amber-300" /> Low on stock
                    </>
                  )}
                </span>
              </span>
            </button>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-5 pb-32 space-y-6 text-white">
      {/* Top Header */}
      <div className="flex items-center justify-between animate-card-in stagger-1">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-zinc-400 block mb-0.5">
            {getGreeting()}
          </span>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
              {userName}
            </h1>
          </div>
        </div>

        {/* Instagram Squircle — hidden for Galla when no Instagram configured */}
        {showInstagramBtn && (
          <button
            onClick={handleInstagramClick}
            className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] text-white flex items-center justify-center shadow-lg shadow-pink-500/20 ring-2 ring-zinc-800 hover:scale-105 active:scale-95 transition-all cursor-pointer"
            title="View Instagram Profile QR"
            aria-label="View Instagram Profile QR"
          >
            <InstagramIcon className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Section: BENTO ACTIONS */}
      <div className="space-y-2.5">
        {/* <h2 className="text-[11px] font-black uppercase tracking-wider text-zinc-400 animate-card-in stagger-2">
          BENTO ACTIONS
        </h2> */}

        {/* 2x2 Bento Action Grid - Compact Sleek Cards */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {/* 1. RAW MATERIAL (Lime Card) */}
          <div
            onClick={onOpenRawMaterial}
            className="p-3.5 rounded-2xl bg-[#d9f99d] hover:bg-[#bef264] text-zinc-950 flex flex-col justify-between h-28 sm:h-30 cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all group animate-card-in stagger-3"
          >
            <div className="flex items-start justify-between">
              <span className="px-2 py-0.5 rounded-full bg-black/10 text-[8.5px] font-extrabold uppercase tracking-wider text-zinc-900">
                STOCK INTAKE
              </span>
              <Box className="w-4.5 h-4.5 text-zinc-950 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-zinc-950 leading-tight">
                RAW MATERIAL
              </h3>
              <p className="text-[10px] font-semibold text-zinc-800 mt-0.5">
                {isGalla ? 'Supplies & stock in' : 'Posters & frames stock'}
              </p>
            </div>
          </div>

          {/* 2. ANALYTICS (Coral/Orange Card) */}
          <div
            onClick={() => onNavigate('dashboard')}
            className="p-3.5 rounded-2xl bg-[#ff5722] hover:bg-[#f4511e] text-white flex flex-col justify-between h-28 sm:h-30 cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all group animate-card-in stagger-4"
          >
            <div className="flex items-start justify-between">
              <span className="px-2 py-0.5 rounded-full bg-black/20 text-[8.5px] font-extrabold uppercase tracking-wider text-white/90">
                INSIGHTS
              </span>
              <TrendingUp className="w-4.5 h-4.5 text-white group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-white leading-tight">
                ANALYTICS
              </h3>
              <p className="text-[10px] font-semibold text-white/90 mt-0.5">
                Growth & metrics
              </p>
            </div>
          </div>

          {/* 3. CUSTOMERS (Yellow Card) */}
          {features.crm && (
          <div
            onClick={() => onNavigate('customers')}
            className="p-3.5 rounded-2xl bg-[#fde047] hover:bg-[#facc15] text-zinc-950 flex flex-col justify-between h-28 sm:h-30 cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all group animate-card-in stagger-5"
          >
            <div className="flex items-start justify-between">
              <span className="px-2 py-0.5 rounded-full bg-black/10 text-[8.5px] font-extrabold uppercase tracking-wider text-zinc-900">
                DIRECTORY
              </span>
              <Users className="w-4.5 h-4.5 text-zinc-950 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-zinc-950 leading-tight">
                CUSTOMERS
              </h3>
              <p className="text-[10px] font-semibold text-zinc-800 mt-0.5">
                CRM profiles
              </p>
            </div>
          </div>
          )}

          {/* 4. ADD PRODUCT (White Card) */}
          <div
            onClick={onOpenAddProduct}
            className="p-3.5 rounded-2xl bg-white hover:bg-zinc-100 text-zinc-950 flex flex-col justify-between h-28 sm:h-30 cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all group animate-card-in stagger-6"
          >
            <div className="flex items-start justify-between">
              <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-[8.5px] font-extrabold uppercase tracking-wider text-zinc-600">
                INVENTORY
              </span>
              <Package className="w-4.5 h-4.5 text-zinc-950 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-zinc-950 leading-tight">
                ADD PRODUCT
              </h3>
              <p className="text-[10px] font-semibold text-zinc-600 mt-0.5">
                Catalog stock
              </p>
            </div>
          </div>
        </div>

        {/* Wide Card 1: CUSTOM ORDERS & FRAMING */}
        {features.customOrders && (
        <div
          onClick={() => onNavigate('customization')}
          className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-[#854d0e] via-[#a16207] to-[#ca8a04] hover:from-[#a16207] hover:to-[#eab308] text-white flex items-center justify-between gap-3 cursor-pointer shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all group animate-card-in stagger-7"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-black/30 text-amber-300 flex items-center justify-center font-bold shrink-0 shadow-sm">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs sm:text-sm font-black tracking-tight text-white">
                  CUSTOM ORDERS
                </h3>
                <span className="px-1.5 py-0.5 rounded-full text-[8.5px] font-extrabold uppercase bg-white/20 text-white border border-white/30">
                  {customStats.total || 0} ORDERS
                </span>
              </div>
              <p className="text-[11px] text-white/80 mt-0.5 line-clamp-1">
                {isGalla
                  ? 'Track custom orders, deposits & pickup status'
                  : 'Collect custom poster & frame specs, photos & advance deposits'}
              </p>
            </div>
          </div>

          <div className="w-7 h-7 rounded-full bg-black/20 group-hover:bg-black/30 flex items-center justify-center text-white shrink-0 transition-colors">
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>
        )}

        {/* Wide Card 2: EXPENSES & IN-HAND CASH */}
        <div
          onClick={() => onNavigate('expenses')}
          className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-[#881337] via-[#9f1239] to-[#be123c] hover:from-[#9f1239] hover:to-[#e11d48] text-white flex items-center justify-between gap-3 cursor-pointer shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all group animate-card-in stagger-8"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-black/30 text-rose-300 flex items-center justify-center font-bold shrink-0 shadow-sm">
              <Banknote className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs sm:text-sm font-black tracking-tight text-white">
                  EXPENSES & CASH DRAWER
                </h3>
                <span className="px-1.5 py-0.5 rounded-full text-[8.5px] font-extrabold uppercase bg-white/20 text-white border border-white/30">
                  {formatCurrency(cashInHand)} CASH
                </span>
              </div>
              <p className="text-[11px] text-white/80 mt-0.5 line-clamp-1">
                Track store expenses, rent, supplies & live in-hand cash
              </p>
            </div>
          </div>

          <div className="w-7 h-7 rounded-full bg-black/20 group-hover:bg-black/30 flex items-center justify-center text-white shrink-0 transition-colors">
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Wide Card: WEEKEND INCOME SPLIT — legacy only */}
        {!isGalla && (
          <div
            onClick={() => onNavigate('income-splits')}
            className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-[#78350f] via-[#92400e] to-[#a16207] hover:from-[#92400e] hover:to-[#ca8a04] text-white flex items-center justify-between gap-3 cursor-pointer shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all group animate-card-in stagger-8"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-black/30 text-amber-300 flex items-center justify-center font-bold shrink-0 shadow-sm">
                <PieChart className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xs sm:text-sm font-black tracking-tight text-white">
                    WEEKEND INCOME SPLIT
                  </h3>
                  <span className="px-1.5 py-0.5 rounded-full text-[8.5px] font-extrabold uppercase bg-white/20 text-white border border-white/30">
                    FRI–SUN
                  </span>
                </div>
                <p className="text-[11px] text-white/80 mt-0.5 line-clamp-1">
                  Split active-day income into reinvestment, PS5, savings & expenses
                </p>
              </div>
            </div>

            <div className="w-7 h-7 rounded-full bg-black/20 group-hover:bg-black/30 flex items-center justify-center text-white shrink-0 transition-colors">
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>
        )}

        {/* Wide Card 3: INSTANT UPI QR */}
        <div
          onClick={onOpenInstantQR}
          className="p-3 sm:p-3.5 rounded-2xl bg-zinc-900/95 hover:bg-zinc-900 border border-zinc-800/80 flex items-center justify-between gap-3 cursor-pointer shadow-md hover:border-zinc-700 transition-all group animate-card-in stagger-9"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-400 to-yellow-300 text-zinc-950 flex items-center justify-center font-bold shrink-0 shadow-sm">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs sm:text-sm font-black tracking-tight text-white">
                  INSTANT UPI QR
                </h3>
                <span className="px-1.5 py-0.5 rounded-full text-[8.5px] font-extrabold uppercase bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  FAST
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-1">
                Show static QR with no amount input for quick scanning
              </p>
            </div>
          </div>

          <div className="w-7 h-7 rounded-full bg-zinc-800 group-hover:bg-zinc-700 flex items-center justify-center text-zinc-300 group-hover:text-white shrink-0 transition-colors">
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>
      </div>

      {/* Section: RECENT SALES */}
      <div className="space-y-2 animate-card-in stagger-9">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
            RECENT SALES
          </h2>
          <button
            onClick={() => onNavigate('sales')}
            className="text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-0.5 transition-colors cursor-pointer"
          >
            <span>See all</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-zinc-900/90 border border-zinc-800/80 min-h-[90px] flex items-center justify-center shadow-md">
          {recentSales.length === 0 ? (
            <p className="text-xs font-semibold text-zinc-500 text-center">
              No sales recorded yet. Start selling!
            </p>
          ) : (
            <div className="w-full space-y-2">
              {recentSales.slice(0, 3).map((sale, idx) => (
                <div
                  key={sale._id}
                  onClick={() => onOpenReceipt && onOpenReceipt(sale)}
                  style={{ animationDelay: `${250 + idx * 40}ms` }}
                  className="flex items-center justify-between p-2 rounded-xl bg-zinc-950/60 hover:bg-zinc-800/80 border border-zinc-800/60 cursor-pointer transition-colors animate-card-in"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-zinc-800 text-zinc-300 flex items-center justify-center text-[9px] font-mono font-bold">
                      AF
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white block">
                        {sale.customerSnapshot?.name || 'Walk-in Customer'}
                      </span>
                      <span className="text-[9.5px] text-zinc-400">
                        {formatDateTime(sale.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-xs font-extrabold text-amber-300 block">
                      {formatCurrency(sale.total)}
                    </span>
                    <span className="text-[8.5px] uppercase font-bold text-zinc-400">
                      {sale.paymentMethod}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Section: CATALOG & LOW STOCK Live Counter Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        {/* Catalog Card (White) */}
        <div
          onClick={() => onNavigate('inventory')}
          className="p-3.5 rounded-2xl bg-white text-zinc-950 flex flex-col justify-between h-26 sm:h-28 cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all animate-card-in stagger-9"
        >
          <div className="flex items-start justify-between">
            <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-[8.5px] font-extrabold uppercase tracking-wider text-zinc-600">
              CATALOG
            </span>
            <Package className="w-4.5 h-4.5 text-zinc-950" />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black tracking-tight leading-none text-zinc-950">
              {activeProductsCount}
            </div>
            <p className="text-[9px] font-extrabold uppercase tracking-wider text-zinc-500 mt-0.5">
              ACTIVE PRODUCTS
            </p>
          </div>
        </div>

        {/* Low Stock Card (Coral/Orange) */}
        <div
          onClick={() => onNavigate('inventory')}
          className="p-3.5 rounded-2xl bg-[#ff5722] text-white flex flex-col justify-between h-26 sm:h-28 cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all animate-card-in stagger-10"
        >
          <div className="flex items-start justify-between">
            <span className="px-2 py-0.5 rounded-full bg-black/20 text-[8.5px] font-extrabold uppercase tracking-wider text-white/90">
              LOW STOCK
            </span>
            <Package className="w-4.5 h-4.5 text-white" />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black tracking-tight leading-none text-white">
              {lowStockCount}
            </div>
            <p className="text-[9px] font-extrabold uppercase tracking-wider text-white/90 mt-0.5 flex items-center gap-1">
              {lowStockCount === 0 ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400 stroke-[3]" /> HEALTHY
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3 h-3 text-amber-300 inline" /> REQUIRES RESTOCK
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
