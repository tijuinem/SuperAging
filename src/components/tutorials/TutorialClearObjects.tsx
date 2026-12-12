import React, { useState, useEffect, useRef, useCallback } from 'react';
import { RotateCcw, Volume2, Sparkles, CheckCircle2, Layers } from 'lucide-react';
import { TutorialShape, ShapeType } from './TutorialShape';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { Language } from '../../types';
import { tutorialsTranslations } from '../../i18n/tutorialsTranslations';

interface Props {
  lang?: Language;
  onBack: () => void;
}

interface BoardObject {
  id: number;
  type: ShapeType;
  x: number;
  y: number;
}

const SHAPES_POOL: ShapeType[] = ['circle', 'square', 'triangle', 'hexagon'];

export const TutorialClearObjects: React.FC<Props> = ({ lang = 'es', onBack }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [objects, setObjects] = useState<BoardObject[]>([]);
  const [clearedTotal, setClearedTotal] = useState<number>(0);
  const [boardCount, setBoardCount] = useState<number>(1);
  const [objectBatchSize, setObjectBatchSize] = useState<number>(6);
  const [bursts, setBursts] = useState<{ x: number; y: number; id: number }[]>([]);
  const lastRemovalRef = useRef<Record<number, number>>({});

  const tSection = tutorialsTranslations[lang] || tutorialsTranslations.es;
  const t = tSection.dynamics[6];

  const spawnBatch = useCallback((count = objectBatchSize) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const size = 70;
    const maxX = Math.max(30, rect.width - size - 30);
    const maxY = Math.max(30, rect.height - size - 30);

    const newObjs: BoardObject[] = [];
    for (let i = 0; i < count; i++) {
      const type = SHAPES_POOL[Math.floor(Math.random() * SHAPES_POOL.length)];
      newObjs.push({
        id: Date.now() + i + Math.random(),
        type,
        x: Math.floor(25 + Math.random() * (maxX - 25)),
        y: Math.floor(25 + Math.random() * (maxY - 25)),
      });
    }
    setObjects(newObjs);
  }, [objectBatchSize]);

  useEffect(() => {
    const timer = setTimeout(() => spawnBatch(objectBatchSize), 100);
    return () => clearTimeout(timer);
  }, [objectBatchSize, spawnBatch]);

  const handleRemoveObject = (id: number, x: number, y: number, e: React.SyntheticEvent) => {
    e.stopPropagation();
    const now = Date.now();
    if (lastRemovalRef.current[id] && now - lastRemovalRef.current[id] < 300) return;
    lastRemovalRef.current[id] = now;

    setBursts(prev => [...prev.slice(-4), { x: x + 35, y: y + 35, id: now }]);

    setObjects(prev => {
      const remaining = prev.filter(obj => obj.id !== id);
      sound.playSuccess();
      setClearedTotal(c => c + 1);

      if (remaining.length === 0) {
        setBoardCount(b => b + 1);
        setTimeout(() => {
          spawnBatch(objectBatchSize);
        }, 600);
      }
      return remaining;
    });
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
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-xs font-black uppercase tracking-wider">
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
              setClearedTotal(0);
              setBoardCount(1);
              spawnBatch(objectBatchSize);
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
              {t.remaining}: <strong className="text-white text-base">{objects.length}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <span>{t.totalCleared}: {clearedTotal}</span>
          </div>
        </div>

        {/* Batch size selector */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400">{t.quantity}</span>
          {[4, 6, 8].map(n => (
            <button
              key={n}
              onClick={() => {
                setObjectBatchSize(n);
                spawnBatch(n);
                sound.playClick();
              }}
              className={`px-2 py-1 rounded-lg font-bold cursor-pointer transition ${
                objectBatchSize === n ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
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
        {/* Particle Bursts on Deletion */}
        {bursts.map(b => (
          <div
            key={b.id}
            className="absolute pointer-events-none text-2xl font-black animate-ping z-20"
            style={{
              left: b.x - 16,
              top: b.y - 16,
            }}
          >
            ✨
          </div>
        ))}

        {/* Cleared celebration banner */}
        {objects.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-slate-950/85 backdrop-blur-sm z-30 animate-fade-in">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-3xl mb-3 animate-bounce">
              🎉
            </div>
            <h3 className="text-2xl font-black text-white mb-1">{t.boardCleared}</h3>
            <p className="text-slate-300 text-sm mb-4">{t.boardClearedDesc}</p>
            <button
              onClick={() => spawnBatch(objectBatchSize)}
              className="px-6 py-3 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black rounded-xl cursor-pointer shadow-lg active:scale-95 transition"
            >
              {t.nextRound} ({boardCount + 1})
            </button>
          </div>
        )}

        {/* Scattered Objects */}
        {objects.map(obj => (
          <div
            key={obj.id}
            onPointerDown={e => handleRemoveObject(obj.id, obj.x, obj.y, e)}
            onClick={e => handleRemoveObject(obj.id, obj.x, obj.y, e)}
            role="button"
            tabIndex={0}
            className="absolute p-2 rounded-2xl cursor-pointer transition-transform duration-75 hover:scale-105 active:scale-95 z-10"
            style={{
              transform: `translate3d(${obj.x}px, ${obj.y}px, 0)`,
              touchAction: 'manipulation',
            }}
          >
            <TutorialShape
              type={obj.type}
              size={68}
            />
          </div>
        ))}
      </div>

      {/* Footer Navigation */}
      <div className="pt-2 flex justify-between items-center">
        <button
          onClick={onBack}
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-700 transition cursor-pointer"
        >
          {tSection.backToTutorials}
        </button>
        {clearedTotal >= 10 && (
          <span className="text-emerald-400 text-sm font-semibold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            {t.success}
          </span>
        )}
      </div>
    </div>
  );
};
