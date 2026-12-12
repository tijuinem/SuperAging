import React, { useState, useRef, useEffect } from 'react';
import { RotateCcw, Volume2, Move, Sparkles, CheckCircle2 } from 'lucide-react';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { Language } from '../../types';
import { tutorialsTranslations } from '../../i18n/tutorialsTranslations';

interface Props {
  lang?: Language;
  onBack: () => void;
}

export const TutorialDragElement: React.FC<Props> = ({ lang = 'es', onBack }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 80, y: 160 });
  const [targetPos, setTargetPos] = useState<{ x: number; y: number }>({ x: 340, y: 160 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragDistance, setDragDistance] = useState<number>(0);
  const [goalsReached, setGoalsReached] = useState<number>(0);
  const dragStartRef = useRef<{ pointerX: number; pointerY: number; initialPosX: number; initialPosY: number }>({
    pointerX: 0,
    pointerY: 0,
    initialPosX: 0,
    initialPosY: 0,
  });

  const tSection = tutorialsTranslations[lang] || tutorialsTranslations.es;
  const t = tSection.dynamics[3];

  const randomizeTarget = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const zoneSize = 90;
    const maxX = Math.max(40, rect.width - zoneSize - 30);
    const maxY = Math.max(40, rect.height - zoneSize - 30);
    setTargetPos({
      x: Math.floor(30 + Math.random() * (maxX - 30)),
      y: Math.floor(30 + Math.random() * (maxY - 30)),
    });
  };

  useEffect(() => {
    const timer = setTimeout(randomizeTarget, 100);
    return () => clearTimeout(timer);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      initialPosX: pos.x,
      initialPosY: pos.y,
    };
    sound.playClick();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !containerRef.current) return;
    const deltaX = e.clientX - dragStartRef.current.pointerX;
    const deltaY = e.clientY - dragStartRef.current.pointerY;

    const rect = containerRef.current.getBoundingClientRect();
    const size = 70;
    const newX = Math.max(10, Math.min(rect.width - size - 10, dragStartRef.current.initialPosX + deltaX));
    const newY = Math.max(10, Math.min(rect.height - size - 10, dragStartRef.current.initialPosY + deltaY));

    const dist = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    setDragDistance(prev => Math.round(prev + dist * 0.05));

    setPos({ x: newX, y: newY });

    const targetCenterX = targetPos.x + 45;
    const targetCenterY = targetPos.y + 45;
    const elementCenterX = newX + 35;
    const elementCenterY = newY + 35;
    const distanceToTarget = Math.hypot(targetCenterX - elementCenterX, targetCenterY - elementCenterY);

    if (distanceToTarget < 50) {
      sound.playSuccess();
      setGoalsReached(prev => prev + 1);
      randomizeTarget();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setIsDragging(false);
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
            <span className="px-2.5 py-0.5 rounded-full bg-violet-400 text-slate-950 text-xs font-black uppercase tracking-wider">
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
            <Volume2 className="w-4 h-4 text-violet-400" />
            <span className="hidden sm:inline">{tSection.listen}</span>
          </button>
          <button
            onClick={() => {
              setPos({ x: 80, y: 160 });
              randomizeTarget();
              setDragDistance(0);
              setGoalsReached(0);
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
              {t.counterLabel}: <strong className="text-white text-base">{goalsReached}</strong>
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1 text-slate-400 text-xs">
            <Move className="w-3.5 h-3.5 text-slate-500" />
            <span>{t.distance}: {dragDistance} px</span>
          </div>
        </div>
        <span className="text-slate-500 text-xs">{t.hint}</span>
      </div>

      {/* Interactive Arena */}
      <div
        ref={containerRef}
        className="relative flex-1 min-h-[380px] sm:min-h-[460px] bg-slate-950/70 rounded-3xl border-2 border-dashed border-slate-700 overflow-hidden shadow-inner select-none touch-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.06) 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }}
      >
        {/* Target Zone */}
        <div
          className="absolute w-[90px] h-[90px] rounded-3xl border-4 border-dashed border-emerald-400 bg-emerald-500/20 flex flex-col items-center justify-center text-emerald-300 text-xs font-bold text-center p-1 transition-all duration-500 animate-pulse pointer-events-none"
          style={{
            transform: `translate3d(${targetPos.x}px, ${targetPos.y}px, 0)`,
          }}
        >
          <span>🎯</span>
          <span>{t.targetZone}</span>
        </div>

        {/* Draggable Element */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`absolute w-[70px] h-[70px] rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-sky-400 border-2 border-white shadow-2xl flex flex-col items-center justify-center text-white cursor-grab active:cursor-grabbing select-none transition-shadow ${
            isDragging ? 'scale-110 shadow-indigo-500/60 ring-4 ring-white/50' : 'hover:scale-105 shadow-indigo-900/50'
          }`}
          style={{
            transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
            touchAction: 'none',
          }}
        >
          <Move className="w-5 h-5 text-white/90 animate-pulse" />
          <span className="text-[10px] font-black uppercase tracking-wider text-white/90 mt-0.5">
            {isDragging ? t.moving : t.drag}
          </span>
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
        {goalsReached > 0 && (
          <span className="text-emerald-400 text-sm font-semibold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            {t.success}
          </span>
        )}
      </div>
    </div>
  );
};
