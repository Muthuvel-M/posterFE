import React, { useState } from 'react';
import {
  Building2,
  Wallet,
  Tags,
  ChevronRight,
  ChevronLeft,
  Plus,
  X,
  Check,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { api } from '../api/client';
import {
  GALLA_BRAND,
  GALLA_TAGLINE,
  GALLA_DEVELOPER,
  instagramUrlFromHandle,
  normalizeInstagramHandle,
} from '../utils/businessConfig';
import { persistGallaOnboardingResult } from '../utils/gallaLocalSettings';
import logoImg from '../assets/2.png';
import { Chip } from '../components/ui/Chip';
import { Field } from '../components/ui/Field';
import { Button } from '../components/ui/Button';

const UPI_REGEX = /^[\w.\-]{2,}@[\w]{2,}$/;
const STEPS = ['business', 'upi', 'categories'];
const SUGGESTED_CATEGORIES = [
  'Grocery',
  'Snacks',
  'Apparel',
  'Stationery',
  'Cafe',
  'Electronics',
  'Beauty',
  'General',
];

export const Onboarding = ({ settings, onComplete }) => {
  const { showToast } = useToast();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const [businessName, setBusinessName] = useState(settings?.businessName || '');
  const [upiId, setUpiId] = useState(settings?.upiId || '');
  const [categories, setCategories] = useState(
    Array.isArray(settings?.productCategories) && settings.productCategories.length
      ? settings.productCategories
      : []
  );
  const [newCategory, setNewCategory] = useState('');

  const stepId = STEPS[step];
  const stepLabel = `${step + 1} of ${STEPS.length}`;

  const addCategory = (nameRaw) => {
    const name = (nameRaw ?? newCategory).trim();
    if (!name) return;
    const exists = categories.some((c) => c.toLowerCase() === name.toLowerCase());
    if (exists) {
      showToast('Category already added', 'info');
      return;
    }
    setCategories((prev) => [...prev, name]);
    setNewCategory('');
    setErrors((e) => ({ ...e, categories: undefined }));
  };

  const removeCategory = (name) => {
    setCategories((prev) => prev.filter((c) => c !== name));
  };

  const toggleSuggested = (name) => {
    const exists = categories.some((c) => c.toLowerCase() === name.toLowerCase());
    if (exists) removeCategory(name);
    else addCategory(name);
  };

  const validateCurrent = () => {
    const next = {};
    if (stepId === 'business' && businessName.trim().length < 2) {
      next.businessName = 'Enter your business name (at least 2 characters)';
    }
    if (stepId === 'upi' && upiId.trim() && !UPI_REGEX.test(upiId.trim())) {
      next.upiId = 'Invalid UPI ID. Format: name@bank';
    }
    if (stepId === 'categories' && categories.length < 1) {
      next.categories = 'Add at least one category';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const goNext = () => {
    if (!validateCurrent()) return;
    if (step < STEPS.length - 1) setStep((s) => s + 1);
    else finish();
  };

  const skipUpi = () => {
    setUpiId('');
    setErrors((e) => ({ ...e, upiId: undefined }));
    setStep(2);
  };

  const finish = async () => {
    if (categories.length < 1) {
      setErrors({ categories: 'Add at least one category' });
      showToast('Add at least one category', 'error');
      return;
    }
    if (upiId.trim() && !UPI_REGEX.test(upiId.trim())) {
      setErrors({ upiId: 'Invalid UPI ID. Format: name@bank' });
      showToast('Invalid UPI ID. Format: name@bank', 'error');
      return;
    }

    const handle = normalizeInstagramHandle(settings?.instagramHandle || settings?.instagramUrl || '');
    const payload = {
      ...(settings || {}),
      businessName: businessName.trim(),
      upiId: upiId.trim(),
      instagramHandle: handle,
      instagramUrl: handle ? instagramUrlFromHandle(handle) : '',
      productCategories: categories,
      tagline: settings?.tagline || GALLA_TAGLINE,
      onboardingCompleted: true,
      features: {
        customOrders: settings?.features?.customOrders !== false,
        crm: settings?.features?.crm !== false,
      },
      logoUrl: settings?.logoUrl || '',
      logoPublicId: settings?.logoPublicId || '',
    };

    try {
      setSaving(true);
      // Persist Galla-only fields locally first — BE settings schema strips them.
      persistGallaOnboardingResult(payload);

      let saved = payload;
      try {
        const res = await api.updateSettings({
          businessName: payload.businessName,
          upiId: payload.upiId,
          tagline: payload.tagline,
          instagramUrl: payload.instagramUrl || '',
        });
        if (res?.success && res.data) {
          saved = { ...payload, ...res.data, ...payload };
        }
      } catch (apiErr) {
        // Local completion still stands; shop name / UPI may sync later from Settings.
        console.warn('Onboarding settings sync warning:', apiErr?.message || apiErr);
      }

      onComplete({
        ...saved,
        productCategories: categories,
        onboardingCompleted: true,
        businessName: businessName.trim(),
        upiId: upiId.trim(),
      });
      showToast(`Welcome to ${GALLA_BRAND}!`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to save setup', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 app-safe-top bg-[#0c0c0e] relative overflow-hidden">
      <div className="absolute -top-32 -left-32 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-72 h-72 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10 space-y-5">
        <div className="text-center">
          <div className="inline-flex w-14 h-14 rounded-2xl overflow-hidden mb-3 ring-2 ring-white/10">
            <img src={logoImg} alt={GALLA_BRAND} className="w-full h-full object-cover" />
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">{GALLA_BRAND}</h1>
          <p className="text-xs text-zinc-400 mt-1">{GALLA_TAGLINE}</p>
        </div>

        <div className="flex items-center justify-between px-1">
          <div className="flex gap-1.5 flex-1">
            {STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  i <= step ? 'bg-[var(--galla-cta,#34d399)]' : 'bg-zinc-800'
                }`}
              />
            ))}
          </div>
          <span className="ml-3 text-[11px] font-bold text-zinc-500 tabular-nums">{stepLabel}</span>
        </div>

        <div className="rounded-[28px] p-6 bg-[#141418] border border-zinc-800/90 shadow-xl space-y-5 min-h-[300px]">
          {stepId === 'business' && (
            <>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-white">Business name</h2>
                  <p className="text-[11px] text-zinc-400">Shown on your shop dashboard</p>
                </div>
              </div>
              <Field
                label="Business name *"
                value={businessName}
                onChange={(e) => {
                  setBusinessName(e.target.value);
                  if (errors.businessName) setErrors((er) => ({ ...er, businessName: undefined }));
                }}
                placeholder="e.g. Sunrise Store"
                error={errors.businessName}
                autoFocus
              />
            </>
          )}

          {stepId === 'upi' && (
            <>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-white">UPI ID</h2>
                  <p className="text-[11px] text-zinc-400">Optional — for payment QR codes</p>
                </div>
              </div>
              <Field
                label="UPI ID"
                value={upiId}
                onChange={(e) => {
                  setUpiId(e.target.value);
                  if (errors.upiId) setErrors((er) => ({ ...er, upiId: undefined }));
                }}
                placeholder="store@okhdfcbank"
                error={errors.upiId}
                hint="You can skip and add this later in Settings"
                autoFocus
              />
            </>
          )}

          {stepId === 'categories' && (
            <>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center">
                  <Tags className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-white">Categories</h2>
                  <p className="text-[11px] text-zinc-400">Tap suggestions or add your own</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {SUGGESTED_CATEGORIES.map((cat) => {
                  const selected = categories.some((c) => c.toLowerCase() === cat.toLowerCase());
                  return (
                    <Chip key={cat} selected={selected} onClick={() => toggleSuggested(cat)}>
                      {cat}
                    </Chip>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCategory();
                    }
                  }}
                  placeholder="Custom category…"
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#1c1c22] border border-zinc-800 text-base text-white placeholder-zinc-500 focus:outline-none galla-ring"
                />
                <button
                  type="button"
                  onClick={() => addCategory()}
                  className="w-11 h-11 rounded-2xl galla-btn-primary flex items-center justify-center cursor-pointer"
                  aria-label="Add category"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2 min-h-[40px]">
                {categories.map((cat) => (
                  <span
                    key={cat}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full bg-zinc-800 text-xs font-bold text-white border border-zinc-700"
                  >
                    {cat}
                    <button
                      type="button"
                      onClick={() => removeCategory(cat)}
                      className="text-zinc-400 hover:text-rose-400 cursor-pointer w-6 h-6 flex items-center justify-center"
                      aria-label={`Remove ${cat}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
              {errors.categories && (
                <p className="text-[11px] font-bold galla-text-danger" role="alert">
                  {errors.categories}
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0 || saving}
            className="px-4 py-3 min-h-[44px] rounded-2xl text-sm font-bold text-zinc-400 hover:text-white disabled:opacity-30 flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>

          {stepId === 'upi' && (
            <button
              type="button"
              onClick={skipUpi}
              disabled={saving}
              className="px-3 py-3 min-h-[44px] text-sm font-bold text-zinc-400 hover:text-white cursor-pointer"
            >
              Skip
            </button>
          )}

          <Button
            onClick={goNext}
            loading={saving}
            className="flex-1 max-w-[220px]"
          >
            {step === STEPS.length - 1 ? (
              <>
                <Check className="w-4 h-4" />
                Finish setup
              </>
            ) : (
              <>
                Continue
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </div>

        <p className="text-center text-[11px] text-zinc-600">
          {GALLA_BRAND} · Developed by {GALLA_DEVELOPER}
        </p>
      </div>
    </div>
  );
};
