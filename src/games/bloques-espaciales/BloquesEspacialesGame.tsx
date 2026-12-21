import React, { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Play, Award, Check, X, Eye, Timer, Layers } from 'lucide-react';
import { BaseGameProps, DifficultyLevel, Language } from '../../types';
import { translations } from '../../i18n/translations';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { useGameTimeouts } from '../../hooks/useGameTimeouts';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

/**
 * Secuencia de bloques espaciales (Corsi Block-Tapping)
 * -----------------------------------------------------------------------------
 * Memoria operativa visoespacial. Un tablero con bloques distribuidos de forma
 * irregular se ilumina en un orden concreto. El jugador debe tocar los bloques
 * en esa misma secuencia (o en orden inverso). La longitud se adapta: sube al
 * acertar y baja al fallar.
 *
 * Regla del proyecto: ninguna instrucción se dibuja dentro de un lienzo; toda la
 * información vive en HTML accesible con tipografía grande.
 */

interface LevelConfig {
  start: number;
  max: number;
  reverse: boolean;
}

const LEVELS: Record<DifficultyLevel, LevelConfig> = {
  easy: { start: 2, max: 4, reverse: false },
  medium: { start: 3, max: 5, reverse: false },
  hard: { start: 3, max: 5, reverse: true },
};

const TOTAL_TRIALS = 5;
const BLOCK_MS = 650; // tiempo que cada bloque permanece iluminado
const GAP_MS = 180; // pausa entre bloques
const READY_SECONDS = 3;

/** Posiciones irregulares (porcentaje del tablero) al estilo test de Corsi. */
const BLOCK_LAYOUT: { x: number; y: number }[] = [
  { x: 14, y: 16 },
  { x: 42, y: 9 },
  { x: 72, y: 17 },
  { x: 24, y: 44 },
  { x: 54, y: 40 },
  { x: 83, y: 47 },
  { x: 16, y: 74 },
  { x: 47, y: 80 },
  { x: 78, y: 72 },
];

/** Genera una secuencia de índices de bloques sin repetir dos seguidos. */
const makeSequence = (length: number): number[] => {
  const seq: number[] = [];
  for (let i = 0; i < length; i++) {
    let idx = Math.floor(Math.random() * BLOCK_LAYOUT.length);
    while (i > 0 && idx === seq[i - 1]) {
      idx = Math.floor(Math.random() * BLOCK_LAYOUT.length);
    }
    seq.push(idx);
  }
  return seq;
};

const levelDesc = (level: DifficultyLevel, lang: Language): string => {
  const map = {
    es: {
      easy: '2 a 4 bloques · Orden directo',
      medium: '3 a 5 bloques · Orden directo',
      hard: '3 a 5 bloques · Orden inverso',
    },
    en: {
      easy: '2 to 4 blocks · Forward order',
      medium: '3 to 5 blocks · Forward order',
      hard: '3 to 5 blocks · Reverse order',
    },
    fr: {
      easy: '2 à 4 blocs · Ordre direct',
      medium: '3 à 5 blocs · Ordre direct',
      hard: '3 à 5 blocs · Ordre inverse',
    },
  } as const;
  return (map[lang] || map.es)[level];
};

const STRINGS = {
  es: {
    readyHint: 'La secuencia empezará en unos segundos.',
    listenTitle: 'Observa qué bloques se iluminan',
    recallForward: 'Repite la secuencia',
    recallReverse: 'Repite la secuencia AL REVÉS',
    recallHint: 'Toca los bloques en el mismo orden.',
    reverseNote: 'Recuerda: empieza por el último bloque iluminado.',
    correct: '¡Correcto!',
    wrong: 'Casi. Esta era la secuencia correcta:',
    presented: 'Secuencia mostrada',
    blocks: 'Bloques',
    round: 'Ronda',
    next: 'Siguiente',
    seeResults: 'Ver resultados',
    tip: 'Consejo: fíjate en la posición de cada bloque, no en el número.',
    pausedTitle: 'Partida en pausa',
    pausedDesc: 'Has salido de la aplicación. Pulsa para continuar.',
  },
  en: {
    readyHint: 'The sequence will start in a few seconds.',
    listenTitle: 'Watch which blocks light up',
    recallForward: 'Repeat the sequence',
    recallReverse: 'Repeat the sequence BACKWARDS',
    recallHint: 'Tap the blocks in the same order.',
    reverseNote: 'Remember: start with the last block that lit up.',
    correct: 'Correct!',
    wrong: 'Almost. This was the correct sequence:',
    presented: 'Shown sequence',
    blocks: 'Blocks',
    round: 'Round',
    next: 'Next',
    seeResults: 'See results',
    tip: 'Tip: focus on the position of each block, not the number.',
    pausedTitle: 'Game paused',
    pausedDesc: 'You left the app. Tap to continue.',
  },
  fr: {
    readyHint: 'La séquence commencera dans quelques secondes.',
    listenTitle: 'Observez quels blocs s’illuminent',
    recallForward: 'Répétez la séquence',
    recallReverse: 'Répétez la séquence À L’ENVERS',
    recallHint: 'Touchez les blocs dans le même ordre.',
    reverseNote: 'Rappel : commencez par le dernier bloc allumé.',
    correct: 'Correct !',
    wrong: 'Presque. Voici la bonne séquence :',
    presented: 'Séquence affichée',
    blocks: 'Blocs',
    round: 'Manche',
    next: 'Suivant',
    seeResults: 'Voir les résultats',
    tip: 'Astuce : repérez la position de chaque bloc, pas son numéro.',
    pausedTitle: 'Partie en pause',
    pausedDesc: 'Vous avez quitté l’application. Touchez pour continuer.',
  },
} as const;

type Phase = 'READY' | 'PRESENT' | 'RECALL' | 'FEEDBACK';

export const BloquesEspacialesGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  const t = translations[lang] || translations.es;
  const gameTrans = t.games['bloques-espaciales'];
  const title = gameTrans?.title || 'Secuencia de bloques espaciales';
  const L = STRINGS[lang] || STRINGS.es;
  const { setSafeTimeout, clearAllTimeouts, cancelPending } = useGameTimeouts();

  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'SUMMARY'>('SETUP');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [phase, setPhase] = useState<Phase>('READY');
  const [sequence, setSequence] = useState<number[]>([]);
  const [litIndex, setLitIndex] = useState<number | null>(null);
  const [entry, setEntry] = useState<number[]>([]);
  const [trialIndex, setTrialIndex] = useState(0);
  const [span, setSpan] = useState(LEVELS.easy.start);
  const [results, setResults] = useState<boolean[]>([]);
  const [totalScore, setTotalScore] = useState(0);
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [countdown, setCountdown] = useState(READY_SECONDS);

  const cfg = LEVELS[difficulty];
  const finalStars = (): number => {
    const ok = results.filter(Boolean).length;
    const acc = results.length > 0 ? ok / results.length : 0;
    return acc >= 0.8 ? 3 : acc >= 0.5 ? 2 : 1;
  };

  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => {
      cancelPending();
      setGameState('PAUSED');
    },
  });

  const beginTrial = useCallback(
    (length: number) => {
      clearAllTimeouts();
      const seq = makeSequence(length);
      setSequence(seq);
      setSpan(length);
      setEntry([]);
      setLitIndex(null);
      setLastCorrect(null);
      setPhase('READY');
      setCountdown(READY_SECONDS);

      for (let s = 1; s <= READY_SECONDS; s++) {
        setSafeTimeout(() => setCountdown(READY_SECONDS - s), s * 1000);
      }

      const step = BLOCK_MS + GAP_MS;
      setSafeTimeout(
        () => {
          sound.playFlip();
          setPhase('PRESENT');
          for (let i = 0; i < seq.length; i++) {
            const at = i * step;
            setSafeTimeout(() => {
              setLitIndex(seq[i]);
              sound.playTone(420 + seq[i] * 30, 'sine', 0.16);
            }, at);
            setSafeTimeout(() => setLitIndex(null), at + BLOCK_MS);
          }
          setSafeTimeout(() => {
            setLitIndex(null);
            setPhase('RECALL');
          }, seq.length * step + 150);
        },
        READY_SECONDS * 1000
      );
    },
    [clearAllTimeouts, setSafeTimeout]
  );

  const startGame = () => {
    sound.playClick();
    clearAllTimeouts();
    setResults([]);
    setTotalScore(0);
    setTrialIndex(0);
    setLastCorrect(null);
    setGameState('PLAYING');
    beginTrial(LEVELS[difficulty].start);
  };

  const checkAnswer = (entered: number[]) => {
    const expected = cfg.reverse ? [...sequence].reverse() : sequence;
    const ok = entered.length === expected.length && entered.every((v, i) => v === expected[i]);
    setLastCorrect(ok);
    setResults(prev => [...prev, ok]);
    if (ok) {
      setTotalScore(prev => prev + sequence.length * 100);
      sound.playCorrect();
    } else {
      sound.playWrong();
    }
    setPhase('FEEDBACK');
  };

  const tapBlock = (index: number) => {
    if (gameState !== 'PLAYING' || phase !== 'RECALL') return;
    if (entry.length >= sequence.length) return;
    sound.playTone(420 + index * 30, 'sine', 0.12);
    const next = [...entry, index];
    setEntry(next);
    if (next.length === sequence.length) {
      setSafeTimeout(() => checkAnswer(next), 350);
    }
  };

  const goNext = () => {
    sound.playClick();
    const nextIdx = trialIndex + 1;
    if (nextIdx >= TOTAL_TRIALS) {
      finishGame();
      return;
    }
    setTrialIndex(nextIdx);
    const delta = lastCorrect ? 1 : -1;
    const nextSpan = Math.max(cfg.start, Math.min(cfg.max, span + delta));
    beginTrial(nextSpan);
  };

  const finishGame = () => {
    clearAllTimeouts();
    sound.playVictory();
    const stars = finalStars();
    storage.recordGameCompletion('bloques-espaciales', totalScore, stars);
    setGameState('SUMMARY');
    if (onGameCompleted) onGameCompleted(totalScore, stars);
  };

  const resume = () => {
    sound.playClick();
    setGameState('PLAYING');
    beginTrial(span);
  };

  // Resalta brevemente el bloque pulsado para dar feedback visual
  useEffect(() => {
    if (entry.length === 0) return;
    const idx = entry[entry.length - 1];
    setLitIndex(idx);
    const id = setTimeout(() => setLitIndex(null), 160);
    return () => clearTimeout(id);
  }, [entry]);

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Cabecera */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4 shadow-lg">
        <button
          onClick={onBackToMenu}
          className="flex items-center gap-2 px-3 sm:px-4 py-2.5 bg-slate-700/70 hover:bg-slate-600 active:bg-slate-500 text-slate-200 text-base font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-5 h-5 text-amber-400" />
          <span className="hidden sm:inline">{t.common.backToMenu}</span>
        </button>

        <span className="order-last w-full sm:order-none sm:w-auto sm:flex-1 min-w-0 text-center text-lg sm:text-2xl font-bold tracking-tight text-amber-300 truncate px-1">
          {title}
        </span>

        <div className="hidden sm:block w-20" />
      </div>

      {/* Cuerpo */}
      <div className="flex flex-col min-h-[520px] p-4 sm:p-6 bg-slate-900/90 rounded-2xl border border-slate-800 shadow-2xl text-slate-100">
        {/* VISTA: CONFIGURACIÓN */}
        {gameState === 'SETUP' && (
          <div className="flex-1 flex flex-col justify-between py-2 space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-white">{title}</h2>
              <p className="text-slate-300 text-base sm:text-lg max-w-lg mx-auto">
                {longDescription || gameTrans?.shortDescription}
              </p>
            </div>

            <div className="max-w-md mx-auto w-full bg-slate-800/80 p-5 rounded-2xl border border-slate-700 space-y-3">
              <label className="block text-base font-bold text-amber-300 text-center">{t.common.level}</label>
              <div className="space-y-2">
                {(['easy', 'medium', 'hard'] as DifficultyLevel[]).map(level => (
                  <button
                    key={level}
                    onClick={() => {
                      sound.playClick();
                      setDifficulty(level);
                    }}
                    className={`w-full p-4 rounded-xl text-left transition-colors flex items-center justify-between gap-3 cursor-pointer border ${
                      difficulty === level
                        ? 'bg-emerald-500 text-slate-950 font-bold border-emerald-400 shadow'
                        : 'bg-slate-700/60 text-slate-200 border-slate-600 hover:bg-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-base font-bold">{t.difficulty[level]}</div>
                      <div className="text-xs opacity-90">{levelDesc(level, lang)}</div>
                    </div>
                    <span className="text-xs bg-slate-900/30 px-2 py-1 rounded shrink-0">
                      {level === 'easy'
                        ? t.common.level1Desc
                        : level === 'medium'
                          ? t.common.level2Desc
                          : t.common.level3Desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-center">
              <button
                onClick={startGame}
                className="inline-flex items-center gap-3 px-10 py-4 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold text-xl rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer"
              >
                <Play className="w-6 h-6 fill-current" />
                {t.common.startPlaying}
              </button>
            </div>
          </div>
        )}

        {/* VISTA: JUGANDO */}
        {gameState === 'PLAYING' && (
          <div className="flex-1 flex flex-col space-y-4">
            {/* Barra de estado */}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 bg-slate-800/80 px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-base">
              <div>
                {L.round} {trialIndex + 1} / {TOTAL_TRIALS}
              </div>
              <div className="flex items-center gap-3 sm:gap-4 font-semibold">
                <span className="inline-flex items-center gap-1.5 text-sky-300">
                  <Layers className="w-4 h-4" />
                  {L.blocks}: {span}
                </span>
                <span className="text-amber-300">
                  {t.common.points}: {totalScore}
                </span>
              </div>
            </div>

            {/* Aviso de fase (nunca dentro del tablero) */}
            <div className="min-h-[28px] flex items-center justify-center text-center">
              {phase === 'READY' && (
                <p className="text-slate-400 text-sm">
                  {L.readyHint} <span className="text-amber-300 font-black tabular-nums">{countdown}</span>
                </p>
              )}
              {phase === 'PRESENT' && (
                <div className="flex items-center justify-center gap-2 text-amber-300 font-black text-lg">
                  <Eye className="w-5 h-5" />
                  <span>{L.listenTitle}</span>
                </div>
              )}
              {phase === 'RECALL' && (
                <div className="space-y-1">
                  <div className="text-lg sm:text-xl font-black text-emerald-300">
                    {cfg.reverse ? L.recallReverse : L.recallForward}
                  </div>
                  <p className="text-slate-400 text-sm">{L.recallHint}</p>
                  {cfg.reverse && <p className="text-amber-400 text-sm font-semibold">{L.reverseNote}</p>}
                </div>
              )}
              {phase === 'FEEDBACK' && (
                <div className={`text-2xl sm:text-3xl font-black ${lastCorrect ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {lastCorrect ? L.correct : L.wrong}
                </div>
              )}
            </div>

            {/* Tablero de bloques */}
            <div className="mx-auto w-full max-w-md">
              <div className="relative w-full aspect-square rounded-2xl border-2 border-slate-700 bg-[#0b1220]">
                {BLOCK_LAYOUT.map((pos, idx) => {
                  const isLit = litIndex === idx;
                  const used = entry.includes(idx);
                  return (
                    <button
                      key={idx}
                      onClick={() => tapBlock(idx)}
                      disabled={phase !== 'RECALL'}
                      aria-label={`Bloque ${idx + 1}`}
                      style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-14 h-14 sm:w-16 sm:h-16 rounded-xl border-2 transition-all duration-150 cursor-pointer ${
                        isLit
                          ? 'bg-amber-300 border-amber-200 shadow-[0_0_28px_rgba(252,211,77,0.75)] scale-110'
                          : used
                            ? 'bg-emerald-600/70 border-emerald-400'
                            : 'bg-slate-700 border-slate-600 hover:bg-slate-600'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Secuencia introducida */}
            {(phase === 'RECALL' || phase === 'FEEDBACK') && (
              <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-slate-400">
                <span className="font-semibold">{L.blocks}:</span>
                {Array.from({ length: span }).map((_, i) => (
                  <span
                    key={i}
                    className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-black tabular-nums ${
                      i < entry.length ? 'bg-slate-700 text-white' : 'bg-slate-800/60 text-slate-600'
                    }`}
                  >
                    {i < entry.length ? entry[i] + 1 : '·'}
                  </span>
                ))}
              </div>
            )}

            {/* Panel de resultado */}
            {phase === 'FEEDBACK' && (
              <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="space-y-1 text-center">
                  <div className="text-xs uppercase font-bold tracking-wider text-slate-400">{L.presented}</div>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {sequence.map((b, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-300 text-xs font-black"
                      >
                        {b + 1}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-lg" aria-label={t.common.stars}>
                    {lastCorrect ? '⭐⭐⭐' : '⭐'}
                  </div>
                  <button
                    onClick={goNext}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold text-base rounded-xl shadow-lg transition-transform active:scale-95 cursor-pointer"
                  >
                    {lastCorrect ? <Check className="w-5 h-5" /> : <X className="w-5 h-5" />}
                    {trialIndex + 1 >= TOTAL_TRIALS ? L.seeResults : L.next}
                  </button>
                </div>
              </div>
            )}

            <p className="text-center text-xs text-slate-500 flex items-center justify-center gap-1.5">
              <Timer className="w-3.5 h-3.5" />
              {L.tip}
            </p>
          </div>
        )}

        {/* VISTA: PAUSA */}
        {gameState === 'PAUSED' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 py-8">
            <div className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300">
              <Play className="w-10 h-10 fill-current" />
            </div>
            <div className="space-y-1">
              <h2 className="text-3xl font-extrabold text-white">{L.pausedTitle}</h2>
              <p className="text-slate-300 text-base">{L.pausedDesc}</p>
            </div>
            <button
              onClick={resume}
              className="px-10 py-4 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold text-xl rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer"
            >
              {t.common.startPlaying}
            </button>
          </div>
        )}

        {/* VISTA: RESUMEN */}
        {gameState === 'SUMMARY' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 py-8">
            <div className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300">
              <Award className="w-12 h-12" />
            </div>

            <div className="space-y-1">
              <h2 className="text-3xl font-extrabold text-white">{t.common.completedTitle}</h2>
              <p className="text-slate-300 text-base">{t.common.completedDesc}</p>
            </div>

            <div className="grid grid-cols-2 gap-4 w-full max-w-xs bg-slate-800/80 p-5 rounded-2xl border border-slate-700">
              <div>
                <div className="text-slate-400 text-xs">{t.common.points}</div>
                <div className="text-2xl font-bold text-emerald-400">{totalScore}</div>
              </div>
              <div>
                <div className="text-slate-400 text-xs">{t.common.stars}</div>
                <div className="text-xl font-bold text-amber-400">
                  {finalStars() >= 3 ? '⭐⭐⭐' : finalStars() === 2 ? '⭐⭐' : '⭐'}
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
        )}
      </div>
    </div>
  );
};
