import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, MoreVertical, TrendingUp, Heart, Sparkles, Scale, SlidersHorizontal, Minus, Square, Copy, X, Download } from 'lucide-react';
import { UserSettings, Language } from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import { InstallGuideModal } from './InstallGuideModal';
import { LanguageSelector } from './LanguageSelector';
import { Portal } from './Portal';
import { translations } from '../i18n/translations';
import { sound } from '../services/sound';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface HeaderProps {
  currentView: 'catalog' | 'stats' | 'tutorials' | 'serious';
  onNavigate: (view: 'catalog' | 'stats' | 'tutorials' | 'serious') => void;
  settings: UserSettings;
  onToggleSound: () => void;
  onOpenAccessibility: () => void;
  onOpenCredits: () => void;
  onOpenLegal: () => void;
  onOpenDonate: () => void;
  onLanguageChange: (lang: Language) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  onNavigate,
  settings,
  onToggleSound,
  onOpenAccessibility,
  onOpenCredits,
  onOpenLegal,
  onOpenDonate,
  onLanguageChange,
}) => {
  const t = translations[settings.language] || translations.es;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  // Ventana sin marco (solo Electron): controles propios de la barra de título.
  const windowControls = typeof window !== 'undefined' ? window.electronAPI?.windowControls : undefined;
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (!windowControls) return;
    windowControls.isMaximized().then(setIsMaximized);
    return windowControls.onMaximizedChange(setIsMaximized);
  }, [windowControls]);

  // Cerrar el menú de tres puntos al pulsar fuera o pulsar Escape
  useEffect(() => {
    if (!isMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      // El menú se monta en <body> (Portal), así que hay que comprobar también
      // los elementos marcados con [data-header-menu] dentro de él.
      const insideMenu = menuRef.current?.contains(target);
      const insidePortalMenu = (target as HTMLElement | null)?.closest?.('[data-header-menu]');
      if (!insideMenu && !insidePortalMenu) {
        setIsMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

  const openMenuAction = (action: () => void) => {
    sound.playClick();
    setIsMenuOpen(false);
    action();
  };

  return (
    <header className="app-drag sticky top-0 z-40 w-full bg-slate-900/95 backdrop-blur-md border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-3.5 pb-2.5 sm:py-0 sm:h-18 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
        {/* Zone 1: Brand */}
        <div className="flex items-center justify-center sm:justify-start gap-3">
          <button
            onClick={() => onNavigate('catalog')}
            className="text-xl sm:text-2xl font-extrabold tracking-tight text-white hover:text-amber-400 transition-colors whitespace-nowrap cursor-pointer flex items-center gap-2.5"
          >
            <img 
              src="./icon.png" 
              alt={settings.language === 'es' ? 'SuperAncianos Logo' : 'SuperAging Logo'} 
              className="w-9 h-9 rounded-xl shadow-lg border border-slate-700 object-cover"
            />
            <span>{settings.language === 'es' ? 'SuperAncianos' : 'SuperAging'}</span>
          </button>
        </div>

        {/* Zone 2: Navigation Links (Tutoriales, Biblioteca & Modo Serio) */}
        <nav className="hidden md:flex items-center gap-7 text-base font-semibold text-slate-300">
          <button
            onClick={() => onNavigate('tutorials')}
            className={`transition-colors hover:text-white cursor-pointer py-1 ${
              currentView === 'tutorials' ? 'text-amber-400 border-b-2 border-amber-400 font-bold' : 'text-slate-300'
            }`}
          >
            {t.nav.tutorials}
          </button>
          <button
            onClick={() => onNavigate('catalog')}
            className={`transition-colors hover:text-white cursor-pointer py-1 ${
              currentView === 'catalog' ? 'text-amber-400 border-b-2 border-amber-400 font-bold' : 'text-slate-300'
            }`}
          >
            {t.nav.catalog}
          </button>
          <button
            onClick={() => onNavigate('serious')}
            className={`transition-colors hover:text-white cursor-pointer py-1 flex items-center gap-1.5 ${
              currentView === 'serious' ? 'text-indigo-400 border-b-2 border-indigo-400 font-bold' : 'text-slate-300'
            }`}
          >
            <span>{t.nav.serious || 'Modo Serio'}</span>
          </button>
        </nav>

        {/* Zone 3: Actions + Globe + Mi Progreso Button + Yellow Settings Button + 3 Dots Button */}
        <div className="flex items-center justify-center sm:justify-end gap-1.5 sm:gap-2.5 w-full sm:w-auto">
          {/* Globe Language Selector */}
          <LanguageSelector
            currentLanguage={settings.language}
            onLanguageChange={onLanguageChange}
          />

          {/* PWA Install Button (desktop/tablet; on mobile it lives in the 3-dots menu) */}
          <div className="hidden sm:block">
            <PWAInstallButton />
          </div>

          {/* Quick Sound Toggle */}
          <button
            onClick={onToggleSound}
            aria-label={settings.soundEnabled ? 'Silenciar' : 'Activar sonido'}
            title={settings.soundEnabled ? 'Silenciar' : 'Activar sonido'}
            className="p-2 sm:p-2.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded-xl text-slate-200 border border-slate-700 transition-colors cursor-pointer"
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-5 h-5 text-amber-400" />
            ) : (
              <VolumeX className="w-5 h-5 text-slate-400" />
            )}
          </button>

          {/* Dedicated Mi Progreso Button on the right (similar to Ajustes) */}
          <button
            onClick={() => onNavigate('stats')}
            aria-label={t.nav.stats}
            title={t.nav.stats}
            className={`flex items-center gap-2 px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl shadow transition-colors cursor-pointer text-sm font-bold whitespace-nowrap border ${
              currentView === 'stats'
                ? 'bg-emerald-400 text-slate-950 border-emerald-300 shadow-emerald-400/20'
                : 'bg-slate-800 hover:bg-slate-750 active:bg-slate-700 text-slate-200 border-slate-700 hover:border-slate-500'
            }`}
          >
            <TrendingUp className={`w-4 h-4 stroke-[2.5] ${currentView === 'stats' ? 'text-slate-950' : 'text-emerald-400'}`} />
            <span className="hidden sm:inline">{t.nav.stats}</span>
          </button>

          {/* Dedicated Donate Button (replaces the old Settings button) */}
          <button
            onClick={() => {
              sound.playClick();
              onOpenDonate();
            }}
            aria-label={t.nav.donate}
            title={t.nav.donate}
            className="flex items-center gap-2 px-3 sm:px-3.5 py-2 sm:py-2.5 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-bold rounded-xl shadow transition-colors cursor-pointer text-sm whitespace-nowrap"
          >
            <Heart className="w-4 h-4 stroke-[2.5]" />
            <span className="hidden sm:inline">{t.nav.donate}</span>
          </button>

          {/* 3 Vertical Dots Menu: Info & Credits, Settings and Legal Notice */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => {
                sound.playClick();
                setIsMenuOpen(prev => !prev);
              }}
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              aria-label={t.headerMenu.title}
              title={t.headerMenu.title}
              className={`p-2 sm:p-2.5 rounded-xl border transition-colors cursor-pointer shadow-sm ${
                isMenuOpen
                  ? 'bg-slate-700 text-white border-slate-500'
                  : 'bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-slate-200 border-slate-700 hover:border-slate-500'
              }`}
            >
              <MoreVertical className="w-5 h-5 text-slate-300" />
            </button>

            {isMenuOpen && (
              <div
                role="menu"
                data-header-menu
                className="fixed right-2 top-[calc(env(safe-area-inset-top)+4.75rem)] sm:absolute sm:right-0 sm:top-full sm:mt-2 w-64 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl bg-slate-900 border-2 border-slate-700 shadow-2xl p-2 space-y-1 z-[70] animate-in fade-in"
              >
                  <button
                    role="menuitem"
                    onClick={() => openMenuAction(onOpenCredits)}
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-left text-sm font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4.5 h-4.5 text-amber-400 shrink-0" />
                    <span>{t.headerMenu.infoCredits}</span>
                  </button>

                  <button
                    role="menuitem"
                    onClick={() => openMenuAction(onOpenAccessibility)}
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-left text-sm font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
                  >
                    <SlidersHorizontal className="w-4.5 h-4.5 text-amber-400 shrink-0" />
                    <span>{t.nav.accessibility}</span>
                  </button>

                  <button
                    role="menuitem"
                    onClick={() => openMenuAction(onOpenLegal)}
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-left text-sm font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
                  >
                    <Scale className="w-4.5 h-4.5 text-amber-400 shrink-0" />
                    <span>{t.headerMenu.legal}</span>
                  </button>

                  {!isInstalled && (
                    <button
                      role="menuitem"
                      onClick={() =>
                        openMenuAction(() => {
                          if (isInstallable) {
                            install();
                          } else {
                            setShowInstallGuide(true);
                          }
                        })
                      }
                      className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-left text-sm font-semibold text-emerald-300 hover:bg-slate-800 hover:text-emerald-200 transition-colors cursor-pointer border-t border-slate-800 mt-1 pt-3"
                    >
                      <Download className="w-4.5 h-4.5 text-emerald-400 shrink-0" />
                      <span>Instalar aplicación</span>
                    </button>
                  )}
              </div>
            )}
          </div>

          {/* Controles de ventana (solo en la app de escritorio Electron) */}
          {windowControls && (
            <div className="flex items-center gap-1 ml-1 pl-2 border-l border-slate-700">
              <button
                onClick={() => windowControls.minimize()}
                aria-label="Minimizar"
                title="Minimizar"
                className="p-2 sm:p-2.5 rounded-xl text-slate-300 hover:bg-slate-700 hover:text-white active:bg-slate-600 transition-colors cursor-pointer"
              >
                <Minus className="w-5 h-5" />
              </button>
              <button
                onClick={() => windowControls.toggleMaximize()}
                aria-label={isMaximized ? 'Restaurar' : 'Maximizar'}
                title={isMaximized ? 'Restaurar' : 'Maximizar'}
                className="p-2 sm:p-2.5 rounded-xl text-slate-300 hover:bg-slate-700 hover:text-white active:bg-slate-600 transition-colors cursor-pointer"
              >
                {isMaximized ? <Copy className="w-4.5 h-4.5" /> : <Square className="w-4.5 h-4.5" />}
              </button>
              <button
                onClick={() => windowControls.close()}
                aria-label="Cerrar"
                title="Cerrar"
                className="p-2 sm:p-2.5 rounded-xl text-slate-300 hover:bg-red-600 hover:text-white active:bg-red-700 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile subnavigation bar (Tutoriales, Biblioteca & Modo Serio) */}
      <div className="md:hidden flex items-center justify-around py-2 px-2 bg-slate-850 border-t border-slate-800 text-xs sm:text-sm font-semibold">
        <button
          onClick={() => onNavigate('tutorials')}
          className={`py-1.5 px-3 rounded-lg cursor-pointer transition ${
            currentView === 'tutorials' ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
          }`}
        >
          {t.nav.tutorials}
        </button>
        <button
          onClick={() => onNavigate('catalog')}
          className={`py-1.5 px-3 rounded-lg cursor-pointer transition ${
            currentView === 'catalog' ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
          }`}
        >
          {t.nav.catalog}
        </button>
        <button
          onClick={() => onNavigate('serious')}
          className={`py-1.5 px-3 rounded-lg cursor-pointer transition ${
            currentView === 'serious' ? 'bg-indigo-500 text-white font-bold' : 'text-slate-300 hover:text-white'
          }`}
        >
          {t.nav.serious || 'Modo Serio'}
        </button>
      </div>

      {showInstallGuide && (
        <InstallGuideModal
          isOpen={showInstallGuide}
          onClose={() => setShowInstallGuide(false)}
          isIOS={isIOS}
        />
      )}
    </header>
  );
};
