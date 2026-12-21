import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Award, Check, RotateCcw, X, HelpCircle, Timer } from 'lucide-react';
import { BaseGameProps, DifficultyLevel, Language } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { translations } from '../../i18n/translations';
import { useGameTimeouts } from '../../hooks/useGameTimeouts';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

/**
 * ---------------------------------------------------------------------------
 * VERDAD O MENTIRA · atención selectiva, inhibición (Stroop) y lógica
 * ---------------------------------------------------------------------------
 * El usuario debe decidir si el texto describe correctamente el objeto o número
 * mostrado arriba. Las palabras del texto tienen colores aleatorios para
 * generar interferencia cognitiva (efecto Stroop).
 *
 * Niveles:
 *   Fácil    -> 1 objeto (cuadrado, círculo, etc.)
 *   Medio    -> 1 objeto O 1 número (0-10)
 *   Difícil  -> 2 elementos (objetos o números) simultáneos
 *
 * Temporizador: Tranquilo. Si llega a cero, no se suman puntos pero se pasa a
 * la siguiente ronda.
 * ---------------------------------------------------------------------------
 */

type ShapeKind = 'square' | 'circle' | 'triangle' | 'star' | 'diamond';
type ColorKey = 'red' | 'blue' | 'green' | 'yellow' | 'orange' | 'pink' | 'violet' | 'white';

interface GameColor {
  key: ColorKey;
  hex: string;
}

const COLORS: GameColor[] = [
  { key: 'red', hex: '#F87171' },
  { key: 'blue', hex: '#60A5FA' },
  { key: 'green', hex: '#4ADE80' },
  { key: 'yellow', hex: '#FACC15' },
  { key: 'orange', hex: '#FB923C' },
  { key: 'pink', hex: '#F472B6' },
  { key: 'violet', hex: '#A78BFA' },
  { key: 'white', hex: '#F8FAFC' },
];

const SHAPES: ShapeKind[] = ['square', 'circle', 'triangle', 'star', 'diamond'];
const NUMBERS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

const ROUND_TIME = 8000; // 8 segundos por ronda
const TOTAL_ROUNDS: Record<DifficultyLevel, number> = {
  easy: 10,
  medium: 12,
  hard: 15,
};

const POINTS_PER_HIT = 100;

const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = <T,>(arr: T[]): T => arr[randInt(0, arr.length - 1)];
const shuffle = <T,>(arr: T[]): T[] => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

interface GameItem {
  type: 'shape' | 'number';
  value: string; // nombre de la forma o el número en sí
  color: GameColor;
}

interface TruthRound {
  items: GameItem[];
  textParts: {
    label: string; // "cuadrado", "3", etc.
    labelColor: string; // color hex para el texto (Stroop)
    colorName: string; // "rojo", "azul", etc.
    colorNameColor: string; // color hex para el texto (Stroop)
  }[];
  isTrue: boolean;
}

interface GameTexts {
  intro: string;
  question: string;
  yes: string;
  no: string;
  correct: string;
  wrong: string;
  timeout: string;
  easyDesc: string;
  mediumDesc: string;
  hardDesc: string;
  iAm: string;
  weAre: string;
  and: string;
  shapeNames: Record<ShapeKind, string>;
  colorNames: Record<ColorKey, string>;
}

const TEXTS: Record<Language, GameTexts> = {
  es: {
    intro: '¿El texto describe correctamente lo que ves? Cuidado: las palabras tienen colores que pueden confundirte.',
    question: '¿Es verdad?',
    yes: 'SÍ',
    no: 'NO',
    correct: '¡Correcto!',
    wrong: 'Incorrecto',
    timeout: '¡Tiempo agotado!',
    easyDesc: 'Solo objetos · 10 rondas',
    mediumDesc: 'Objetos y números · 12 rondas',
    hardDesc: 'Dos elementos a la vez · 15 rondas',
    iAm: 'Soy un',
    weAre: 'Somos',
    and: 'y',
    shapeNames: {
      square: 'cuadrado',
      circle: 'círculo',
      triangle: 'triángulo',
      star: 'estrella',
      diamond: 'rombo',
    },
    colorNames: {
      red: 'rojo',
      blue: 'azul',
      green: 'verde',
      yellow: 'amarillo',
      orange: 'naranja',
      pink: 'rosa',
      violet: 'violeta',
      white: 'blanco',
    },
  },
  en: {
    intro: 'Does the text correctly describe what you see? Careful: the words have colours that might confuse you.',
    question: 'Is it true?',
    yes: 'YES',
    no: 'NO',
    correct: 'Correct!',
    wrong: 'Incorrect',
    timeout: 'Time out!',
    easyDesc: 'Objects only · 10 rounds',
    mediumDesc: 'Objects and numbers · 12 rounds',
    hardDesc: 'Two items at once · 15 rounds',
    iAm: 'I am a',
    weAre: 'We are',
    and: 'and',
    shapeNames: {
      square: 'square',
      circle: 'circle',
      triangle: 'triangle',
      star: 'star',
      diamond: 'diamond',
    },
    colorNames: {
      red: 'red',
      blue: 'blue',
      green: 'green',
      yellow: 'yellow',
      orange: 'orange',
      pink: 'pink',
      violet: 'violet',
      white: 'white',
    },
  },
  fr: {
    intro: 'Le texte décrit-il correctement ce que vous voyez ? Attention : les mots ont des couleurs qui peuvent vous troubler.',
    question: 'Est-ce vrai ?',
    yes: 'OUI',
    no: 'NON',
    correct: 'Correct !',
    wrong: 'Incorrect',
    timeout: 'Temps écoulé !',
    easyDesc: 'Objets uniquement · 10 tours',
    mediumDesc: 'Objets et chiffres · 12 tours',
    hardDesc: 'Deux éléments à la fois · 15 tours',
    iAm: 'Je suis un',
    weAre: 'Nous sommes',
    and: 'et',
    shapeNames: {
      square: 'carré',
      circle: 'cercle',
      triangle: 'triangle',
      star: 'étoile',
      diamond: 'losange',
    },
    colorNames: {
      red: 'rouge',
      blue: 'bleu',
      green: 'vert',
      yellow: 'jaune',
      orange: 'orange',
      pink: 'rose',
      violet: 'violet',
      white: 'blanc',
    },
  },
};

const ShapeIcon: React.FC<{ kind: ShapeKind; color: string; size?: number }> = ({ kind, color, size = 120 }) => {
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 100 100",
    fill: color,
    className: "drop-shadow-lg"
  };

  switch (kind) {
    case 'circle': return <svg {...props}><circle cx="50" cy="50" r="45" /></svg>;
    case 'triangle': return <svg {...props}><polygon points="50,5 95,95 5,95" /></svg>;
    case 'star': return <svg {...props}><polygon points="50,5 63,38 98,38 70,59 80,95 50,75 20,95 30,59 2,38 37,38" /></svg>;
    case 'diamond': return <svg {...props}><polygon points="50,5 95,50 50,95 5,50" /></svg>;
    default: return <svg {...props}><rect x="5" y="5" width="90" height="90" rx="10" /></svg>;
  }
};

export const VerdadMentiraGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  const t = translations[lang] || translations.es;
  const L = TEXTS[lang] || TEXTS.es;
  const { setSafeTimeout, clearAllTimeouts, cancelPending } = useGameTimeouts();

  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'SUMMARY'>('SETUP');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [round, setRound] = useState(1);
  const [hits, setHits] = useState(0);
  const [score, setScore] = useState(0);
  const [currentRound, setCurrentRound] = useState<TruthRound | null>(null);
  const [answered, setAnswered] = useState<boolean | null>(null);
  const [timeLeft, setTimeLeft] = useState(ROUND_TIME);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hitsRef = useRef(0);
  const scoreRef = useRef(0);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  // Ojo: en móvil, el timer de ronda se congela solo si no estamos jugando.
  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => {
      cancelPending();
      setGameState('PAUSED');
    },
  });

  const buildGameRound = useCallback((diff: DifficultyLevel): TruthRound => {
    const isTrue = Math.random() > 0.5;
    const items: GameItem[] = [];
    const numItems = diff === 'hard' ? 2 : 1;

    for (let i = 0; i < numItems; i++) {
      const type = diff === 'easy' ? 'shape' : (Math.random() > 0.5 ? 'shape' : 'number');
      const value = type === 'shape' ? pick(SHAPES) : pick(NUMBERS);
      const color = pick(COLORS);
      items.push({ type, value, color });
    }

    const textParts = items.map((item, idx) => {
      let label = item.value;
      let colorKey = item.color.key;

      if (!isTrue) {
        // Hacemos que la mentira sea sutil: o falla el objeto, o falla el color, o ambos.
        const failMode = randInt(0, 2);
        if (failMode === 0) { // falla el valor
          const pool = item.type === 'shape' ? SHAPES : NUMBERS;
          label = pick(pool.filter(v => v !== item.value));
        } else if (failMode === 1) { // falla el color
          colorKey = pick(COLORS.filter(c => c.key !== item.color.key)).key;
        } else { // fallan ambos
          const pool = item.type === 'shape' ? SHAPES : NUMBERS;
          label = pick(pool.filter(v => v !== item.value));
          colorKey = pick(COLORS.filter(c => c.key !== item.color.key)).key;
        }
      }

      return {
        label: item.type === 'shape' ? L.shapeNames[label as ShapeKind] : label,
        labelColor: pick(COLORS).hex,
        colorName: L.colorNames[colorKey as ColorKey],
        colorNameColor: pick(COLORS).hex,
      };
    });

    return { items, textParts, isTrue };
  }, [L]);

  const goToNextRound = useCallback(() => {
    if (round >= TOTAL_ROUNDS[difficulty]) {
      finishGame();
      return;
    }

    setRound(prev => prev + 1);
    setCurrentRound(buildGameRound(difficulty));
    setAnswered(null);
    setTimeLeft(ROUND_TIME);
  }, [round, difficulty, buildGameRound]);

  const finishGame = () => {
    clearAllTimeouts();
    if (timerRef.current) clearInterval(timerRef.current);
    sound.playVictory();
    setGameState('SUMMARY');
    
    const ratio = hitsRef.current / TOTAL_ROUNDS[difficulty];
    const stars = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1;
    
    storage.recordGameCompletion('verdad-o-mentira', scoreRef.current, stars);
    if (onGameCompleted) onGameCompleted(scoreRef.current, stars);
  };

  const handleAnswer = (userSaysTrue: boolean) => {
    if (answered !== null || !currentRound) return;

    if (timerRef.current) clearInterval(timerRef.current);
    const correct = userSaysTrue === currentRound.isTrue;
    setAnswered(correct);

    if (correct) {
      sound.playCorrect();
      hitsRef.current += 1;
      scoreRef.current += Math.round((timeLeft / ROUND_TIME) * POINTS_PER_HIT) + 50;
      setHits(hitsRef.current);
      setScore(scoreRef.current);
    } else {
      sound.playError();
    }

    setSafeTimeout(goToNextRound, 1500);
  };

  useEffect(() => {
    if (gameState === 'PLAYING' && answered === null) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 0) {
            if (timerRef.current) clearInterval(timerRef.current);
            sound.playError();
            setAnswered(false);
            setSafeTimeout(goToNextRound, 1500);
            return 0;
          }
          return prev - 100;
        });
      }, 100);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [gameState, answered, goToNextRound, setSafeTimeout]);

  const startGame = () => {
    sound.playClick();
    hitsRef.current = 0;
    scoreRef.current = 0;
    setHits(0);
    setScore(0);
    setRound(1);
    setCurrentRound(buildGameRound(difficulty));
    setAnswered(null);
    setTimeLeft(ROUND_TIME);
    setGameState('PLAYING');
  };

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Cabecera */}
      <div className="bg-slate-800/90 p-4 sm:p-6 rounded-2xl shadow-xl border border-slate-700/50 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
          <button
            onClick={onBackToMenu}
            className="flex items-center gap-2 px-3 sm:px-4 py-2.5 bg-slate-700/50 hover:bg-slate-600/50 active:bg-slate-500/50 rounded-xl font-bold text-slate-200 transition-all cursor-pointer group shrink-0"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            <span className="hidden sm:inline">{t.common.backToMenu}</span>
          </button>
          <div className="h-8 w-px bg-slate-700/50 mx-1 hidden sm:block"></div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight leading-none truncate">
              {t.games['verdad-o-mentira'].title}
            </h1>
            <p className="text-xs sm:text-sm font-bold text-amber-400/80 uppercase tracking-wide sm:tracking-wider mt-1.5 break-words">
              {lang === 'es' ? 'Lógica y Stroop' : lang === 'fr' ? 'Logique et Stroop' : 'Logic & Stroop'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 ml-auto">
          {gameState === 'PLAYING' && (
            <div className="flex items-center gap-4 bg-slate-900/60 px-4 py-2 rounded-xl border border-slate-700/50 shadow-inner">
              <div className="text-right">
                <span className="text-[10px] text-slate-400 uppercase font-bold block leading-none mb-1">{t.common.points}</span>
                <span className="text-lg font-black text-amber-400 leading-none">{score}</span>
              </div>
              <div className="w-px h-8 bg-slate-700/50" />
              <div className="text-left">
                <span className="text-[10px] text-slate-400 uppercase font-bold block leading-none mb-1">{t.common.round}</span>
                <span className="text-lg font-black text-white leading-none">
                  {round}/{TOTAL_ROUNDS[difficulty]}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {gameState === 'SETUP' && (
        <div className="bg-slate-800/60 border border-slate-700/80 rounded-3xl p-8 sm:p-12 space-y-10 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-4">
            <div className="w-20 h-20 bg-gradient-to-tr from-amber-500 to-orange-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-amber-500/20">
              <HelpCircle className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">{t.games['verdad-o-mentira'].title}</h2>
            <p className="text-slate-300 text-lg sm:text-xl leading-relaxed max-w-2xl mx-auto font-medium">{longDescription || L.intro}</p>
          </div>

          <div className="w-full max-w-sm space-y-3">
            <div className="text-center text-amber-400 font-bold text-sm uppercase tracking-tighter mb-2">{t.common.level}</div>
            {(['easy', 'medium', 'hard'] as DifficultyLevel[]).map((level) => (
              <button
                key={level}
                onClick={() => setDifficulty(level)}
                className={`w-full p-4 rounded-2xl border-2 transition-all cursor-pointer text-left flex justify-between items-center ${
                  difficulty === level ? 'bg-amber-400 border-amber-300 text-slate-950 font-bold' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-500'
                }`}
              >
                <span>{t.difficulty[level]}</span>
                <span className="text-xs opacity-70">{level === 'easy' ? L.easyDesc : level === 'medium' ? L.mediumDesc : L.hardDesc}</span>
              </button>
            ))}
          </div>

          <button
            onClick={startGame}
            className="px-12 py-5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-2xl rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer"
          >
            {t.common.startPlaying}
          </button>
        </div>
      )}

      {gameState === 'PLAYING' && currentRound && (
        <div className="flex-1 flex flex-col space-y-6">
          {/* Status & Timer */}
          <div className="flex flex-col space-y-3">
            <div className="flex justify-between items-center px-2 font-bold text-slate-400 text-sm">
              <span>{t.common.round} {round} / {TOTAL_ROUNDS[difficulty]}</span>
              <span className="text-amber-400">{t.common.points}: {score}</span>
            </div>
            <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden border border-slate-700">
              <div 
                className={`h-full transition-all duration-100 ${timeLeft < 3000 ? 'bg-red-500' : 'bg-emerald-500'}`}
                style={{ width: `${(timeLeft / ROUND_TIME) * 100}%` }}
              />
            </div>
          </div>

          {/* Área Visual */}
          <div className="flex-1 bg-slate-950/50 rounded-3xl border-2 border-slate-800 p-8 flex flex-col items-center justify-center gap-10 relative overflow-hidden">
            <div className="flex gap-12 items-center justify-center">
              {currentRound.items.map((item, idx) => (
                <div key={idx} className="flex flex-col items-center animate-in zoom-in duration-300">
                  {item.type === 'shape' ? (
                    <ShapeIcon kind={item.value as ShapeKind} color={item.color.hex} />
                  ) : (
                    <span className="text-9xl font-black drop-shadow-2xl" style={{ color: item.color.hex }}>
                      {item.value}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Texto Stroop */}
            <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-700 shadow-xl max-w-2xl w-full text-center">
              <p className="text-2xl sm:text-3xl font-bold flex flex-wrap justify-center gap-x-3 gap-y-2 leading-relaxed">
                <span className="text-slate-400">{currentRound.items.length > 1 ? L.weAre : L.iAm}</span>
                {currentRound.textParts.map((part, idx) => (
                  <React.Fragment key={idx}>
                    <span style={{ color: part.labelColor }}>{part.label}</span>
                    <span style={{ color: part.colorNameColor }}>{part.colorName}</span>
                    {idx < currentRound.textParts.length - 1 && <span className="text-slate-400">{L.and}</span>}
                  </React.Fragment>
                ))}
              </p>
            </div>

            {/* Feedback Visual */}
            {answered !== null && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
                <div className={`text-6xl font-black p-10 rounded-3xl shadow-2xl animate-in zoom-in ${answered ? 'bg-emerald-500 text-slate-950' : 'bg-red-500 text-white'}`}>
                  {timeLeft <= 0 ? L.timeout : (answered ? L.correct : L.wrong)}
                </div>
              </div>
            )}
          </div>

          {/* Botones de Acción */}
          <div className="grid grid-cols-2 gap-6 h-32">
            <button
              onClick={() => handleAnswer(true)}
              disabled={answered !== null}
              className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black text-4xl rounded-3xl shadow-lg transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-3"
            >
              <Check className="w-10 h-10" />
              {L.yes}
            </button>
            <button
              onClick={() => handleAnswer(false)}
              disabled={answered !== null}
              className="bg-red-500 hover:bg-red-400 disabled:opacity-50 text-white font-black text-4xl rounded-3xl shadow-lg transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-3"
            >
              <X className="w-10 h-10" />
              {L.no}
            </button>
          </div>
        </div>
      )}

      {/* VISTA: PAUSA */}
      {gameState === 'PAUSED' && (
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-8 sm:p-12 space-y-10 shadow-2xl text-center">
          <div className="flex flex-col items-center justify-center text-center space-y-8">
            <div className="w-20 h-20 rounded-3xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-400 shadow-lg shadow-amber-900/20">
              <Timer className="w-12 h-12" />
            </div>

            <div className="space-y-3">
              <h2 className="text-4xl font-black text-white tracking-tight">Partida en pausa</h2>
              <p className="text-slate-300 text-lg max-w-2xl mx-auto">
                Has salido de la aplicación. Pulsa para seguir en la ronda {round} con el tiempo que te quedaba.
              </p>
            </div>

            <button
              onClick={() => {
                sound.playClick();
                setGameState('PLAYING');
              }}
              className="px-10 py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-lg rounded-xl shadow-xl transition-all active:scale-95 cursor-pointer flex items-center gap-2"
            >
              <Timer className="w-5 h-5" />
              {t.common.startPlaying}
            </button>
          </div>
        </div>
      )}

      {gameState === 'SUMMARY' && (
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-8 sm:p-12 space-y-10 shadow-2xl text-center">
          <div className="flex flex-col items-center justify-center text-center space-y-8">
            <div className="w-20 h-20 rounded-3xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-400 shadow-lg shadow-amber-900/20">
              <Award className="w-12 h-12" />
            </div>
            
            <div className="space-y-3">
              <h2 className="text-4xl font-black text-white tracking-tight">{t.common.completedTitle}</h2>
              <p className="text-slate-300 text-lg max-w-2xl mx-auto">{t.common.completedDesc}</p>
            </div>

            <div className="grid grid-cols-2 gap-8 w-full max-w-lg bg-slate-900/60 p-8 rounded-2xl border border-slate-700/50 shadow-inner">
              <div>
                <div className="text-slate-400 text-xs font-black uppercase tracking-widest mb-2">{t.common.hits}</div>
                <div className="text-3xl font-black text-emerald-400">{hits}</div>
              </div>
              <div>
                <div className="text-slate-400 text-xs font-black uppercase tracking-widest mb-2">{t.common.points}</div>
                <div className="text-3xl font-black text-amber-400">{score}</div>
              </div>
            </div>

            <div className="text-5xl animate-bounce">
              {hits >= TOTAL_ROUNDS[difficulty] * 0.8 ? '⭐⭐⭐' : hits >= TOTAL_ROUNDS[difficulty] * 0.5 ? '⭐⭐' : '⭐'}
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-2">
              <button
                onClick={startGame}
                className="px-10 py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-lg rounded-xl shadow-xl transition-all active:scale-95 cursor-pointer flex items-center gap-2"
              >
                <RotateCcw className="w-5 h-5" />
                {t.common.playAgain}
              </button>
              <button
                onClick={onBackToMenu}
                className="px-10 py-4 bg-slate-700 hover:bg-slate-600 text-white font-bold text-lg rounded-xl transition-all active:scale-95 cursor-pointer border border-slate-600 shadow-lg"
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
