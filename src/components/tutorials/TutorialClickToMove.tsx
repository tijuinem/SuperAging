import React, { useState, useRef, useEffect } from 'react';
import { RotateCcw, Volume2, Sparkles, Navigation } from 'lucide-react';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { Language } from '../../types';
import { tutorialsTranslations } from '../../i18n/tutorialsTranslations';

interface Props {
  lang?: Language;
  onBack: () => void;
}

export const TutorialClickToMove: React.FC<Props> = ({ lang = 'es', onBack }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 150, y: 150 });
  const [movesCount, setMovesCount] = useState<number>(0);
  const [lastClick, setLastClick] = useState<{ x: number; y: number; id: number } | null>(null);

  const tSection = tutorialsTranslations[lang] || tutorialsTranslations.es;
  const t = tSection.dynamics[1];

  // Randomize initial position inside bounds
  const randomizePosition = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const maxX = Math.max(60, rect.width - 90);
    const maxY = Math.max(60, rect.height - 90);
    const newX = Math.floor(30 + Math.random() * (maxX - 30));
    const newY = Math.floor(30 + Math.random() * (maxY - 30));
    setPos({ x: newX, y: newY });
  };

  useEffect(() => {
    const timer = setTimeout(randomizePosition, 100);
    return () => clearTimeout(timer);
  }, []);

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // Calculate clamped position so the 64px square stays inside container
    const squareSize = 64;
    const halfSize = squareSize / 2;
    const targetX = Math.max(12, Math.min(rect.width - squareSize - 12, clickX - halfSize));
    const targetY = Math.max(12, Math.min(rect.height - squareSize - 12, clickY - halfSize));

    setLastClick({ x: clickX, y: clickY, id: Date.now() });
    setPos({ x: targetX, y: targetY });
    setMovesCount(prev => prev + 1);
    sound.playClick();
  };

  const handleReadInstruction = () => {
    speech.speak(t.speech, lang);
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto space-y-4">
      {/* Header Info */}
      <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider">
              {t.tag}
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white">{t.title}</h2>
          </div>
          <p className="text-slate-300 text-sm sm:text-base">
            {t.summary}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleReadInstruction}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-xl text-slate-200 text-sm font-semibold transition cursor-pointer"
            title={tSection.listen}
          >
            <Volume2 className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline">{tSection.listen}</span>
          </button>
          <button
            onClick={() => {
              randomizePosition();
              setMovesCount(0);
              sound.playClick();
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-xl text-slate-200 text-sm font-semibold transition cursor-pointer"
            title={tSection.restart}
          >
            <RotateCcw className="w-4 h-4 text-slate-300" />
            <span>{tSection.restart}</span>
          </button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="flex items-center justify-between px-2 text-sm text-slate-400">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>
            {t.counterLabel}: <strong className="text-white text-base">{movesCount}</strong>
          </span>
        </div>
        <span className="text-slate-500 text-xs">{t.hint}</span>
      </div>

      {/* Interactive Arena */}
      <div
        ref={containerRef}
        onClick={handleContainerClick}
        className="relative flex-1 min-h-[380px] sm:min-h-[460px] bg-slate-950/70 rounded-3xl border-2 border-dashed border-slate-700 hover:border-amber-400/50 transition-colors cursor-crosshair overflow-hidden shadow-inner select-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.06) 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }}
      >
        {/* Ripple Click effect */}
        {lastClick && (
          <span
            key={lastClick.id}
            className="absolute rounded-full border-2 border-amber-400/80 animate-ping pointer-events-none"
            style={{
              left: lastClick.x - 20,
              top: lastClick.y - 20,
              width: 40,
              height: 40,
            }}
          />
        )}

        {/* Center Prompt when no moves yet */}
        {movesCount === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-slate-500 opacity-60">
            <Navigation className="w-10 h-10 mb-2 animate-bounce text-amber-400" />
            <p className="text-base font-bold text-slate-300">{t.prompt}</p>
          </div>
        )}

        {/* Moving Square */}
        <div
          className="absolute w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 border-2 border-white shadow-xl shadow-amber-500/30 flex items-center justify-center text-slate-950 font-black text-xl transition-all duration-500 ease-out cursor-pointer hover:scale-105 active:scale-95"
          style={{
            transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
          }}
        >
          <div className="w-3 h-3 bg-white/60 rounded-full absolute top-2 left-2" />
          <span className="text-2xl select-none">🎯</span>
        </div>
      </div>

      {/* Footer Navigation */}
      <div className="pt-2 flex justify-between items-center">
        <button
          onClick={onBack}
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-700 transition cursor-pointer"
        >
          {tSection.backToTutorials}
        </button>
        {movesCount > 0 && (
          <span className="text-emerald-400 text-sm font-semibold flex items-center gap-1.5">
            {t.success}
          </span>
        )}
      </div>
    </div>
  );
};
