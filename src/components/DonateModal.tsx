import React, { useEffect, useState } from 'react';
import { X, Heart, Sparkles, ShieldCheck } from 'lucide-react';
import { Language } from '../types';
import { translations } from '../i18n/translations';
import { sound } from '../services/sound';

/**
 * Enlaces de pago de PayPal generados a partir del email público de la cuenta.
 * El endpoint /donate/ solo lo admiten las organizaciones sin ánimo de lucro
 * registradas, así que en una cuenta Business se usa el enlace clásico de pago
 * (_xclick): funciona con cualquier cuenta y no requiere API ni claves.
 */
const PAYPAL_EMAIL = 'zainder@zainder.com';

const buildPayPalUrl = (amount?: number) => {
  const params = new URLSearchParams({
    cmd: '_xclick',
    business: PAYPAL_EMAIL,
    item_name: 'SuperAging',
    currency_code: 'EUR',
    no_shipping: '1',
    no_note: '1',
  });
  // Sin importe, PayPal pide al donante que escriba la cantidad que quiera.
  if (amount !== undefined) params.set('amount', amount.toFixed(2));
  return `https://www.paypal.com/cgi-bin/webscr?${params.toString()}`;
};

/** Importes sugeridos (€). El donante siempre puede elegir "Otra cantidad". */
const PRESET_AMOUNTS = [5, 10, 20];

interface DonateModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

export const DonateModal: React.FC<DonateModalProps> = ({ isOpen, onClose, lang }) => {
  // null = el donante decide la cantidad libremente en la página de PayPal
  const [amount, setAmount] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) setAmount(null);
  }, [isOpen]);

  if (!isOpen) return null;

  const t = translations[lang] || translations.es;
  const dm = t.donateModal;

  const handleClose = () => {
    sound.playClick();
    onClose();
  };

  const handleDonate = () => {
    sound.playClick();

    const url = buildPayPalUrl(amount ?? undefined);

    if (typeof window !== 'undefined' && window.electronAPI?.openPaymentWindow) {
      window.electronAPI.openPaymentWindow(url);
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-slate-900 border-2 border-slate-700 w-full max-w-xl rounded-3xl p-5 sm:p-7 space-y-4 sm:space-y-5 shadow-2xl text-slate-100 relative max-h-[92vh] overflow-y-auto">
        {/* Cabecera */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 sm:pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-400 flex items-center justify-center shrink-0">
              <Heart className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-snug">
                {dm.title}
              </h2>
              <p className="text-xs text-slate-400 font-medium">{dm.subtitle}</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            aria-label={dm.close}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Agradecimiento e invitación */}
        <div className="bg-slate-800/85 border border-slate-700 rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm">
          <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <span>{dm.heartTitle}</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{dm.intro}</p>
          <div className="pt-3 border-t border-slate-700/60 space-y-1">
            <div className="text-xs font-bold tracking-wider uppercase text-amber-300">
              {dm.whyTitle}
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{dm.whyText}</p>
          </div>
        </div>

        {/* Elección del importe */}
        <div className="bg-slate-800/85 border border-amber-500/40 rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm">
          <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Heart className="w-5 h-5 text-amber-400" />
            <span>{dm.amountTitle}</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{dm.amountText}</p>
          <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1">
            {PRESET_AMOUNTS.map((value) => (
              <button
                key={value}
                onClick={() => {
                  sound.playClick();
                  setAmount(value);
                }}
                aria-pressed={amount === value}
                className={`px-3 py-3 rounded-2xl border text-lg font-bold transition-colors cursor-pointer ${
                  amount === value
                    ? 'bg-amber-400 border-amber-300 text-slate-950 shadow'
                    : 'bg-slate-900/60 border-slate-600 text-slate-100 hover:bg-slate-700'
                }`}
              >
                {value} €
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              sound.playClick();
              setAmount(null);
            }}
            aria-pressed={amount === null}
            className={`w-full px-3 py-3 rounded-2xl border text-base font-bold transition-colors cursor-pointer ${
              amount === null
                ? 'bg-amber-400 border-amber-300 text-slate-950 shadow'
                : 'bg-slate-900/60 border-slate-600 text-slate-100 hover:bg-slate-700'
            }`}
          >
            {dm.amountFree}
          </button>
        </div>

        {/* Cómo funciona */}
        <div className="bg-slate-800/60 border border-emerald-500/30 rounded-2xl p-4 sm:p-5 space-y-2 shadow-sm">
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm sm:text-base">
            <ShieldCheck className="w-5 h-5 shrink-0 stroke-[2.5]" />
            <h3>{dm.stayTitle}</h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{dm.stayText}</p>
          <p className="text-[11px] text-slate-400 pt-1">{dm.privacyNote}</p>
        </div>

        {/* Pie y acciones */}
        <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-end gap-3">
          <button
            onClick={handleClose}
            className="w-full sm:w-auto px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl border border-slate-700 transition-colors cursor-pointer text-sm"
          >
            {dm.close}
          </button>
          <button
            onClick={handleDonate}
            className="w-full sm:w-auto px-6 py-2.5 font-bold rounded-xl shadow transition-colors text-sm bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 cursor-pointer"
          >
            {dm.donateButton}
          </button>
        </div>
      </div>
    </div>
  );
};
