import React, { useState } from 'react';
import {
  MousePointer,
  Crosshair,
  Move,
  ArrowUpRight,
  Smartphone,
  Sparkles,
  History,
  ShieldAlert,
  Play,
  Volume2,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { TutorialClickToMove } from './TutorialClickToMove';
import { TutorialClickTarget } from './TutorialClickTarget';
import { TutorialDragElement } from './TutorialDragElement';
import { TutorialKeyboardArrows } from './TutorialKeyboardArrows';
import { TutorialMultitouch } from './TutorialMultitouch';
import { TutorialClearObjects } from './TutorialClearObjects';
import { TutorialPressPrevious } from './TutorialPressPrevious';
import { TutorialDodgeBouncer } from './TutorialDodgeBouncer';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { Pagination } from '../Pagination';
import { Language } from '../../types';
import { tutorialsTranslations } from '../../i18n/tutorialsTranslations';

interface TutorialsHubProps {
  lang: Language;
}

interface TutorialMeta {
  id: number;
  icon: React.ComponentType<{ className?: string }>;
  colorGradient: string;
  badgeColor: string;
}

const TUTORIALS_META: TutorialMeta[] = [
  {
    id: 1,
    icon: MousePointer,
    colorGradient: 'from-amber-500/20 to-amber-600/10 border-amber-500/40 hover:border-amber-400',
    badgeColor: 'bg-amber-400 text-slate-950',
  },
  {
    id: 2,
    icon: Crosshair,
    colorGradient: 'from-cyan-500/20 to-cyan-600/10 border-cyan-500/40 hover:border-cyan-400',
    badgeColor: 'bg-cyan-400 text-slate-950',
  },
  {
    id: 3,
    icon: Move,
    colorGradient: 'from-violet-500/20 to-violet-600/10 border-violet-500/40 hover:border-violet-400',
    badgeColor: 'bg-violet-400 text-slate-950',
  },
  {
    id: 4,
    icon: ArrowUpRight,
    colorGradient: 'from-emerald-500/20 to-emerald-600/10 border-emerald-500/40 hover:border-emerald-400',
    badgeColor: 'bg-emerald-400 text-slate-950',
  },
  {
    id: 5,
    icon: Smartphone,
    colorGradient: 'from-pink-500/20 to-pink-600/10 border-pink-500/40 hover:border-pink-400',
    badgeColor: 'bg-pink-500 text-white',
  },
  {
    id: 6,
    icon: Sparkles,
    colorGradient: 'from-amber-600/20 to-orange-600/10 border-amber-600/40 hover:border-amber-500',
    badgeColor: 'bg-amber-500 text-slate-950',
  },
  {
    id: 7,
    icon: History,
    colorGradient: 'from-indigo-500/20 to-indigo-600/10 border-indigo-500/40 hover:border-indigo-400',
    badgeColor: 'bg-indigo-400 text-slate-950',
  },
  {
    id: 8,
    icon: ShieldAlert,
    colorGradient: 'from-blue-600/20 to-rose-600/10 border-blue-500/40 hover:border-rose-400',
    badgeColor: 'bg-blue-500 text-white',
  },
];

export const TutorialsHub: React.FC<TutorialsHubProps> = ({ lang }) => {
  const [activeTutorialId, setActiveTutorialId] = useState<number | null>(null);
  const [gridPage, setGridPage] = useState<number>(0);
  const t = tutorialsTranslations[lang] || tutorialsTranslations.es;

  // Paginación: máximo 6 tutoriales por pantalla
  const PAGE_SIZE = 6;
  const totalPages = Math.max(1, Math.ceil(TUTORIALS_META.length / PAGE_SIZE));
  const safePage = Math.min(gridPage, totalPages - 1);
  const paginatedTutorials = TUTORIALS_META.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const handleSelectTutorial = (id: number) => {
    sound.playClick();
    speech.stop();
    setActiveTutorialId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToTutorials = () => {
    sound.playClick();
    speech.stop();
    setActiveTutorialId(null);
  };

  const handleNextTutorial = () => {
    if (activeTutorialId === null) return;
    const next = activeTutorialId >= TUTORIALS_META.length ? 1 : activeTutorialId + 1;
    handleSelectTutorial(next);
  };

  const handlePrevTutorial = () => {
    if (activeTutorialId === null) return;
    const prev = activeTutorialId <= 1 ? TUTORIALS_META.length : activeTutorialId - 1;
    handleSelectTutorial(prev);
  };

  const handleReadIntro = () => {
    speech.speak(t.heroDesc, lang);
  };

  // If a tutorial is active, render its component
  if (activeTutorialId !== null) {
    return (
      <div className="space-y-4">
        {/* Top quick navigation between tutorials */}
        <div className="flex items-center justify-between bg-slate-800/80 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-sm">
          <button
            onClick={handlePrevTutorial}
            className="flex items-center gap-1.5 text-slate-300 hover:text-white font-semibold cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{t.previousDynamic}</span>
          </button>

          <span className="text-amber-400 font-extrabold text-sm sm:text-base">
            {t.dynamicProgress(activeTutorialId, TUTORIALS_META.length)}
          </span>

          <button
            onClick={handleNextTutorial}
            className="flex items-center gap-1.5 text-slate-300 hover:text-white font-semibold cursor-pointer"
          >
            <span className="hidden sm:inline">{t.nextDynamic}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Tutorial Component */}
        {activeTutorialId === 1 && <TutorialClickToMove lang={lang} onBack={handleBackToTutorials} />}
        {activeTutorialId === 2 && <TutorialClickTarget lang={lang} onBack={handleBackToTutorials} />}
        {activeTutorialId === 3 && <TutorialDragElement lang={lang} onBack={handleBackToTutorials} />}
        {activeTutorialId === 4 && <TutorialKeyboardArrows lang={lang} onBack={handleBackToTutorials} />}
        {activeTutorialId === 5 && <TutorialMultitouch lang={lang} onBack={handleBackToTutorials} />}
        {activeTutorialId === 6 && <TutorialClearObjects lang={lang} onBack={handleBackToTutorials} />}
        {activeTutorialId === 7 && <TutorialPressPrevious lang={lang} onBack={handleBackToTutorials} />}
        {activeTutorialId === 8 && <TutorialDodgeBouncer lang={lang} onBack={handleBackToTutorials} />}
      </div>
    );
  }

  // Main Hub List / Grid
  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-850 via-slate-800 to-indigo-950/40 border border-slate-700 p-6 sm:p-10 shadow-xl">
        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider">
              {t.heroBadge}
            </span>
            <button
              onClick={handleReadIntro}
              className="p-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-amber-400 transition cursor-pointer"
              title={t.listen}
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-white leading-tight">
            {t.heroTitle}
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
            {t.heroDesc}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-400">
            <span>{t.hubBadges.guided}</span>
            <span>·</span>
            <span>{t.hubBadges.noPressure}</span>
            <span>·</span>
            <span>{t.hubBadges.stepByStep}</span>
          </div>
        </div>
      </div>

      {/* Grid de dinámicas (máximo 6 por pantalla) */}
      <div className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          {paginatedTutorials.map(meta => {
          const tut = t.dynamics[meta.id];
          if (!tut) return null;
          const IconComp = meta.icon;

          return (
            <div
              key={meta.id}
              onClick={() => handleSelectTutorial(meta.id)}
              className={`group relative rounded-3xl p-6 bg-slate-850/90 border transition-all duration-200 cursor-pointer shadow-lg hover:shadow-2xl hover:-translate-y-1 flex flex-col justify-between ${meta.colorGradient}`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider ${meta.badgeColor}`}>
                    {tut.tag}
                  </span>

                  <div className="w-11 h-11 rounded-2xl bg-slate-800/90 border border-slate-700 flex items-center justify-center text-slate-200 group-hover:text-amber-400 transition-colors">
                    <IconComp className="w-5 h-5" />
                  </div>
                </div>

                <h2 className="text-xl sm:text-2xl font-black text-white group-hover:text-amber-300 transition-colors">
                  {tut.title}
                </h2>

                <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                  {tut.description}
                </p>

                {tut.deviceNotice && (
                  <span className="inline-block text-xs font-semibold text-slate-400 bg-slate-900/60 px-2.5 py-1 rounded-lg border border-slate-750">
                    💡 {tut.deviceNotice}
                  </span>
                )}
              </div>

              <div className="pt-5 flex items-center justify-between border-t border-slate-700/60 mt-4">
                <span className="text-sm font-bold text-slate-400 group-hover:text-slate-200 transition-colors">
                  {t.practiceLabel}
                </span>
                <span className="flex items-center gap-1.5 px-4 py-2 bg-slate-700 group-hover:bg-amber-400 group-hover:text-slate-950 text-slate-100 font-bold rounded-xl transition text-sm">
                  <span>{t.practiceButton}</span>
                  <Play className="w-3.5 h-3.5 fill-current" />
                </span>
              </div>
            </div>
          );
        })}
        </div>

        <Pagination
          page={safePage}
          totalPages={totalPages}
          onPageChange={setGridPage}
          previousLabel={t.pagination.previous}
          nextLabel={t.pagination.next}
          pageLabel={t.pagination.pageLabel}
          moreResultsLabel={t.pagination.moreResults}
        />
      </div>
    </div>
  );
};
