import React, { useState, useEffect, useRef, useMemo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import confetti from 'canvas-confetti';
import {
  X,
  QrCode,
  Banknote,
  CheckCircle2,
  Check,
  AlertTriangle,
  ExternalLink,
  Settings as SettingsIcon,
  MessageCircle,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useCatalog } from '../context/CatalogContext';
import { useToast } from '../context/ToastContext';
import { useModalAnimation } from '../hooks/useModalAnimation';
import { formatCurrency, generateWhatsAppReceiptUrl } from '../utils/formatters';
import { getBusinessBranding, isGallaUser } from '../utils/businessConfig';
import { api } from '../api/client';

const UPI_REGEX = /^[\w.\-]{2,}@[\w]{2,}$/;

export const PayModal = ({ settings, onSaleSuccess, onNavigate }) => {
  const {
    isPayModalOpen,
    closePayModal,
    cartItems,
    customer,
    discount,
    freeDiscount,
    total,
    clearCart,
    showReceipt,
  } = useCart();
  const { deductStockForSale } = useCatalog();
  const { showToast } = useToast();
  const { shouldRender, isClosing, requestClose } = useModalAnimation(isPayModalOpen, closePayModal);

  const { user } = useAuth();
  const branding = getBusinessBranding(user?.email, settings);
  const isGalla = isGallaUser(user?.email);

  const [activeSale, setActiveSale] = useState(null);
  const [completedSaleData, setCompletedSaleData] = useState(null);
  const [isSuccessView, setIsSuccessView] = useState(false);
  const [loadingAction, setLoadingAction] = useState(null); // 'mark_paid' | 'cash'
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const paymentCompletedRef = useRef(false);
  const initInFlightRef = useRef(false);
  const attemptIdRef = useRef(0);
  const pendingSalePromiseRef = useRef(null);
  const clientBillIdRef = useRef('');
  const paySyncInFlightRef = useRef(false);
  const lastPayMethodRef = useRef('upi');

  if (isPayModalOpen && !clientBillIdRef.current) {
    clientBillIdRef.current = 'AF-' + Date.now().toString().slice(-6);
  }

  const rawUpiId =
    branding.upiId ||
    settings?.upiId?.trim() ||
    (isGalla ? '' : 'mmuthuvel126@ibl');
  const isUpiConfigured = Boolean(rawUpiId && UPI_REGEX.test(rawUpiId));
  const businessName =
    branding.businessName || settings?.businessName || (isGalla ? 'Galla' : 'AuraFrame26');

  const orderId = activeSale?.saleNumber || clientBillIdRef.current || 'AF-1001';
  const payable = Number(total) || 0;
  const amountFormatted = payable.toFixed(2);

  const directUpiUrl = useMemo(() => {
    return `upi://pay?pa=${rawUpiId}&pn=${encodeURIComponent(businessName)}&am=${amountFormatted}&cu=INR&tn=${encodeURIComponent(orderId)}`;
  }, [amountFormatted, orderId, rawUpiId, businessName]);

  // Create a pending sale when the modal opens in parallel (optimistic UI).
  useEffect(() => {
    if (!isPayModalOpen) {
      paymentCompletedRef.current = false;
      initInFlightRef.current = false;
      pendingSalePromiseRef.current = null;
      clientBillIdRef.current = '';
      setActiveSale(null);
      setIsSuccessView(false);
      setCompletedSaleData(null);
      setLoadingAction(null);
      setSyncStatus('idle');
      paySyncInFlightRef.current = false;
      return;
    }

    if (paymentCompletedRef.current) return;
    if (!cartItems.length) return;
    if (initInFlightRef.current) return;

    initSaleFlow();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-init when modal opens or payable total changes before payment
  }, [isPayModalOpen, total]);

  const discardSaleIfUnpaid = async (saleId) => {
    if (!saleId || paymentCompletedRef.current) return;
    try {
      await api.deleteSale(saleId);
    } catch (err) {
      console.warn('Failed to discard unpaid sale:', err);
    }
  };

  // Dispatches sale creation in the background without blocking instant QR rendering
  const initSaleFlow = () => {
    if (paymentCompletedRef.current || initInFlightRef.current) return;
    const attemptId = ++attemptIdRef.current;
    const previousSaleId = activeSale?._id;
    initInFlightRef.current = true;

    const payload = {
      items: cartItems.map((item) => ({
        productId: item.product._id,
        qty: item.qty,
        sellPrice: item.sellPrice,
      })),
      customerId: customer?._id || null,
      newCustomer: !customer?._id && customer?.name ? customer : null,
      discount: (Number(discount) || 0) + (Number(freeDiscount) || 0),
      paymentMethod: 'upi',
      paymentMode: 'direct',
      paymentStatus: 'pending',
      notes: '',
      clientBillId: clientBillIdRef.current,
    };

    const promise = api
      .createSale(payload)
      .then(async (res) => {
        const abandoned = attemptId !== attemptIdRef.current || paymentCompletedRef.current;
        if (abandoned) {
          if (!paymentCompletedRef.current && res?.success && res.data?._id) {
            await discardSaleIfUnpaid(res.data._id);
          }
          return res;
        }
        if (res?.success && res.data) {
          setActiveSale(res.data);
          if (previousSaleId && previousSaleId !== res.data._id) {
            discardSaleIfUnpaid(previousSaleId);
          }
        }
        return res;
      })
      .catch((err) => {
        if (!paymentCompletedRef.current && attemptId === attemptIdRef.current) {
          showToast(err.message || 'Background bill save failed', 'error');
        }
        throw err;
      })
      .finally(() => {
        if (attemptId === attemptIdRef.current) {
          initInFlightRef.current = false;
        }
      });

    pendingSalePromiseRef.current = promise;
  };

  const handleDismissUnpaid = () => {
    if (paymentCompletedRef.current) {
      requestClose();
      return;
    }
    attemptIdRef.current += 1;
    initInFlightRef.current = false;
    const saleId = activeSale?._id;
    requestClose();
    if (saleId) {
      discardSaleIfUnpaid(saleId);
    } else if (pendingSalePromiseRef.current) {
      pendingSalePromiseRef.current
        .then((res) => {
          if (res?.success && res.data?._id) {
            discardSaleIfUnpaid(res.data._id);
          }
        })
        .catch(() => {});
    }
  };

  const handlePaymentCompleted = (completedSale) => {
    paymentCompletedRef.current = true;
    setCompletedSaleData(completedSale);
    setIsSuccessView(true);
    setLoadingAction(null);

    // Paint success first; defer confetti + localStorage work
    setTimeout(() => {
      try {
        confetti({
          particleCount: 100,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#10b981', '#34d399', '#f59e0b', '#818cf8'],
        });
      } catch (e) {
        /* confetti optional */
      }
      try {
        deductStockForSale(completedSale);
      } catch (e) {
        console.warn('Local stock update failed:', e);
      }
    }, 0);

    if (onSaleSuccess) onSaleSuccess(completedSale);
  };

  const resolvePendingSale = async () => {
    let currentSale = activeSale;
    if (!currentSale && pendingSalePromiseRef.current) {
      try {
        const res = await pendingSalePromiseRef.current;
        if (res?.success && res.data) {
          currentSale = res.data;
          setActiveSale(res.data);
        }
      } catch (e) {
        /* handled in initSaleFlow */
      }
    }
    return currentSale;
  };

  const syncMarkPaid = async (saleId, method) => {
    if (paySyncInFlightRef.current) return;
    paySyncInFlightRef.current = true;
    setSyncStatus('saving');
    lastPayMethodRef.current = method;
    try {
      const res = await api.markSalePaid(saleId, method);
      if (res.success && res.data) {
        setCompletedSaleData(res.data);
        setSyncStatus('saved');
      } else {
        setSyncStatus('error');
        showToast(res.message || 'Payment sync failed — tap Retry', 'error');
      }
    } catch (error) {
      setSyncStatus('error');
      showToast(error.message || 'Payment sync failed — tap Retry', 'error');
    } finally {
      paySyncInFlightRef.current = false;
    }
  };

  const confirmPaymentOptimistic = async (method) => {
    if (paymentCompletedRef.current) return;
    paymentCompletedRef.current = true;
    lastPayMethodRef.current = method;
    setLoadingAction(method === 'cash' ? 'cash' : 'mark_paid');

    const optimisticSale = {
      ...(activeSale || {}),
      _id: activeSale?._id,
      saleNumber: activeSale?.saleNumber || clientBillIdRef.current,
      paymentStatus: 'paid',
      paymentMethod: method,
      total: activeSale?.total ?? payable,
      items: activeSale?.items || cartItems,
      customerSnapshot: activeSale?.customerSnapshot || {
        name: customer?.name || 'Walk-in Customer',
        phone: customer?.phone || '',
      },
      createdAt: activeSale?.createdAt || new Date().toISOString(),
    };

    handlePaymentCompleted(optimisticSale);
    setSyncStatus('saving');

    // Background: ensure pending bill exists, then mark paid
    (async () => {
      try {
        const currentSale = await resolvePendingSale();
        if (!currentSale?._id) {
          setSyncStatus('error');
          showToast('Bill was not saved — tap Retry after reconnecting', 'error');
          return;
        }
        await syncMarkPaid(currentSale._id, method);
      } catch (error) {
        setSyncStatus('error');
        showToast(error.message || 'Payment sync failed — tap Retry', 'error');
      }
    })();
  };

  const handlePaymentReceived = () => confirmPaymentOptimistic('upi');
  const handleCashPayment = () => confirmPaymentOptimistic('cash');

  const handleRetrySync = async () => {
    const saleId = completedSaleData?._id || activeSale?._id;
    if (!saleId) {
      const currentSale = await resolvePendingSale();
      if (!currentSale?._id) {
        showToast('No bill to sync yet', 'error');
        return;
      }
      await syncMarkPaid(currentSale._id, lastPayMethodRef.current);
      return;
    }
    await syncMarkPaid(saleId, lastPayMethodRef.current);
  };

  const handleViewReceipt = () => {
    if (isGalla) return;
    if (completedSaleData) {
      const saleToOpen = completedSaleData;
      requestClose();
      clearCart();
      setTimeout(() => {
        showReceipt(saleToOpen);
      }, 150);
    }
  };

  const handleSendWhatsApp = () => {
    const saleData = completedSaleData || activeSale;
    if (saleData) {
      const mergedSale = {
        ...saleData,
        customerSnapshot: {
          name: saleData.customerSnapshot?.name || customer?.name || 'Walk-in Customer',
          phone: saleData.customerSnapshot?.phone || customer?.phone || '',
          ...saleData.customerSnapshot,
        },
      };
      const waUrl = generateWhatsAppReceiptUrl(mergedSale, settings);
      if (waUrl) {
        window.open(waUrl, '_blank');
      }
    }
  };

  const handleStartNewSale = () => {
    requestClose();
    clearCart();
    if (onNavigate) {
      onNavigate('checkout');
    }
  };

  const handleGoToSettings = () => {
    handleDismissUnpaid();
    if (onNavigate) {
      onNavigate('settings');
    }
  };

  if (!shouldRender) return null;

  // ─────────────────────────────────────────────────────────────
  // SUCCESS VIEW: Payment Received!
  // ─────────────────────────────────────────────────────────────
  if (isSuccessView && completedSaleData) {
    const custDisplayName =
      completedSaleData.customerSnapshot?.name ||
      customer?.name ||
      'Walk-in Customer';
    const paidAmount = Number(completedSaleData.total) || payable;

    return (
      <div
        className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/90 backdrop-blur-md no-print ${
          isClosing ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop-in'
        }`}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <div
          className={`w-full max-w-sm rounded-t-[36px] sm:rounded-[36px] bg-[#121215] border border-zinc-800/90 shadow-2xl p-8 flex flex-col items-center text-center text-white ${
            isClosing ? 'animate-modal-slide-down' : 'animate-modal-slide-up'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Circular Green Check Badge */}
          <div className="w-24 h-24 rounded-full bg-emerald-950/60 border border-emerald-500/30 flex items-center justify-center mb-5 shadow-xl shadow-emerald-950/50">
            <div className="w-14 h-14 rounded-full bg-[#22c55e] flex items-center justify-center shadow-lg shadow-emerald-500/30">
              <Check className="w-8 h-8 text-zinc-950 stroke-[3.5]" />
            </div>
          </div>

          {/* Title & Amount · Customer */}
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Payment Received!
          </h2>
          <p className="text-sm font-semibold text-zinc-400 mt-1">
            {formatCurrency(paidAmount)} · {custDisplayName}
          </p>
          <div className="mt-2 mb-6 min-h-[20px]">
            {syncStatus === 'saving' && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold galla-text-info text-sky-400">
                <span className="w-3 h-3 border-2 border-sky-400 border-t-transparent rounded-full animate-spin" />
                Saving…
              </span>
            )}
            {syncStatus === 'saved' && (
              <span className="text-[11px] font-bold galla-text-success text-emerald-400">Saved</span>
            )}
            {syncStatus === 'error' && (
              <button
                type="button"
                onClick={handleRetrySync}
                className="text-[11px] font-bold galla-text-danger text-rose-400 underline cursor-pointer"
              >
                Sync failed — Retry
              </button>
            )}
          </div>

          <div className="w-full space-y-3">
            {isGalla ? (
              <button
                type="button"
                onClick={handleSendWhatsApp}
                className="w-full py-4 px-5 rounded-2xl galla-btn-primary text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-[0.98] transition-all cursor-pointer"
              >
                <MessageCircle className="w-5 h-5" />
                <span>Share on WhatsApp</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleViewReceipt}
                  className="w-full py-4 px-5 rounded-2xl bg-[#f59e0b] hover:bg-[#d97706] text-zinc-950 font-black text-sm sm:text-base shadow-lg shadow-amber-500/20 active:scale-[0.98] transition-all cursor-pointer"
                >
                  View Receipt
                </button>

                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  className="w-full py-4 px-5 rounded-2xl bg-[#22c55e] hover:bg-emerald-500 text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <MessageCircle className="w-5 h-5 fill-white text-[#22c55e]" />
                  <span>Send WhatsApp</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleStartNewSale}
              className="w-full py-4 px-5 rounded-2xl bg-[#1c1c24] hover:bg-zinc-800 text-zinc-300 hover:text-white font-black text-sm sm:text-base flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <span>New Sale</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // PAYMENT PROMPT VIEW: QR & Countertop Payment
  // ─────────────────────────────────────────────────────────────
  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md no-print ${
        isClosing ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop-in'
      }`}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Collect payment"
        className={`w-full max-w-md rounded-t-[32px] sm:rounded-[32px] bg-[#141417] border border-zinc-800/90 shadow-2xl overflow-hidden text-white ${
          isClosing ? 'animate-modal-slide-down' : 'animate-modal-slide-up'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 bg-zinc-900/60">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-xl bg-gradient-to-tr ${isGalla ? 'from-emerald-400 to-teal-300 shadow-emerald-400/20' : 'from-amber-400 to-yellow-300 shadow-amber-400/20'} flex items-center justify-center text-zinc-950 font-black shadow-md`}>
              <QrCode className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-white">
                {isGalla ? 'Collect Payment' : 'Direct UPI Payment'}
              </h3>
              <p className="text-[11px] text-zinc-400 font-mono">Order ID: {orderId}</p>
            </div>
          </div>

          <button
            onClick={handleDismissUnpaid}
            className="w-11 h-11 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer flex items-center justify-center"
            title="Cancel payment"
            aria-label="Cancel payment"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 flex flex-col items-center">
          {/* Big ₹ Amount Display */}
          <div className="text-center mb-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Total Payable Amount
            </span>
            <div className="text-3xl sm:text-4xl font-black text-emerald-400 tracking-tight mt-0.5">
              {formatCurrency(total)}
            </div>
            {discount > 0 && (
              <p className="text-xs text-zinc-400 font-medium mt-0.5">
                ({formatCurrency(discount)} discount included)
              </p>
            )}
          </div>

          {/* Conditional QR View / Missing UPI ID Prompt */}
          {!isUpiConfigured ? (
            /* UPI ID Missing Prompt linking to Settings */
            <div className="w-full p-5 rounded-3xl bg-amber-950/30 border border-amber-800/50 flex flex-col items-center text-center my-2 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-black text-white">UPI ID Not Configured</h4>
                <p className="text-xs text-zinc-300 mt-1 max-w-xs">
                  Please set your store's UPI ID in Settings (e.g.{' '}
                  <span className="font-mono text-amber-300">store@okhdfcbank</span>) to display countertop QR codes.
                </p>
              </div>

              <button
                type="button"
                onClick={handleGoToSettings}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer"
              >
                <SettingsIcon className="w-4 h-4" />
                <span>Go to Settings →</span>
              </button>
            </div>
          ) : (
            /* QR Code Container with instant client-side rendering (size 256, level M) */
            <div className="flex flex-col items-center w-full">
              <div className="p-4 rounded-3xl bg-white shadow-2xl flex flex-col items-center justify-center mb-3">
                <QRCodeSVG
                  value={directUpiUrl}
                  size={256}
                  level="M"
                  includeMargin={false}
                  className="rounded-2xl"
                />
              </div>

              {/* Merchant & Order Details */}
              <div className="text-center mb-3">
                <p className="text-xs font-black text-zinc-200">{businessName}</p>
                <p className="text-[11px] font-mono text-zinc-400">{rawUpiId}</p>
              </div>

              {/* Mobile "Pay with UPI app" Deep Link Button */}
              <div className="w-full mb-4">
                <a
                  href={directUpiUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-amber-300 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Pay with UPI app (Mobile)</span>
                </a>
              </div>
            </div>
          )}

          {/* Action Buttons: Payment Received, Cash, Cancel */}
          <div className="w-full space-y-2 pt-1">
            {/* 1. Payment Received Button */}
            <button
              type="button"
              onClick={handlePaymentReceived}
              disabled={loadingAction !== null}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/30 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
            >
              {loadingAction === 'mark_paid' ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Payment Received</span>
                </>
              )}
            </button>

            {/* Cash equal-weight with UPI receive; Cancel is explicit only */}
            <button
              type="button"
              onClick={handleCashPayment}
              disabled={loadingAction !== null}
              className={`w-full py-3.5 px-4 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 ${
                isGalla
                  ? 'galla-btn-secondary border border-zinc-700'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-white'
              }`}
            >
              {loadingAction === 'cash' ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Banknote className={`w-4 h-4 ${isGalla ? 'galla-text-accent' : 'text-emerald-400'}`} />
                  <span>Paid with Cash</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDismissUnpaid}
              className="w-full py-3 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white font-bold text-xs transition-colors cursor-pointer min-h-[44px]"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


