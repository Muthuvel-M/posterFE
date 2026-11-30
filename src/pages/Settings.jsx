import React, { useState, useEffect } from 'react';
import {
  Building2,
  MapPin,
  Sun,
  Moon,
  LogOut,
  Crown,
  Zap,
  Pencil,
  Users,
  FileText,
  Bell,
  Upload,
  Sliders,
  DollarSign,
  Check,
  ChevronRight,
  Shield,
  CreditCard,
  Save,
  QrCode,
  Sparkles,
  PieChart,
  Plus,
  Trash2,
} from 'lucide-react';
import { InstagramIcon } from '../components/InstagramIcon';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { api } from '../api/client';
import { DEFAULT_FREE_OFFER, normalizeFreeOffer } from '../utils/freeOffer';
import {
  isCharutaahEmail,
  isGallaUser,
  CHARUTAAH_INSTAGRAM_URL,
  GALLA_BRAND,
  GALLA_TAGLINE,
  GALLA_DEVELOPER,
  normalizeInstagramHandle,
  instagramUrlFromHandle,
} from '../utils/businessConfig';
import { writeGallaOnboardingCompleted, writeGallaSettingsExtras } from '../utils/gallaLocalSettings';
import {
  ALLOCATION_KEYS,
  ALLOCATION_LABELS,
  DEFAULT_INCOME_SPLIT,
  validatePercentages,
  sumPercentages,
  buildEqualSplit,
} from '../utils/incomeSplit';

export const Settings = ({ user: propUser, settings, onSettingsUpdated, onNavigate }) => {
  const { user: authUser, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const user = propUser || authUser;
  const isCharutaah = isCharutaahEmail(user?.email);
  const isGalla = isGallaUser(user?.email);

  const [formData, setFormData] = useState({
    businessName: '',
    paymentMode: 'direct', // 'direct' | 'gateway'
    upiId: '',
    secondaryUpiId: '',
    instagramUrl: '',
    instagramHandle: '',
    phone: '',
    tagline: '',
    address: '',
    currency: 'INR',
    accentColor: 'amber',
    appearanceMode: isDark ? 'dark' : 'light',
    showLogoOnReceipts: true,
    showUpiQrOnReceipt: true,
    autoSendWhatsappReceipt: true,
    receiptFooterNote: 'Thank you for shopping!',
    quickSaleAi: false,
    floatingCalculator: false,
    lowStockThreshold: 5,
    freeOffer: DEFAULT_FREE_OFFER,
    productCategories: [],
    onboardingCompleted: false,
    features: { customOrders: true, crm: true },
    logoUrl: '',
    logoPublicId: '',
  });
  const [newCategory, setNewCategory] = useState('');

  const [incomeSplit, setIncomeSplit] = useState({ ...DEFAULT_INCOME_SPLIT });
  const [submitting, setSubmitting] = useState(false);
  const [savingSplit, setSavingSplit] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const [customCategories, setCustomCategories] = useState(() => {
    try {
      const saved = localStorage.getItem('charutaah_weekend_split_categories');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [
      { id: '1', name: 'Reinvestment', percent: 25 },
      { id: '2', name: 'Yarn & Materials', percent: 25 },
      { id: '3', name: 'Savings', percent: 25 },
      { id: '4', name: 'Profit / Salary', percent: 25 },
    ];
  });

  const handleUpdateCustomCategoryName = (id, newName) => {
    setCustomCategories((prev) =>
      prev.map((cat) => (cat.id === id ? { ...cat, name: newName } : cat))
    );
  };

  const handleUpdateCustomCategoryPercent = (id, newPercent) => {
    const raw = newPercent === '' ? 0 : Number(newPercent);
    if (Number.isNaN(raw) || raw < 0) return;
    setCustomCategories((prev) =>
      prev.map((cat) => (cat.id === id ? { ...cat, percent: raw } : cat))
    );
  };

  const handleAddCustomCategory = () => {
    setCustomCategories((prev) => [
      ...prev,
      { id: 'cat_' + Date.now(), name: `Category ${prev.length + 1}`, percent: 0 },
    ]);
  };

  const handleRemoveCustomCategory = (id) => {
    if (customCategories.length <= 1) {
      showToast('At least one category is required', 'error');
      return;
    }
    setCustomCategories((prev) => prev.filter((cat) => cat.id !== id));
  };

  const handleResetCustomEqualSplit = () => {
    const count = customCategories.length;
    if (count === 0) return;
    const equalShare = Math.floor((100 / count) * 100) / 100;
    const remainder = Math.round((100 - equalShare * count) * 100) / 100;
    setCustomCategories((prev) =>
      prev.map((cat, i) => ({
        ...cat,
        percent: i === 0 ? Math.round((equalShare + remainder) * 100) / 100 : equalShare,
      }))
    );
  };

  const customSplitSum = customCategories.reduce(
    (s, c) => s + (Number(c.percent) || 0),
    0
  );
  const roundedCustomSum = Math.round(customSplitSum * 100) / 100;
  const isCustomSplitValid = Math.abs(roundedCustomSum - 100) < 0.01;

  const handleSaveCustomIncomeSplit = async () => {
    if (!isCustomSplitValid) {
      showToast(`Percentages must sum to 100% (currently ${roundedCustomSum}%)`, 'error');
      return;
    }
    try {
      setSavingSplit(true);
      localStorage.setItem(
        'charutaah_weekend_split_categories',
        JSON.stringify(customCategories)
      );
      const backendPayload = {
        reinvestment: Number(customCategories[0]?.percent || 0),
        ps5Fund: Number(customCategories[1]?.percent || 0),
        savings: Number(customCategories[2]?.percent || 0),
        expenses: Number(customCategories[3]?.percent || 0),
      };
      await api.updateIncomeSplitConfig(backendPayload).catch(() => {});
      showToast('Weekend income split categories and percentages saved!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to save income split', 'error');
    } finally {
      setSavingSplit(false);
    }
  };

  useEffect(() => {
    if (settings) {
      const handle =
        normalizeInstagramHandle(settings.instagramHandle) ||
        normalizeInstagramHandle(settings.instagramUrl);

      let businessName = settings.businessName || '';
      if (isGalla) {
        businessName = settings.businessName || GALLA_BRAND;
      } else if (
        settings.businessName &&
        !settings.businessName.includes('Muthuvel') &&
        !settings.businessName.includes('Aura')
      ) {
        businessName = settings.businessName;
      } else {
        businessName = isCharutaah ? 'Charutaah' : 'AuraFrame26';
      }

      setFormData((prev) => ({
        ...prev,
        businessName,
        paymentMode: settings.paymentMode || 'direct',
        upiId: isGalla
          ? (settings.upiId || '')
          : isCharutaah
            ? (settings.upiId && !settings.upiId.includes('muthuvel') ? settings.upiId : '')
            : (settings.upiId || ''),
        secondaryUpiId: settings.secondaryUpiId || '',
        instagramHandle: handle,
        instagramUrl: isGalla
          ? (handle ? instagramUrlFromHandle(handle) : '')
          : isCharutaah
            ? (settings.instagramUrl && !settings.instagramUrl.includes('aura.frame') ? settings.instagramUrl : '')
            : (settings.instagramUrl || 'https://www.instagram.com/aura.frame26/'),
        phone: isGalla
          ? (settings.phone || '')
          : isCharutaah
            ? (settings.phone && !settings.phone.includes('9876543210') ? settings.phone : '')
            : (settings.phone || '+91 9876543210'),
        tagline: isGalla
          ? (settings.tagline || GALLA_TAGLINE)
          : isCharutaah
            ? (settings.tagline && !settings.tagline.toLowerCase().includes('poster') ? settings.tagline : '')
            : (settings.tagline || 'Posters & Custom Framing'),
        address: settings.address || '',
        currency: settings.currency || 'INR',
        receiptFooterNote: isGalla
          ? (settings.receiptFooterNote || '')
          : isCharutaah
            ? (settings.receiptFooterNote && !settings.receiptFooterNote.includes('Aura') ? settings.receiptFooterNote : '')
            : (settings.receiptFooterNote || 'Thank you for shopping!'),
        lowStockThreshold: settings.lowStockThreshold || 5,
        freeOffer: normalizeFreeOffer(settings.freeOffer),
        productCategories: Array.isArray(settings.productCategories) ? settings.productCategories : [],
        onboardingCompleted: settings.onboardingCompleted === true,
        features: {
          customOrders: settings.features?.customOrders !== false,
          crm: settings.features?.crm !== false,
        },
        logoUrl: settings.logoUrl || '',
        logoPublicId: settings.logoPublicId || '',
      }));
      if (settings.incomeSplit) {
        setIncomeSplit({
          reinvestment: Number(settings.incomeSplit.reinvestment ?? DEFAULT_INCOME_SPLIT.reinvestment),
          ps5Fund: Number(settings.incomeSplit.ps5Fund ?? DEFAULT_INCOME_SPLIT.ps5Fund),
          savings: Number(settings.incomeSplit.savings ?? DEFAULT_INCOME_SPLIT.savings),
          expenses: Number(settings.incomeSplit.expenses ?? DEFAULT_INCOME_SPLIT.expenses),
        });
      }
    }
  }, [settings, isCharutaah, isGalla]);

  useEffect(() => {
    api
      .getIncomeSplitConfig()
      .then((res) => {
        if (res?.success && res.data) {
          setIncomeSplit({
            reinvestment: Number(res.data.reinvestment),
            ps5Fund: Number(res.data.ps5Fund),
            savings: Number(res.data.savings),
            expenses: Number(res.data.expenses),
          });
        }
      })
      .catch(() => {});
  }, []);

  const upiIdRegex = /^[\w.\-]{2,}@[\w]{2,}$/;
  const splitCheck = validatePercentages(incomeSplit);
  const splitSum = Math.round(sumPercentages(incomeSplit) * 100) / 100;

  const handleSaveIncomeSplit = async () => {
    if (!splitCheck.valid) {
      showToast(splitCheck.message || 'Percentages must sum to 100', 'error');
      return;
    }
    try {
      setSavingSplit(true);
      const res = await api.updateIncomeSplitConfig(incomeSplit);
      if (res.success) {
        showToast('Income split percentages saved', 'success');
        setIncomeSplit({
          reinvestment: Number(res.data.reinvestment),
          ps5Fund: Number(res.data.ps5Fund),
          savings: Number(res.data.savings),
          expenses: Number(res.data.expenses),
        });
        if (onSettingsUpdated && settings) {
          onSettingsUpdated({ ...settings, incomeSplit: res.data });
        }
      }
    } catch (error) {
      showToast(error.message || 'Failed to save income split', 'error');
    } finally {
      setSavingSplit(false);
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (formData.upiId && !upiIdRegex.test(formData.upiId)) {
      showToast('Invalid UPI ID format. Expected format: name@bank (e.g. store@okhdfcbank)', 'error');
      return;
    }
    if (isGalla && (!formData.productCategories || formData.productCategories.length < 1)) {
      showToast('Add at least one product category', 'error');
      return;
    }
    const freeOffer = normalizeFreeOffer(formData.freeOffer);
    if (!isGalla && freeOffer.tiers.some((tier) => tier.buyQty <= tier.freeQty)) {
      showToast('Buy quantity must be greater than the free quantity', 'error');
      return;
    }
    const handle = normalizeInstagramHandle(formData.instagramHandle || formData.instagramUrl);
    try {
      setSubmitting(true);
      const payload = {
        ...formData,
        freeOffer: isGalla ? { ...freeOffer, enabled: false } : freeOffer,
        instagramHandle: handle,
        instagramUrl: handle ? instagramUrlFromHandle(handle) : (isGalla ? '' : formData.instagramUrl),
        productCategories: isGalla ? formData.productCategories : formData.productCategories,
        onboardingCompleted: isGalla ? true : formData.onboardingCompleted,
        tagline: formData.tagline || (isGalla ? GALLA_TAGLINE : formData.tagline),
      };
      if (isGalla) {
        writeGallaOnboardingCompleted(undefined, true);
        writeGallaSettingsExtras({
          onboardingCompleted: true,
          businessName: payload.businessName,
          upiId: payload.upiId,
          productCategories: payload.productCategories || [],
          features: payload.features,
          logoUrl: payload.logoUrl || '',
          logoPublicId: payload.logoPublicId || '',
          instagramHandle: handle,
          instagramUrl: payload.instagramUrl || '',
          tagline: payload.tagline,
        });
      }
      const res = await api.updateSettings(
        isGalla
          ? {
              businessName: payload.businessName,
              upiId: payload.upiId || '',
              tagline: payload.tagline || '',
              phone: payload.phone || '',
              address: payload.address || '',
              currency: payload.currency,
              lowStockThreshold: Number(payload.lowStockThreshold) || 5,
              receiptFooterNote: payload.receiptFooterNote || '',
              instagramUrl: payload.instagramUrl || '',
            }
          : payload
      );
      if (res.success) {
        showToast('Settings saved successfully', 'success');
        if (onSettingsUpdated) {
          onSettingsUpdated({
            ...payload,
            ...(res.data || {}),
            productCategories: payload.productCategories,
            onboardingCompleted: isGalla ? true : (res.data?.onboardingCompleted ?? payload.onboardingCompleted),
            features: payload.features,
            instagramHandle: handle,
            logoUrl: payload.logoUrl,
            logoPublicId: payload.logoPublicId,
          });
        }
      }
    } catch (error) {
      showToast(error.message || 'Failed to update settings', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const addProductCategory = () => {
    const name = newCategory.trim();
    if (!name) return;
    if (formData.productCategories.some((c) => c.toLowerCase() === name.toLowerCase())) {
      showToast('Category already exists', 'info');
      return;
    }
    setFormData({
      ...formData,
      productCategories: [...formData.productCategories, name],
    });
    setNewCategory('');
  };

  const removeProductCategory = (name) => {
    setFormData({
      ...formData,
      productCategories: formData.productCategories.filter((c) => c !== name),
    });
  };


  const handleLogout = () => {
    if (isGalla) {
      setLogoutConfirmOpen(true);
      return;
    }
    if (window.confirm('Are you sure you want to sign out?')) {
      logout();
    }
  };

  const confirmLogout = () => {
    setLogoutConfirmOpen(false);
    logout();
  };

  const handleExportData = async () => {
    try {
      showToast('Preparing live data export from database...', 'info');
      const [prodsRes, salesRes, custsRes, customOrdersRes, expensesRes] = await Promise.all([
        api.getProducts({ active: 'all' }).catch(() => ({ data: [] })),
        api.getSales().catch(() => ({ data: [] })),
        api.getCustomers().catch(() => ({ data: [] })),
        api.getCustomOrders().catch(() => ({ data: [] })),
        api.getExpenses({ timeframe: 'all' }).catch(() => ({ data: [] })),
      ]);

      const data = {
        exportedAt: new Date().toISOString(),
        businessName: formData.businessName,
        upiId: formData.upiId,
        products: prodsRes?.data || [],
        sales: salesRes?.data || [],
        customers: custsRes?.data || [],
        customOrders: customOrdersRes?.data || [],
        expenses: expensesRes?.data || [],
      };

      const jsonBlob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(jsonBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `auraframe_pos_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      showToast('Database export downloaded successfully!', 'success');
    } catch (err) {
      showToast('Failed to export data: ' + err.message, 'error');
    }
  };

  const userName =
    user?.name ||
    formData.businessName ||
    (isGalla ? GALLA_BRAND : isCharutaah ? 'Charutaah' : 'Muthuvel M');
  const userEmail = user?.email || '';
  const userInitials = userName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || (isGalla ? 'GA' : isCharutaah ? 'CH' : 'MU');

  const accentColors = [
    { id: 'purple', class: 'bg-[#818cf8]' },
    { id: 'red', class: 'bg-[#ef4444]' },
    { id: 'blue', class: 'bg-[#3b82f6]' },
    { id: 'green', class: 'bg-[#10b981]' },
    { id: 'amber', class: 'bg-[#f59e0b]' },
    { id: 'pink', class: 'bg-[#ec4899]' },
    { id: 'slate', class: 'bg-[#64748b]' },
  ];

  return (
    <div className={`max-w-xl mx-auto px-4 sm:px-6 py-5 space-y-5 text-white ${isGalla ? 'pb-40' : 'pb-32'}`}>
      {/* ─────────────────────────────────────────────────────────────
          TOP HEADER: Settings Title & Save Button (Image 1)
         ───────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between pt-1 animate-card-in stagger-1">
        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
          Settings
        </h1>

        {!isGalla && (
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="px-4 py-1.5 rounded-xl bg-zinc-800/95 hover:bg-zinc-700/90 text-amber-300 font-bold border border-zinc-700/80 text-xs shadow-sm active:scale-95 transition-all cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Saving...' : 'Save'}
          </button>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          USER PROFILE CARD (Image 1)
         ───────────────────────────────────────────────────────────── */}
      <div className="p-4 rounded-3xl bg-[#1c1c22] border border-zinc-800/80 flex items-center gap-4 shadow-lg animate-card-in stagger-2">
        {/* Avatar with Edit Pencil Badge */}
        <div className="relative shrink-0">
          <div className={`w-14 h-14 rounded-2xl bg-gradient-to-tr text-zinc-950 font-black text-xl flex items-center justify-center shadow-lg ${
            isGalla
              ? 'from-emerald-400 to-teal-300 shadow-emerald-400/20'
              : 'from-amber-400 to-yellow-300 shadow-amber-400/20'
          }`}>
            {userInitials}
          </div>
          <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-zinc-900 border border-zinc-700 flex items-center justify-center text-zinc-300 shadow-sm">
            <Pencil className="w-2.5 h-2.5 text-zinc-300" />
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <h2 className="text-base font-bold text-white tracking-tight truncate">
            {userName}
          </h2>
          <p className="text-xs text-zinc-400 font-medium mt-0.5">
            {formData.upiId ? formData.upiId : 'No UPI'} · {formData.currency}
          </p>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          SECTION: BUSINESS (Image 1)
         ───────────────────────────────────────────────────────────── */}
      <div className="space-y-2 animate-card-in stagger-3">
        <h2 className="text-[11px] font-black uppercase tracking-widest text-zinc-400 px-1">
          BUSINESS & PAYMENTS
        </h2>

        <div className="p-4 rounded-3xl bg-[#1c1c22] border border-zinc-800/80 space-y-4 shadow-lg">
          {/* Business Name */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="flex-1">
              <label className="text-[10px] uppercase font-bold text-zinc-400 block mb-0.5">
                Business Name
              </label>
              <input
                type="text"
                value={formData.businessName}
                onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                placeholder="Business Name"
                className="w-full bg-transparent text-sm font-semibold text-white focus:outline-none placeholder:text-zinc-600"
              />
            </div>
          </div>

          <div className="h-px bg-zinc-800/80" />

          {/* Primary UPI */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] uppercase font-bold text-zinc-400 block mb-0.5">
                  Primary UPI ID (VPA)
                </label>
                {formData.upiId && !/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(formData.upiId) && (
                  <span className="text-[10px] font-bold text-rose-400">
                    Format: name@bank
                  </span>
                )}
              </div>
              <input
                type="text"
                value={formData.upiId}
                onChange={(e) => setFormData({ ...formData, upiId: e.target.value })}
                placeholder="name@upi"
                className={`w-full bg-transparent text-sm font-mono focus:outline-none placeholder:text-zinc-600 ${formData.upiId && !/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(formData.upiId)
                  ? 'text-rose-400 font-semibold'
                  : 'text-zinc-200'
                  }`}
              />
            </div>
          </div>

          <div className="h-px bg-zinc-800/80" />

          {/* Secondary UPI */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
            <div className="flex-1">
              <label className="text-[10px] uppercase font-bold text-zinc-400 block mb-0.5">
                Secondary UPI
              </label>
              <input
                type="text"
                value={formData.secondaryUpiId}
                onChange={(e) => setFormData({ ...formData, secondaryUpiId: e.target.value })}
                placeholder="name@bank"
                className="w-full bg-transparent text-sm font-mono text-zinc-200 focus:outline-none placeholder:text-zinc-600"
              />
            </div>
          </div>

          <div className="h-px bg-zinc-800/80" />

          {/* Address */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="flex-1">
              <label className="text-[10px] uppercase font-bold text-zinc-400 block mb-0.5">
                Address
              </label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Shop address"
                className="w-full bg-transparent text-sm text-zinc-200 focus:outline-none placeholder:text-zinc-600"
              />
            </div>
          </div>

          <div className="h-px bg-zinc-800/80" />

          {/* Instagram */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
              <InstagramIcon className="w-4 h-4" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[10px] uppercase font-bold text-zinc-400 block">
                  {isGalla ? 'Instagram ID' : 'Instagram Link'}
                </label>
                {isCharutaah && !formData.instagramUrl && (
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, instagramUrl: CHARUTAAH_INSTAGRAM_URL })}
                    className="text-[10px] text-amber-400 hover:text-amber-300 font-semibold underline cursor-pointer"
                  >
                    Use @charutaah.in link
                  </button>
                )}
              </div>
              {isGalla ? (
                <div className="relative">
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 text-zinc-500 text-sm">@</span>
                  <input
                    type="text"
                    value={formData.instagramHandle || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        instagramHandle: e.target.value.replace(/^@+/, ''),
                      })
                    }
                    placeholder="yourshop"
                    className="w-full pl-5 bg-transparent text-sm text-zinc-200 focus:outline-none placeholder:text-zinc-600"
                  />
                </div>
              ) : (
                <input
                  type="url"
                  value={formData.instagramUrl}
                  onChange={(e) => setFormData({ ...formData, instagramUrl: e.target.value })}
                  placeholder={isCharutaah ? 'https://www.instagram.com/charutaah.in' : 'https://www.instagram.com/aura.frame26/'}
                  className="w-full bg-transparent text-sm text-zinc-200 focus:outline-none placeholder:text-zinc-600"
                />
              )}
            </div>
          </div>

          <div className="h-px bg-zinc-800/80" />

          {/* Currency */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
                <DollarSign className="w-4 h-4" />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-zinc-400 block">
                  Currency
                </label>
                <span className="text-sm font-bold text-white">{formData.currency}</span>
              </div>
            </div>

            <select
              value={formData.currency}
              onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
              className="bg-zinc-800/90 text-xs font-bold text-white px-3 py-1.5 rounded-xl border border-zinc-700/80 focus:outline-none cursor-pointer"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Categories editor — Galla only */}
      {isGalla && (
        <div className="space-y-2 animate-card-in stagger-4">
          <h2 className="text-[11px] font-black uppercase tracking-widest text-zinc-400 px-1">
            PRODUCT CATEGORIES
          </h2>
          <div className="p-4 rounded-3xl bg-[#1c1c22] border border-zinc-800/80 space-y-3 shadow-lg">
            <p className="text-[11px] text-zinc-400">
              These categories appear in inventory and sell screens.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addProductCategory();
                  }
                }}
                placeholder="Add category…"
                className="flex-1 px-3.5 py-2.5 rounded-2xl bg-zinc-900/90 border border-zinc-800 text-sm text-white focus:outline-none focus:ring-1 focus:ring-emerald-400"
              />
              <button
                type="button"
                onClick={addProductCategory}
                className="px-3 rounded-2xl bg-emerald-500 text-zinc-950 font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {(formData.productCategories || []).map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-800 text-xs font-bold text-white border border-zinc-700"
                >
                  {cat}
                  <button
                    type="button"
                    onClick={() => removeProductCategory(cat)}
                    className="text-zinc-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION: RECEIPT & BRANDING (legacy only)
         ───────────────────────────────────────────────────────────── */}
      {!isGalla && (
      <div className="space-y-2 animate-card-in stagger-4">
        <h2 className="text-[11px] font-black uppercase tracking-widest text-zinc-400 px-1">
          RECEIPT & BRANDING
        </h2>

        <div className="p-4 rounded-3xl bg-[#1c1c22] border border-zinc-800/80 space-y-4 shadow-lg">
          {/* Show logo on receipts */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs sm:text-sm font-semibold text-white">Show logo on receipts</p>
              <p className="text-[11px] text-zinc-400">Displays your business logo</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setFormData({ ...formData, showLogoOnReceipts: !formData.showLogoOnReceipts })
              }
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${formData.showLogoOnReceipts ? 'bg-amber-400' : 'bg-zinc-800'
                }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${formData.showLogoOnReceipts ? 'left-6' : 'left-1'
                  }`}
              />
            </button>
          </div>

          <div className="h-px bg-zinc-800/80" />

          {/* Show UPI QR on receipt */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs sm:text-sm font-semibold text-white">Show UPI QR on receipt</p>
              <p className="text-[11px] text-zinc-400">Digital & printed receipts</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setFormData({ ...formData, showUpiQrOnReceipt: !formData.showUpiQrOnReceipt })
              }
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${formData.showUpiQrOnReceipt ? 'bg-amber-400' : 'bg-zinc-800'
                }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${formData.showUpiQrOnReceipt ? 'left-6' : 'left-1'
                  }`}
              />
            </button>
          </div>

          <div className="h-px bg-zinc-800/80" />

          {/* Auto-send WhatsApp receipt */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs sm:text-sm font-semibold text-white">
                Auto-send WhatsApp receipt
              </p>
              <p className="text-[11px] text-zinc-400">After each paid sale</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setFormData({
                  ...formData,
                  autoSendWhatsappReceipt: !formData.autoSendWhatsappReceipt,
                })
              }
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${formData.autoSendWhatsappReceipt ? 'bg-amber-400' : 'bg-zinc-800'
                }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${formData.autoSendWhatsappReceipt ? 'left-6' : 'left-1'
                  }`}
              />
            </button>
          </div>

          <div className="h-px bg-zinc-800/80" />

          {/* Receipt footer note */}
          <div>
            <div className="flex items-center gap-1.5 text-zinc-400 text-[11px] font-bold mb-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>Receipt footer note</span>
            </div>
            <input
              type="text"
              value={formData.receiptFooterNote}
              onChange={(e) => setFormData({ ...formData, receiptFooterNote: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-zinc-900/90 border border-zinc-800 text-xs sm:text-sm text-white focus:outline-none focus:ring-1 focus:ring-amber-400"
            />
          </div>
        </div>
      </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION: WEEKEND INCOME SPLIT (legacy only)
         ───────────────────────────────────────────────────────────── */}
      {!isGalla && (
      <div className="space-y-2 animate-card-in stagger-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[11px] font-black uppercase tracking-widest text-zinc-400">
            Weekend income split
          </h2>
          <span
            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
              (isCharutaah ? isCustomSplitValid : splitCheck.valid)
                ? 'bg-emerald-500/15 text-emerald-400'
                : 'bg-rose-500/15 text-rose-400'
            }`}
          >
            Total {isCharutaah ? roundedCustomSum : splitSum}%
          </span>
        </div>

        <div className="p-4 rounded-3xl bg-[#1c1c22] border border-zinc-800/80 space-y-3 shadow-lg">
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            {isCharutaah
              ? 'Set each share on its own. Add, rename, or remove categories to match your business needs. All categories must add up to 100%.'
              : 'Set each share on its own. The four percentages must add up to 100%, and a value that would go over 100% is not accepted. Applied to Fri–Sat–Sun income after each weekend; inactive days are excluded from the pool.'}
          </p>

          {isCharutaah ? (
            <div className="space-y-3">
              {customCategories.map((cat) => (
                <div key={cat.id} className="flex items-center gap-2 sm:gap-3">
                  <div className="w-8 h-8 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
                    <PieChart className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={cat.name}
                      onChange={(e) => handleUpdateCustomCategoryName(cat.id, e.target.value)}
                      placeholder="Category name"
                      className="flex-1 bg-zinc-900/80 border border-zinc-800/80 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white focus:outline-none focus:ring-1 focus:ring-amber-400"
                    />
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.1}
                        value={cat.percent}
                        onChange={(e) => handleUpdateCustomCategoryPercent(cat.id, e.target.value)}
                        className="w-16 px-2 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono text-right text-white focus:outline-none focus:ring-1 focus:ring-amber-400"
                      />
                      <span className="text-xs font-bold text-zinc-500">%</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomCategory(cat.id)}
                        className="p-1 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors ml-1 cursor-pointer"
                        title="Delete category"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleAddCustomCategory}
                  className="text-[11px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add Category</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetCustomEqualSplit}
                  className="text-[11px] font-bold text-zinc-400 hover:text-white cursor-pointer"
                >
                  Reset to equal split
                </button>
              </div>

              {!isCustomSplitValid && (
                <p className="text-[11px] font-semibold text-rose-400">
                  Total must equal 100% (currently {roundedCustomSum}%)
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={savingSplit || !isCustomSplitValid}
                  onClick={handleSaveCustomIncomeSplit}
                  className={`flex-1 py-2.5 rounded-2xl text-xs font-black transition-all ${
                    isCustomSplitValid
                      ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300 cursor-pointer'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  {savingSplit ? 'Saving…' : 'Save split %'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate('income-splits')}
                  className="px-4 py-2.5 rounded-2xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  Open <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <>
              {ALLOCATION_KEYS.map((key) => (
                <div key={key} className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
                    <PieChart className="w-4 h-4" />
                  </div>
                  <div className="flex-1 flex items-center justify-between gap-3">
                    <label className="text-[10px] uppercase font-bold text-zinc-400">
                      {ALLOCATION_LABELS[key]}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.01}
                        value={incomeSplit[key]}
                        onChange={(e) => {
                          const raw = e.target.value === '' ? 0 : Number(e.target.value);
                          if (Number.isNaN(raw) || raw < 0) return;
                          const others = ALLOCATION_KEYS.reduce(
                            (sum, allocationKey) =>
                              allocationKey === key ? sum : sum + (Number(incomeSplit[allocationKey]) || 0),
                            0
                          );
                          const maxAllowed = Math.max(0, Math.round((100 - others) * 100) / 100);
                          const next = Math.min(raw, maxAllowed);
                          setIncomeSplit({ ...incomeSplit, [key]: next });
                        }}
                        className="w-20 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm font-mono text-right text-white focus:outline-none focus:ring-1 focus:ring-amber-400"
                      />
                      <span className="text-xs font-bold text-zinc-500">%</span>
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setIncomeSplit(buildEqualSplit(25))}
                className="text-[11px] font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
              >
                Reset to equal 25% each
              </button>

              {!splitCheck.valid && (
                <p className="text-[11px] font-semibold text-rose-400">{splitCheck.message}</p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={savingSplit || !splitCheck.valid}
                  onClick={handleSaveIncomeSplit}
                  className={`flex-1 py-2.5 rounded-2xl text-xs font-black transition-all ${
                    splitCheck.valid
                      ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300 cursor-pointer'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  {savingSplit ? 'Saving…' : 'Save split %'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate && onNavigate('income-splits')}
                  className="px-4 py-2.5 rounded-2xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  Open <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      )}

      {/* Feature modules */}
      <div className="space-y-2 animate-card-in stagger-5">
        <h2 className="text-[11px] font-black uppercase tracking-widest text-zinc-400 px-1">
          MODULES
        </h2>
        <div className="p-4 rounded-3xl bg-[#1c1c22] border border-zinc-800/80 space-y-4 shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs sm:text-sm font-semibold text-white">Custom Orders</p>
              <p className="text-[11px] text-zinc-400">Show custom order screen on Home</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setFormData({
                  ...formData,
                  features: {
                    ...formData.features,
                    customOrders: !formData.features?.customOrders,
                  },
                })
              }
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                formData.features?.customOrders !== false
                  ? isGalla
                    ? 'bg-emerald-400'
                    : 'bg-amber-400'
                  : 'bg-zinc-800'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                  formData.features?.customOrders !== false ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs sm:text-sm font-semibold text-white">Customers (CRM)</p>
              <p className="text-[11px] text-zinc-400">Show customer directory & CRM</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setFormData({
                  ...formData,
                  features: {
                    ...formData.features,
                    crm: !formData.features?.crm,
                  },
                })
              }
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                formData.features?.crm !== false
                  ? isGalla
                    ? 'bg-emerald-400'
                    : 'bg-amber-400'
                  : 'bg-zinc-800'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                  formData.features?.crm !== false ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          SECTION: CRM
         ───────────────────────────────────────────────────────────── */}
      {formData.features?.crm !== false && (
      <div className="space-y-2 animate-card-in stagger-5">
        <h2 className="text-[11px] font-black uppercase tracking-widest text-zinc-400 px-1">CRM</h2>

        <div
          onClick={() => onNavigate && onNavigate('customers')}
          className="p-4 rounded-3xl bg-[#1c1c22] hover:bg-[#23232b] border border-zinc-800/80 flex items-center justify-between cursor-pointer transition-all group shadow-lg"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-white">Manage Customers</h3>
              <p className="text-[11px] text-zinc-400">View profiles & purchase history</p>
            </div>
          </div>

          <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
        </div>
      </div>
      )}

      {!isGalla && (
      <div className="space-y-2 animate-card-in stagger-5">
        <h2 className="text-[11px] font-black uppercase tracking-widest text-zinc-400 px-1">
          FREE OFFER
        </h2>

        <div className="p-4 rounded-3xl bg-[#1c1c22] border border-zinc-800/80 space-y-4 shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs sm:text-sm font-semibold text-white">Same-size free offer</p>
              <p className="text-[11px] text-zinc-400">Buy 4 get 1, and the other tiers, only within one size</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setFormData({
                  ...formData,
                  freeOffer: {
                    ...normalizeFreeOffer(formData.freeOffer),
                    enabled: !normalizeFreeOffer(formData.freeOffer).enabled,
                  },
                })
              }
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                formData.freeOffer?.enabled ? 'bg-amber-400' : 'bg-zinc-800'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                  formData.freeOffer?.enabled ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>

          {(formData.freeOffer?.tiers || DEFAULT_FREE_OFFER.tiers).map((tier, index) => (
            <div key={index} className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] font-bold uppercase text-zinc-500">Buy</span>
                <input
                  type="number"
                  min="1"
                  value={tier.buyQty}
                  onChange={(e) => {
                    const tiers = normalizeFreeOffer(formData.freeOffer).tiers.map((entry, i) =>
                      i === index ? { ...entry, buyQty: Math.max(1, Number(e.target.value) || 1) } : entry
                    );
                    setFormData({
                      ...formData,
                      freeOffer: { ...normalizeFreeOffer(formData.freeOffer), tiers },
                    });
                  }}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-bold uppercase text-zinc-500">Free</span>
                <input
                  type="number"
                  min="1"
                  value={tier.freeQty}
                  onChange={(e) => {
                    const tiers = normalizeFreeOffer(formData.freeOffer).tiers.map((entry, i) =>
                      i === index ? { ...entry, freeQty: Math.max(1, Number(e.target.value) || 1) } : entry
                    );
                    setFormData({
                      ...formData,
                      freeOffer: { ...normalizeFreeOffer(formData.freeOffer), tiers },
                    });
                  }}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </label>
            </div>
          ))}
        </div>
      </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION: INVENTORY (Image 3)
         ───────────────────────────────────────────────────────────── */}
      <div className="space-y-2 animate-card-in stagger-6">
        <h2 className="text-[11px] font-black uppercase tracking-widest text-zinc-400 px-1">
          INVENTORY
        </h2>

        <div className="p-4 rounded-3xl bg-[#1c1c22] border border-zinc-800/80 space-y-4 shadow-lg">
          {/* Low stock alert threshold */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Bell className="w-3.5 h-3.5 text-zinc-400" />
                <span>Low stock alert threshold</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-lg bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-300">
                {formData.lowStockThreshold} units
              </span>
            </div>

            <input
              type="range"
              min="1"
              max="20"
              value={formData.lowStockThreshold}
              onChange={(e) =>
                setFormData({ ...formData, lowStockThreshold: Number(e.target.value) })
              }
              className="w-full accent-amber-400 cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
            />
          </div>

          <div className="h-px bg-zinc-800/80" />

          {/* Export all data */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-zinc-800 flex items-center justify-center text-emerald-400 shrink-0">
                <Upload className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-white">Export all data</p>
                <p className="text-[11px] text-zinc-400">Inventory, sales & customers (.json)</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportData}
              className="px-3.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-emerald-400 border border-zinc-700/80 transition-colors cursor-pointer active:scale-95"
            >
              Export Live Data
            </button>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          SECTION: ACCOUNT (Image 3)
         ───────────────────────────────────────────────────────────── */}
      <div className="space-y-2 animate-card-in stagger-7">
        <h2 className="text-[11px] font-black uppercase tracking-widest text-zinc-400 px-1">
          ACCOUNT
        </h2>

        {/* Account Email Card */}
        <div className="p-4 rounded-3xl bg-[#1c1c22] border border-zinc-800/80 flex items-center gap-3 shadow-lg">
          <div className="w-10 h-10 rounded-2xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
            <Sliders className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs sm:text-sm font-bold text-white">Google Account</p>
            <p className="text-xs text-zinc-400 truncate">{userEmail}</p>
          </div>
        </div>

        {/* Sign Out Button */}
        <button
          onClick={handleLogout}
          className="w-full p-4 rounded-3xl bg-rose-950/20 hover:bg-rose-950/30 border border-rose-900/50 flex items-center justify-center gap-2 text-rose-400 font-bold text-sm transition-all active:scale-[0.99] cursor-pointer shadow-lg"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>
      </div>

      {/* Footer Text */}
      <div className="text-center pt-2 pb-4">
        <p className="text-[11px] font-medium text-zinc-400">
          {isGalla
            ? `${GALLA_BRAND} · Developed by ${GALLA_DEVELOPER}`
            : isCharutaah
              ? 'Charutaah POS v1.0.0 · Made with care'
              : 'AuraFrame POS v1.0.0 · Made with care'}
        </p>
      </div>

      {/* Galla sticky save bar */}
      {isGalla && (
        <div className="fixed above-bottom-nav left-0 right-0 z-30 px-4 pointer-events-none">
          <div className="max-w-xl mx-auto pointer-events-auto p-3 rounded-2xl bg-[#141418]/95 backdrop-blur-xl border border-zinc-800 shadow-2xl flex items-center gap-3">
            <p className="flex-1 text-[11px] text-zinc-400 font-medium">
              Changes apply when you save
            </p>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="galla-btn-primary px-5 text-sm shadow-lg shadow-emerald-500/20 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Saving…' : 'Save settings'}
            </button>
          </div>
        </div>
      )}

      {/* Galla in-app logout confirm */}
      {isGalla && logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm sign out"
            className="w-full max-w-sm rounded-3xl bg-[#141418] border border-zinc-800 p-6 shadow-2xl space-y-4"
          >
            <h3 className="text-base font-black text-white">Sign out?</h3>
            <p className="text-sm text-zinc-400">
              You will need to sign in again to manage your shop.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="galla-btn-secondary px-4 text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmLogout}
                className="galla-btn-danger px-4 text-sm cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
