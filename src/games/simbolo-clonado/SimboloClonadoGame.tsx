import React, { useRef, useState } from 'react';
import { ArrowLeft, Award, Check, Eye, RotateCcw, X, Delete, Calculator, Play } from 'lucide-react';
import { BaseGameProps, DifficultyLevel, Language } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { translations } from '../../i18n/translations';
import { useGameTimeouts } from '../../hooks/useGameTimeouts';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

/**
 * ---------------------------------------------------------------------------
 * EL SÍMBOLO CLONADO · atención selectiva, colores y cálculo mental
 * ---------------------------------------------------------------------------
 * Arriba aparece un símbolo (letra o número) con un color. Abajo, en cuatro
 * columnas, hay cuatro casillas con símbolos y colores distintos: solo una
 * coincide EXACTAMENTE en símbolo y color.
 *
 * Símbolos por dificultad:
 *   Fácil    -> solo letras
 *   Medio    -> solo números (0 a 10)
 *   Avanzado -> letras y números, y cada 10 apariciones se pregunta por la
 *               suma de los números que han ido apareciendo (después se resetea)
 * ---------------------------------------------------------------------------
 */

type ColorKey = 'white' | 'yellow' | 'blue' | 'red' | 'green' | 'orange' | 'pink' | 'violet';

interface GameColor {
  key: ColorKey;
  hex: string;
}

const COLORS: GameColor[] = [
  { key: 'white', hex: '#F8FAFC' },
  { key: 'yellow', hex: '#FACC15' },
  { key: 'blue', hex: '#60A5FA' },
  { key: 'red', hex: '#F87171' },
  { key: 'green', hex: '#4ADE80' },
  { key: 'orange', hex: '#FB923C' },
  { key: 'pink', hex: '#F472B6' },
  { key: 'violet', hex: '#A78BFA' },
];

// Letras sin trazos ambiguos (sin I, O ni Q) para que se distingan a distancia
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N', 'P', 'R', 'S', 'T'];
const NUMBERS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

const TOTAL_ROUNDS: Record<DifficultyLevel, number> = {
  easy: 10,
  medium: 10,
  hard: 20,
};

const SUM_CHECK_EVERY = 10;

const BASE_POINTS: Record<DifficultyLevel, number> = {
  easy: 100,
  medium: 150,
  hard: 200,
};

const SUM_BONUS = 250;

const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

function pick<T>(arr: T[]): T {
  return arr[randInt(0, arr.length - 1)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface SymbolOption {
  id: number;
  symbol: string;
  color: GameColor;
  isTarget: boolean;
}

interface MatchRound {
  target: { symbol: string; color: GameColor };
  options: SymbolOption[];
}

function symbolPool(difficulty: DifficultyLevel): string[] {
  if (difficulty === 'easy') return LETTERS;
  if (difficulty === 'medium') return NUMBERS;
  return [...LETTERS, ...NUMBERS];
}

/**
 * Crea una ronda: un símbolo objetivo y cuatro casillas donde solo una combina
 * el símbolo Y el color. Las otras tres fallan en el símbolo, en el color o en ambos.
 */
function buildRound(difficulty: DifficultyLevel): MatchRound {
  const pool = symbolPool(difficulty);
  const symbol = pick(pool);
  const targetColor = pick(COLORS);

  const otherSymbols = shuffle(pool.filter(s => s !== symbol));
  const otherColors = shuffle(COLORS.filter(c => c.key !== targetColor.key));

  const options: Omit<SymbolOption, 'id'>[] = [
    { symbol, color: otherColors[0], isTarget: false },
    { symbol: otherSymbols[0], color: targetColor, isTarget: false },
    { symbol: otherSymbols[1], color: otherColors[1], isTarget: false },
    { symbol, color: targetColor, isTarget: true },
  ];

  return {
    target: { symbol, color: targetColor },
    options: shuffle(options).map((option, index) => ({ id: index, ...option })),
  };
}

interface GameTexts {
  intro: string;
  targetLabel: string;
  question: string;
  correct: string;
  wrong: string;
  chosen: string;
  easyDesc: string;
  mediumDesc: string;
  hardDesc: string;
  hardHint: string;
  sumTitle: string;
  sumQuestion: string;
  sumCorrect: string;
  sumWrong: string;
  sumAnswerWas: string;
  sumEmptyDisplay: string;
  sumDelete: string;
  sumCheck: string;
  sumBonus: string;
  colorNames: Record<ColorKey, string>;
}

const TEXTS: Record<Language, GameTexts> = {
  es: {
    intro: 'Arriba aparece un símbolo con un color. Abajo hay cuatro casillas: toca la única que tenga el mismo símbolo Y el mismo color.',
    targetLabel: 'Busca este símbolo',
    question: '¿Cuál coincide en símbolo y color?',
    correct: '¡Correcto! Mismo símbolo y mismo color.',
    wrong: 'Casi. La correcta está marcada en verde.',
    chosen: 'Casilla',
    easyDesc: 'Solo letras · 10 apariciones',
    mediumDesc: 'Números del 0 al 10 · 10 apariciones',
    hardDesc: 'Letras y números · 20 apariciones + control de suma',
    hardHint: 'Ve sumando los números que aparezcan. Cada 10 apariciones te preguntaremos el total.',
    sumTitle: 'Control de suma',
    sumQuestion: '¿Cuánto suman los números que han aparecido?',
    sumCorrect: '¡Correcto! Suma perfecta.',
    sumWrong: 'No era esa cantidad.',
    sumAnswerWas: 'La suma era',
    sumEmptyDisplay: '?',
    sumDelete: 'Borrar',
    sumCheck: 'Comprobar',
    sumBonus: 'Bonus de suma',
    colorNames: {
      white: 'blanco',
      yellow: 'amarillo',
      blue: 'azul',
      red: 'rojo',
      green: 'verde',
      orange: 'naranja',
      pink: 'rosa',
      violet: 'violeta',
    },
  },
  en: {
    intro: 'A symbol in a colour appears at the top. Below are four boxes: tap the only one with the same symbol AND the same colour.',
    targetLabel: 'Find this symbol',
    question: 'Which one matches both symbol and colour?',
    correct: 'Correct! Same symbol and same colour.',
    wrong: 'Close. The right one is marked in green.',
    chosen: 'Box',
    easyDesc: 'Letters only · 10 appearances',
    mediumDesc: 'Numbers from 0 to 10 · 10 appearances',
    hardDesc: 'Letters and numbers · 20 appearances + sum check',
    hardHint: 'Keep adding up the numbers that appear. Every 10 appearances we will ask you for the total.',
    sumTitle: 'Sum check',
    sumQuestion: 'What do the numbers that have appeared add up to?',
    sumCorrect: 'Correct! Perfect sum.',
    sumWrong: 'That was not the amount.',
    sumAnswerWas: 'The sum was',
    sumEmptyDisplay: '?',
    sumDelete: 'Delete',
    sumCheck: 'Check',
    sumBonus: 'Sum bonus',
    colorNames: {
      white: 'white',
      yellow: 'yellow',
      blue: 'blue',
      red: 'red',
      green: 'green',
      orange: 'orange',
      pink: 'pink',
      violet: 'violet',
    },
  },
  fr: {
    intro: 'Un symbole avec une couleur apparaît en haut. En bas, quatre cases : touchez la seule qui a le même symbole ET la même couleur.',
    targetLabel: 'Cherchez ce symbole',
    question: 'Laquelle correspond au symbole et à la couleur ?',
    correct: 'Correct ! Même symbole et même couleur.',
    wrong: 'Presque. La bonne est marquée en vert.',
    chosen: 'Case',
    easyDesc: 'Lettres uniquement · 10 apparitions',
    mediumDesc: 'Chiffres de 0 à 10 · 10 apparitions',
    hardDesc: 'Lettres et chiffres · 20 apparitions + contrôle de la somme',
    hardHint: 'Additionnez les chiffres qui apparaissent. Toutes les 10 apparitions, nous vous demanderons le total.',
    sumTitle: 'Contrôle de la somme',
    sumQuestion: 'Quel est le total des chiffres apparus ?',
    sumCorrect: 'Correct ! Somme parfaite.',
    sumWrong: 'Ce n\'était pas ce montant.',
    sumAnswerWas: 'La somme était',
    sumEmptyDisplay: '?',
    sumDelete: 'Effacer',
    sumCheck: 'Vérifier',
    sumBonus: 'Bonus de somme',
    colorNames: {
      white: 'blanc',
      yellow: 'jaune',
      blue: 'bleu',
      red: 'rouge',
      green: 'vert',
      orange: 'orange',
      pink: 'rose',
      violet: 'violet',
    },
  },
};

const SymbolTile: React.FC<{ symbol: string; hex: string; className?: string }> = ({
  symbol,
  hex,
  className = '',
}) => (
  <span
    className={`font-black leading-none tracking-tight ${symbol.length > 1 ? 'text-5xl sm:text-6xl' : 'text-6xl sm:text-7xl'} ${className}`}
    style={{ color: hex }}
  >
    {symbol}
  </span>
);

export const SimboloClonadoGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  const t = translations[lang] || translations.es;
  const L = TEXTS[lang] || TEXTS.es;
  const { setSafeTimeout, clearAllTimeouts, cancelPending } = useGameTimeouts();

  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'SUMCHECK' | 'PAUSED' | 'SUMMARY'>('SETUP');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [round, setRound] = useState(1);
  const [hits, setHits] = useState(0);
  const [score, setScore] = useState(0);
  const [matchRound, setMatchRound] = useState<MatchRound | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [wasCorrect, setWasCorrect] = useState<boolean | null>(null);

  // Control de suma (solo nivel avanzado)
  const [sumChecks, setSumChecks] = useState(0);
  const [sumInput, setSumInput] = useState('');
  const [sumResult, setSumResult] = useState<'correct' | 'wrong' | null>(null);
  const [sumExpected, setSumExpected] = useState(0);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'PLAYING' || gameState === 'SUMCHECK',
    keepAwake: gameState === 'PLAYING' || gameState === 'SUMCHECK',
    onHidden: () => {
      speech.stop();
      cancelPending();
      setGameState('PAUSED');
    },
  });

  // Refs espejo para que los cierres de partida no lean estado obsoleto
  const hitsRef = useRef(0);
  const scoreRef = useRef(0);
  const sumRef = useRef(0);
  const sumChecksRef = useRef(0);

  const totalRounds = TOTAL_ROUNDS[difficulty];
  const totalSumChecks = difficulty === 'hard' ? Math.floor(totalRounds / SUM_CHECK_EVERY) : 0;

  const goToRound = (roundNumber: number) => {
    if (roundNumber > totalRounds) {
      finishGame();
      return;
    }

    const built = buildRound(difficulty);
    setRound(roundNumber);
    setMatchRound(built);
    setSelectedOption(null);
    setWasCorrect(null);
    setGameState('PLAYING');

    // Los números que van apareciendo se acumulan para el control de suma
    const value = Number(built.target.symbol);
    if (Number.isFinite(value)) {
      sumRef.current += value;
    }

    speech.speak(L.question);
  };

  const finishGame = () => {
    clearAllTimeouts();
    sound.playVictory();
    setGameState('SUMMARY');
    const totalItems = totalRounds + totalSumChecks;
    const ratio = (hitsRef.current + sumChecksRef.current) / totalItems;
    const stars = ratio >= 0.8 ? 3 : ratio >= 0.55 ? 2 : 1;
    storage.recordGameCompletion('simbolo-clonado', scoreRef.current, stars);
    if (onGameCompleted) {
      onGameCompleted(scoreRef.current, stars);
    }
  };

  const openSumCheck = () => {
    setSumExpected(sumRef.current);
    sumRef.current = 0;
    setSumInput('');
    setSumResult(null);
    setGameState('SUMCHECK');
    speech.speak(L.sumQuestion);
  };

  const nextStep = (answeredRound: number) => {
    if (difficulty === 'hard' && answeredRound % SUM_CHECK_EVERY === 0) {
      openSumCheck();
      return;
    }
    goToRound(answeredRound + 1);
  };

  const handleSelect = (option: SymbolOption) => {
    if (selectedOption !== null) return;

    setSelectedOption(option.id);
    setWasCorrect(option.isTarget);

    if (option.isTarget) {
      sound.playCorrect();
      hitsRef.current += 1;
      scoreRef.current += BASE_POINTS[difficulty];
      setHits(hitsRef.current);
      setScore(scoreRef.current);
    } else {
      sound.playError();
    }

    setSafeTimeout(() => nextStep(round), 1600);
  };

  const submitSum = () => {
    if (sumResult !== null || sumInput === '') return;

    const value = Number(sumInput);
    const isRight = value === sumExpected;

    setSumResult(isRight ? 'correct' : 'wrong');

    if (isRight) {
      sound.playCorrect();
      scoreRef.current += SUM_BONUS;
      setScore(scoreRef.current);
    } else {
      sound.playError();
    }

    setSumChecks(prev => prev + 1);
    sumChecksRef.current += 1;

    setSafeTimeout(() => {
      if (round >= totalRounds) {
        finishGame();
      } else {
        goToRound(round + 1);
      }
    }, isRight ? 1700 : 2600);
  };

  const handleKeypad = (key: string) => {
    if (sumResult !== null) return;
    sound.playClick();
    if (key === 'del') {
      setSumInput(prev => prev.slice(0, -1));
      return;
    }
    setSumInput(prev => (prev.length >= 3 ? prev : prev === '0' ? key : prev + key));
  };

  const startGame = () => {
    sound.playClick();
    clearAllTimeouts();
    hitsRef.current = 0;
    scoreRef.current = 0;
    sumRef.current = 0;
    sumChecksRef.current = 0;
    setHits(0);
    setScore(0);
    setSumChecks(0);
    setSumInput('');
    setSumResult(null);
    setSelectedOption(null);
    setWasCorrect(null);
    goToRound(1);
  };

  const difficultySummary = (level: DifficultyLevel) =>
    level === 'easy' ? L.easyDesc : level === 'medium' ? L.mediumDesc : L.hardDesc;

  const optionLabel = (option: SymbolOption, index: number) =>
    `${L.chosen} ${index + 1}: ${option.symbol} ${L.colorNames[option.color.key]}`;

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Cabecera */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4 shadow-lg">
        <button
          onClick={onBackToMenu}
          className="flex items-center gap-2 px-3 sm:px-4 py-2.5 bg-slate-700/70 hover:bg-slate-600 active:bg-slate-500 text-slate-200 text-base font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-5 h-5 text-amber-400" />
          <span className="hidden sm:inline">{t.common.backToMenu}</span>
        </button>

        <span className="order-last w-full sm:order-none sm:w-auto sm:flex-1 min-w-0 text-center text-lg sm:text-2xl font-bold tracking-tight text-amber-300 truncate px-1">
          {t.games['simbolo-clonado'].title}
        </span>

        <div className="hidden sm:block w-20" />
      </div>

      {/* Body card */}
      <div className="flex flex-col min-h-[520px] p-4 sm:p-6 bg-slate-900/90 rounded-2xl border border-slate-800 shadow-2xl text-slate-100">

      {/* VISTA: CONFIGURACIÓN */}
      {gameState === 'SETUP' && (
        <div className="flex-1 flex flex-col justify-between py-2 space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              {t.games['simbolo-clonado'].title}
            </h2>
            <p className="text-slate-300 text-base sm:text-lg max-w-2xl mx-auto">
              {t.games['simbolo-clonado'].shortDescription}
            </p>
          </div>

          <div className="max-w-md mx-auto w-full bg-slate-800/80 p-5 rounded-2xl border border-slate-700 space-y-3">
            <label className="block text-base font-bold text-amber-300 text-center">
              {t.common.level}
            </label>
            <div className="space-y-2">
              {(['easy', 'medium', 'hard'] as DifficultyLevel[]).map((level, index) => (
                <button
                  key={level}
                  onClick={() => setDifficulty(level)}
                  className={`w-full p-4 rounded-xl text-left transition-colors flex items-center justify-between cursor-pointer border ${
                    difficulty === level
                      ? 'bg-emerald-500 text-slate-950 font-bold border-emerald-400 shadow'
                      : 'bg-slate-700/60 text-slate-200 border-slate-600 hover:bg-slate-700'
                  }`}
                >
                  <div>
                    <div className="text-base font-bold">{t.difficulty[level]}</div>
                    <div className="text-xs opacity-90">{difficultySummary(level)}</div>
                  </div>
                  <span className="text-xs bg-slate-900/30 px-2 py-1 rounded">
                    {index === 0 ? t.common.level1Desc : index === 1 ? t.common.level2Desc : t.common.level3Desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-slate-400 text-sm max-w-xl mx-auto">{longDescription || L.intro}</p>

          <div className="pt-2 flex justify-center">
            <button
              onClick={startGame}
              className="px-10 py-4 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold text-xl rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer"
            >
              {t.common.startPlaying}
            </button>
          </div>
        </div>
      )}

      {/* VISTA: JUGANDO */}
      {gameState === 'PLAYING' && matchRound && (
        <div className="flex-1 flex flex-col space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 bg-slate-800/80 px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-base">
            <div>
              {t.common.round} {round} / {totalRounds}
            </div>
            <div className="flex items-center gap-3 sm:gap-4 font-semibold">
              <span className="text-emerald-400">{t.common.hits}: {hits}</span>
              <span className="text-amber-300">{t.common.points}: {score}</span>
            </div>
          </div>

          {/* Símbolo objetivo */}
          <div className="rounded-3xl border-2 border-amber-400/60 bg-slate-950/70 p-3 sm:p-4">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm uppercase tracking-wider mb-2">
              <Eye className="w-4 h-4" />
              <span>{L.targetLabel}</span>
            </div>
            <div className="h-32 sm:h-36 flex items-center justify-center">
              <SymbolTile symbol={matchRound.target.symbol} hex={matchRound.target.color.hex} />
            </div>
          </div>

          <p className="text-center text-slate-200 text-base sm:text-lg font-semibold">{L.question}</p>

          {difficulty === 'hard' && (
            <p className="text-center text-amber-300/90 text-xs sm:text-sm max-w-2xl mx-auto">
              {sumChecks > 0
                ? `${L.sumBonus}: ${sumChecks} / ${totalSumChecks}`
                : L.hardHint}
            </p>
          )}

          {/* Cuatro columnas con las opciones */}
          <div className="grid grid-cols-4 gap-2 sm:gap-4">
            {matchRound.options.map((option, index) => {
              const isSelected = selectedOption === option.id;
              const revealCorrect = selectedOption !== null && option.isTarget;

              return (
                <button
                  key={option.id}
                  onClick={() => handleSelect(option)}
                  disabled={selectedOption !== null}
                  aria-label={optionLabel(option, index)}
                  className={`relative aspect-square rounded-2xl border-4 bg-slate-950/70 flex items-center justify-center transition-all cursor-pointer active:scale-95 disabled:cursor-default ${
                    revealCorrect
                      ? 'border-emerald-400 ring-4 ring-emerald-400/40'
                      : isSelected
                        ? 'border-red-500 ring-4 ring-red-500/30'
                        : 'border-slate-700 hover:border-amber-400'
                  }`}
                >
                  <span className="absolute -top-3 left-2 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-600 text-xs font-bold text-slate-200">
                    {index + 1}
                  </span>
                  <SymbolTile symbol={option.symbol} hex={option.color.hex} />
                  {revealCorrect && (
                    <span className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center">
                      <Check className="w-4 h-4" />
                    </span>
                  )}
                  {isSelected && !option.isTarget && (
                    <span className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-red-500 text-white flex items-center justify-center">
                      <X className="w-4 h-4" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="min-h-[32px] text-center font-bold text-base">
            {wasCorrect === true && <span className="text-emerald-400">{L.correct}</span>}
            {wasCorrect === false && <span className="text-red-400">{L.wrong}</span>}
          </div>
        </div>
      )}

      {/* VISTA: CONTROL DE SUMA (nivel avanzado) */}
      {gameState === 'SUMCHECK' && (
        <div className="flex-1 flex flex-col items-center justify-center space-y-5 py-2">
          <div className="w-16 h-16 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300">
            <Calculator className="w-9 h-9" />
          </div>

          <div className="text-center space-y-1">
            <h2 className="text-2xl font-bold text-white">{L.sumTitle}</h2>
            <p className="text-slate-300 text-base">{L.sumQuestion}</p>
          </div>

          <div
            className={`w-full max-w-sm h-24 rounded-2xl border-2 flex items-center justify-center text-5xl font-black tracking-widest bg-slate-950/80 ${
              sumResult === 'correct'
                ? 'border-emerald-400 text-emerald-300'
                : sumResult === 'wrong'
                  ? 'border-red-500 text-red-300'
                  : 'border-slate-700 text-white'
            }`}
          >
            {sumInput === '' ? (
              <span className="text-slate-600">{L.sumEmptyDisplay}</span>
            ) : (
              sumInput
            )}
          </div>

          <div className="min-h-[28px] text-center font-bold text-base">
            {sumResult === 'correct' && <span className="text-emerald-400">{L.sumCorrect}</span>}
            {sumResult === 'wrong' && (
              <span className="text-red-400">
                {L.sumWrong} {L.sumAnswerWas} {sumExpected}.
              </span>
            )}
          </div>

          {/* Teclado numérico */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full max-w-sm">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(key => (
              <button
                key={key}
                onClick={() => handleKeypad(key)}
                disabled={sumResult !== null}
                className="py-4 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 text-2xl font-bold text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                {key}
              </button>
            ))}

            <button
              onClick={() => handleKeypad('del')}
              disabled={sumResult !== null}
              aria-label={L.sumDelete}
              className="py-4 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 text-slate-200 transition-colors cursor-pointer flex items-center justify-center disabled:opacity-50"
            >
              <Delete className="w-6 h-6" />
            </button>

            <button
              onClick={() => handleKeypad('0')}
              disabled={sumResult !== null}
              className="py-4 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 text-2xl font-bold text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              0
            </button>

            <button
              onClick={submitSum}
              disabled={sumResult !== null || sumInput === ''}
              className="py-4 rounded-xl bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 text-base font-extrabold transition-colors cursor-pointer disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed"
            >
              {L.sumCheck}
            </button>
          </div>
        </div>
      )}

      {/* VISTA: PAUSA */}
      {gameState === 'PAUSED' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 py-8">
          <div className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300">
            <Play className="w-10 h-10 fill-current" />
          </div>

          <div className="space-y-1">
            <h2 className="text-3xl font-extrabold text-white">Partida en pausa</h2>
            <p className="text-slate-300 text-base">Has salido de la aplicación. Pulsa para continuar en la ronda {round}.</p>
          </div>

          <button
            onClick={() => {
              sound.playClick();
              setGameState(matchRound ? 'PLAYING' : 'SETUP');
            }}
            className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-lg rounded-xl shadow cursor-pointer"
          >
            <Play className="w-5 h-5" />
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

          <div className="grid grid-cols-2 gap-4 w-full max-w-sm bg-slate-800/80 p-5 rounded-2xl border border-slate-700">
            <div>
              <div className="text-slate-400 text-xs">{t.common.hits}</div>
              <div className="text-2xl font-bold text-emerald-400">{hits} / {totalRounds}</div>
            </div>
            <div>
              <div className="text-slate-400 text-xs">{t.common.points}</div>
              <div className="text-2xl font-bold text-amber-400">{score}</div>
            </div>
          </div>

          <div className="text-2xl">
            {hits + sumChecks >= (totalRounds + totalSumChecks) * 0.8
              ? '⭐⭐⭐'
              : hits + sumChecks >= (totalRounds + totalSumChecks) * 0.55
                ? '⭐⭐'
                : '⭐'}
          </div>

          <div className="flex flex-col sm:flex-row gap-4 pt-2">
            <button
              onClick={startGame}
              className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-lg rounded-xl shadow cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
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
