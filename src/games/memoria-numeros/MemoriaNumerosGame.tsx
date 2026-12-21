import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Play, Award, Check, X, Eye, Timer, Hash, Undo2, Trash2 } from 'lucide-react';
import { BaseGameProps, DifficultyLevel, Language } from '../../types';
import { translations } from '../../i18n/translations';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { useGameTimeouts } from '../../hooks/useGameTimeouts';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

/**
 * Memoria de números (Digit Span)
 * -----------------------------------------------------------------------------
 * Memoria fonológica de trabajo. Se muestra (y opcionalmente se locuta) una
 * secuencia de cifras, una a una. Al terminar, el jugador debe repetirla con el
 * teclado en pantalla, ya sea en el MISMO orden (directo) o al REVÉS (inverso).
 * La longitud de la serie se adapta: sube al acertar y baja al fallar.
 *
 * Regla del proyecto: ninguna instrucción/aviso se dibuja dentro de un lienzo.
 * Aquí toda la información vive en HTML accesible con tipografía grande.
 */

interface LevelConfig {
  /** Longitud inicial de la serie. */
  start: number;
  /** Longitud máxima alcanzable. */
  max: number;
  /** true = repetir en orden inverso (del último al primero). */
  reverse: boolean;
}

const LEVELS: Record<DifficultyLevel, LevelConfig> = {
  easy: { start: 3, max: 4, reverse: false },
  medium: { start: 4, max: 6, reverse: false },
  hard: { start: 3, max: 5, reverse: true },
};

const TOTAL_TRIALS = 5;
const DIGIT_MS = 1000; // tiempo visible/audible de cada cifra
const READY_SECONDS = 3;

/** Genera una serie de cifras evitando dos iguales consecutivas (más legible). */
const makeSequence = (length: number): number[] => {
  const seq: number[] = [];
  for (let i = 0; i < length; i++) {
    let digit = Math.floor(Math.random() * 10);
    while (i > 0 && digit === seq[i - 1]) {
      digit = Math.floor(Math.random() * 10);
    }
    seq.push(digit);
  }
  return seq;
};

const levelDesc = (level: DifficultyLevel, lang: Language): string => {
  const map = {
    es: {
      easy: '3 a 4 cifras · Orden directo',
      medium: '4 a 6 cifras · Orden directo',
      hard: '3 a 5 cifras · Orden inverso',
    },
    en: {
      easy: '3 to 4 digits · Forward order',
      medium: '4 to 6 digits · Forward order',
      hard: '3 to 5 digits · Reverse order',
    },
    fr: {
      easy: '3 à 4 chiffres · Ordre direct',
      medium: '4 à 6 chiffres · Ordre direct',
      hard: '3 à 5 chiffres · Ordre inverse',
    },
  } as const;
  return (map[lang] || map.es)[level];
};

const STRINGS = {
  es: {
    readyTitle: 'Prepárate',
    readyHint: 'La serie empezará en unos segundos.',
    listenTitle: 'Observa y escucha',
    listenHint: 'Memoriza las cifras en el orden en que aparecen.',
    recallForward: 'Repite la serie',
    recallReverse: 'Repite la serie AL REVÉS',
    recallHint: 'Toca los números en el teclado.',
    reverseNote: 'Recuerda: empieza por la última cifra.',
    correct: '¡Correcto!',
    wrong: 'Casi. Esta era la respuesta correcta:',
    presented: 'Serie mostrada',
    yourAnswer: 'Tu respuesta',
    correctAnswer: 'Respuesta correcta',
    delete: 'Borrar',
    deleteAll: 'Limpiar',
    digits: 'Cifras',
    round: 'Ronda',
    next: 'Siguiente',
    seeResults: 'Ver resultados',
    tip: 'Consejo: activa la narración por voz en Accesibilidad para escuchar los números.',
    pausedTitle: 'Partida en pausa',
    pausedDesc: 'Has salido de la aplicación. Pulsa para continuar.',
  },
  en: {
    readyTitle: 'Get ready',
    readyHint: 'The sequence will start in a few seconds.',
    listenTitle: 'Watch and listen',
    listenHint: 'Memorise the digits in the order they appear.',
    recallForward: 'Repeat the sequence',
    recallReverse: 'Repeat the sequence BACKWARDS',
    recallHint: 'Tap the numbers on the keypad.',
    reverseNote: 'Remember: start with the last digit.',
    correct: 'Correct!',
    wrong: 'Almost. The correct answer was:',
    presented: 'Shown sequence',
    yourAnswer: 'Your answer',
    correctAnswer: 'Correct answer',
    delete: 'Delete',
    deleteAll: 'Clear',
    digits: 'Digits',
    round: 'Round',
    next: 'Next',
    seeResults: 'See results',
    tip: 'Tip: enable voice narration in Accessibility to hear the numbers.',
    pausedTitle: 'Game paused',
    pausedDesc: 'You left the app. Tap to continue.',
  },
  fr: {
    readyTitle: 'Préparez-vous',
    readyHint: 'La série commencera dans quelques secondes.',
    listenTitle: 'Regardez et écoutez',
    listenHint: 'Mémorisez les chiffres dans l’ordre d’apparition.',
    recallForward: 'Répétez la série',
    recallReverse: 'Répétez la série À L’ENVERS',
    recallHint: 'Touchez les chiffres sur le clavier.',
    reverseNote: 'Rappel : commencez par le dernier chiffre.',
    correct: 'Correct !',
    wrong: 'Presque. La bonne réponse était :',
    presented: 'Série affichée',
    yourAnswer: 'Votre réponse',
    correctAnswer: 'Bonne réponse',
    delete: 'Effacer',
    deleteAll: 'Vider',
    digits: 'Chiffres',
    round: 'Manche',
    next: 'Suivant',
    seeResults: 'Voir les résultats',
    tip: 'Astuce : activez la narration vocale dans Accessibilité pour entendre les chiffres.',
    pausedTitle: 'Partie en pause',
    pausedDesc: 'Vous avez quitté l’application. Touchez pour continuer.',
  },
} as const;

type Phase = 'READY' | 'PRESENT' | 'RECALL' | 'FEEDBACK';

export const MemoriaNumerosGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  const t = translations[lang] || translations.es;
  const gameTrans = t.games['memoria-numeros'];
  const title = gameTrans?.title || 'Memoria de números';
  const L = STRINGS[lang] || STRINGS.es;
  const { setSafeTimeout, clearAllTimeouts, cancelPending } = useGameTimeouts();

  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'SUMMARY'>('SETUP');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [phase, setPhase] = useState<Phase>('READY');
  const [sequence, setSequence] = useState<number[]>([]);
  const [shownIndex, setShownIndex] = useState(-1);
  const [entry, setEntry] = useState('');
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

  // Pausa automática al salir de la app + pantalla siempre encendida
  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => {
      cancelPending();
      setGameState('PAUSED');
    },
  });

  // ---------------------------------------------------------------------------
  // Motor de rondas
  // ---------------------------------------------------------------------------
  const beginTrial = useCallback(
    (length: number, diff: DifficultyLevel) => {
      clearAllTimeouts();
      const seq = makeSequence(length);
      setSequence(seq);
      setSpan(length);
      setEntry('');
      setShownIndex(-1);
      setLastCorrect(null);
      setPhase('READY');
      setCountdown(READY_SECONDS);

      for (let s = 1; s <= READY_SECONDS; s++) {
        setSafeTimeout(() => setCountdown(READY_SECONDS - s), s * 1000);
      }

      setSafeTimeout(
        () => {
          sound.playFlip();
          setPhase('PRESENT');
          for (let i = 0; i < seq.length; i++) {
            setSafeTimeout(() => {
              setShownIndex(i);
              sound.playTone(520 + seq[i] * 40, 'sine', 0.14);
              speech.speak(String(seq[i]));
            }, i * DIGIT_MS);
          }
          setSafeTimeout(() => {
            setShownIndex(-1);
            setPhase('RECALL');
          }, seq.length * DIGIT_MS + 200);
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
    beginTrial(LEVELS[difficulty].start, difficulty);
  };

  const checkAnswer = (entered: string) => {
    const expected = cfg.reverse ? [...sequence].reverse() : sequence;
    const ok = entered === expected.join('');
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

  const inputDigit = (digit: number) => {
    if (gameState !== 'PLAYING' || phase !== 'RECALL') return;
    if (entry.length >= sequence.length) return;
    sound.playClick();
    const next = entry + digit;
    setEntry(next);
    if (next.length === sequence.length) {
      setSafeTimeout(() => checkAnswer(next), 380);
    }
  };

  const deleteLast = () => {
    if (phase !== 'RECALL' || entry.length === 0) return;
    sound.playClick();
    setEntry(prev => prev.slice(0, -1));
  };

  const clearEntry = () => {
    if (phase !== 'RECALL' || entry.length === 0) return;
    sound.playClick();
    setEntry('');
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
    beginTrial(nextSpan, difficulty);
  };

  const finishGame = () => {
    clearAllTimeouts();
    sound.playVictory();
    const stars = finalStars();
    storage.recordGameCompletion('memoria-numeros', totalScore, stars);
    setGameState('SUMMARY');
    if (onGameCompleted) onGameCompleted(totalScore, stars);
  };

  const resume = () => {
    sound.playClick();
    setGameState('PLAYING');
    beginTrial(span, difficulty);
  };

  // Teclado físico: 0-9, Retroceso y Escape
  useEffect(() => {
    if (gameState !== 'PLAYING' || phase !== 'RECALL') return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) inputDigit(Number(e.key));
      else if (e.key === 'Backspace') deleteLast();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState, phase, entry, sequence]);

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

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
                  <Hash className="w-4 h-4" />
                  {L.digits}: {span}
                </span>
                <span className="text-amber-300">
                  {t.common.points}: {totalScore}
                </span>
              </div>
            </div>

            {/* Zona central de presentación */}
            <div className="mx-auto w-full max-w-md h-40 sm:h-48 rounded-2xl border-2 border-slate-700 bg-[#0b1220] flex items-center justify-center px-4">
              {phase === 'READY' && (
                <div className="text-center space-y-1">
                  <div className="text-6xl sm:text-7xl font-black text-amber-300 tabular-nums">
                    {countdown}
                  </div>
                  <p className="text-slate-400 text-sm">{L.readyHint}</p>
                </div>
              )}

              {phase === 'PRESENT' && (
                <div className="text-7xl sm:text-8xl font-black text-white tabular-nums">
                  {shownIndex >= 0 ? sequence[shownIndex] : ''}
                </div>
              )}

              {phase === 'RECALL' && (
                <div className="text-center space-y-2">
                  <div className="text-xl sm:text-2xl font-black text-emerald-300">
                    {cfg.reverse ? L.recallReverse : L.recallForward}
                  </div>
                  <p className="text-slate-400 text-sm">{L.recallHint}</p>
                  {cfg.reverse && <p className="text-amber-400 text-sm font-semibold">{L.reverseNote}</p>}
                </div>
              )}

              {phase === 'FEEDBACK' && (
                <div className="text-center space-y-1">
                  <div
                    className={`text-3xl sm:text-4xl font-black ${
                      lastCorrect ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {lastCorrect ? L.correct : L.wrong}
                  </div>
                </div>
              )}
            </div>

            {/* Aviso de estado (fuera de la zona de presentación) */}
            {phase === 'PRESENT' && (
              <div className="flex items-center justify-center gap-2 text-amber-300 font-black text-lg">
                <Eye className="w-5 h-5" />
                <span>{L.listenTitle}</span>
              </div>
            )}

            {/* Cajas de entrada */}
            {(phase === 'RECALL' || phase === 'FEEDBACK') && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {Array.from({ length: span }).map((_, i) => (
                  <div
                    key={i}
                    className={`w-10 h-14 sm:w-12 sm:h-16 flex items-center justify-center rounded-xl border-2 text-2xl sm:text-3xl font-black tabular-nums ${
                      i < entry.length
                        ? 'bg-slate-700 border-slate-500 text-white'
                        : 'bg-slate-800/60 border-slate-700 text-slate-600'
                    }`}
                  >
                    {entry[i] ?? ''}
                  </div>
                ))}
              </div>
            )}

            {/* Teclado numérico */}
            {phase === 'RECALL' && (
              <div className="mx-auto w-full max-w-xs space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  {digits.map(d => (
                    <button
                      key={d}
                      onClick={() => inputDigit(Number(d))}
                      className="py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 text-2xl font-black text-white tabular-nums transition-colors cursor-pointer"
                    >
                      {d}
                    </button>
                  ))}
                  <button
                    onClick={deleteLast}
                    disabled={entry.length === 0}
                    aria-label={L.delete}
                    className="py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 text-slate-200 transition-colors cursor-pointer disabled:opacity-40 flex items-center justify-center"
                  >
                    <Undo2 className="w-5 h-5 text-amber-400" />
                  </button>
                  <button
                    onClick={() => inputDigit(0)}
                    className="py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 text-2xl font-black text-white tabular-nums transition-colors cursor-pointer"
                  >
                    0
                  </button>
                  <button
                    onClick={clearEntry}
                    disabled={entry.length === 0}
                    aria-label={L.deleteAll}
                    className="py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 text-rose-300 transition-colors cursor-pointer disabled:opacity-40 flex items-center justify-center"
                  >
                    <Trash2 className="w-5 h-5 text-rose-400" />
                  </button>
                </div>
              </div>
            )}

            {/* Panel de resultado */}
            {phase === 'FEEDBACK' && (
              <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                  <div className="space-y-1">
                    <div className="text-xs uppercase font-bold tracking-wider text-slate-400">{L.presented}</div>
                    <div className="text-2xl font-black text-sky-300 tabular-nums tracking-widest">
                      {sequence.join(' ')}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs uppercase font-bold tracking-wider text-slate-400">{L.yourAnswer}</div>
                    <div
                      className={`text-2xl font-black tabular-nums tracking-widest ${
                        lastCorrect ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {entry.split('').join(' ') || '—'}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs uppercase font-bold tracking-wider text-slate-400">{L.correctAnswer}</div>
                    <div className="text-2xl font-black text-amber-300 tabular-nums tracking-widest">
                      {(cfg.reverse ? [...sequence].reverse() : sequence).join(' ')}
                    </div>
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
