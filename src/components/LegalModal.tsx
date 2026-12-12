import React, { useState } from 'react';
import { X, ShieldAlert, ShieldCheck, Scale, Lock, Heart, FileText, CheckCircle2 } from 'lucide-react';
import { Language } from '../types';
import { translations } from '../i18n/translations';
import { sound } from '../services/sound';

interface LegalModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

type TabType = 'all' | 'license' | 'privacy' | 'terms';

export const LegalModal: React.FC<LegalModalProps> = ({ isOpen, onClose, lang }) => {
  const [activeTab, setActiveTab] = useState<TabType>('all');

  if (!isOpen) return null;

  const t = translations[lang] || translations.es;
  const lv = t.legalView;

  const handleClose = () => {
    sound.playClick();
    onClose();
  };

  const handleTabClick = (tab: TabType) => {
    sound.playClick();
    setActiveTab(tab);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-slate-900 border-2 border-slate-700 w-full max-w-4xl rounded-3xl shadow-2xl text-slate-100 relative max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Cabecera Principal */}
        <div className="p-5 sm:p-7 border-b border-slate-800 shrink-0">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center shrink-0 shadow-lg shadow-emerald-900/20">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                    {lv.title}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-bold text-emerald-400 uppercase tracking-widest">
                    {lv.badgeCC}
                  </span>
                </div>
                <p className="text-sm text-slate-400 font-medium mt-0.5">{lv.subtitle}</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-all cursor-pointer hover:rotate-90"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Navegación por Pestañas */}
          <div className="flex flex-wrap gap-2 sm:gap-4 border-b border-slate-800 pb-0.5">
            {(['all', 'license', 'privacy', 'terms'] as TabType[]).map((tab) => (
              <button
                key={tab}
                onClick={() => handleTabClick(tab)}
                className={`pb-3 px-1 text-sm font-bold transition-all relative cursor-pointer ${
                  activeTab === tab
                    ? 'text-white'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {lv.tabs[tab]}
                {activeTab === tab && (
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-amber-400 rounded-full animate-in slide-in-from-bottom-1" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Contenido Scrolleable */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-8 custom-scrollbar">
          
          {/* Highlight Cards (Solo visibles en pestaña 'all' o su correspondiente) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(activeTab === 'all' || activeTab === 'license') && (
              <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-4 flex gap-4 items-start hover:bg-emerald-500/10 transition-colors group">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 group-hover:scale-110 transition-transform">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-emerald-300 mb-1">{lv.highlights.cc.title}</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">{lv.highlights.cc.text}</p>
                </div>
              </div>
            )}
            
            {(activeTab === 'all' || activeTab === 'privacy') && (
              <div className="bg-sky-500/5 border border-sky-500/20 rounded-2xl p-4 flex gap-4 items-start hover:bg-sky-500/10 transition-colors group">
                <div className="p-2 rounded-xl bg-sky-500/10 text-sky-400 group-hover:scale-110 transition-transform">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-sky-300 mb-1">{lv.highlights.onDevice.title}</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">{lv.highlights.onDevice.text}</p>
                </div>
              </div>
            )}

            {(activeTab === 'all' || activeTab === 'terms') && (
              <div className="bg-violet-500/5 border border-violet-500/20 rounded-2xl p-4 flex gap-4 items-start hover:bg-violet-500/10 transition-colors group">
                <div className="p-2 rounded-xl bg-violet-500/10 text-violet-400 group-hover:scale-110 transition-transform">
                  <Heart className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-violet-300 mb-1">{lv.highlights.free.title}</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">{lv.highlights.free.text}</p>
                </div>
              </div>
            )}
          </div>

          {/* Secciones de Texto */}
          <div className="space-y-6">
            {/* Sección 1: Aviso Legal */}
            {(activeTab === 'all' || activeTab === 'terms') && (
              <section className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-5 sm:p-6 space-y-4 hover:border-slate-600 transition-colors">
                <div className="flex items-center gap-3 text-slate-100">
                  <Scale className="w-6 h-6 text-amber-400" />
                  <h3 className="text-lg font-bold">{lv.sections.s1.title}</h3>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                  {lv.sections.s1.content}
                </p>
              </section>
            )}

            {/* Sección 2: Privacidad */}
            {(activeTab === 'all' || activeTab === 'privacy') && (
              <section className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-5 sm:p-6 space-y-4 hover:border-sky-500/30 transition-colors relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5">
                  <Lock className="w-24 h-24" />
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 text-slate-100">
                    <Lock className="w-6 h-6 text-sky-400" />
                    <h3 className="text-lg font-bold">{lv.sections.s2.title}</h3>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-sky-500/10 text-[10px] font-bold text-sky-400 border border-sky-500/20 uppercase tracking-tighter">
                    Zero Cloud Upload
                  </span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                  {lv.sections.s2.content}
                </p>
              </section>
            )}

            {/* Sección 3: Salud */}
            {(activeTab === 'all' || activeTab === 'terms') && (
              <section className="bg-amber-950/10 border border-amber-500/20 rounded-2xl p-5 sm:p-6 space-y-4 hover:border-amber-500/40 transition-colors">
                <div className="flex items-center gap-3 text-amber-300">
                  <ShieldAlert className="w-6 h-6" />
                  <h3 className="text-lg font-bold">{lv.sections.s3.title}</h3>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                  {lv.sections.s3.content}
                </p>
              </section>
            )}

            {/* Sección 4: Uso Razonable */}
            {(activeTab === 'all' || activeTab === 'terms') && (
              <section className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-5 sm:p-6 space-y-4 hover:border-slate-600 transition-colors">
                <div className="flex items-center gap-3 text-slate-100">
                  <ShieldCheck className="w-6 h-6 text-emerald-400" />
                  <h3 className="text-lg font-bold">{lv.sections.s4.title}</h3>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                  {lv.sections.s4.content}
                </p>
              </section>
            )}

            {/* Sección 5: Licencia */}
            {(activeTab === 'all' || activeTab === 'license') && (
              <section className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-5 sm:p-6 space-y-4 hover:border-emerald-500/30 transition-colors relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5">
                  <FileText className="w-24 h-24" />
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 text-slate-100">
                    <FileText className="w-6 h-6 text-emerald-400" />
                    <h3 className="text-lg font-bold">{lv.sections.s5.title}</h3>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-[10px] font-bold text-emerald-400 border border-emerald-500/20 uppercase tracking-tighter">
                    Creative Commons 4.0
                  </span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                  {lv.sections.s5.content}
                </p>
              </section>
            )}

            {/* Sección 6: Jurisdicción */}
            {(activeTab === 'all' || activeTab === 'terms') && (
              <section className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-5 sm:p-6 space-y-4 hover:border-slate-600 transition-colors">
                <div className="flex items-center gap-3 text-slate-100">
                  <Scale className="w-6 h-6 text-slate-400" />
                  <h3 className="text-lg font-bold">{lv.sections.s6.title}</h3>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                  {lv.sections.s6.content}
                </p>
              </section>
            )}
          </div>
        </div>

        {/* Pie y cierre */}
        <div className="p-5 sm:p-7 border-t border-slate-800 bg-slate-900 shrink-0 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-[11px] text-slate-500 leading-relaxed text-center sm:text-left">
            <span className="font-bold text-slate-400">SuperAging</span> · {lv.subtitle}
          </div>
          <button
            onClick={handleClose}
            className="w-full sm:w-auto px-8 py-3 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold rounded-xl shadow-lg transition-all active:scale-95 cursor-pointer text-sm tracking-wide uppercase"
          >
            {t.creditsModal.close}
          </button>
        </div>
      </div>
    </div>
  );
};
