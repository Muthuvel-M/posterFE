import React, { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  QrCode,
  Package,
  Percent,
  Tag,
  Check,
  Sparkles,
  RefreshCw,
  Banknote,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useCatalog } from '../context/CatalogContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, getProductInitial } from '../utils/formatters';
import { freeGroupKey, normalizeFreeOffer, paidQtyOf } from '../utils/freeOffer';
import { api } from '../api/client';
import { ProductAvatar } from '../components/ProductAvatar';
import {
  isCharutaahEmail,
  isGallaUser,
  CHARUTAAH_CATEGORIES,
  getProductCategories,
  isSizeHidden,
} from '../utils/businessConfig';
import crochetImg from '../assets/crochet.jpeg';

export const Checkout = ({
  customers = [],
  onCustomerCreated,
  onOpenAddProduct,
  onNavigate,
}) => {
  const { user } = useAuth();
  const isCharutaah = isCharutaahEmail(user?.email);
  const isGalla = isGallaUser(user?.email);
  const {
    cartItems,
    customer,
    discount,
    subtotal,
    total,
    itemCount,
    addToCart,
    removeFromCart,
    updateQty,
    setFreeQty,
    setFreeQuantities,
    setDiscount,
    grossSubtotal,
    freeDiscount,
    setCustomer,
    clearCart,
    openPayModal,
  } = useCart();

  const { products, isSyncing, refreshCatalog, settings } = useCatalog();
  const categoryOptions = getProductCategories(user?.email, settings);
  const freeOffer = isGalla
    ? { ...normalizeFreeOffer(settings?.freeOffer), enabled: false }
    : normalizeFreeOffer(settings?.freeOffer);
  const { showToast } = useToast();

  // Wizard Steps
  const [step, setStep] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState(
    isGalla || isCharutaah ? 'all' : 'poster'
  );

  // Step 2 Form States
  const [custName, setCustName] = useState(customer?.name || '');
  const [custPhone, setCustPhone] = useState(customer?.phone || '');
  const [discountMode, setDiscountMode] = useState('flat'); // 'percent' | 'flat'
  const [customDiscountVal, setCustomDiscountVal] = useState('');

  useEffect(() => {
    if (customer) {
      setCustName(customer.name || '');
      setCustPhone(customer.phone || '');
    }
  }, [customer]);

  useEffect(() => {
    if (cartItems.length === 0 && step !== 1) {
      setStep(1);
    }
  }, [cartItems.length, step]);

  useEffect(() => {
    if (!customDiscountVal) return;
    const num = Math.max(0, Number(customDiscountVal) || 0);
    if (discountMode === 'percent') {
      const capped = Math.min(100, num);
      const next = Math.round((subtotal * capped) / 100);
      if (next !== discount) setDiscount(next);
    } else {
      const capped = Math.min(subtotal, num);
      if (capped !== discount) setDiscount(capped);
    }
  }, [subtotal, discountMode, customDiscountVal, discount, setDiscount]);

  const getCartItemQty = (productId) => {
    const found = cartItems.find((item) => item.product._id === productId);
    return found ? found.qty : 0;
  };

  const getCartFreeQty = (productId) => {
    const found = cartItems.find((item) => item.product._id === productId);
    return found ? Number(found.freeQty) || 0 : 0;
  };

  useEffect(() => {
    const totalByGroup = {};
    cartItems.forEach((item) => {
      const key = freeGroupKey(item);
      totalByGroup[key] = (totalByGroup[key] || 0) + item.qty;
    });

    const updates = {};
    let hasUpdates = false;

    cartItems.forEach((item) => {
      const freeQty = Number(item.freeQty) || 0;
      if (!freeQty) return;
      const groupTotal = totalByGroup[freeGroupKey(item)] || 0;
      const tier = freeOffer.tiers.find((entry) => entry.freeQty === freeQty);
      const minRequired = tier ? (tier.buyQty === 4 ? 5 : tier.buyQty) : Infinity;

      if (!freeOffer.enabled || !tier || groupTotal < minRequired) {
        updates[item.product._id] = 0;
        hasUpdates = true;
      }
    });

    if (hasUpdates) {
      setFreeQuantities(updates);
    }
  }, [cartItems, freeOffer.enabled, freeOffer.tiers, setFreeQuantities]);

  const handleToggleDiscountMode = (mode) => {
    if (mode === discountMode) return;
    setDiscountMode(mode);
    setCustomDiscountVal('');
    setDiscount(0);
  };

  const handleCustomDiscountChange = (val) => {
    setCustomDiscountVal(val);
    if (val === '') {
      setDiscount(0);
      return;
    }
    const num = Math.max(0, Number(val) || 0);
    if (discountMode === 'percent') {
      const capped = Math.min(100, num);
      setDiscount(Math.round((subtotal * capped) / 100));
    } else {
      const capped = Math.min(subtotal, num);
      setDiscount(capped);
    }
  };

  const handleClearDiscount = () => {
    setCustomDiscountVal('');
    setDiscount(0);
  };

  const handleFreeChip = (group, tier) => {
    const appliedFree = group.freeQty;
    if (appliedFree === tier.freeQty) {
      // Toggle OFF: reset freeQty on all items in this group
      const updates = {};
      group.items.forEach((item) => {
        if (item.freeQty) updates[item.product._id] = 0;
      });
      setFreeQuantities(updates);
      return;
    }

    // Allocate tier.freeQty across the items in the group without adding items
    let remainingFree = tier.freeQty;
    const updates = {};
    const sorted = [...group.items].sort((a, b) => b.qty - a.qty);
    sorted.forEach((item) => {
      const take = Math.min(item.qty, remainingFree);
      updates[item.product._id] = take;
      remainingFree -= take;
    });
    setFreeQuantities(updates);
  };

  const freeGroups = [];
  const freeGroupIndex = {};
  cartItems.forEach((item) => {
    const key = freeGroupKey(item);
    if (freeGroupIndex[key] == null) {
      freeGroupIndex[key] = freeGroups.length;
      freeGroups.push({
        key,
        size: item.product.size || 'Standard',
        category: item.product.category || 'poster',
        items: [],
        totalQty: 0,
        paidQty: 0,
        freeQty: 0,
      });
    }
    const group = freeGroups[freeGroupIndex[key]];
    const free = Math.min(item.qty, Number(item.freeQty) || 0);
    const paid = Math.max(0, item.qty - free);
    group.items.push(item);
    group.totalQty += item.qty;
    group.paidQty += paid;
    group.freeQty += free;
  });

  const handleProceedToReview = () => {
    if (cartItems.length === 0) {
      showToast('Please select at least one item', 'error');
      return;
    }
    setStep(2);
  };

  const prepareCustomerAndPay = () => {
    if (custName.trim() || custPhone.trim()) {
      setCustomer({
        name: custName.trim() || 'Walk-in Customer',
        phone: custPhone.trim(),
      });
    }
    openPayModal();
  };

  const handleGenerateUPIQR = () => prepareCustomerAndPay();
  const handlePayWithCash = () => prepareCustomerAndPay();

  const filteredProducts = products.filter((p) => {
    if (!categoryFilter || categoryFilter === 'all') return true;
    return p.category?.toLowerCase() === categoryFilter.toLowerCase();
  });

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-5 pb-32 text-white">
      {/* ─────────────────────────────────────────────────────────────
          STEP 1: PRODUCT SELECTION (POS Screen with Real Inventory Products)
         ───────────────────────────────────────────────────────────── */}
      {step === 1 && (
        <div key="step1" className="space-y-4">
          {/* Top Header & Progress Bar */}
          <div className="animate-card-in stagger-1">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('home')}
                    className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    title="Back to Home"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  New Sale
                </h1>
                <button
                  type="button"
                  onClick={() => refreshCatalog(true)}
                  className="p-1 rounded-lg text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 transition-colors cursor-pointer"
                  title="Refresh catalog from database"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <div className="flex items-center gap-2">
                {onOpenAddProduct && (
                  <button
                    onClick={onOpenAddProduct}
                    className={`text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${isGalla ? 'galla-text-accent hover:opacity-80' : 'text-amber-400 hover:text-amber-300'}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                )}
                {cartItems.length > 0 && (
                  <button
                    onClick={clearCart}
                    className="text-xs font-bold text-rose-400 hover:text-rose-300 flex items-center gap-1 transition-colors ml-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            {/* Progress: current = CTA, done = muted */}
            <div className="grid grid-cols-4 gap-1.5 h-1 w-full rounded-full overflow-hidden bg-zinc-800">
              <div className={`h-full rounded-full ${isGalla ? 'bg-[var(--galla-cta)]' : 'bg-amber-400'}`} />
              <div className="bg-zinc-800 h-full" />
              <div className="bg-zinc-800 h-full" />
              <div className="bg-zinc-800 h-full" />
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 animate-card-in stagger-2">
            {isGalla || isCharutaah ? (
              <>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`py-2 px-3 min-h-[44px] rounded-2xl text-xs font-black transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    categoryFilter === 'all'
                      ? isGalla
                        ? 'galla-chip-active shadow-md shadow-emerald-400/20'
                        : 'bg-amber-400 text-zinc-950 shadow-md shadow-amber-400/20'
                      : 'bg-[#151518] text-zinc-400 border border-zinc-800 hover:text-white'
                  }`}
                >
                  All
                </button>
                {(isGalla ? categoryOptions : CHARUTAAH_CATEGORIES).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`py-2 px-3 min-h-[44px] rounded-2xl text-xs font-black transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      categoryFilter === cat.id
                        ? isGalla
                          ? 'galla-chip-active shadow-md shadow-emerald-400/20'
                          : 'bg-amber-400 text-zinc-950 shadow-md shadow-amber-400/20'
                        : 'bg-[#151518] text-zinc-400 border border-zinc-800 hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('poster')}
                  className={`flex-1 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                    categoryFilter === 'poster'
                      ? 'bg-amber-400 text-zinc-950 shadow-md shadow-amber-400/20'
                      : 'bg-[#151518] text-zinc-400 border border-zinc-800 hover:text-white'
                  }`}
                >
                  🖼️ Posters
                </button>

                <button
                  type="button"
                  onClick={() => setCategoryFilter('frame')}
                  className={`flex-1 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                    categoryFilter === 'frame'
                      ? 'bg-amber-400 text-zinc-950 shadow-md shadow-amber-400/20'
                      : 'bg-[#151518] text-zinc-400 border border-zinc-800 hover:text-white'
                  }`}
                >
                  🔲 Frames
                </button>

                <button
                  type="button"
                  onClick={() => setCategoryFilter('sticker')}
                  className={`flex-1 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                    categoryFilter === 'sticker'
                      ? 'bg-amber-400 text-zinc-950 shadow-md shadow-amber-400/20'
                      : 'bg-[#151518] text-zinc-400 border border-zinc-800 hover:text-white'
                  }`}
                >
                  ✨ Stickers
                </button>

                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`px-3 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                    categoryFilter === 'all'
                      ? 'bg-amber-400 text-zinc-950 shadow-md shadow-amber-400/20'
                      : 'bg-[#151518] text-zinc-400 border border-zinc-800 hover:text-white'
                  }`}
                >
                  All
                </button>
              </>
            )}
          </div>

          {/* Product Cards Grid */}
          {isSyncing && products.length === 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-3.5 animate-pulse">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-56 rounded-2xl bg-[#151518] border border-zinc-800/40" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="p-8 text-center rounded-3xl bg-[#151518] border border-zinc-800/80 flex flex-col items-center gap-3 animate-card-in stagger-3">
              <Package className="w-8 h-8 text-zinc-600" />
              <div>
                <p className="text-xs font-bold text-zinc-300">No products found in this category</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Add items to your Inventory to start selling
                </p>
              </div>
              {onOpenAddProduct && (
                <button
                  onClick={onOpenAddProduct}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Product</span>
                </button>
              )}
            </div>
          ) : (
            <div key={categoryFilter} className="grid grid-cols-2 gap-3 sm:gap-3.5 animate-card-in stagger-3">
              {filteredProducts.map((p, idx) => {
                const inCartQty = getCartItemQty(p._id);
                const freeQty = getCartFreeQty(p._id);
                const isOutOfStock = p.stock <= 0;

                return (
                  <div
                    key={p._id}
                    onClick={() => {
                      if (!isOutOfStock && inCartQty === 0) {
                        addToCart(p);
                      }
                    }}
                    style={{ animationDelay: `${50 + idx * 30}ms` }}
                    className={`rounded-2xl sm:rounded-[22px] overflow-hidden transition-all duration-200 flex flex-col justify-between cursor-pointer select-none group active:scale-[0.98] shadow-md ${
                      isOutOfStock
                        ? 'opacity-50 grayscale-[40%] cursor-not-allowed bg-[#141417] border border-zinc-800/40'
                        : inCartQty > 0
                        ? 'bg-[#16161a] border border-amber-400/90 shadow-sm'
                        : 'bg-[#16161a] hover:bg-[#1b1b22] border border-zinc-800/80 hover:border-zinc-700'
                    }`}
                  >
                    {/* Card Visual */}
                    <div className="relative w-full aspect-square bg-[#0e0e11] overflow-hidden flex items-center justify-center">
                      {isGalla ? (
                        <ProductAvatar
                          name={p.name}
                          image={p.image}
                          className="w-full h-full rounded-none"
                          textClassName="text-4xl sm:text-5xl"
                        />
                      ) : isCharutaah ? (
                        p.image ? (
                          <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                        ) : (
                          <img src={crochetImg} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                        )
                      ) : (
                        <span
                          className={`font-black tracking-tight select-none group-hover:scale-105 transition-transform duration-300 ${
                            getProductInitial(p).length <= 2
                              ? 'text-5xl sm:text-6xl'
                              : 'text-4xl sm:text-5xl'
                          } ${
                            p.category === 'sticker'
                              ? 'text-fuchsia-300'
                              : p.category === 'frame'
                              ? 'text-sky-300'
                              : 'text-amber-300'
                          }`}
                        >
                          {getProductInitial(p)}
                        </span>
                      )}

                      {/* Top-Right Action: (+) Add Button vs Interactive ([-] Qty [+]) Stepper */}
                      <div className="absolute top-2.5 right-2.5 z-10">
                        {inCartQty === 0 ? (
                          <button
                            type="button"
                            disabled={isOutOfStock}
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCart(p);
                            }}
                            className="w-11 h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 flex items-center justify-center font-black shadow-md shadow-amber-400/20 group-hover:scale-105 active:scale-90 transition-all disabled:opacity-30 cursor-pointer"
                            title={`Add ${p.name}`}
                          >
                            <Plus className="w-6 h-6 stroke-[3]" />
                          </button>
                        ) : (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-1 bg-amber-400 text-zinc-950 px-1 py-1 rounded-2xl font-black text-sm shadow-md ring-1 ring-zinc-900 animate-scale-up"
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                updateQty(p._id, inCartQty - 1);
                              }}
                              className="w-11 h-11 rounded-xl hover:bg-black/15 flex items-center justify-center transition-colors cursor-pointer"
                              title="Decrease"
                            >
                              <Minus className="w-6 h-6 stroke-[3]" />
                            </button>
                            <span className="min-w-[20px] text-center font-black text-sm">{inCartQty}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                updateQty(p._id, inCartQty + 1);
                              }}
                              className="w-11 h-11 rounded-xl hover:bg-black/15 flex items-center justify-center transition-colors cursor-pointer"
                              title="Add one more"
                            >
                              <Plus className="w-6 h-6 stroke-[3]" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Info Footer */}
                    <div className="p-3 sm:p-3.5 space-y-1 bg-[#121215]/90 border-t border-zinc-800/60">
                      <h3 className="text-xs sm:text-[13px] font-extrabold text-white truncate group-hover:text-amber-300 transition-colors">
                        {p.name}
                      </h3>
                      {freeQty > 0 && (
                        <p className="text-[10px] font-bold text-emerald-400">{freeQty} free</p>
                      )}

                      <div className="flex items-baseline justify-between pt-0.5">
                        <span className="text-sm sm:text-base font-black text-amber-400 tracking-tight">
                          {formatCurrency(p.sellPrice)}
                        </span>
                        {p.size && !isCharutaah && !isGalla && !isSizeHidden(p.category, user?.email) && (
                          <span className="text-[10px] text-zinc-400 font-semibold">{p.size}</span>
                        )}
                      </div>

                      <p
                        className={`text-[11px] font-bold flex items-center gap-1 ${
                          isOutOfStock
                            ? 'text-rose-400 galla-text-danger'
                            : p.stock <= (p.lowStockThreshold || 5)
                            ? 'text-amber-400 galla-text-warn galla-keep-amber'
                            : 'text-emerald-400 galla-text-success'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isOutOfStock
                              ? 'bg-rose-400'
                              : p.stock <= (p.lowStockThreshold || 5)
                              ? 'bg-amber-400 galla-dot-warn galla-keep-amber galla-warn'
                              : 'bg-emerald-400 galla-dot-success'
                          }`}
                        ></span>
                        {isOutOfStock
                          ? 'Out of stock'
                          : p.stock <= (p.lowStockThreshold || 5)
                          ? `Only ${p.stock} left`
                          : `${p.stock} in stock`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Floating Bottom Subtotal Bar — Sits above BottomNav */}
          {itemCount > 0 && (
            <div className="fixed above-bottom-nav left-4 right-4 max-w-xl mx-auto z-30 animate-card-in">
              <div className="p-3.5 sm:p-4 rounded-3xl bg-[#151518]/95 backdrop-blur-xl border border-zinc-800 shadow-2xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                    {itemCount} {itemCount === 1 ? 'item' : 'items'} selected
                    {freeDiscount > 0 ? ' · free applied' : ''}
                  </span>
                  <div className="text-lg sm:text-xl font-black text-white tracking-tight">
                    Subtotal: {formatCurrency(subtotal)}
                  </div>
                </div>

                <button
                  onClick={handleProceedToReview}
                  className={`py-3 px-5 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-lg active:scale-95 transition-all cursor-pointer min-h-[44px] ${
                    isGalla
                      ? 'galla-btn-primary shadow-emerald-500/25'
                      : 'bg-[#f59e0b] hover:bg-[#d97706] text-zinc-950 shadow-amber-500/25'
                  }`}
                >
                  <span>Review Order</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          STEP 2: CHECKOUT REVIEW ORDER
         ───────────────────────────────────────────────────────────── */}
      {step === 2 && (
        <div key="step2" className="space-y-4">
          {/* Top Header & Progress Bar */}
          <div className="animate-card-in stagger-1">
            <div className="flex items-center justify-between mb-3">
              <button
                onClick={() => setStep(1)}
                className="flex items-center gap-1.5 text-xs font-bold text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Products</span>
              </button>
              <h1 className="text-lg sm:text-xl font-black text-white">Checkout</h1>
            </div>

            {/* Progress: done = muted check tone, current = CTA */}
            <div className="grid grid-cols-4 gap-1.5 h-1 w-full rounded-full overflow-hidden bg-zinc-800">
              <div className="bg-zinc-500 h-full rounded-full" />
              <div className={`h-full rounded-full ${isGalla ? 'bg-[var(--galla-cta)]' : 'bg-amber-400'}`} />
              <div className="bg-zinc-800 h-full" />
              <div className="bg-zinc-800 h-full" />
            </div>
          </div>

          {/* Card 1: ORDER SUMMARY */}
          <div className="p-5 rounded-3xl bg-[#1a1b22] border border-zinc-800 space-y-3 shadow-xl animate-card-in stagger-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                ORDER SUMMARY
              </span>
              <span className="text-xs font-bold text-zinc-400">
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </span>
            </div>

            {/* Cart Items List */}
            <div className="divide-y divide-zinc-800/80 max-h-56 overflow-y-auto no-scrollbar">
              {cartItems.map((item) => (
                <div
                  key={item.product._id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-white truncate">{item.product.name}</p>
                    <p className="text-[11px] text-zinc-400">
                      {formatCurrency(item.sellPrice)} × {paidQtyOf(item)}
                      {(item.freeQty || 0) > 0 ? ` + ${item.freeQty} free` : ''} ({item.product.size || 'Standard'})
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-white">
                      {formatCurrency(item.sellPrice * paidQtyOf(item))}
                    </span>
                    <button
                      onClick={() => removeFromCart(item.product._id)}
                      className="text-zinc-500 hover:text-rose-400 transition-colors p-1 cursor-pointer"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-zinc-800/80 space-y-1 text-xs">
              <div className="flex justify-between text-zinc-400">
                <span>Subtotal</span>
                <span className="font-mono font-semibold text-white">
                  {formatCurrency(grossSubtotal)}
                </span>
              </div>
              {freeDiscount > 0 && (
                <div className="flex justify-between text-emerald-400 font-semibold">
                  <span>Free</span>
                  <span className="font-mono">-{formatCurrency(freeDiscount)}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between text-emerald-400 font-semibold">
                  <span>Discount</span>
                  <span className="font-mono">-{formatCurrency(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-black text-white pt-1">
                <span>Total Amount</span>
                <span className="font-mono text-emerald-400">{formatCurrency(total)}</span>
              </div>
            </div>
          </div>

          {/* Card 2: CUSTOMER (OPTIONAL) */}
          <div className="p-5 rounded-3xl bg-[#1a1b22] border border-zinc-800 space-y-3 shadow-xl animate-card-in stagger-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 block">
              CUSTOMER (OPTIONAL)
            </span>

            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                Customer Name
              </label>
              <input
                type="text"
                placeholder="Walk-in Customer"
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#151518] border border-zinc-800 text-xs sm:text-sm text-white placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-amber-400 transition-all"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                WhatsApp Phone
              </label>
              <input
                type="tel"
                placeholder="+91 98765 43210"
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#151518] border border-zinc-800 text-xs sm:text-sm text-white placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-amber-400 transition-all"
              />
            </div>
          </div>

          {freeOffer.enabled && freeGroups.some((group) => group.totalQty >= 5) && (
            <div className="p-5 rounded-3xl bg-[#1a1b22] border border-zinc-800 space-y-3 shadow-xl animate-card-in stagger-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 block">
                Free offer
              </span>
              {freeGroups.filter((group) => group.totalQty >= 5).map((group) => (
                <div key={group.key} className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-white uppercase">
                      {group.size} {group.category}
                    </span>
                    <span className="text-[11px] font-semibold text-zinc-400">
                      {group.freeQty > 0
                        ? `${group.paidQty} paid · ${group.freeQty} free`
                        : `${group.paidQty} paid`}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {freeOffer.tiers.map((tier, tierIndex) => {
                      const minQty = tier.buyQty === 4 ? 5 : tier.buyQty;
                      const eligible = group.totalQty >= minQty;
                      const appliedFree = group.freeQty;
                      const selected = appliedFree === tier.freeQty;
                      return (
                        <button
                          key={`${group.key}-${tierIndex}`}
                          type="button"
                          disabled={!eligible && !selected}
                          onClick={() => (eligible || selected ? handleFreeChip(group, tier) : undefined)}
                          title={
                            eligible || selected
                              ? `Buy ${tier.buyQty}, get ${tier.freeQty} free`
                              : `Needs ${minQty} ${group.size} items`
                          }
                          className={`py-3 px-2 rounded-xl text-xs font-black transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 ${
                            selected
                              ? 'bg-emerald-400 text-zinc-950 shadow-md shadow-emerald-400/20'
                              : 'bg-[#151518] text-zinc-300 border border-zinc-800 hover:text-white'
                          }`}
                        >
                          <span className="block">{tier.freeQty} free</span>
                          <span className={`block text-[10px] font-semibold mt-0.5 ${selected ? 'text-zinc-800' : 'text-zinc-500'}`}>
                            buy {tier.buyQty}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Card 3: DISCOUNT */}
          <div className="p-5 rounded-3xl bg-[#1a1b22] border border-zinc-800 space-y-3 shadow-xl animate-card-in stagger-4">
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 block">
              DISCOUNT
            </span>

            {/* Toggle % Percent vs ₹ Flat */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleToggleDiscountMode('percent')}
                className={`py-2.5 px-3 min-h-[44px] rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                  discountMode === 'percent'
                    ? isGalla
                      ? 'galla-bg-accent-soft galla-border-accent border galla-text-accent'
                      : 'bg-[#2a281c] border border-amber-400/80 text-amber-300'
                    : 'bg-[#151518] text-zinc-400 border border-zinc-800 hover:text-white'
                }`}
              >
                <span>% Percent</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleDiscountMode('flat')}
                className={`py-2.5 px-3 min-h-[44px] rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                  discountMode === 'flat'
                    ? isGalla
                      ? 'galla-bg-accent-soft galla-border-accent border galla-text-accent'
                      : 'bg-[#2a281c] border border-amber-400/80 text-amber-300'
                    : 'bg-[#151518] text-zinc-400 border border-zinc-800 hover:text-white'
                }`}
              >
                <Tag className="w-3.5 h-3.5" />
                <span>₹ Flat</span>
              </button>
            </div>

            <div className="pt-1">
              <div className={`flex items-center gap-2 p-3 rounded-2xl bg-zinc-900 border border-zinc-800 ${isGalla ? 'focus-within:border-[var(--galla-cta)]' : 'focus-within:border-amber-400'}`}>
                <span className={`text-sm font-bold ${isGalla ? 'galla-text-accent' : 'text-amber-400'}`}>
                  {discountMode === 'percent' ? '%' : '₹'}
                </span>
                <input
                  type="number"
                  min="0"
                  max={discountMode === 'percent' ? 100 : subtotal}
                  value={customDiscountVal}
                  onChange={(e) => handleCustomDiscountChange(e.target.value)}
                  placeholder={
                    discountMode === 'percent'
                      ? 'Enter discount percent (e.g. 10)'
                      : 'Enter flat discount amount in ₹ (e.g. 50)'
                  }
                  className="flex-1 bg-transparent text-sm font-bold text-white focus:outline-none placeholder:text-zinc-600"
                />
                {customDiscountVal && (
                  <button
                    type="button"
                    onClick={handleClearDiscount}
                    className="text-xs text-zinc-500 hover:text-zinc-300 font-bold px-2 py-1 rounded-lg cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              {Number(discount) > 0 && (
                <p className={`text-[11px] font-bold pt-1.5 pl-1 flex items-center gap-1 ${isGalla ? 'galla-text-accent' : 'text-amber-400'}`}>
                  <span>Discount applied:</span>
                  <span>-₹{discount}</span>
                  {discountMode === 'percent' && customDiscountVal && (
                    <span className="text-zinc-400 font-normal">({customDiscountVal}%)</span>
                  )}
                </p>
              )}
            </div>
          </div>

          {/* Payment entry — Galla: equal Cash + UPI */}
          <div className="pt-2 space-y-2 animate-card-in stagger-5">
            {isGalla ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handlePayWithCash}
                  className="w-full py-4 px-4 rounded-2xl galla-btn-primary text-sm sm:text-base flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/25 active:scale-95 transition-all cursor-pointer"
                >
                  <Banknote className="w-5 h-5 stroke-[2.5]" />
                  <span>Cash</span>
                </button>
                <button
                  type="button"
                  onClick={handleGenerateUPIQR}
                  className="w-full py-4 px-4 rounded-2xl galla-btn-secondary text-sm sm:text-base flex items-center justify-center gap-2 border border-zinc-700 active:scale-95 transition-all cursor-pointer"
                >
                  <QrCode className="w-5 h-5 stroke-[2.5]" />
                  <span>UPI</span>
                </button>
              </div>
            ) : (
              <button
                onClick={handleGenerateUPIQR}
                className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-zinc-950 font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-xl shadow-amber-500/25 active:scale-95 transition-all cursor-pointer"
              >
                <QrCode className="w-5 h-5 stroke-[2.5]" />
                <span>Pay with UPI ({formatCurrency(total)})</span>
                <ArrowRight className="w-5 h-5 stroke-[2.5]" />
              </button>
            )}
            {isGalla && (
              <p className="text-center text-[11px] text-zinc-500 font-medium">
                Total {formatCurrency(total)}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
