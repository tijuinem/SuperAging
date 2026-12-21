import React, { useState, useCallback } from 'react';
import { RotateCcw, Award, CheckCircle2, XCircle, Play } from 'lucide-react';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { Language, DifficultyLevel } from '../../types';
import { translations } from '../../i18n/translations';
import { useGameTimeouts } from '../../hooks/useGameTimeouts';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

interface DualFocusGameProps {
  lang?: Language;
  onBackToMenu: () => void;
  onGameCompleted?: (score: number, stars: number) => void;
  longDescription?: string;
}

type ArrowDirection = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type CardColor = 'red' | 'blue' | 'green' | 'amber';

interface DualCard {
  direction: ArrowDirection;
  color: CardColor;
  modeRule?: 'color' | 'direction';
  questionText: string;
  isYesCorrect: boolean;
}

const ARROW_SYMBOLS: Record<ArrowDirection, string> = {
  UP: '⬆️',
  DOWN: '⬇️',
  LEFT: '⬅️',
  RIGHT: '➡️',
};

const COLOR_CLASSES: Record<CardColor, { bg: string; border: string; text: string }> = {
  red: { bg: 'bg-rose-500/20', border: 'border-rose-500', text: 'text-rose-400' },
  blue: { bg: 'bg-sky-500/20', border: 'border-sky-500', text: 'text-sky-400' },
  green: { bg: 'bg-emerald-500/20', border: 'border-emerald-500', text: 'text-emerald-400' },
  amber: { bg: 'bg-amber-500/20', border: 'border-amber-500', text: 'text-amber-400' },
};

export const DualFocusGame: React.FC<DualFocusGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  const t = translations[lang] || translations.es;
  const { setSafeTimeout, clearAllTimeouts, cancelPending } = useGameTimeouts();

  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'SUMMARY'>('SETUP');
  // Calibrated difficulty levels:
  // easy -> single direct color question (e.g. "Is it Green?")
  // medium -> alternates randomly between color and direction
  // hard -> alternating rule cue: Frame color signals rule (Yellow frame = check direction, Blue frame = check color)
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [currentRound, setCurrentRound] = useState<number>(1);
  const totalRounds = 10;
  const [card, setCard] = useState<DualCard | null>(null);
  const [hits, setHits] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => {
      cancelPending();
      setGameState('PAUSED');
    },
  });

  const directions: ArrowDirection[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
  const colors: CardColor[] = ['red', 'blue', 'green', 'amber'];

  const colorNames: Record<Language, Record<CardColor, string>> = {
    es: { red: 'Rojo', blue: 'Azul', green: 'Verde', amber: 'Amarillo' },
    en: { red: 'Red', blue: 'Blue', green: 'Green', amber: 'Yellow' },
    fr: { red: 'Rouge', blue: 'Bleu', green: 'Vert', amber: 'Jaune' },
  };

  const directionNames: Record<Language, Record<ArrowDirection, string>> = {
    es: { UP: 'Arriba', DOWN: 'Abajo', LEFT: 'Izquierda', RIGHT: 'Derecha' },
    en: { UP: 'Up', DOWN: 'Down', LEFT: 'Left', RIGHT: 'Right' },
    fr: { UP: 'Haut', DOWN: 'Bas', LEFT: 'Gauche', RIGHT: 'Droite' },
  };

  const generateCard = useCallback((): DualCard => {
    const randomDir = directions[Math.floor(Math.random() * directions.length)];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];

    let question = '';
    let isYes = false;
    let rule: 'color' | 'direction' = 'color';

    if (difficulty === 'easy') {
      const queryColor = Math.random() > 0.5 ? randomColor : colors[Math.floor(Math.random() * colors.length)];
      isYes = randomColor === queryColor;
      const cName = colorNames[lang][queryColor];
      question = lang === 'es' ? `¿Es color ${cName}?` : lang === 'fr' ? `Est-ce ${cName} ?` : `Is it ${cName}?`;
    } else if (difficulty === 'medium') {
      const askDirection = Math.random() > 0.5;
      if (askDirection) {
        rule = 'direction';
        const queryDir = Math.random() > 0.5 ? randomDir : directions[Math.floor(Math.random() * directions.length)];
        isYes = randomDir === queryDir;
        const dName = directionNames[lang][queryDir];
        question = lang === 'es' ? `¿Apunta hacia ${dName}?` : lang === 'fr' ? `Pointe vers ${dName} ?` : `Points ${dName}?`;
      } else {
        rule = 'color';
        const queryColor = Math.random() > 0.5 ? randomColor : colors[Math.floor(Math.random() * colors.length)];
        isYes = randomColor === queryColor;
        const cName = colorNames[lang][queryColor];
        question = lang === 'es' ? `¿Es color ${cName}?` : lang === 'fr' ? `Est-ce ${cName} ?` : `Is it ${cName}?`;
      }
    } else {
      // Hard: Rule indicated by rule frame banner!
      const currentRule = Math.random() > 0.5 ? 'color' : 'direction';
      rule = currentRule;

      if (currentRule === 'color') {
        const queryColor = Math.random() > 0.5 ? randomColor : colors[Math.floor(Math.random() * colors.length)];
        isYes = randomColor === queryColor;
        const cName = colorNames[lang][queryColor];
        question = lang === 'es' ? `[REGLA: COLOR] ¿Es ${cName}?` : lang === 'fr' ? `[RÈGLE : COULEUR] Est-ce ${cName} ?` : `[RULE: COLOR] Is it ${cName}?`;
      } else {
        const queryDir = Math.random() > 0.5 ? randomDir : directions[Math.floor(Math.random() * directions.length)];
        isYes = randomDir === queryDir;
        const dName = directionNames[lang][queryDir];
        question = lang === 'es' ? `[REGLA: FLECHA] ¿Apunta a ${dName}?` : lang === 'fr' ? `[RÈGLE : FLÈCHE] Vers ${dName} ?` : `[RULE: ARROW] Points ${dName}?`;
      }
    }

    return {
      direction: randomDir,
      color: randomColor,
      modeRule: rule,
      questionText: question,
      isYesCorrect: isYes,
    };
  }, [difficulty, lang]);

  const startGame = () => {
    sound.playClick();
    clearAllTimeouts();
    setCurrentRound(1);
    setHits(0);
    setScore(0);
    setFeedback('idle');
    const newCard = generateCard();
    setCard(newCard);
    setGameState('PLAYING');
  };

  const handleAnswer = (userChoseYes: boolean) => {
    if (!card || feedback !== 'idle') return;

    const correct = userChoseYes === card.isYesCorrect;
    if (correct) {
      sound.playCorrect();
      setFeedback('correct');
      setHits(prev => prev + 1);
      setScore(prev => prev + (difficulty === 'easy' ? 100 : difficulty === 'medium' ? 150 : 250));

      setSafeTimeout(() => advanceRound(), 600);
    } else {
      sound.playError();
      setFeedback('wrong');
      setSafeTimeout(() => advanceRound(), 850);
    }
  };

  const advanceRound = () => {
    setFeedback('idle');
    if (currentRound >= totalRounds) {
      finishGame();
    } else {
      setCurrentRound(prev => prev + 1);
      setCard(generateCard());
    }
  };

  const finishGame = () => {
    clearAllTimeouts();
    sound.playVictory();
    setGameState('SUMMARY');
    const stars = hits >= 8 ? 3 : hits >= 5 ? 2 : 1;
    storage.recordGameCompletion('dual-focus', score, stars);
    if (onGameCompleted) {
      onGameCompleted(score, stars);
    }
  };

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Top Header */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4 shadow-lg">
        <button
          onClick={onBackToMenu}
          className="flex items-center gap-2 px-3 sm:px-4 py-2.5 bg-slate-700/70 hover:bg-slate-600 active:bg-slate-500 text-slate-200 text-base font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-5 h-5 text-amber-400" />
          <span className="hidden sm:inline">{t.common.backToMenu}</span>
        </button>

        <span className="order-last w-full sm:order-none sm:w-auto sm:flex-1 min-w-0 text-center text-lg sm:text-2xl font-bold tracking-tight text-amber-300 truncate px-1">
          {t.games['dual-focus'].title}
        </span>

        <div className="hidden sm:block w-20" />
      </div>

      {/* Body card */}
      <div className="flex flex-col min-h-[520px] p-4 sm:p-6 bg-slate-900/90 rounded-2xl border border-slate-800 shadow-2xl text-slate-100">

      {/* VIEW: SETUP */}
      {gameState === 'SETUP' && (
        <div className="flex-1 flex flex-col justify-between py-2 space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              {t.games['dual-focus'].title}
            </h2>
            <p className="text-slate-300 text-base sm:text-lg max-w-lg mx-auto">
              {longDescription || t.games['dual-focus'].shortDescription}
            </p>
          </div>

          {/* 3 Calibrated Difficulty Levels */}
          <div className="max-w-md mx-auto w-full bg-slate-800/80 p-5 rounded-2xl border border-slate-700 space-y-3">
            <label className="block text-base font-bold text-amber-300 text-center">
              {t.common.level}
            </label>
            <div className="space-y-2">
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
                    {lang === 'es' ? 'Atención al color únicamente' : lang === 'fr' ? 'Attention à la couleur uniquement' : 'Focus on color only'}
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
                    {lang === 'es' ? 'Alterna entre color y dirección' : lang === 'fr' ? 'Alterne couleur et direction' : 'Alternates color and direction'}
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
                    {lang === 'es' ? 'Regla cambiante (Flecha o Color)' : lang === 'fr' ? 'Règle changeante (Flèche ou Couleur)' : 'Switching rule (Arrow or Color)'}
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
      {gameState === 'PLAYING' && card && (
        <div className="flex-1 flex flex-col justify-between space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 bg-slate-800/80 px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-base">
            <div>
              {currentRound} / {totalRounds}
            </div>
            <div className="flex items-center gap-3 sm:gap-4 font-semibold">
              <span className="text-emerald-400">{t.common.hits}: {hits}</span>
              <span className="text-amber-300">{t.common.points}: {score}</span>
            </div>
          </div>

          {/* Stimulus Card */}
          <div className="max-w-md mx-auto w-full bg-slate-800/90 rounded-3xl p-6 sm:p-8 border-2 border-slate-700 text-center space-y-5 relative shadow-xl overflow-hidden">
            {feedback === 'correct' && (
              <div className="absolute inset-0 bg-emerald-950/85 flex items-center justify-center gap-2 text-emerald-300 text-3xl font-extrabold z-10 animate-in fade-in">
                <CheckCircle2 className="w-10 h-10 text-emerald-400" />
                <span>{t.common.completedTitle}</span>
              </div>
            )}
            {feedback === 'wrong' && (
              <div className="absolute inset-0 bg-rose-950/85 flex items-center justify-center gap-2 text-rose-200 text-2xl font-bold z-10 animate-in fade-in">
                <XCircle className="w-9 h-9 text-rose-400" />
              </div>
            )}

            {/* Big Question */}
            <div className="text-xl sm:text-2xl font-extrabold text-white">
              {card.questionText}
            </div>

            {/* Stimulus box with color border & background */}
            <div
              className={`w-36 h-36 mx-auto rounded-3xl flex items-center justify-center border-4 shadow-lg ${
                COLOR_CLASSES[card.color].bg
              } ${COLOR_CLASSES[card.color].border}`}
            >
              <span className="text-6xl drop-shadow">{ARROW_SYMBOLS[card.direction]}</span>
            </div>
          </div>

          {/* 2 Big Answer Buttons: SÍ / NO */}
          <div className="grid grid-cols-2 gap-4 sm:gap-6 max-w-md mx-auto w-full">
            <button
              onClick={() => handleAnswer(true)}
              disabled={feedback !== 'idle'}
              className="py-6 px-4 bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 text-slate-950 font-black text-3xl rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer disabled:opacity-50"
            >
              {lang === 'fr' ? 'OUI' : lang === 'en' ? 'YES' : 'SÍ'}
            </button>
            <button
              onClick={() => handleAnswer(false)}
              disabled={feedback !== 'idle'}
              className="py-6 px-4 bg-rose-500 hover:bg-rose-400 active:bg-rose-600 text-white font-black text-3xl rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer disabled:opacity-50"
            >
              NO
            </button>
          </div>
        </div>
      )}

      {/* VIEW: PAUSED */}
      {gameState === 'PAUSED' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 py-8">
          <div className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300">
            <Play className="w-10 h-10 fill-current" />
          </div>

          <div className="space-y-1">
            <h2 className="text-3xl font-extrabold text-white">Partida en pausa</h2>
            <p className="text-slate-300 text-base">Has salido de la aplicación. Pulsa para continuar.</p>
          </div>

          <button
            onClick={() => {
              sound.playClick();
              if (feedback !== 'idle') advanceRound();
              else setGameState('PLAYING');
            }}
            className="px-10 py-4 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold text-xl rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer"
          >
            {t.common.startPlaying}
          </button>
        </div>
      )}

      {/* VIEW: SUMMARY */}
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
      )}
      </div>
    </div>
  );
};
