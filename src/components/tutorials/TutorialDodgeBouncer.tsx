import React, { useState, useEffect, useRef, useCallback } from 'react';
import { RotateCcw, Volume2, ShieldAlert, Sparkles, Flame, Play } from 'lucide-react';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { Language } from '../../types';
import { tutorialsTranslations } from '../../i18n/tutorialsTranslations';

interface Props {
  lang?: Language;
  onBack: () => void;
}

export const TutorialDodgeBouncer: React.FC<Props> = ({ lang = 'es', onBack }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [level, setLevel] = useState<number>(1);
  const [survivalTime, setSurvivalTime] = useState<number>(0);
  const [bestTime, setBestTime] = useState<number>(0);

  const tSection = tutorialsTranslations[lang] || tutorialsTranslations.es;
  const t = tSection.dynamics[8];

  // Player position (Blue square ~50px)
  const [playerPos, setPlayerPos] = useState<{ x: number; y: number }>({ x: 50, y: 150 });
  const isDraggingRef = useRef<boolean>(false);

  // Bouncer figure physics
  const bouncerRef = useRef<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
  }>({
    x: 250,
    y: 150,
    vx: 3,
    vy: 2.5,
    size: 46,
  });

  const [bouncerPos, setBouncerPos] = useState<{ x: number; y: number }>({ x: 250, y: 150 });

  const getLevelSpeed = useCallback((lvl: number) => {
    switch (lvl) {
      case 1:
        return 2.8;
      case 2:
        return 4.5;
      case 3:
        return 6.8;
      case 4:
      default:
        return 10.2;
    }
  }, []);

  const getLevelLabel = (lvl: number) => {
    if (lvl === 1) return t.level1 || 'Level 1: Gentle';
    if (lvl === 2) return t.level2 || 'Level 2: Dynamic';
    if (lvl === 3) return t.level3 || 'Level 3: Fast';
    return t.level4 || 'Level 4: DEVILISH SPEED! 🔥';
  };

  const startGame = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();

    setPlayerPos({ x: 40, y: Math.max(20, rect.height / 2 - 25) });

    const baseSpeed = getLevelSpeed(1);
    const angle = Math.random() * Math.PI * 2;
    bouncerRef.current = {
      x: rect.width - 80,
      y: Math.max(20, rect.height / 2 - 23),
      vx: Math.cos(angle) * baseSpeed || 3,
      vy: Math.sin(angle) * baseSpeed || 2.5,
      size: 46,
    };
    setBouncerPos({ x: bouncerRef.current.x, y: bouncerRef.current.y });

    setLevel(1);
    setSurvivalTime(0);
    setGameOver(false);
    setIsPlaying(true);
    sound.playClick();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPlaying || gameOver) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || !containerRef.current || !isPlaying || gameOver) return;
    const rect = containerRef.current.getBoundingClientRect();
    const size = 50;

    const newX = Math.max(8, Math.min(rect.width - size - 8, e.clientX - rect.left - size / 2));
    const newY = Math.max(8, Math.min(rect.height - size - 8, e.clientY - rect.top - size / 2));
    setPlayerPos({ x: newX, y: newY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    isDraggingRef.current = false;
  };

  useEffect(() => {
    if (!isPlaying || gameOver) return;

    let animId: number;
    let lastTime = performance.now();

    const loop = (currentTime: number) => {
      const deltaSec = (currentTime - lastTime) / 1000;
      lastTime = currentTime;

      setSurvivalTime(prev => {
        const nextTime = prev + deltaSec;
        if (nextTime > bestTime) setBestTime(nextTime);

        const newLevel = Math.min(4, 1 + Math.floor(nextTime / 6));
        if (newLevel !== level) {
          setLevel(newLevel);
          sound.playSuccess();

          const targetSpeed = getLevelSpeed(newLevel);
          const currentSpeed = Math.hypot(bouncerRef.current.vx, bouncerRef.current.vy) || 1;
          const factor = targetSpeed / currentSpeed;
          bouncerRef.current.vx *= factor;
          bouncerRef.current.vy *= factor;
        }

        return nextTime;
      });

      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const b = bouncerRef.current;
        const bouncerSize = b.size;

        let nextX = b.x + b.vx;
        let nextY = b.y + b.vy;

        if (nextX <= 10) {
          nextX = 10;
          b.vx = Math.abs(b.vx);
        } else if (nextX >= rect.width - bouncerSize - 10) {
          nextX = rect.width - bouncerSize - 10;
          b.vx = -Math.abs(b.vx);
        }

        if (nextY <= 10) {
          nextY = 10;
          b.vy = Math.abs(b.vy);
        } else if (nextY >= rect.height - bouncerSize - 10) {
          nextY = rect.height - bouncerSize - 10;
          b.vy = -Math.abs(b.vy);
        }

        b.x = nextX;
        b.y = nextY;
        setBouncerPos({ x: nextX, y: nextY });

        const playerCenterX = playerPos.x + 25;
        const playerCenterY = playerPos.y + 25;
        const bouncerCenterX = nextX + 23;
        const bouncerCenterY = nextY + 23;

        const distance = Math.hypot(playerCenterX - bouncerCenterX, playerCenterY - bouncerCenterY);
        const collisionThreshold = 42;

        if (distance < collisionThreshold) {
          sound.playWrong();
          setGameOver(true);
          setIsPlaying(false);
          isDraggingRef.current = false;
          return;
        }
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, gameOver, level, getLevelSpeed, playerPos, bestTime]);

  const handleReadInstruction = () => {
    speech.speak(t.speech, lang);
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto space-y-4">
      {/* Header Info */}
      <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-blue-500 text-white text-xs font-black uppercase tracking-wider">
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
            <Volume2 className="w-4 h-4 text-blue-400" />
            <span className="hidden sm:inline">{tSection.listen}</span>
          </button>
          {isPlaying && (
            <button
              onClick={startGame}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-xl text-slate-200 text-sm font-semibold transition cursor-pointer"
              title={tSection.restart}
            >
              <RotateCcw className="w-4 h-4 text-slate-300" />
              <span>{tSection.restart}</span>
            </button>
          )}
        </div>
      </div>

      {/* Stats bar */}
      <div className="flex items-center justify-between px-2 text-sm text-slate-400">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <Flame className={`w-4 h-4 ${level >= 4 ? 'text-rose-500 animate-pulse' : 'text-amber-400'}`} />
            <span className="font-bold text-white">{getLevelLabel(level)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span>{t.time}</span>
            <strong className="text-amber-400 font-bold text-base">{survivalTime.toFixed(1)}s</strong>
          </div>
        </div>
        <span className="text-xs text-slate-400">
          {t.record} <strong className="text-emerald-400">{bestTime.toFixed(1)}s</strong>
        </span>
      </div>

      {/* Interactive Arena */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative flex-1 min-h-[380px] sm:min-h-[460px] bg-slate-950/80 rounded-3xl border-2 overflow-hidden shadow-inner select-none touch-none transition-colors ${
          level >= 4 ? 'border-rose-500/70 shadow-rose-950/50' : 'border-blue-500/40'
        }`}
        style={{
          backgroundImage:
            level >= 4
              ? 'radial-gradient(circle at 1px 1px, rgba(244,63,94,0.15) 1px, transparent 0)'
              : 'radial-gradient(circle at 1px 1px, rgba(59,130,246,0.12) 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      >
        {/* Pre-start overlay */}
        {!isPlaying && !gameOver && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm z-30 p-6 text-center">
            <div className="w-16 h-16 rounded-3xl bg-blue-500/20 border-2 border-blue-400 flex items-center justify-center text-3xl mb-3 shadow-lg shadow-blue-500/20">
              🛡️
            </div>
            <h3 className="text-2xl font-black text-white mb-2">{t.readyTitle}</h3>
            <p className="text-slate-300 text-sm max-w-md mb-6 leading-relaxed">
              {t.readyDesc}
            </p>
            <button
              onClick={startGame}
              className="flex items-center gap-2 px-8 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-500 hover:from-blue-500 hover:to-indigo-400 text-white font-extrabold text-lg rounded-2xl shadow-xl shadow-blue-600/40 cursor-pointer transform hover:scale-105 active:scale-95 transition"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{t.startNow}</span>
            </button>
          </div>
        )}

        {/* Game Over overlay */}
        {gameOver && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 backdrop-blur-md z-30 p-6 text-center animate-fade-in">
            <div className="w-16 h-16 rounded-full bg-rose-500/20 border-2 border-rose-500 flex items-center justify-center text-3xl mb-3 animate-bounce">
              💥
            </div>
            <h3 className="text-2xl sm:text-3xl font-black text-white mb-1">{t.contact}</h3>
            <p className="text-slate-300 text-sm sm:text-base mb-2">
              {t.survivedPrefix} <strong className="text-amber-400 font-bold">{survivalTime.toFixed(1)}</strong>{' '}
              {t.survivedMid} <span className="text-white font-semibold">{getLevelLabel(level)}</span>.
            </p>

            <button
              onClick={startGame}
              className="mt-4 flex items-center gap-2 px-7 py-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-base rounded-2xl shadow-xl shadow-amber-500/30 cursor-pointer transform hover:scale-105 active:scale-95 transition"
            >
              <RotateCcw className="w-5 h-5" />
              <span>{t.tryAgain}</span>
            </button>
          </div>
        )}

        {/* Player: Blue Square */}
        <div
          className="absolute w-[50px] h-[50px] rounded-xl bg-gradient-to-tr from-blue-600 to-sky-400 border-2 border-white shadow-xl shadow-blue-500/40 flex flex-col items-center justify-center text-white cursor-grab active:cursor-grabbing select-none transition-shadow z-20"
          style={{
            transform: `translate3d(${playerPos.x}px, ${playerPos.y}px, 0)`,
          }}
        >
          <span className="text-[10px] font-black uppercase tracking-wider">{t.playerTag}</span>
        </div>

        {/* Bouncer: Blue Bouncing Figure with glow trails */}
        <div
          className={`absolute w-[46px] h-[46px] rounded-2xl bg-gradient-to-br from-indigo-500 via-blue-500 to-cyan-400 border-2 border-white shadow-2xl flex items-center justify-center text-white select-none pointer-events-none transition-transform duration-75 z-10 ${
            level >= 4 ? 'ring-4 ring-rose-500/80 shadow-rose-500/80 animate-pulse' : 'shadow-blue-500/50'
          }`}
          style={{
            transform: `translate3d(${bouncerPos.x}px, ${bouncerPos.y}px, 0) rotate(${survivalTime * 180}deg)`,
          }}
        >
          <ShieldAlert className="w-6 h-6 text-white stroke-[2.5]" />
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
        {level >= 3 && (
          <span className="text-amber-400 text-sm font-semibold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            {t.success}
          </span>
        )}
      </div>
    </div>
  );
};
