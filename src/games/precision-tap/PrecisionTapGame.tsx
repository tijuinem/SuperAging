import React, { useState } from 'react';
import { RotateCcw, Award, ArrowLeft, Target, Play } from 'lucide-react';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { Language, DifficultyLevel } from '../../types';
import { translations } from '../../i18n/translations';
import { useGameTimeouts } from '../../hooks/useGameTimeouts';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

interface PrecisionTapGameProps {
  lang?: Language;
  longDescription?: string;
  onBackToMenu: () => void;
  onGameCompleted?: (score: number, stars: number) => void;
}

interface TargetItem {
  id: number;
  stepNumber: number; // 1 or 2
  x: number;
  y: number;
  size: number;
  hit: boolean;
}

export const PrecisionTapGame: React.FC<PrecisionTapGameProps> = ({
  lang = 'es',
  longDescription,
  onBackToMenu,
  onGameCompleted,
}) => {
  const t = translations[lang] || translations.es;
  const { setSafeTimeout, clearAllTimeouts, cancelPending } = useGameTimeouts();

  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'SUMMARY'>('SETUP');
  // 3 Calibrated difficulty levels:
  // easy -> 1 large golden disc, generous 3.5s window
  // medium -> 1 medium disc, 2.2s window
  // hard -> 2 numbered discs (must tap '1' then '2' in sequence!), 3.2s total window
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [round, setRound] = useState<number>(1);
  const totalRounds = 10;
  const [hits, setHits] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [activeTargets, setActiveTargets] = useState<TargetItem[]>([]);
  const [nextExpectedStep, setNextExpectedStep] = useState<number>(1);

  const durationMs = difficulty === 'easy' ? 3500 : difficulty === 'medium' ? 2200 : 3200;

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => {
      cancelPending();
      setActiveTargets([]);
      setGameState('PAUSED');
    },
  });

  const spawnRound = (roundNum: number) => {
    if (roundNum > totalRounds) {
      finishGame();
      return;
    }

    setNextExpectedStep(1);

    if (difficulty === 'hard') {
      // Spawn two numbered targets in distinct locations
      const x1 = Math.floor(Math.random() * 35) + 15;
      const y1 = Math.floor(Math.random() * 55) + 20;
      const x2 = Math.floor(Math.random() * 35) + 52;
      const y2 = Math.floor(Math.random() * 55) + 20;

      const t1: TargetItem = { id: 1, stepNumber: 1, x: x1, y: y1, size: 76, hit: false };
      const t2: TargetItem = { id: 2, stepNumber: 2, x: x2, y: y2, size: 76, hit: false };
      setActiveTargets([t1, t2]);
    } else {
      // Single target
      const size = difficulty === 'easy' ? 90 : 76;
      const x = Math.floor(Math.random() * 70) + 15;
      const y = Math.floor(Math.random() * 60) + 20;
      const t1: TargetItem = { id: 1, stepNumber: 1, x, y, size, hit: false };
      setActiveTargets([t1]);
    }

    clearAllTimeouts();
    setSafeTimeout(() => {
      sound.playTone(200, 'sine', 0.1);
      setActiveTargets([]);
      setRound(prev => {
        const next = prev + 1;
        setSafeTimeout(() => spawnRound(next), 400);
        return next;
      });
    }, durationMs);
  };

  const handleTargetClick = (target: TargetItem) => {
    if (target.hit) return;

    if (target.stepNumber === nextExpectedStep) {
      sound.playCorrect();
      const updated = activeTargets.map(tItem =>
        tItem.id === target.id ? { ...tItem, hit: true } : tItem
      );
      setActiveTargets(updated);

      if (difficulty === 'hard' && nextExpectedStep === 1) {
        // Need to hit 2nd target
        setNextExpectedStep(2);
      } else {
        // All targets in this round hit!
        clearAllTimeouts();
        setHits(prev => prev + 1);
        setScore(prev => prev + (difficulty === 'easy' ? 100 : difficulty === 'medium' ? 150 : 250));

        setSafeTimeout(() => {
          setActiveTargets([]);
          setRound(prev => {
            const next = prev + 1;
            setSafeTimeout(() => spawnRound(next), 350);
            return next;
          });
        }, 200);
      }
    } else {
      // Wrong sequence
      sound.playError();
    }
  };

  const startGame = () => {
    sound.playClick();
    clearAllTimeouts();
    setHits(0);
    setScore(0);
    setRound(1);
    setGameState('PLAYING');
    setSafeTimeout(() => spawnRound(1), 500);
  };

  const finishGame = () => {
    clearAllTimeouts();
    sound.playVictory();
    setGameState('SUMMARY');
    const stars = hits >= 8 ? 3 : hits >= 5 ? 2 : 1;
    storage.recordGameCompletion('precision-tap', score, stars);
    if (onGameCompleted) {
      onGameCompleted(score, stars);
    }
  };

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Top Header Bar */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-4">
          <button
            onClick={onBackToMenu}
            className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-xl transition-colors font-bold cursor-pointer border border-slate-600 shadow-sm"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline">{t.common.backToMenu}</span>
          </button>
          <div className="h-8 w-px bg-slate-700 mx-1 hidden sm:block"></div>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500/20 rounded-lg">
              <Target className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-white leading-none">
                {t.games['precision-tap'].title}
              </h1>
              <p className="text-xs font-bold text-amber-400/80 uppercase tracking-wider mt-1">
                {lang === 'es' ? 'Precisión Visual' : lang === 'fr' ? 'Précision Visuelle' : 'Visual Precision'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Espacio para futuros botones de control */}
        </div>
      </div>

      {/* VIEW: SETUP */}
      {gameState === 'SETUP' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <div className="w-20 h-20 bg-amber-500/20 rounded-3xl flex items-center justify-center mx-auto mb-6 border-2 border-amber-500/30 shadow-lg shadow-amber-500/10">
              <Target className="w-10 h-10 text-amber-400" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
              {t.games['precision-tap'].title}
            </h2>
            <p className="text-slate-300 text-lg sm:text-xl leading-relaxed max-w-2xl mx-auto font-medium">
              {longDescription || t.games['precision-tap'].shortDescription}
            </p>
          </div>

          {/* 3 Calibrated Difficulty Levels */}
          <div className="max-w-md mx-auto w-full bg-slate-800/80 p-6 rounded-3xl border border-slate-700/50 space-y-4 shadow-inner">
            <label className="block text-base font-black text-amber-400 text-center uppercase tracking-wider">
              {t.common.level}
            </label>
            <div className="space-y-3">
              <button
                onClick={() => setDifficulty('easy')}
                className={`w-full p-4 rounded-xl text-left transition-colors flex items-center justify-between cursor-pointer border ${
                  difficulty === 'easy'
                    ? 'bg-emerald-500 text-slate-950 font-bold border-emerald-400 shadow'
                    : 'bg-slate-700/60 text-slate-200 border-slate-600 hover:bg-slate-700'
                }`}
              >
                <div>
                  <div className="text-base font-bold">{t.difficulty.easy}</div>
                  <div className="text-xs opacity-90">
                    {lang === 'es' ? '1 disco grande · 3.5 segundos' : lang === 'fr' ? '1 grand disque · 3.5 s' : '1 large disc · 3.5 seconds'}
                  </div>
                </div>
                <span className="text-xs bg-slate-900/30 px-2 py-1 rounded">{t.common.level1Desc}</span>
              </button>

              <button
                onClick={() => setDifficulty('medium')}
                className={`w-full p-4 rounded-xl text-left transition-colors flex items-center justify-between cursor-pointer border ${
                  difficulty === 'medium'
                    ? 'bg-emerald-500 text-slate-950 font-bold border-emerald-400 shadow'
                    : 'bg-slate-700/60 text-slate-200 border-slate-600 hover:bg-slate-700'
                }`}
              >
                <div>
                  <div className="text-base font-bold">{t.difficulty.medium}</div>
                  <div className="text-xs opacity-90">
                    {lang === 'es' ? '1 disco mediano · 2.2 segundos' : lang === 'fr' ? '1 disque moyen · 2.2 s' : '1 medium disc · 2.2 seconds'}
                  </div>
                </div>
                <span className="text-xs bg-slate-900/30 px-2 py-1 rounded">{t.common.level2Desc}</span>
              </button>

              <button
                onClick={() => setDifficulty('hard')}
                className={`w-full p-4 rounded-xl text-left transition-colors flex items-center justify-between cursor-pointer border ${
                  difficulty === 'hard'
                    ? 'bg-emerald-500 text-slate-950 font-bold border-emerald-400 shadow'
                    : 'bg-slate-700/60 text-slate-200 border-slate-600 hover:bg-slate-700'
                }`}
              >
                <div>
                  <div className="text-base font-bold">{t.difficulty.hard}</div>
                  <div className="text-xs opacity-90">
                    {lang === 'es' ? '2 discos en orden: toca el 1 y luego el 2' : lang === 'fr' ? '2 disques en ordre : touchez 1 puis 2' : '2 sequential discs: tap 1 then 2'}
                  </div>
                </div>
                <span className="text-xs bg-slate-900/30 px-2 py-1 rounded">{t.common.level3Desc}</span>
              </button>
            </div>
          </div>

          <div className="pt-4 flex justify-center">
            <button
              onClick={startGame}
              className="px-10 py-4 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold text-xl rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer"
            >
              {t.common.startPlaying}
            </button>
          </div>
        </div>
      )}

      {/* VIEW: PLAYING */}
      {gameState === 'PLAYING' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-8 shadow-xl">
          <div className="flex flex-col justify-between space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 bg-slate-800/80 px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-base">
            <div>
              {round} / {totalRounds}
            </div>
            <div className="text-sm font-semibold text-amber-300">
              {difficulty === 'hard' && (
                <span>{lang === 'es' ? `Toca el: ${nextExpectedStep}` : lang === 'fr' ? `Touchez : ${nextExpectedStep}` : `Tap: ${nextExpectedStep}`}</span>
              )}
            </div>
            <div className="flex items-center gap-4 font-semibold">
              <span className="text-emerald-400">{t.common.hits}: {hits}</span>
              <span className="text-amber-300">{t.common.points}: {score}</span>
            </div>
          </div>

          {/* Arena */}
          <div className="relative w-full h-80 sm:h-96 bg-slate-950/70 border-2 border-slate-800 rounded-3xl overflow-hidden shadow-inner">
            {activeTargets.map(target => (
              <button
                key={target.id}
                onClick={() => handleTargetClick(target)}
                disabled={target.hit}
                style={{
                  top: `${target.y}%`,
                  left: `${target.x}%`,
                  width: `${target.size}px`,
                  height: `${target.size}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute rounded-full border-4 shadow-2xl flex items-center justify-center cursor-pointer transition-all active:scale-90 font-black text-2xl select-none ${
                  target.hit
                    ? 'bg-emerald-500 border-white text-slate-950 scale-90 opacity-40'
                    : 'bg-gradient-to-tr from-amber-500 to-amber-300 border-white ring-4 ring-amber-400/50 text-slate-950'
                }`}
              >
                {difficulty === 'hard' ? target.stepNumber : ''}
              </button>
            ))}
          </div>
        </div>
        </div>
      )}

      {/* VIEW: PAUSED */}
      {gameState === 'PAUSED' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-8 sm:p-12 shadow-xl">
          <div className="flex flex-col items-center justify-center text-center space-y-8">
          <div className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300">
            <Play className="w-10 h-10 fill-current" />
          </div>

          <div className="space-y-1">
            <h2 className="text-3xl font-extrabold text-white">Partida en pausa</h2>
            <p className="text-slate-300 text-base">Has salido de la aplicación. Pulsa para continuar en la ronda {round} de {totalRounds}.</p>
          </div>

          <button
            onClick={() => {
              sound.playClick();
              setGameState('PLAYING');
              setSafeTimeout(() => spawnRound(round), 500);
            }}
            className="px-10 py-4 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold text-xl rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer"
          >
            {t.common.startPlaying}
          </button>
        </div>
        </div>
      )}

      {/* VIEW: SUMMARY */}
      {gameState === 'SUMMARY' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-8 sm:p-12 shadow-xl">
          <div className="flex flex-col items-center justify-center text-center space-y-8">
          <div className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300">
            <Award className="w-12 h-12" />
          </div>

          <div className="space-y-1">
            <h2 className="text-3xl font-extrabold text-white">{t.common.completedTitle}</h2>
            <p className="text-slate-300 text-base">{t.common.completedDesc}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 w-full max-w-xs bg-slate-800/80 p-5 rounded-2xl border border-slate-700">
            <div>
              <div className="text-slate-400 text-xs">{t.common.hits}</div>
              <div className="text-2xl font-bold text-emerald-400">{hits} / {totalRounds}</div>
            </div>
            <div>
              <div className="text-slate-400 text-xs">{t.common.stars}</div>
              <div className="text-xl font-bold text-amber-400">
                {hits >= 8 ? '⭐⭐⭐' : hits >= 5 ? '⭐⭐' : '⭐'}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 pt-2">
            <button
              onClick={startGame}
              className="px-8 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-lg rounded-xl shadow cursor-pointer"
            >
              {t.common.playAgain}
            </button>
            <button
              onClick={onBackToMenu}
              className="px-8 py-3.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-lg rounded-xl cursor-pointer border border-slate-700"
            >
              {t.common.backToLibrary}
            </button>
          </div>
        </div>
        </div>
      )}
    </div>
  );
};
