/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Header } from './components/Header';
import { CategoryTabs } from './components/CategoryTabs';
import { GameCard } from './components/GameCard';
import { Pagination } from './components/Pagination';
import { StatsView } from './components/StatsView';
import { AccessibilityModal } from './components/AccessibilityModal';
import { CreditsModal } from './components/CreditsModal';
import { LegalModal } from './components/LegalModal';
import { DonateModal } from './components/DonateModal';
import { InstallGuideModal } from './components/InstallGuideModal';
import { TutorialsHub } from './components/tutorials/TutorialsHub';
import { SeriousModeHub } from './components/serious-mode/SeriousModeHub';
import { GameHost } from './games/GameHost';
import { GAMES_CATALOG } from './games/catalog';
import { GameCategory, UserSettings, UserStats, Language } from './types';
import { storage } from './services/storage';
import { sound } from './services/sound';
import { speech } from './services/speech';
import { translations } from './i18n/translations';
import { usePWAInstall } from './hooks/usePWAInstall';
import { ArrowUpRight, Download, Monitor, Smartphone } from 'lucide-react';

const WINDOWS_URL = 'https://sourceforge.net/projects/superaging/';
const WEB_URL = 'https://superaging.fancy-queen-d424.workers.dev/';

export default function App() {
  const [currentView, setCurrentView] = useState<'catalog' | 'stats' | 'tutorials' | 'serious'>('catalog');
  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<GameCategory>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showOnlyFavorites, setShowOnlyFavorites] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(0);

  // Settings & Storage State
  const [settings, setSettings] = useState<UserSettings>(() => storage.getSettings());
  const [stats, setStats] = useState<UserStats>(() => storage.getStats());
  const [favorites, setFavorites] = useState<string[]>(() => storage.getFavorites());

  // Modals
  const [isAccessibilityOpen, setIsAccessibilityOpen] = useState<boolean>(false);
  const [isCreditsOpen, setIsCreditsOpen] = useState<boolean>(false);
  const [isLegalOpen, setIsLegalOpen] = useState<boolean>(false);
  const [isDonateOpen, setIsDonateOpen] = useState<boolean>(false);
  const [isInstallGuideOpen, setIsInstallGuideOpen] = useState<boolean>(false);

  const t = translations[settings.language] || translations.es;

  // Instalación como app (PWA): solo se ofrece desde la versión web, en móvil y si
  // aún no está instalada. Si el navegador no ofrece el instalador nativo (iOS,
  // Firefox…), se abre el popup con las instrucciones manuales.
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  // Sync settings with services and DOM attributes
  useEffect(() => {
    sound.setEnabled(settings.soundEnabled);
    sound.setVolume(settings.soundVolume);
    speech.setEnabled(settings.voiceNarration);
    speech.setLanguage(settings.language);

    document.documentElement.setAttribute('data-font-size', settings.fontSize);
    document.documentElement.setAttribute('data-high-contrast', settings.highContrast ? 'true' : 'false');
    document.documentElement.setAttribute('lang', settings.language);
    document.title = settings.language === 'es'
      ? 'SuperAncianos - Estimulación Cognitiva para Personas Mayores'
      : 'SuperAging - Cognitive Training for Older Adults';
  }, [settings]);

  // Idioma por defecto según el dominio público:
  //   superancianos.* → español · superaging.vercel.* → inglés.
  // En Electron (file://), localhost o el Worker se respeta lo guardado.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const host = window.location.hostname;
    if (host.includes('superancianos') && settings.language !== 'es') {
      handleLanguageChange('es');
    } else if (host.includes('superaging.vercel') && settings.language !== 'en') {
      handleLanguageChange('en');
    }
  }, []);

  const handleUpdateSettings = (newSettings: UserSettings) => {
    setSettings(newSettings);
    storage.saveSettings(newSettings);
  };

  const handleLanguageChange = (newLang: Language) => {
    const updated: UserSettings = { ...settings, language: newLang };
    handleUpdateSettings(updated);
    speech.setLanguage(newLang);
  };

  const handleToggleSound = () => {
    const nextSound = !settings.soundEnabled;
    const updated = { ...settings, soundEnabled: nextSound };
    handleUpdateSettings(updated);
    if (nextSound) sound.playClick();
  };

  const handleToggleFavorite = (gameId: string) => {
    sound.playClick();
    const updatedFavs = storage.toggleFavorite(gameId);
    setFavorites(updatedFavs);
  };

  const handlePlayGame = (gameId: string) => {
    sound.playClick();
    setActiveGameId(gameId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToMenu = () => {
    sound.playClick();
    speech.stop();
    setActiveGameId(null);
    setStats(storage.getStats());
  };

  const handleGameCompleted = () => {
    setStats(storage.getStats());
  };

  // --- Portada: versiones disponibles (Windows / Web) e instalación como app ---
  const isOnlineWeb =
    typeof window !== 'undefined' && window.location.protocol.startsWith('http');
  const isMobileDevice =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches &&
    window.matchMedia('(max-width: 1023px)').matches;
  const showInstallNote = isOnlineWeb && isMobileDevice && !isInstalled;

  const handleInstallNote = () => {
    sound.playClick();
    if (isInstallable) {
      install();
    } else {
      setIsInstallGuideOpen(true);
    }
  };

  // Category counts (Biblioteca only)
  const categoryCounts = useMemo(() => {
    const counts: Record<GameCategory, number> = {
      todos: GAMES_CATALOG.filter(g => g.category !== 'modo-serio').length,
      matematicos: 0,
      logica: 0,
      puzzles: 0,
      arcade: 0,
      habilidad: 0,
      multitarea: 0,
      'modo-serio': 0,
    };
    GAMES_CATALOG.forEach(g => {
      if (g.category === 'modo-serio') return;
      if (counts[g.category] !== undefined) {
        counts[g.category] += 1;
      }
      g.secondaryCategories?.forEach(secCat => {
        if (counts[secCat] !== undefined) {
          counts[secCat] += 1;
        }
      });
    });
    return counts;
  }, []);

  // Filtered games (Biblioteca only)
  const filteredGames = useMemo(() => {
    return GAMES_CATALOG.filter(game => {
      // "N pasos atrás" and modo-serio games live exclusively in "Modo Serio"
      if (game.category === 'modo-serio') {
        return false;
      }
      const matchesCategory =
        selectedCategory === 'todos' ||
        game.category === selectedCategory ||
        game.secondaryCategories?.includes(selectedCategory);

      if (!matchesCategory) {
        return false;
      }
      if (showOnlyFavorites && !favorites.includes(game.id)) {
        return false;
      }
      if (searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase();
        const gameTrans = t.games[game.id];
        const title = (gameTrans?.title || '').toLowerCase();
        const desc = (gameTrans?.shortDescription || '').toLowerCase();
        const benefit = (gameTrans?.benefit || '').toLowerCase();
        const cat = (t.categories[game.category] || '').toLowerCase();
        return title.includes(query) || desc.includes(query) || benefit.includes(query) || cat.includes(query);
      }
      return true;
    });
  }, [selectedCategory, showOnlyFavorites, favorites, searchQuery, t]);

  // Paginación: máximo 6 juegos por pantalla
  const PAGE_SIZE = 6;
  const totalPages = Math.max(1, Math.ceil(filteredGames.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages - 1);
  const paginatedGames = filteredGames.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  // Al cambiar de filtro o búsqueda, volver siempre a la primera página
  useEffect(() => {
    setCurrentPage(0);
  }, [selectedCategory, showOnlyFavorites, searchQuery]);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col selection:bg-amber-400 selection:text-slate-950">
      {/* Header */}
      <Header
        currentView={currentView}
        onNavigate={view => {
          sound.playClick();
          speech.stop();
          setActiveGameId(null);
          setCurrentView(view);
        }}
        settings={settings}
        onToggleSound={handleToggleSound}
        onOpenAccessibility={() => {
          sound.playClick();
          setIsAccessibilityOpen(true);
        }}
        onOpenCredits={() => {
          sound.playClick();
          setIsCreditsOpen(true);
        }}
        onOpenLegal={() => {
          sound.playClick();
          setIsLegalOpen(true);
        }}
        onOpenDonate={() => {
          sound.playClick();
          setIsDonateOpen(true);
        }}
        onLanguageChange={handleLanguageChange}
      />

      {/* Main Content Area */}
      <main
      className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 sm:py-8"
    >
        {activeGameId ? (
          <GameHost
            gameId={activeGameId}
            lang={settings.language}
            onBackToMenu={handleBackToMenu}
            onGameCompleted={handleGameCompleted}
          />
        ) : (
          <>
            {/* VIEW 1: GAME CATALOG */}
            {currentView === 'catalog' && (
              <div className="space-y-8">
                {/* Hero Banner with clean senior-friendly copy + official cover art */}
                <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-800 via-slate-850 to-slate-800 border border-slate-700/80 p-6 sm:p-10 shadow-xl">
                  <div className="flex flex-col items-center text-center max-w-3xl mx-auto space-y-5">
                    <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
                      {t.heroTitle}
                    </h1>

                    <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
                      {t.heroDesc}
                    </p>

                    {/* Logo oficial del juego, centrado y sin recortar. En móvil ocupa
                        casi todo el ancho, en tablet se limita y en PC (pantalla
                        grande) crece un poco más de tamaño. */}
                    <img
                      src={settings.language === 'es' ? './superancianos-abuelo-volador.webp' : './hero-cover.webp'}
                      width={1024}
                      height={1024}
                      alt={settings.language === 'es' ? 'SuperAncianos' : t.heroTitle}
                      loading="eager"
                      className="w-full h-auto max-w-[280px] xs:max-w-[340px] sm:max-w-[440px] md:max-w-[520px] md:w-auto md:max-h-[320px] object-contain drop-shadow-2xl"
                    />

                    <div className="w-full max-w-2xl flex flex-col items-center gap-4">
                      <p className="text-sm font-bold uppercase tracking-wider text-slate-400">
                        {t.heroVersions.label}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                        {/* Versión Windows → descarga oficial en SourceForge */}
                        <a
                          href={WINDOWS_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => sound.playClick()}
                          className="flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-slate-900/80 border-2 border-slate-700 hover:border-amber-400 hover:bg-slate-800 active:scale-[0.99] transition-all text-left"
                        >
                          <Monitor className="w-6 h-6 text-amber-400 shrink-0" />
                          <span className="flex flex-col min-w-0">
                            <span className="text-base font-extrabold text-white">
                              {t.heroVersions.windows.name}
                            </span>
                            <span className="text-xs sm:text-sm text-slate-400">
                              {t.heroVersions.windows.hint}
                            </span>
                          </span>
                          <ArrowUpRight className="w-5 h-5 text-slate-500 ml-auto shrink-0" />
                        </a>

                        {/* Versión Web / Android / iOS / Tablets */}
                        <a
                          href={WEB_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => sound.playClick()}
                          className="flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-slate-900/80 border-2 border-slate-700 hover:border-emerald-400 hover:bg-slate-800 active:scale-[0.99] transition-all text-left"
                        >
                          <Smartphone className="w-6 h-6 text-emerald-400 shrink-0" />
                          <span className="flex flex-col min-w-0">
                            <span className="text-base font-extrabold text-white">
                              {t.heroVersions.web.name}
                            </span>
                            <span className="text-xs sm:text-sm text-slate-400">
                              {t.heroVersions.web.devices}
                            </span>
                          </span>
                          <ArrowUpRight className="w-5 h-5 text-slate-500 ml-auto shrink-0" />
                        </a>
                      </div>

                      {/* Nota de instalación: solo en móvil, online y sin instalar */}
                      {showInstallNote && (
                        <button
                          onClick={handleInstallNote}
                          className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-emerald-500/15 border-2 border-emerald-500/50 text-emerald-200 font-semibold text-sm sm:text-base hover:bg-emerald-500/25 active:scale-[0.99] transition-all cursor-pointer text-left"
                        >
                          <Download className="w-5 h-5 shrink-0" />
                          <span>{t.heroVersions.installNote}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Filterable Categories Bar */}
                <CategoryTabs
                  lang={settings.language}
                  activeCategory={selectedCategory}
                  onSelectCategory={cat => {
                    sound.playClick();
                    setSelectedCategory(cat);
                  }}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  showOnlyFavorites={showOnlyFavorites}
                  onToggleFavorites={() => {
                    sound.playClick();
                    setShowOnlyFavorites(prev => !prev);
                  }}
                  counts={categoryCounts}
                />

                {/* Games Grid (Maximum 3 games per line, 6 results per page) */}
                {filteredGames.length > 0 ? (
                  <div className="space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                      {paginatedGames.map(game => (
                        <GameCard
                          key={game.id}
                          lang={settings.language}
                          game={game}
                          isFavorite={favorites.includes(game.id)}
                          onToggleFavorite={handleToggleFavorite}
                          onPlayGame={handlePlayGame}
                          record={stats.gameRecords[game.id]}
                        />
                      ))}
                    </div>

                    <Pagination
                      page={safePage}
                      totalPages={totalPages}
                      onPageChange={setCurrentPage}
                      previousLabel={t.common.previous}
                      nextLabel={t.common.next}
                      pageLabel={t.common.pageLabel}
                      moreResultsLabel={t.common.moreResults}
                    />
                  </div>
                ) : (
                  <div className="text-center py-16 bg-slate-800/40 rounded-3xl border border-slate-800 p-8 space-y-4">
                    <p className="text-xl font-bold text-slate-300">
                      {t.common.noGamesFound}
                    </p>
                    <button
                      onClick={() => {
                        setSelectedCategory('todos');
                        setSearchQuery('');
                        setShowOnlyFavorites(false);
                      }}
                      className="px-6 py-2.5 bg-amber-400 text-slate-950 font-bold rounded-xl text-sm cursor-pointer"
                    >
                      {t.common.showAll}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* VIEW 2: TUTORIALS & DYNAMICS */}
            {currentView === 'tutorials' && (
              <TutorialsHub lang={settings.language} />
            )}

            {/* VIEW 3: MODO SERIO */}
            {currentView === 'serious' && (
              <SeriousModeHub
                lang={settings.language}
                onPlayGame={handlePlayGame}
              />
            )}

            {/* VIEW 4: PROGRESS / STATS */}
            {currentView === 'stats' && (
              <StatsView
                lang={settings.language}
                stats={stats}
                onRefreshStats={() => setStats(storage.getStats())}
                onPlayGame={handlePlayGame}
              />
            )}
          </>
        )}
      </main>

      {/* Accessibility Settings Modal */}
      <AccessibilityModal
        isOpen={isAccessibilityOpen}
        onClose={() => setIsAccessibilityOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
      />

      {/* Credits & Version Modal */}
      <CreditsModal
        isOpen={isCreditsOpen}
        onClose={() => setIsCreditsOpen(false)}
        lang={settings.language}
      />

      {/* Legal, Health & Liability Notice Modal */}
      <LegalModal
        isOpen={isLegalOpen}
        onClose={() => setIsLegalOpen(false)}
        lang={settings.language}
      />

      {/* Installable App Guide (mobile / PWA) */}
      <InstallGuideModal
        isOpen={isInstallGuideOpen}
        onClose={() => setIsInstallGuideOpen(false)}
        isIOS={isIOS}
        title={t.heroVersions.installCta}
        closeLabel={t.creditsModal.close}
      />

      {/* Donation Modal */}
      <DonateModal
        isOpen={isDonateOpen}
        onClose={() => setIsDonateOpen(false)}
        lang={settings.language}
      />
    </div>
  );
}
