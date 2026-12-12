import React, { useState, useEffect, useRef, useCallback } from 'react';
import { RotateCcw, Volume2, Sparkles, CheckCircle2, History, HelpCircle } from 'lucide-react';
import { TutorialShape, ShapeType } from './TutorialShape';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { Language } from '../../types';
import { tutorialsTranslations } from '../../i18n/tutorialsTranslations';

interface Props {
  lang?: Language;
  onBack: () => void;
}

interface ActiveItem {
  id: number;
  type: ShapeType;
  x: number;
  y: number;
  spawnTime: number;
  isVanishing?: boolean;
}

const SHAPES_POOL: ShapeType[] = ['circle', 'square', 'triangle', 'hexagon'];

export const TutorialPressPrevious: React.FC<Props> = ({ lang = 'es', onBack }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<ActiveItem[]>([]);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);

  const tSection = tutorialsTranslations[lang] || tutorialsTranslations.es;
  const t = tSection.dynamics[7];

  const [feedback, setFeedback] = useState<string>(t.initialPrompt || 'Tap the older object');
  const [feedbackType, setFeedbackType] = useState<'info' | 'success' | 'wrong'>('info');
  const [showHelperHint, setShowHelperHint] = useState<boolean>(true);
  const lastClickTimeRef = useRef<number>(0);

  // Generate random coords avoiding overlaps with existing items
  const getRandomCoords = (existing: ActiveItem[]) => {
    if (!containerRef.current) return { x: 100, y: 100 };
    const rect = containerRef.current.getBoundingClientRect();
    const size = 80;
    const maxX = Math.max(30, rect.width - size - 30);
    const maxY = Math.max(30, rect.height - size - 50);

    for (let attempts = 0; attempts < 20; attempts++) {
      const candidateX = Math.floor(25 + Math.random() * (maxX - 25));
      const candidateY = Math.floor(25 + Math.random() * (maxY - 25));

      const collides = existing.some(
        item => Math.hypot(item.x - candidateX, item.y - candidateY) < 120
      );
      if (!collides) {
        return { x: candidateX, y: candidateY };
      }
    }
    return {
      x: 30 + Math.floor(Math.random() * (maxX - 30)),
      y: 30 + Math.floor(Math.random() * (maxY - 30)),
    };
  };

  const startExercise = useCallback(() => {
    if (!containerRef.current) return;
    const time1 = Date.now();
    const type1 = SHAPES_POOL[Math.floor(Math.random() * SHAPES_POOL.length)];
    const pos1 = getRandomCoords([]);

    const item1: ActiveItem = {
      id: time1,
      type: type1,
      x: pos1.x,
      y: pos1.y,
      spawnTime: time1,
    };

    const time2 = time1 + 500;
    const remainingTypes = SHAPES_POOL.filter(s => s !== type1);
    const type2 = remainingTypes[Math.floor(Math.random() * remainingTypes.length)] || 'square';
    const pos2 = getRandomCoords([item1]);

    const item2: ActiveItem = {
      id: time2,
      type: type2,
      x: pos2.x,
      y: pos2.y,
      spawnTime: time2,
    };

    setItems([item1, item2]);
    setStreak(0);
    setFeedback(t.initialPrompt || 'Tap the older object');
    setFeedbackType('info');
  }, [t.initialPrompt]);

  useEffect(() => {
    const timer = setTimeout(startExercise, 150);
    return () => clearTimeout(timer);
  }, [startExercise]);

  const handleItemClick = (clickedItem: ActiveItem, e: React.SyntheticEvent) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastClickTimeRef.current < 250) return;
    lastClickTimeRef.current = now;

    if (items.length < 2) return;

    const sorted = [...items].sort((a, b) => a.spawnTime - b.spawnTime);
    const olderItem = sorted[0];

    if (clickedItem.id === olderItem.id) {
      sound.playSuccess();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      if (nextStreak > bestStreak) setBestStreak(nextStreak);
      setFeedback(t.correctFeedback || 'Correct!');
      setFeedbackType('success');

      const remaining = items.filter(it => it.id !== olderItem.id);
      setItems(remaining);

      setTimeout(() => {
        const newPos = getRandomCoords(remaining);
        const newType = SHAPES_POOL[Math.floor(Math.random() * SHAPES_POOL.length)];
        const newItem: ActiveItem = {
          id: Date.now() + Math.random(),
          type: newType,
          x: newPos.x,
          y: newPos.y,
          spawnTime: Date.now(),
        };
        setItems([...remaining, newItem]);
      }, 200);
    } else {
      sound.playError();
      setFeedback(t.wrongFeedback || 'Wrong item!');
      setFeedbackType('wrong');
      setStreak(0);
    }
  };

  const handleReadInstruction = () => {
    speech.speak(t.speech, lang);
  };

  const olderItemId = items.length === 2 ? [...items].sort((a, b) => a.spawnTime - b.spawnTime)[0]?.id : null;

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto space-y-4">
      {/* Header Info */}
      <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-500 text-white text-xs font-black uppercase tracking-wider">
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
            <Volume2 className="w-4 h-4 text-indigo-400" />
            <span className="hidden sm:inline">{tSection.listen}</span>
          </button>
          <button
            onClick={() => {
              startExercise();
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
              {t.streak}: <strong className="text-white text-base">{streak}</strong>
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400">
            <History className="w-3.5 h-3.5 text-amber-400" />
            <span>{t.bestStreak}: {bestStreak}</span>
          </div>
        </div>

        <button
          onClick={() => setShowHelperHint(prev => !prev)}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
            showHelperHint ? 'bg-indigo-600/60 text-indigo-200 border border-indigo-400' : 'bg-slate-800 text-slate-400'
          }`}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>{showHelperHint ? t.hintsActive : t.hintsInactive}</span>
        </button>
      </div>

      {/* Feedback banner */}
      <div
        className={`px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-between transition-colors ${
          feedbackType === 'success'
            ? 'bg-emerald-950/80 border border-emerald-500 text-emerald-300'
            : feedbackType === 'wrong'
            ? 'bg-rose-950/80 border border-rose-500 text-rose-300 animate-shake'
            : 'bg-slate-800/80 border border-slate-700 text-slate-300'
        }`}
      >
        <span>{feedback}</span>
        {streak >= 5 && <span className="text-amber-400 text-xs">{t.greatMemory}</span>}
      </div>

      {/* Interactive Arena */}
      <div
        ref={containerRef}
        className="relative flex-1 min-h-[380px] sm:min-h-[460px] bg-slate-950/70 rounded-3xl border-2 border-dashed border-indigo-500/40 overflow-hidden shadow-inner select-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(99,102,241,0.12) 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }}
      >
        {items.map(item => {
          const isOlder = item.id === olderItemId;
          return (
            <div
              key={item.id}
              onPointerDown={e => handleItemClick(item, e)}
              onClick={e => handleItemClick(item, e)}
              role="button"
              tabIndex={0}
              className="absolute p-2 rounded-2xl cursor-pointer transition-transform duration-75 hover:scale-105 active:scale-95 flex flex-col items-center z-10"
              style={{
                transform: `translate3d(${item.x}px, ${item.y}px, 0)`,
                touchAction: 'manipulation',
              }}
            >
              <TutorialShape
                type={item.type}
                size={74}
              />

              {showHelperHint && isOlder && (
                <span className="mt-1 px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider shadow-lg pointer-events-none">
                  {t.badgeOlder}
                </span>
              )}

              {showHelperHint && !isOlder && (
                <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-800/90 text-slate-400 text-xs font-semibold tracking-wider border border-slate-700 pointer-events-none">
                  {t.badgeNew}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer Navigation */}
      <div className="pt-2 flex justify-between items-center">
        <button
          onClick={onBack}
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-700 transition cursor-pointer"
        >
          {tSection.backToTutorials}
        </button>
        {streak >= 6 && (
          <span className="text-emerald-400 text-sm font-semibold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            {t.success}
          </span>
        )}
      </div>
    </div>
  );
};
