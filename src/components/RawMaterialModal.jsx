import React, { useState } from 'react';
import { X, Plus, Box, Banknote, QrCode } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useModalAnimation } from '../hooks/useModalAnimation';
import { api } from '../api/client';
import { isAuraframeEmail, isCharutaahEmail, isGallaUser } from '../utils/businessConfig';

const PAPER_SIZES = ['A3', 'A4', 'A5', 'A6', 'Custom'];
const PAPER_FINISHES = ['Matte', 'Gloss', 'Art'];
const GSM_PRESETS = ['180', '200', '250', '300'];

export const RawMaterialModal = ({ isOpen, onClose, onSaveSuccess }) => {
  const { user } = useAuth();
  const isCharutaah = isCharutaahEmail(user?.email);
  const isGalla = isGallaUser(user?.email);
  const isAuraframe = isAuraframeEmail(user?.email);
  const { showToast } = useToast();
  const { shouldRender, isClosing, requestClose } = useModalAnimation(isOpen, onClose);

  const [category, setCategory] = useState('poster');
  const [materialName, setMaterialName] = useState(isCharutaah ? 'Yarn' : '');
  const [size, setSize] = useState(isCharutaah ? '100g' : isAuraframe ? 'A4' : '');
  const [customSize, setCustomSize] = useState('');
  const [gsm, setGsm] = useState('300');
  const [customGsm, setCustomGsm] = useState('');
  const [finish, setFinish] = useState('Matte');
  const [count, setCount] = useState(isGalla ? '' : 50);
  const [cost, setCost] = useState(isGalla ? '' : 500);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [supplier, setSupplier] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!shouldRender) return null;

  const unitCost = count > 0 && cost > 0 ? (Number(cost) / Number(count)).toFixed(2) : '0.00';
  const resolvedSize = size === 'Custom' ? (customSize.trim() || 'Custom') : size;
  const resolvedGsm = gsm === 'Custom' ? (customGsm.trim() || '') : gsm;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if ((isCharutaah || isGalla) && !materialName.trim()) {
      showToast('Please enter material / item name', 'error');
      return;
    }
    if (isAuraframe && size === 'Custom' && !customSize.trim()) {
      showToast('Enter custom paper size', 'error');
      return;
    }
    if (!count || count <= 0) {
      showToast('Please enter a valid quantity', 'error');
      return;
    }
    if (!cost || cost <= 0) {
      showToast('Please enter a valid total cost', 'error');
      return;
    }

    try {
      setSubmitting(true);

      let title;
      let rawMaterialDetails;
      let toastMsg;
      let intakeName;

      if (isCharutaah) {
        title = `${count}x ${materialName.trim()} (${size ? size.trim() : 'Standard'})`;
        rawMaterialDetails = {
          category: 'craft_material',
          name: materialName.trim(),
          size: size ? size.trim() : 'Standard',
          count: Number(count),
          unitCost: Number(unitCost),
        };
        toastMsg = `Added ${count} units of ${materialName.trim()} (₹${cost})`;
        intakeName = materialName.trim();
      } else if (isGalla) {
        const spec = size.trim() || 'Standard';
        title = `${count}x ${materialName.trim()} (${spec})`;
        rawMaterialDetails = {
          category: 'stock_intake',
          name: materialName.trim(),
          size: spec,
          count: Number(count),
          unitCost: Number(unitCost),
        };
        toastMsg = `Recorded purchase: ${materialName.trim()} (₹${cost})`;
        intakeName = materialName.trim();
      } else if (isAuraframe) {
        const gsmLabel = resolvedGsm ? `${resolvedGsm} GSM` : '';
        title = `${count}x ${resolvedSize} Poster Paper${gsmLabel ? ` ${gsmLabel}` : ''} ${finish}`;
        rawMaterialDetails = {
          category: 'poster',
          size: resolvedSize,
          gsm: resolvedGsm || undefined,
          finish,
          count: Number(count),
          unitCost: Number(unitCost),
        };
        toastMsg = `Added ${count} sheets of ${resolvedSize} ${finish} paper (₹${cost})`;
        intakeName = 'Poster Paper';
      } else {
        title = `${count}x ${size} ${category === 'poster' ? 'Poster Paper' : 'Frame Moulding'}`;
        rawMaterialDetails = {
          category,
          size: size ? String(size).trim() : 'Standard',
          count: Number(count),
          unitCost: Number(unitCost),
        };
        toastMsg = `Added ${count} units of ${size} ${category === 'poster' ? 'Poster Paper' : 'Frame Moulding'} (₹${cost})`;
        intakeName = category === 'poster' ? 'Poster Paper' : 'Frame Moulding';
      }

      await api.createExpense({
        title,
        category: 'raw_material',
        amount: Number(cost),
        paymentMethod,
        vendor: supplier.trim(),
        isRawMaterial: true,
        rawMaterialDetails,
      });

      const intakeEntry = {
        id: 'RM-' + Date.now(),
        category: rawMaterialDetails.category,
        name: intakeName,
        size: rawMaterialDetails.size,
        gsm: rawMaterialDetails.gsm,
        finish: rawMaterialDetails.finish,
        count: Number(count),
        cost: Number(cost),
        unitCost: Number(unitCost),
        paymentMethod,
        supplier: supplier.trim(),
        createdAt: new Date().toISOString(),
      };

      const existingRaw = JSON.parse(localStorage.getItem('auraframe_raw_materials') || '[]');
      existingRaw.unshift(intakeEntry);
      localStorage.setItem('auraframe_raw_materials', JSON.stringify(existingRaw));

      showToast(toastMsg, 'success', 3000);
      if (onSaveSuccess) onSaveSuccess(intakeEntry);
      requestClose();
    } catch (err) {
      showToast(
        isGalla
          ? 'Failed to record purchase: ' + (err.message || 'Unknown error')
          : 'Failed to record stock intake: ' + err.message,
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const unitLabel = isAuraframe ? 'sheet' : 'unit';
  const titleText = isGalla
    ? 'Record purchase'
    : isAuraframe
      ? 'Poster Paper Intake'
      : 'Raw Material Intake';
  const subtitleText = isCharutaah
    ? 'Record incoming craft & raw materials'
    : isGalla
      ? 'Logs an expense — does not change inventory stock'
      : isAuraframe
        ? 'Record poster paper stock & cost'
        : 'Record incoming paper & frame materials';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md no-print ${
        isClosing ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop-in'
      }`}
      onClick={requestClose}
    >
      <div
        className={`w-full max-w-md rounded-t-[32px] sm:rounded-[32px] bg-[#141418] border border-zinc-800 shadow-2xl overflow-hidden text-white max-h-[92vh] overflow-y-auto ${
          isClosing ? 'animate-modal-slide-down' : 'animate-modal-slide-up'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-zinc-800 bg-zinc-900/60 sticky top-0 z-10">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center font-black shadow-md ${
                isGalla
                  ? 'bg-emerald-400 text-zinc-950 shadow-emerald-400/20'
                  : 'bg-amber-400 text-zinc-950 shadow-amber-400/20'
              }`}
            >
              <Box className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">{titleText}</h3>
              <p className="text-[11px] text-zinc-400">{subtitleText}</p>
            </div>
          </div>

          <button
            onClick={requestClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {isCharutaah ? (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Material Name / Type *
                </label>
                <input
                  type="text"
                  required
                  value={materialName}
                  onChange={(e) => setMaterialName(e.target.value)}
                  placeholder="e.g. Baby Wool Yarn, Velvet Thread"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#1c1c22] border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Size / Specification
                </label>
                <input
                  type="text"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  placeholder="e.g. 100g skein, 4-ply"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#1c1c22] border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
            </>
          ) : isGalla ? (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Item / Material *
                </label>
                <input
                  type="text"
                  required
                  value={materialName}
                  onChange={(e) => setMaterialName(e.target.value)}
                  placeholder="e.g. Packaging bags, Cooking oil, Cotton fabric"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#1c1c22] border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Size / Spec (optional)
                </label>
                <input
                  type="text"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  placeholder="e.g. 1L, Medium, Pack of 12, 500g"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#1c1c22] border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </div>
            </>
          ) : isAuraframe ? (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Paper Size *
                </label>
                <div className="flex gap-2 flex-wrap">
                  {PAPER_SIZES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSize(s)}
                      className={`flex-1 min-w-[3.5rem] py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        size === s
                          ? 'bg-white text-zinc-950 border-white shadow-sm'
                          : 'bg-[#1c1c22] text-zinc-400 border-zinc-800 hover:text-white'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                {size === 'Custom' && (
                  <input
                    type="text"
                    value={customSize}
                    onChange={(e) => setCustomSize(e.target.value)}
                    placeholder="e.g. 12x18 in, 30x40 cm"
                    className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#1c1c22] border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  GSM (Paper Weight)
                </label>
                <div className="flex gap-2 flex-wrap">
                  {GSM_PRESETS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGsm(g)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        gsm === g
                          ? 'bg-amber-400 text-zinc-950 border-amber-400'
                          : 'bg-[#1c1c22] text-zinc-400 border-zinc-800 hover:text-white'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setGsm('Custom')}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      gsm === 'Custom'
                        ? 'bg-amber-400 text-zinc-950 border-amber-400'
                        : 'bg-[#1c1c22] text-zinc-400 border-zinc-800 hover:text-white'
                    }`}
                  >
                    Other
                  </button>
                </div>
                {gsm === 'Custom' && (
                  <input
                    type="number"
                    min="1"
                    value={customGsm}
                    onChange={(e) => setCustomGsm(e.target.value)}
                    placeholder="e.g. 350"
                    className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#1c1c22] border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Finish *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {PAPER_FINISHES.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFinish(f)}
                      className={`py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        finish === f
                          ? 'bg-amber-400 text-zinc-950 border-amber-400 shadow-sm'
                          : 'bg-[#1c1c22] text-zinc-400 border-zinc-800 hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Material Type *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCategory('poster')}
                    className={`py-2.5 px-4 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      category === 'poster'
                        ? 'bg-amber-400 text-zinc-950 border-amber-400 shadow-sm'
                        : 'bg-[#1c1c22] text-zinc-400 border-zinc-800 hover:text-white'
                    }`}
                  >
                    Poster Paper
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategory('frame')}
                    className={`py-2.5 px-4 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      category === 'frame'
                        ? 'bg-amber-400 text-zinc-950 border-amber-400 shadow-sm'
                        : 'bg-[#1c1c22] text-zinc-400 border-zinc-800 hover:text-white'
                    }`}
                  >
                    Frame Moulding
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Material Size *
                </label>
                <div className="flex gap-2">
                  {['A4', 'A5', 'A6', 'Custom'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSize(s)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        size === s
                          ? 'bg-white text-zinc-950 border-white shadow-sm'
                          : 'bg-[#1c1c22] text-zinc-400 border-zinc-800 hover:text-white'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                {isAuraframe ? 'Sheets *' : 'Quantity *'}
              </label>
              <input
                type="number"
                min="1"
                required
                value={count}
                onChange={(e) => setCount(e.target.value)}
                placeholder="50"
                className={`w-full px-3.5 py-2.5 rounded-2xl bg-[#1c1c22] border border-zinc-800 text-sm font-bold text-white focus:outline-none focus:ring-2 ${
                  isGalla ? 'focus:ring-emerald-400' : 'focus:ring-amber-400'
                }`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                Total Cost (₹) *
              </label>
              <input
                type="number"
                min="0"
                required
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="500"
                className={`w-full px-3.5 py-2.5 rounded-2xl bg-[#1c1c22] border border-zinc-800 text-sm font-bold text-emerald-400 focus:outline-none focus:ring-2 ${
                  isGalla ? 'focus:ring-emerald-400' : 'focus:ring-amber-400'
                }`}
              />
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#1c1c22] border border-zinc-800 flex items-center justify-between text-xs">
            <span className="text-zinc-400 font-medium">Calculated Unit Cost:</span>
            <span className={`font-mono font-bold ${isGalla ? 'text-emerald-300' : 'text-amber-300'}`}>
              ₹{unitCost} / {unitLabel}
            </span>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
              {isGalla ? 'Paid with *' : 'Payment Outflow Mode *'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  paymentMethod === 'cash'
                    ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300 shadow-sm'
                    : 'bg-[#1c1c22] border-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>Cash Out</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('upi')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  paymentMethod === 'upi'
                    ? isGalla
                      ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300 shadow-sm'
                      : 'bg-amber-950/80 border-amber-500 text-amber-300 shadow-sm'
                    : 'bg-[#1c1c22] border-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>UPI / Online</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
              Supplier / Note (Optional)
            </label>
            <input
              type="text"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder={
                isGalla
                  ? 'e.g. Local wholesaler, invoice #104'
                  : isAuraframe
                    ? 'e.g. Metro Paper Mart, lot #42'
                    : 'e.g. Metro Paper Mart, 300 GSM Matte'
              }
              className={`w-full px-3.5 py-2.5 rounded-2xl bg-[#1c1c22] border border-zinc-800 text-xs text-white placeholder-zinc-600 focus:outline-none focus:ring-2 ${
                isGalla ? 'focus:ring-emerald-400' : 'focus:ring-amber-400'
              }`}
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className={`w-full py-3.5 px-4 rounded-2xl font-black text-sm flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all cursor-pointer disabled:opacity-60 ${
                isGalla
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-emerald-500/25'
                  : 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-zinc-950 shadow-amber-500/25'
              }`}
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>
                {isGalla
                  ? 'Save purchase'
                  : isAuraframe
                    ? 'Record Poster Paper'
                    : 'Record Raw Material'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
