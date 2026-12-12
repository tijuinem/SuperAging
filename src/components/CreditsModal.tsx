import React from 'react';
import { X, Sparkles, Heart, Code2 } from 'lucide-react';
import { Language } from '../types';
import { translations } from '../i18n/translations';
import { sound } from '../services/sound';

interface CreditsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

/**
 * Información y Créditos del proyecto.
 * El "Aviso Legal y de Salud" se ha separado a su propia página (LegalModal).
 */
export const CreditsModal: React.FC<CreditsModalProps> = ({ isOpen, onClose, lang }) => {
  if (!isOpen) return null;

  const t = translations[lang] || translations.es;
  const cm = t.creditsModal;

  const handleClose = () => {
    sound.playClick();
    onClose();
  };

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, url: string) => {
    if (typeof window !== 'undefined' && window.electronAPI?.openExternal) {
      e.preventDefault();
      window.electronAPI.openExternal(url);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-slate-900 border-2 border-slate-700 w-full max-w-xl rounded-3xl p-5 sm:p-7 space-y-4 sm:space-y-5 shadow-2xl text-slate-100 relative max-h-[92vh] overflow-y-auto">
        {/* Cabecera */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 sm:pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-snug">
                {cm.title}
              </h2>
              <p className="text-xs text-slate-400 font-medium">{cm.subtitle}</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            aria-label={cm.close}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Versión de la aplicación */}
        <div className="bg-slate-800/85 border border-slate-700 rounded-2xl p-4 sm:p-5 shadow-sm">
          <div className="space-y-1">
            <div className="text-[11px] font-bold tracking-wider uppercase text-slate-400">
              {cm.appVersionLabel}
            </div>
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {cm.appVersionValue}
            </div>
            <div className="text-xs text-slate-300">{cm.appBuild}</div>
          </div>
        </div>

        {/* Edición libre / comunidad */}
        <div className="bg-slate-800/85 border border-slate-700 rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-block px-2.5 py-0.5 rounded-md bg-slate-700/80 text-[10px] font-extrabold tracking-wider uppercase text-amber-300 border border-amber-400/20">
              {cm.badgeFreeTag}
            </span>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black shadow-sm">
              <Sparkles className="w-3.5 h-3.5 fill-slate-950" />
              <span>{cm.badgeFreePill}</span>
            </span>
          </div>

          <h3 className="text-lg font-bold text-white tracking-tight">{cm.freeTitle}</h3>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{cm.freeDesc}</p>

          <div className="flex items-start gap-2 pt-2 border-t border-slate-700/60 text-xs text-amber-300/90 font-medium">
            <Heart className="w-4 h-4 text-rose-400 shrink-0 fill-rose-400/30 mt-0.5" />
            <span>{cm.supportNote}</span>
          </div>
        </div>

        {/* Autoría y enlaces */}
        <div className="p-3.5 sm:p-4 bg-slate-800/50 rounded-2xl border border-slate-700/70 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-slate-300">
            <Code2 className="w-4 h-4 text-amber-400" />
            <span>Autoría & Desarrollo</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Desarrollado por <strong className="text-amber-400 font-bold">@garba</strong> ·{' '}
            <a
              href="https://www.zainder.com"
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => handleLinkClick(e, 'https://www.zainder.com')}
              className="text-sky-400 hover:text-sky-300 underline font-semibold transition-colors"
            >
              www.zainder.com
            </a>
          </p>
        </div>

        {/* Pie y cierre */}
        <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="text-[11px] text-slate-400 leading-relaxed">
            <span className="font-semibold text-slate-300">SuperAging</span> · {cm.license}
          </div>
          <button
            onClick={handleClose}
            className="w-full sm:w-auto px-6 py-2.5 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-bold rounded-xl shadow transition-colors cursor-pointer text-sm shrink-0"
          >
            {cm.close}
          </button>
        </div>
      </div>
    </div>
  );
};
