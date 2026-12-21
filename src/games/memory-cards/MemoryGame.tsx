import React, { useState, useEffect, useCallback, useRef } from 'react';
import { RotateCcw, Award, Lightbulb, Sparkles, ArrowLeft, Brain, Play } from 'lucide-react';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { Language, DifficultyLevel } from '../../types';
import { translations } from '../../i18n/translations';
import { useGameTimeouts } from '../../hooks/useGameTimeouts';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

interface MemoryGameProps {
  lang?: Language;
  longDescription?: string;
  onBackToMenu: () => void;
  onGameCompleted?: (score: number, stars: number) => void;
}

interface MemoryCardItem {
  id: string;
  icon: string;
  label: string;
  pairKey: string;
  isFlipped: boolean;
  isMatched: boolean;
}

const ITEMS_THEME = {
  es: [
    { icon: '🍎', label: 'Manzana' },
    { icon: '🍌', label: 'Plátano' },
    { icon: '🍓', label: 'Fresa' },
    { icon: '🍊', label: 'Naranja' },
    { icon: '🍇', label: 'Uvas' },
    { icon: '🍉', label: 'Sandía' },
    { icon: '🥑', label: 'Aguacate' },
    { icon: '🍒', label: 'Cerezas' },
    { icon: '🍍', label: 'Piña' },
    { icon: '🥝', label: 'Kiwi' },
  ],
  en: [
    { icon: '🍎', label: 'Apple' },
    { icon: '🍌', label: 'Banana' },
    { icon: '🍓', label: 'Strawberry' },
    { icon: '🍊', label: 'Orange' },
    { icon: '🍇', label: 'Grapes' },
    { icon: '🍉', label: 'Watermelon' },
    { icon: '🥑', label: 'Avocado' },
    { icon: '🍒', label: 'Cherries' },
    { icon: '🍍', label: 'Pineapple' },
    { icon: '🥝', label: 'Kiwi' },
  ],
  fr: [
    { icon: '🍎', label: 'Pomme' },
    { icon: '🍌', label: 'Banane' },
    { icon: '🍓', label: 'Fraise' },
    { icon: '🍊', label: 'Orange' },
    { icon: '🍇', label: 'Raisin' },
    { icon: '🍉', label: 'Pastèque' },
    { icon: '🥑', label: 'Avocat' },
    { icon: '🍒', label: 'Cerises' },
    { icon: '🍍', label: 'Ananas' },
    { icon: '🥝', label: 'Kiwi' },
  ],
};

export const MemoryGame: React.FC<MemoryGameProps> = ({ lang = 'es', longDescription, onBackToMenu, onGameCompleted }) => {
  const t = translations[lang] || translations.es;
  const { setSafeTimeout, clearAllTimeouts, cancelPending } = useGameTimeouts();

  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'SUMMARY'>('SETUP');
  // 3 difficulty levels:
  // easy -> 6 cards (3 pairs)
  // medium -> 12 cards (6 pairs)
  // hard -> 16 cards (8 pairs)
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [cards, setCards] = useState<MemoryCardItem[]>([]);
  const [flippedCards, setFlippedCards] = useState<number[]>([]);
  const [matchedPairsCount, setMatchedPairsCount] = useState<number>(0);
  const [movesCount, setMovesCount] = useState<number>(0);
  const [hintsRemaining, setHintsRemaining] = useState<number>(3);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [startTime, setStartTime] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  // Acumulado previo: al pausar se guarda el tiempo jugado y el cronómetro se congela
  const elapsedAtPauseRef = useRef<number>(0);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => {
      speech.stop();
      cancelPending();
      setIsLocked(false);
      elapsedAtPauseRef.current = Math.floor((Date.now() - startTime) / 1000);
      setGameState('PAUSED');
    },
  });

  const cardCount = difficulty === 'easy' ? 6 : difficulty === 'medium' ? 12 : 18;

  // Initialize deck
  const startNewGame = useCallback(() => {
    sound.playClick();
    const source = ITEMS_THEME[lang] || ITEMS_THEME.es;
    const pairsNeeded = cardCount / 2;
    const selectedItems = source.slice(0, pairsNeeded);

    const deck: MemoryCardItem[] = [];
    selectedItems.forEach((item, index) => {
      deck.push({
        id: `card-${index}-a`,
        icon: item.icon,
        label: item.label,
        pairKey: item.label,
        isFlipped: false,
        isMatched: false,
      });
      deck.push({
        id: `card-${index}-b`,
        icon: item.icon,
        label: item.label,
        pairKey: item.label,
        isFlipped: false,
        isMatched: false,
      });
    });

    const shuffled = deck.sort(() => Math.random() - 0.5);

    setCards(shuffled);
    setFlippedCards([]);
    setMatchedPairsCount(0);
    setMovesCount(0);
    setHintsRemaining(3);
    setIsLocked(false);
    setStartTime(Date.now());
    setElapsedSeconds(0);
    elapsedAtPauseRef.current = 0;
    setGameState('PLAYING');
  }, [cardCount, lang]);

  // Timer (se congela en pausa)
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const interval = setInterval(() => {
      setElapsedSeconds(elapsedAtPauseRef.current + Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [gameState, startTime]);

  // Card click handler
  const handleCardClick = (index: number) => {
    if (isLocked) return;
    if (cards[index].isFlipped || cards[index].isMatched) return;
    if (flippedCards.length === 2) return;

    sound.playFlip();

    const newCards = [...cards];
    newCards[index].isFlipped = true;
    setCards(newCards);

    const nextFlipped = [...flippedCards, index];
    setFlippedCards(nextFlipped);

    if (nextFlipped.length === 2) {
      setMovesCount(prev => prev + 1);
      const [firstIdx, secondIdx] = nextFlipped;
      const firstCard = newCards[firstIdx];
      const secondCard = newCards[secondIdx];

      if (firstCard.pairKey === secondCard.pairKey) {
        sound.playSuccess();
        setSafeTimeout(() => {
          newCards[firstIdx].isMatched = true;
          newCards[secondIdx].isMatched = true;
          setCards([...newCards]);
          setFlippedCards([]);
          const newPairsFound = matchedPairsCount + 1;
          setMatchedPairsCount(newPairsFound);

          speech.speak(firstCard.label, lang);

          if (newPairsFound === cardCount / 2) {
            handleVictory(movesCount + 1);
          }
        }, 400);
      } else {
        setIsLocked(true);
        setSafeTimeout(() => {
          sound.playTone(240, 'sine', 0.08);
          newCards[firstIdx].isFlipped = false;
          newCards[secondIdx].isFlipped = false;
          setCards([...newCards]);
          setFlippedCards([]);
          setIsLocked(false);
        }, 900);
      }
    }
  };

  // Hint logic
  const handleUseHint = () => {
    if (hintsRemaining <= 0 || isLocked || gameState !== 'PLAYING') return;

    sound.playTone(600, 'triangle', 0.2);
    setHintsRemaining(prev => prev - 1);
    setIsLocked(true);

    const unmatched = cards.filter(c => !c.isMatched);
    if (unmatched.length === 0) return;
    const targetKey = unmatched[0].pairKey;

    const indicesToReveal: number[] = [];
    cards.forEach((c, idx) => {
      if (c.pairKey === targetKey) {
        indicesToReveal.push(idx);
      }
    });

    const tempCards = cards.map((c, i) =>
      indicesToReveal.includes(i) ? { ...c, isFlipped: true } : c
    );
    setCards(tempCards);

    setSafeTimeout(() => {
      const resetCards = cards.map((c, i) =>
        indicesToReveal.includes(i) ? { ...c, isFlipped: false } : c
      );
      setCards(resetCards);
      setIsLocked(false);
    }, 1200);
  };

  // Victory Handler
  const handleVictory = (finalMoves: number) => {
    clearAllTimeouts();
    sound.playVictory();
    setGameState('SUMMARY');

    const pairs = cardCount / 2;
    let stars = 1;
    if (finalMoves <= pairs * 1.5) stars = 3;
    else if (finalMoves <= pairs * 2.2) stars = 2;

    const baseScore = pairs * 200;
    const penalty = Math.max(0, (finalMoves - pairs) * 20);
    const finalScore = Math.max(100, baseScore - penalty);

    storage.recordGameCompletion('memory-cards', finalScore, stars, elapsedSeconds);
    if (onGameCompleted) {
      onGameCompleted(finalScore, stars);
    }
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins}:${remainder < 10 ? '0' : ''}${remainder}`;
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
            <div className="p-2 bg-emerald-500/20 rounded-lg">
              <Brain className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-white leading-none">
                {t.games['memory-cards'].title}
              </h1>
              <p className="text-xs font-bold text-emerald-400/80 uppercase tracking-wider mt-1">
                {lang === 'es' ? 'Memoria Visual' : lang === 'fr' ? 'Mémoire Visuelle' : 'Visual Memory'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {gameState === 'PLAYING' && (
            <button
              onClick={handleUseHint}
              disabled={hintsRemaining <= 0 || isLocked}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 rounded-xl transition-colors text-sm font-bold cursor-pointer border border-amber-500/40 disabled:opacity-40"
            >
              <Lightbulb className="w-5 h-5 text-amber-400" />
              <span>{t.common.hint} ({hintsRemaining})</span>
            </button>
          )}
        </div>
      </div>

      {/* VIEW: SETUP */}
      {gameState === 'SETUP' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <div className="w-20 h-20 bg-emerald-500/20 rounded-3xl flex items-center justify-center mx-auto mb-6 border-2 border-emerald-500/30 shadow-lg shadow-emerald-500/10">
              <Brain className="w-10 h-10 text-emerald-400" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
              {t.games['memory-cards'].title}
            </h2>
            <p className="text-slate-300 text-lg sm:text-xl leading-relaxed max-w-2xl mx-auto font-medium">
              {longDescription || t.games['memory-cards'].shortDescription}
            </p>
          </div>

          {/* 3 Difficulty Levels */}
          <div className="max-w-md mx-auto w-full bg-slate-800/80 p-6 rounded-3xl border border-slate-700/50 space-y-4 shadow-inner">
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
                  <div className="text-xs opacity-90">{lang === 'es' ? '6 cartas (3 parejas)' : lang === 'fr' ? '6 cartes (3 paires)' : '6 cards (3 pairs)'}</div>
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
                  <div className="text-xs opacity-90">{lang === 'es' ? '12 cartas (6 parejas)' : lang === 'fr' ? '12 cartes (6 paires)' : '12 cards (6 pairs)'}</div>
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
                  <div className="text-xs opacity-90">{lang === 'es' ? '18 cartas (9 parejas)' : lang === 'fr' ? '18 cartes (9 paires)' : '18 cards (9 pairs)'}</div>
                </div>
                <span className="text-xs bg-slate-900/30 px-2 py-1 rounded">{t.common.level3Desc}</span>
              </button>
            </div>
          </div>

          <div className="pt-4 flex justify-center">
            <button
              onClick={startNewGame}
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
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 bg-slate-800/80 px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-sm sm:text-base font-medium">
            <div>
              {matchedPairsCount} / {cardCount / 2}
            </div>
            <div>
              {t.common.attempts}: <span className="font-bold text-amber-300">{movesCount}</span>
            </div>
            <div>
              {t.common.time}: <span className="font-bold text-sky-400 font-mono">{formatTime(elapsedSeconds)}</span>
            </div>
          </div>

          <div
            className={`grid gap-2 sm:gap-3 mx-auto w-full max-w-2xl py-2 ${
              cardCount === 6
                ? 'grid-cols-3'
                : cardCount === 12
                ? 'grid-cols-3 sm:grid-cols-4'
                : 'grid-cols-3 sm:grid-cols-6'
            }`}
          >
            {cards.map((card, idx) => {
              const isRevealed = card.isFlipped || card.isMatched;
              return (
                <button
                  key={card.id}
                  onClick={() => handleCardClick(idx)}
                  disabled={card.isMatched || isLocked}
                  aria-label={isRevealed ? `${card.label}` : 'Carta'}
                  className={`aspect-square sm:aspect-[4/5] rounded-2xl flex flex-col items-center justify-center p-2 text-center transition-all transform duration-200 border-2 cursor-pointer ${
                    card.isMatched
                      ? 'bg-emerald-950/70 border-emerald-500/80 scale-95 opacity-80'
                      : isRevealed
                      ? 'bg-slate-800 border-amber-400 shadow-xl'
                      : 'bg-slate-800 hover:bg-slate-750 border-slate-700 hover:border-slate-500 shadow active:scale-95'
                  }`}
                >
                  {isRevealed ? (
                    <div className="flex flex-col items-center justify-center space-y-1">
                      <span className="text-4xl sm:text-5xl">{card.icon}</span>
                      <span className="text-xs sm:text-sm font-bold text-white tracking-wide">
                        {card.label}
                      </span>
                    </div>
                  ) : (
                    <Sparkles className="w-8 h-8 text-amber-400/50" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
        </div>
      )}

      {/* VIEW: PAUSED */}
      {gameState === 'PAUSED' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-8 sm:p-12 shadow-xl">
          <div className="flex flex-col items-center justify-center text-center space-y-8">
            <div className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-emerald-300">
              <Play className="w-10 h-10 fill-current" />
            </div>
            <div className="space-y-1">
              <h2 className="text-3xl font-extrabold text-white">Partida en pausa</h2>
              <p className="text-slate-300 text-base">Has salido de la aplicación. Pulsa para continuar donde lo dejaste.</p>
            </div>
            <button
              onClick={() => {
                sound.playClick();
                setStartTime(Date.now());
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
          <div className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-emerald-300">
            <Award className="w-12 h-12" />
          </div>

          <div className="space-y-1">
            <h2 className="text-3xl font-extrabold text-white">{t.common.completedTitle}</h2>
            <p className="text-slate-300 text-base">{t.common.completedDesc}</p>
          </div>

          <div className="grid grid-cols-3 gap-4 w-full max-w-sm bg-slate-800/80 p-5 rounded-2xl border border-slate-700">
            <div>
              <div className="text-slate-400 text-xs">{t.common.attempts}</div>
              <div className="text-2xl font-bold text-amber-300">{movesCount}</div>
            </div>
            <div>
              <div className="text-slate-400 text-xs">{t.common.time}</div>
              <div className="text-2xl font-bold text-sky-400 font-mono">{formatTime(elapsedSeconds)}</div>
            </div>
            <div>
              <div className="text-slate-400 text-xs">{t.common.stars}</div>
              <div className="text-xl font-bold text-amber-400">⭐⭐⭐</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 pt-2">
            <button
              onClick={startNewGame}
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
