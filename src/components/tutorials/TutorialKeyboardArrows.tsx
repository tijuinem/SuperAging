import React, { useState, useEffect, useRef, useCallback } from 'react';
import { RotateCcw, Volume2, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Trophy, Sparkles } from 'lucide-react';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { Language } from '../../types';
import { tutorialsTranslations } from '../../i18n/tutorialsTranslations';

interface Props {
  lang?: Language;
  onBack: () => void;
}

interface ItemCoin {
  id: number;
  x: number;
  y: number;
  collected: boolean;
}

export const TutorialKeyboardArrows: React.FC<Props> = ({ lang = 'es', onBack }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [carPos, setCarPos] = useState<{ x: number; y: number; angle: number }>({ x: 180, y: 180, angle: 0 });
  const [pressedKeys, setPressedKeys] = useState<{
    up: boolean;
    down: boolean;
    left: boolean;
    right: boolean;
  }>({ up: false, down: false, left: false, right: false });

  const [score, setScore] = useState<number>(0);
  const [coins, setCoins] = useState<ItemCoin[]>([
    { id: 1, x: 80, y: 80, collected: false },
    { id: 2, x: 300, y: 80, collected: false },
    { id: 3, x: 320, y: 280, collected: false },
    { id: 4, x: 80, y: 280, collected: false },
    { id: 5, x: 200, y: 180, collected: false },
  ]);

  const tSection = tutorialsTranslations[lang] || tutorialsTranslations.es;
  const t = tSection.dynamics[4];

  const respawnCoins = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const width = Math.max(300, rect.width - 60);
    const height = Math.max(250, rect.height - 60);

    const newCoins: ItemCoin[] = Array.from({ length: 5 }, (_, i) => ({
      id: Date.now() + i,
      x: 30 + Math.floor(Math.random() * (width - 40)),
      y: 30 + Math.floor(Math.random() * (height - 40)),
      collected: false,
    }));
    setCoins(newCoins);
  }, []);

  // Keyboard listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      let handled = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        setPressedKeys(p => ({ ...p, up: true }));
        handled = true;
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        setPressedKeys(p => ({ ...p, down: true }));
        handled = true;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        setPressedKeys(p => ({ ...p, left: true }));
        handled = true;
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        setPressedKeys(p => ({ ...p, right: true }));
        handled = true;
      }
      if (handled) {
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        setPressedKeys(p => ({ ...p, up: false }));
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        setPressedKeys(p => ({ ...p, down: false }));
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        setPressedKeys(p => ({ ...p, left: false }));
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        setPressedKeys(p => ({ ...p, right: false }));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Movement animation loop
  useEffect(() => {
    let animId: number;

    const moveStep = () => {
      if (!containerRef.current) {
        animId = requestAnimationFrame(moveStep);
        return;
      }

      setCarPos(prev => {
        const speed = 4;
        let dx = 0;
        let dy = 0;
        let angle = prev.angle;

        if (pressedKeys.up) {
          dy -= speed;
          angle = 0;
        }
        if (pressedKeys.down) {
          dy += speed;
          angle = 180;
        }
        if (pressedKeys.left) {
          dx -= speed;
          angle = 270;
        }
        if (pressedKeys.right) {
          dx += speed;
          angle = 90;
        }

        if (pressedKeys.up && pressedKeys.right) angle = 45;
        if (pressedKeys.up && pressedKeys.left) angle = 315;
        if (pressedKeys.down && pressedKeys.right) angle = 135;
        if (pressedKeys.down && pressedKeys.left) angle = 225;

        if (dx === 0 && dy === 0) {
          return prev;
        }

        const rect = containerRef.current!.getBoundingClientRect();
        const carSize = 48;
        const newX = Math.max(10, Math.min(rect.width - carSize - 10, prev.x + dx));
        const newY = Math.max(10, Math.min(rect.height - carSize - 10, prev.y + dy));

        // Check coin pickups
        setCoins(currentCoins => {
          let updated = false;
          const next = currentCoins.map(c => {
            if (!c.collected && Math.hypot(c.x - (newX + 24), c.y - (newY + 24)) < 36) {
              updated = true;
              return { ...c, collected: true };
            }
            return c;
          });

          if (updated) {
            sound.playSuccess();
            setScore(s => s + 10);
            if (next.every(c => c.collected)) {
              setTimeout(respawnCoins, 400);
            }
          }
          return updated ? next : currentCoins;
        });

        return { x: newX, y: newY, angle };
      });

      animId = requestAnimationFrame(moveStep);
    };

    animId = requestAnimationFrame(moveStep);
    return () => cancelAnimationFrame(animId);
  }, [pressedKeys, respawnCoins]);

  const handleReadInstruction = () => {
    speech.speak(t.speech, lang);
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto space-y-4">
      {/* Header Info */}
      <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-xs font-black uppercase tracking-wider">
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
            <Volume2 className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">{tSection.listen}</span>
          </button>
          <button
            onClick={() => {
              setCarPos({ x: 180, y: 180, angle: 0 });
              setScore(0);
              respawnCoins();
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
          <Trophy className="w-4 h-4 text-amber-400" />
          <span>
            {t.counterLabel}: <strong className="text-amber-400 font-bold text-base">{score}</strong>
          </span>
        </div>
        <span className="text-slate-500 text-xs hidden sm:inline">
          {t.hint}
        </span>
      </div>

      {/* Interactive Arena */}
      <div
        ref={containerRef}
        className="relative flex-1 min-h-[300px] sm:min-h-[380px] bg-slate-950/80 rounded-3xl border-2 border-emerald-500/40 overflow-hidden shadow-inner select-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(16,185,129,0.12) 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      >
        {/* Coins */}
        {coins.map(
          coin =>
            !coin.collected && (
              <div
                key={coin.id}
                className="absolute w-8 h-8 rounded-full bg-amber-400 border-2 border-white shadow-lg shadow-amber-400/40 flex items-center justify-center text-slate-950 font-black text-xs animate-bounce"
                style={{
                  left: coin.x,
                  top: coin.y,
                }}
              >
                ★
              </div>
            )
        )}

        {/* Driving Car / Cursor Element */}
        <div
          className="absolute w-12 h-12 flex items-center justify-center transition-transform duration-75 select-none"
          style={{
            transform: `translate3d(${carPos.x}px, ${carPos.y}px, 0) rotate(${carPos.angle}deg)`,
          }}
        >
          <div className="w-10 h-12 rounded-xl bg-gradient-to-t from-red-600 via-rose-500 to-amber-400 border-2 border-white shadow-xl flex flex-col items-center justify-between p-1">
            <div className="w-6 h-2 bg-sky-200 rounded-sm border border-slate-900" />
            <span className="text-[10px] font-black text-white">▲</span>
            <div className="w-7 h-1.5 bg-slate-950 rounded-sm" />
          </div>
        </div>
      </div>

      {/* On-screen Direction Arrows (Cursor de Pantalla) */}
      <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-3 flex flex-col items-center justify-center gap-2">
        <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">
          {t.onScreenControls}
        </span>
        <div className="flex flex-col items-center gap-2">
          {/* UP Button */}
          <button
            onPointerDown={() => setPressedKeys(p => ({ ...p, up: true }))}
            onPointerUp={() => setPressedKeys(p => ({ ...p, up: false }))}
            onPointerLeave={() => setPressedKeys(p => ({ ...p, up: false }))}
            className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center font-black transition-all cursor-pointer shadow-lg active:scale-95 ${
              pressedKeys.up
                ? 'bg-emerald-400 text-slate-950 border-white shadow-emerald-400/50 scale-105'
                : 'bg-slate-700 hover:bg-slate-600 text-slate-200 border-slate-600'
            }`}
            aria-label="Up"
          >
            <ArrowUp className="w-7 h-7 stroke-[3]" />
          </button>

          {/* LEFT - DOWN - RIGHT Row */}
          <div className="flex items-center gap-4">
            <button
              onPointerDown={() => setPressedKeys(p => ({ ...p, left: true }))}
              onPointerUp={() => setPressedKeys(p => ({ ...p, left: false }))}
              onPointerLeave={() => setPressedKeys(p => ({ ...p, left: false }))}
              className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center font-black transition-all cursor-pointer shadow-lg active:scale-95 ${
                pressedKeys.left
                  ? 'bg-emerald-400 text-slate-950 border-white shadow-emerald-400/50 scale-105'
                  : 'bg-slate-700 hover:bg-slate-600 text-slate-200 border-slate-600'
              }`}
              aria-label="Left"
            >
              <ArrowLeft className="w-7 h-7 stroke-[3]" />
            </button>

            <button
              onPointerDown={() => setPressedKeys(p => ({ ...p, down: true }))}
              onPointerUp={() => setPressedKeys(p => ({ ...p, down: false }))}
              onPointerLeave={() => setPressedKeys(p => ({ ...p, down: false }))}
              className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center font-black transition-all cursor-pointer shadow-lg active:scale-95 ${
                pressedKeys.down
                  ? 'bg-emerald-400 text-slate-950 border-white shadow-emerald-400/50 scale-105'
                  : 'bg-slate-700 hover:bg-slate-600 text-slate-200 border-slate-600'
              }`}
              aria-label="Down"
            >
              <ArrowDown className="w-7 h-7 stroke-[3]" />
            </button>

            <button
              onPointerDown={() => setPressedKeys(p => ({ ...p, right: true }))}
              onPointerUp={() => setPressedKeys(p => ({ ...p, right: false }))}
              onPointerLeave={() => setPressedKeys(p => ({ ...p, right: false }))}
              className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center font-black transition-all cursor-pointer shadow-lg active:scale-95 ${
                pressedKeys.right
                  ? 'bg-emerald-400 text-slate-950 border-white shadow-emerald-400/50 scale-105'
                  : 'bg-slate-700 hover:bg-slate-600 text-slate-200 border-slate-600'
              }`}
              aria-label="Right"
            >
              <ArrowRight className="w-7 h-7 stroke-[3]" />
            </button>
          </div>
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
        {score >= 30 && (
          <span className="text-emerald-400 text-sm font-semibold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            {t.success}
          </span>
        )}
      </div>
    </div>
  );
};
