import React, { useState, useCallback } from 'react';
import { Volume2, RotateCcw, Award, CheckCircle2, XCircle, ArrowLeft, Calculator, Play } from 'lucide-react';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { Language, DifficultyLevel } from '../../types';
import { translations } from '../../i18n/translations';
import { useGameTimeouts } from '../../hooks/useGameTimeouts';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

interface MathGameProps {
  lang?: Language;
  longDescription?: string;
  onBackToMenu: () => void;
  onGameCompleted?: (score: number, stars: number) => void;
}

type OperationType = 'add' | 'subtract' | 'mixed';

interface MathProblem {
  displayText: string;
  spokenText: string;
  correctAnswer: number;
  choices: number[];
}

export const MathGame: React.FC<MathGameProps> = ({ lang = 'es', longDescription, onBackToMenu, onGameCompleted }) => {
  const t = translations[lang] || translations.es;
  const { setSafeTimeout, clearAllTimeouts, cancelPending } = useGameTimeouts();

  // Game Setup State
  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'SUMMARY'>('SETUP');
  const [opType, setOpType] = useState<OperationType>('mixed');
  // 3 Calibrated difficulty levels:
  // easy -> numbers 1 to 9, simple, single operator (e.g. 5 + 3 = 8)
  // medium -> numbers 10 to 35 with carryover (e.g. 24 + 18 = 42)
  // hard -> 3 operands or challenging 2-digit double operations (e.g. 15 + 12 - 7 = 20)
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');

  // Active Play State
  const [currentRound, setCurrentRound] = useState<number>(1);
  const totalRounds = 10;
  const [problem, setProblem] = useState<MathProblem | null>(null);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [score, setScore] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [wrongCount, setWrongCount] = useState<number>(0);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => {
      speech.stop();
      cancelPending();
      setGameState('PAUSED');
    },
  });

  // Generator
  const generateProblem = useCallback((): MathProblem => {
    let answer = 0;
    let display = '';
    let spoken = '';

    const plusWord = lang === 'es' ? 'más' : lang === 'fr' ? 'plus' : 'plus';
    const minusWord = lang === 'es' ? 'menos' : lang === 'fr' ? 'moins' : 'minus';

    if (difficulty === 'easy') {
      // 1 to 9
      const op = opType === 'add' ? '+' : opType === 'subtract' ? '-' : Math.random() > 0.5 ? '+' : '-';
      let n1 = Math.floor(Math.random() * 8) + 2;
      let n2 = Math.floor(Math.random() * 8) + 1;
      if (op === '-' && n1 < n2) {
        const tmp = n1; n1 = n2; n2 = tmp;
      }
      if (op === '-' && n1 === n2) n1 += 2;

      answer = op === '+' ? n1 + n2 : n1 - n2;
      display = `${n1} ${op} ${n2}`;
      spoken = `${n1} ${op === '+' ? plusWord : minusWord} ${n2}`;
    } else if (difficulty === 'medium') {
      // 10 to 35 with carryovers
      const op = opType === 'add' ? '+' : opType === 'subtract' ? '-' : Math.random() > 0.5 ? '+' : '-';
      let n1 = Math.floor(Math.random() * 25) + 10;
      let n2 = Math.floor(Math.random() * 20) + 5;
      if (op === '-' && n1 < n2) {
        const tmp = n1; n1 = n2; n2 = tmp;
      }

      answer = op === '+' ? n1 + n2 : n1 - n2;
      display = `${n1} ${op} ${n2}`;
      spoken = `${n1} ${op === '+' ? plusWord : minusWord} ${n2}`;
    } else {
      // HARD: 3-operand operation e.g. 14 + 11 - 5 = 20 or 25 + 18 = 43
      const isThreeOperands = Math.random() > 0.4;
      if (isThreeOperands) {
        const n1 = Math.floor(Math.random() * 15) + 10;
        const n2 = Math.floor(Math.random() * 12) + 5;
        const n3 = Math.floor(Math.random() * 8) + 3;
        const op1 = '+';
        const op2 = '-';
        answer = n1 + n2 - n3;
        display = `${n1} + ${n2} - ${n3}`;
        spoken = `${n1} ${plusWord} ${n2} ${minusWord} ${n3}`;
      } else {
        // High 2-digit with carryover
        const n1 = Math.floor(Math.random() * 40) + 25;
        const n2 = Math.floor(Math.random() * 35) + 15;
        const op = opType === 'subtract' ? '-' : opType === 'add' ? '+' : Math.random() > 0.5 ? '+' : '-';
        if (op === '+') {
          answer = n1 + n2;
          display = `${n1} + ${n2}`;
          spoken = `${n1} ${plusWord} ${n2}`;
        } else {
          const higher = n1 + n2;
          answer = n1;
          display = `${higher} - ${n2}`;
          spoken = `${higher} ${minusWord} ${n2}`;
        }
      }
    }

    // Generate 4 plausible choices
    const choicesSet = new Set<number>([answer]);
    while (choicesSet.size < 4) {
      const delta = Math.floor(Math.random() * 6) + 1;
      const fake = Math.random() > 0.5 ? answer + delta : Math.max(0, answer - delta);
      choicesSet.add(fake);
    }
    const choices = Array.from(choicesSet).sort(() => Math.random() - 0.5);

    return {
      displayText: display,
      spokenText: spoken,
      correctAnswer: answer,
      choices,
    };
  }, [difficulty, lang, opType]);

  const handleStartGame = () => {
    sound.playClick();
    setCurrentRound(1);
    setScore(0);
    setCorrectCount(0);
    setWrongCount(0);
    setFeedback('idle');
    const prob = generateProblem();
    setProblem(prob);
    setGameState('PLAYING');
    speech.speak(prob.spokenText, lang);
  };

  const handleVoiceRead = () => {
    if (!problem) return;
    speech.speak(problem.spokenText, lang);
  };

  const handleAnswerSubmit = (selectedAnswer: number) => {
    if (!problem || feedback !== 'idle') return;

    const isCorrect = selectedAnswer === problem.correctAnswer;
    if (isCorrect) {
      sound.playCorrect();
      setFeedback('correct');
      setScore(prev => prev + (difficulty === 'easy' ? 100 : difficulty === 'medium' ? 150 : 250));
      setCorrectCount(prev => prev + 1);

      setSafeTimeout(() => {
        advanceNextRound();
      }, 700);
    } else {
      sound.playError();
      setFeedback('wrong');
      setWrongCount(prev => prev + 1);

      setSafeTimeout(() => {
        advanceNextRound();
      }, 1100);
    }
  };

  const advanceNextRound = () => {
    setFeedback('idle');
    if (currentRound >= totalRounds) {
      finishGame();
    } else {
      setCurrentRound(prev => prev + 1);
      const nextProblem = generateProblem();
      setProblem(nextProblem);
      speech.speak(nextProblem.spokenText, lang);
    }
  };

  const finishGame = () => {
    clearAllTimeouts();
    sound.playVictory();
    setGameState('SUMMARY');

    const accuracy = correctCount / Math.max(1, correctCount + wrongCount);
    let stars = 1;
    if (accuracy >= 0.8) stars = 3;
    else if (accuracy >= 0.5) stars = 2;

    const finalScore = score + (correctCount * 50);
    storage.recordGameCompletion('math-sums', finalScore, stars);
    if (onGameCompleted) {
      onGameCompleted(finalScore, stars);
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
              <Calculator className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-white leading-none">
                {t.games['math-sums'].title}
              </h1>
              <p className="text-xs font-bold text-amber-400/80 uppercase tracking-wider mt-1">
                {lang === 'es' ? 'Cálculo Mental' : lang === 'fr' ? 'Calcul Mental' : 'Mental Math'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {gameState === 'PLAYING' && (
            <button
              onClick={handleVoiceRead}
              title={t.common.listen}
              aria-label={t.common.listen}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 rounded-xl transition-colors text-sm font-bold cursor-pointer border border-amber-500/40"
            >
              <Volume2 className="w-5 h-5" />
              <span className="hidden sm:inline">{t.common.listen}</span>
            </button>
          )}
        </div>
      </div>

      {/* VIEW: SETUP */}
      {gameState === 'SETUP' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <div className="w-20 h-20 bg-amber-500/20 rounded-3xl flex items-center justify-center mx-auto mb-6 border-2 border-amber-500/30 shadow-lg shadow-amber-500/10">
              <Calculator className="w-10 h-10 text-amber-400" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
              {t.games['math-sums'].title}
            </h2>
            <p className="text-slate-300 text-lg sm:text-xl leading-relaxed max-w-2xl mx-auto font-medium">
              {longDescription || t.games['math-sums'].shortDescription}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto w-full">
            <div className="bg-slate-800/80 p-5 rounded-xl border border-slate-700 space-y-3">
              <label className="block text-base font-bold text-amber-300">
                1. {t.common.level}
              </label>
              <div className="space-y-2">
                <button
                  onClick={() => setDifficulty('easy')}
                  className={`w-full text-left px-4 py-3 rounded-lg font-medium text-base transition-colors flex items-center justify-between cursor-pointer ${
                    difficulty === 'easy' ? 'bg-emerald-500 text-slate-950 font-bold shadow' : 'bg-slate-700/60 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <div>
                    <div className="font-bold">{t.difficulty.easy}</div>
                    <div className="text-xs opacity-90">{lang === 'es' ? 'Números simples (1 al 9)' : lang === 'fr' ? 'Chiffres simples (1 à 9)' : 'Simple numbers (1 to 9)'}</div>
                  </div>
                  <span className="text-xs bg-slate-900/30 px-2 py-0.5 rounded">{t.common.level1Desc}</span>
                </button>

                <button
                  onClick={() => setDifficulty('medium')}
                  className={`w-full text-left px-4 py-3 rounded-lg font-medium text-base transition-colors flex items-center justify-between cursor-pointer ${
                    difficulty === 'medium' ? 'bg-emerald-500 text-slate-950 font-bold shadow' : 'bg-slate-700/60 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <div>
                    <div className="font-bold">{t.difficulty.medium}</div>
                    <div className="text-xs opacity-90">{lang === 'es' ? 'Con llevadas (hasta 35)' : lang === 'fr' ? 'Avec retenue (jusqu\'à 35)' : 'With carry (up to 35)'}</div>
                  </div>
                  <span className="text-xs bg-slate-900/30 px-2 py-0.5 rounded">{t.common.level2Desc}</span>
                </button>

                <button
                  onClick={() => setDifficulty('hard')}
                  className={`w-full text-left px-4 py-3 rounded-lg font-medium text-base transition-colors flex items-center justify-between cursor-pointer ${
                    difficulty === 'hard' ? 'bg-emerald-500 text-slate-950 font-bold shadow' : 'bg-slate-700/60 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <div>
                    <div className="font-bold">{t.difficulty.hard}</div>
                    <div className="text-xs opacity-90">{lang === 'es' ? 'Operación triple / Dos cifras' : lang === 'fr' ? 'Opération triple / Deux chiffres' : '3-operands / Two-digit'}</div>
                  </div>
                  <span className="text-xs bg-slate-900/30 px-2 py-0.5 rounded">{t.common.level3Desc}</span>
                </button>
              </div>
            </div>

            {/* Operación */}
            <div className="bg-slate-800/80 p-5 rounded-xl border border-slate-700 space-y-3">
              <label className="block text-base font-bold text-amber-300">
                2. {lang === 'es' ? 'Operación' : lang === 'fr' ? 'Opération' : 'Operation'}
              </label>
              <div className="space-y-2">
                <button
                  onClick={() => setOpType('add')}
                  className={`w-full text-left px-4 py-3 rounded-lg font-medium text-base transition-colors flex items-center justify-between cursor-pointer ${
                    opType === 'add' ? 'bg-amber-500 text-slate-950 font-bold shadow' : 'bg-slate-700/60 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <span>{lang === 'es' ? 'Sumas (+)' : lang === 'fr' ? 'Additions (+)' : 'Addition (+)'}</span>
                  <span className="text-xl font-bold">+</span>
                </button>
                <button
                  onClick={() => setOpType('subtract')}
                  className={`w-full text-left px-4 py-3 rounded-lg font-medium text-base transition-colors flex items-center justify-between cursor-pointer ${
                    opType === 'subtract' ? 'bg-amber-500 text-slate-950 font-bold shadow' : 'bg-slate-700/60 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <span>{lang === 'es' ? 'Restas (-)' : lang === 'fr' ? 'Soustractions (-)' : 'Subtraction (-)'}</span>
                  <span className="text-xl font-bold">-</span>
                </button>
                <button
                  onClick={() => setOpType('mixed')}
                  className={`w-full text-left px-4 py-3 rounded-lg font-medium text-base transition-colors flex items-center justify-between cursor-pointer ${
                    opType === 'mixed' ? 'bg-amber-500 text-slate-950 font-bold shadow' : 'bg-slate-700/60 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <span>{lang === 'es' ? 'Combinadas (±)' : lang === 'fr' ? 'Mixtes (±)' : 'Mixed (±)'}</span>
                  <span className="text-xl font-bold">±</span>
                </button>
              </div>
            </div>
          </div>

          <div className="pt-4 flex justify-center">
            <button
              onClick={handleStartGame}
              className="px-10 py-4 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold text-xl rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer"
            >
              {t.common.startPlaying}
            </button>
          </div>
        </div>
      )}

      {/* VIEW: PLAYING */}
      {gameState === 'PLAYING' && problem && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-8 shadow-xl">
          <div className="flex flex-col justify-between space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 bg-slate-800/80 px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-base">
            <div className="font-semibold">
              {currentRound} / {totalRounds}
            </div>
            <div className="flex items-center gap-3 sm:gap-4 font-semibold">
              <span className="text-emerald-400">{t.common.hits}: {correctCount}</span>
              <span className="text-amber-300">{t.common.points}: {score}</span>
            </div>
          </div>

          {/* Equation Display */}
          <div className="bg-slate-800/90 rounded-2xl p-6 sm:p-10 border border-slate-700 text-center relative overflow-hidden shadow-inner">
            {feedback === 'correct' && (
              <div className="absolute inset-0 bg-emerald-950/85 flex items-center justify-center gap-3 text-emerald-300 text-3xl font-extrabold z-10 animate-in fade-in">
                <CheckCircle2 className="w-10 h-10 text-emerald-400" />
                <span>{t.common.completedTitle}</span>
              </div>
            )}
            {feedback === 'wrong' && (
              <div className="absolute inset-0 bg-rose-950/85 flex items-center justify-center gap-2 text-rose-200 text-2xl font-bold z-10 animate-in fade-in">
                <XCircle className="w-9 h-9 text-rose-400" />
                <span>= {problem.correctAnswer}</span>
              </div>
            )}

            <div className="text-4xl sm:text-6xl font-extrabold text-white flex items-center justify-center gap-3 py-2 font-mono tracking-tight">
              <span>{problem.displayText}</span>
              <span className="text-slate-500">=</span>
              <span className="text-amber-300">?</span>
            </div>
          </div>

          {/* 4 Large Choice Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {problem.choices.map((choice, idx) => (
              <button
                key={`choice-${idx}-${choice}`}
                onClick={() => handleAnswerSubmit(choice)}
                disabled={feedback !== 'idle'}
                className="py-5 sm:py-6 px-4 bg-slate-800 hover:bg-slate-700 active:bg-amber-500 active:text-slate-950 border-2 border-slate-700 hover:border-amber-400/60 rounded-2xl text-3xl sm:text-4xl font-extrabold text-white shadow-lg transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                {choice}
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
              <p className="text-slate-300 text-base">Has salido de la aplicación. Pulsa para continuar donde lo dejaste.</p>
            </div>
            <button
              onClick={() => {
                sound.playClick();
                setGameState('PLAYING');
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

          <div className="grid grid-cols-3 gap-4 w-full max-w-sm bg-slate-800/80 p-5 rounded-2xl border border-slate-700">
            <div>
              <div className="text-slate-400 text-xs">{t.common.hits}</div>
              <div className="text-2xl font-bold text-emerald-400">{correctCount}</div>
            </div>
            <div>
              <div className="text-slate-400 text-xs">{t.common.points}</div>
              <div className="text-2xl font-bold text-amber-300">{score}</div>
            </div>
            <div>
              <div className="text-slate-400 text-xs">{t.common.stars}</div>
              <div className="text-xl font-bold text-amber-400">
                {correctCount >= 8 ? '⭐⭐⭐' : correctCount >= 5 ? '⭐⭐' : '⭐'}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 pt-2">
            <button
              onClick={handleStartGame}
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
