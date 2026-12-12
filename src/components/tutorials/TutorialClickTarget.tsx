import React, { useState, useRef, useEffect, useCallback } from 'react';
import { RotateCcw, Volume2, Sparkles, CheckCircle2 } from 'lucide-react';
import { TutorialShape, ShapeType } from './TutorialShape';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { Language } from '../../types';
import { tutorialsTranslations } from '../../i18n/tutorialsTranslations';

interface Props {
  lang?: Language;
  onBack: () => void;
}

const SHAPES_POOL: ShapeType[] = ['circle', 'square', 'triangle', 'hexagon'];

export const TutorialClickTarget: React.FC<Props> = ({ lang = 'es', onBack }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [currentShape, setCurrentShape] = useState<ShapeType>('circle');
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 120, y: 120 });
  const [isVanishing, setIsVanishing] = useState<boolean>(false);
  const [hitCount, setHitCount] = useState<number>(0);
  const [lastReactionTime, setLastReactionTime] = useState<number | null>(null);
  const spawnTimestampRef = useRef<number>(Date.now());
  const [burstEffect, setBurstEffect] = useState<{ x: number; y: number; id: number } | null>(null);
  const lastTouchTimeRef = useRef<number>(0);

  const tSection = tutorialsTranslations[lang] || tutorialsTranslations.es;
  const t = tSection.dynamics[2];

  const spawnNextShape = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const shapeSize = 72;
    const maxX = Math.max(30, rect.width - shapeSize - 30);
    const maxY = Math.max(30, rect.height - shapeSize - 30);

    const newX = Math.floor(25 + Math.random() * (maxX - 25));
    const newY = Math.floor(25 + Math.random() * (maxY - 25));

    // Pick random shape different from current if possible
    const available = SHAPES_POOL.filter(s => s !== currentShape);
    const nextShape = available[Math.floor(Math.random() * available.length)] || 'square';

    setCurrentShape(nextShape);
    setPos({ x: newX, y: newY });
    setIsVanishing(false);
    spawnTimestampRef.current = Date.now();
  }, [currentShape]);

  useEffect(() => {
    const timer = setTimeout(spawnNextShape, 120);
    return () => clearTimeout(timer);
  }, []);

  const handleShapeTrigger = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastTouchTimeRef.current < 250) return;
    lastTouchTimeRef.current = now;

    if (isVanishing) return;

    const reaction = (now - spawnTimestampRef.current) / 1000;
    setLastReactionTime(reaction);

    setBurstEffect({ x: pos.x + 36, y: pos.y + 36, id: now });
    setIsVanishing(true);
    setHitCount(prev => prev + 1);
    sound.playSuccess();

    setTimeout(() => {
      spawnNextShape();
    }, 180);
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
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-400 text-slate-950 text-xs font-black uppercase tracking-wider">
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
            <Volume2 className="w-4 h-4 text-cyan-400" />
            <span className="hidden sm:inline">{tSection.listen}</span>
          </button>
          <button
            onClick={() => {
              setHitCount(0);
              setLastReactionTime(null);
              setIsVanishing(false);
              spawnNextShape();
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
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>
              {t.counterLabel}: <strong className="text-white text-base">{hitCount}</strong>
            </span>
          </div>
          {lastReactionTime !== null && (
            <span className="text-xs text-slate-400 hidden sm:inline">
              {t.lastTime}: <strong className="text-amber-400 font-bold">{lastReactionTime.toFixed(2)}s</strong>
            </span>
          )}
        </div>
        <span className="text-slate-500 text-xs">{t.hint}</span>
      </div>

      {/* Interactive Arena */}
      <div
        ref={containerRef}
        className="relative flex-1 min-h-[380px] sm:min-h-[460px] bg-slate-950/70 rounded-3xl border-2 border-dashed border-slate-700 overflow-hidden shadow-inner select-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.06) 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }}
      >
        {/* Burst Animation on Hit */}
        {burstEffect && (
          <div
            key={burstEffect.id}
            className="absolute pointer-events-none text-2xl font-extrabold animate-ping"
            style={{
              left: burstEffect.x - 16,
              top: burstEffect.y - 16,
            }}
          >
            💥
          </div>
        )}

        {/* Target Shape - Vanishes visibly when touched */}
        {!isVanishing && (
          <div
            onPointerDown={handleShapeTrigger}
            onClick={handleShapeTrigger}
            role="button"
            tabIndex={0}
            className="absolute cursor-pointer transition-transform duration-75 hover:scale-105 active:scale-95 p-2 rounded-2xl touch-manipulation z-10"
            style={{
              transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
              touchAction: 'manipulation',
            }}
          >
            <TutorialShape
              type={currentShape}
              size={72}
            />
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <div className="pt-2 flex justify-between items-center">
        <button
          onClick={onBack}
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-700 transition cursor-pointer"
        >
          {tSection.backToTutorials}
        </button>
        {hitCount >= 5 && (
          <span className="text-emerald-400 text-sm font-semibold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            {t.success}
          </span>
        )}
      </div>
    </div>
  );
};
