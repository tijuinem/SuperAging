import React, { useState, useCallback } from 'react';
import { RotateCcw, Award, Lightbulb, Check, ArrowLeft, Search } from 'lucide-react';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { Language, DifficultyLevel } from '../../types';
import { translations } from '../../i18n/translations';

interface WordSearchGameProps {
  lang?: Language;
  longDescription?: string;
  onBackToMenu: () => void;
  onGameCompleted?: (score: number, stars: number) => void;
}

interface WordLocation {
  word: string;
  positions: { r: number; c: number }[];
}

const WORDS_BY_LANG: Record<Language, Record<DifficultyLevel, string[]>> = {
  es: {
    easy: ['SOL', 'LUNA', 'MAR'],
    medium: ['ROSA', 'PERA', 'AGUA', 'FLOR'],
    hard: ['MANZANA', 'FAMILIA', 'AMIGOS', 'JARDIN', 'MUSICA', 'VIAJE'],
  },
  en: {
    easy: ['SUN', 'MOON', 'SEA'],
    medium: ['ROSE', 'PEAR', 'BLUE', 'LEAF'],
    hard: ['GARDEN', 'FAMILY', 'FRIEND', 'FLOWER', 'SPRING', 'TRAVEL'],
  },
  fr: {
    easy: ['MER', 'CIEL', 'SOLEIL'],
    medium: ['ROSE', 'POIRE', 'EAU', 'FLEUR'],
    hard: ['JARDIN', 'FAMILLE', 'MAISON', 'AMITIE', 'NATURE', 'VOYAGE'],
  },
};

export const WordSearchGame: React.FC<WordSearchGameProps> = ({ lang = 'es', longDescription, onBackToMenu, onGameCompleted }) => {
  const t = translations[lang] || translations.es;

  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'SUMMARY'>('SETUP');
  // 3 calibrated difficulty levels:
  // easy -> 6x6, 3 words, horizontal only
  // medium -> 8x8, 4 words, horizontal and vertical
  // hard -> 10x10, 6 words, horizontal, vertical & diagonal
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [grid, setGrid] = useState<string[][]>([]);
  const [placedWords, setPlacedWords] = useState<WordLocation[]>([]);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [selectedCells, setSelectedCells] = useState<{ r: number; c: number }[]>([]);
  const [startCell, setStartCell] = useState<{ r: number; c: number } | null>(null);
  const [hintsRemaining, setHintsRemaining] = useState<number>(3);
  const [hintedCell, setHintedCell] = useState<{ r: number; c: number } | null>(null);

  const gridSize = difficulty === 'easy' ? 6 : difficulty === 'medium' ? 8 : 10;

  // Generate board
  const generateBoard = useCallback(() => {
    sound.playClick();
    const wordsList = WORDS_BY_LANG[lang]?.[difficulty] || WORDS_BY_LANG.es[difficulty];
    const newGrid: string[][] = Array(gridSize).fill(null).map(() => Array(gridSize).fill(''));
    const wordLocations: WordLocation[] = [];

    wordsList.forEach(word => {
      let placed = false;
      let attempts = 0;

      while (!placed && attempts < 150) {
        attempts++;
        // Orientation options based on difficulty
        const orient = difficulty === 'easy'
          ? 'H'
          : difficulty === 'medium'
          ? (Math.random() > 0.5 ? 'H' : 'V')
          : (Math.random() > 0.6 ? 'H' : Math.random() > 0.4 ? 'V' : 'D');

        const maxRow = orient === 'H' ? gridSize : gridSize - word.length;
        const maxCol = orient === 'V' ? gridSize : gridSize - word.length;

        if (maxRow <= 0 || maxCol <= 0) continue;

        const startR = Math.floor(Math.random() * maxRow);
        const startC = Math.floor(Math.random() * maxCol);

        let fits = true;
        const positions: { r: number; c: number }[] = [];

        for (let i = 0; i < word.length; i++) {
          const r = orient === 'H' ? startR : startR + i;
          const c = orient === 'V' ? startC : startC + i;
          const currentLetter = newGrid[r][c];

          if (currentLetter !== '' && currentLetter !== word[i]) {
            fits = false;
            break;
          }
          positions.push({ r, c });
        }

        if (fits) {
          positions.forEach((pos, i) => {
            newGrid[pos.r][pos.c] = word[i];
          });
          wordLocations.push({ word, positions });
          placed = true;
        }
      }
    });

    const alphabet = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (newGrid[r][c] === '') {
          newGrid[r][c] = alphabet[Math.floor(Math.random() * alphabet.length)];
        }
      }
    }

    setGrid(newGrid);
    setPlacedWords(wordLocations);
    setFoundWords([]);
    setSelectedCells([]);
    setStartCell(null);
    setHintedCell(null);
    setHintsRemaining(3);
    setGameState('PLAYING');
  }, [difficulty, gridSize, lang]);

  // Cell Click Handler
  const handleCellClick = (r: number, c: number) => {
    sound.playClick();
    setHintedCell(null);

    if (!startCell) {
      setStartCell({ r, c });
      setSelectedCells([{ r, c }]);
    } else {
      const endCell = { r, c };
      const path: { r: number; c: number }[] = [];

      // Check Horizontal
      if (startCell.r === endCell.r) {
        const minC = Math.min(startCell.c, endCell.c);
        const maxC = Math.max(startCell.c, endCell.c);
        for (let col = minC; col <= maxC; col++) {
          path.push({ r: startCell.r, c: col });
        }
      }
      // Check Vertical
      else if (startCell.c === endCell.c) {
        const minR = Math.min(startCell.r, endCell.r);
        const maxR = Math.max(startCell.r, endCell.r);
        for (let row = minR; row <= maxR; row++) {
          path.push({ r: row, c: startCell.c });
        }
      }
      // Check Diagonal
      else if (Math.abs(startCell.r - endCell.r) === Math.abs(startCell.c - endCell.c)) {
        const len = Math.abs(startCell.r - endCell.r);
        const stepR = endCell.r > startCell.r ? 1 : -1;
        const stepC = endCell.c > startCell.c ? 1 : -1;
        for (let i = 0; i <= len; i++) {
          path.push({ r: startCell.r + (i * stepR), c: startCell.c + (i * stepC) });
        }
      } else {
        setStartCell({ r, c });
        setSelectedCells([{ r, c }]);
        return;
      }

      const formedWordForward = path.map(p => grid[p.r][p.c]).join('');
      const formedWordBackward = path.map(p => grid[p.r][p.c]).reverse().join('');

      const matchedLocation = placedWords.find(
        pw =>
          !foundWords.includes(pw.word) &&
          (pw.word === formedWordForward || pw.word === formedWordBackward)
      );

      if (matchedLocation) {
        sound.playSuccess();
        const nextFound = [...foundWords, matchedLocation.word];
        setFoundWords(nextFound);
        setSelectedCells([]);
        setStartCell(null);

        speech.speak(matchedLocation.word, lang);

        if (nextFound.length === placedWords.length) {
          handleVictory();
        }
      } else {
        setSelectedCells([]);
        setStartCell(null);
      }
    }
  };

  const handleUseHint = () => {
    if (hintsRemaining <= 0 || gameState !== 'PLAYING') return;

    const unfound = placedWords.filter(pw => !foundWords.includes(pw.word));
    if (unfound.length === 0) return;

    sound.playTone(660, 'triangle', 0.2);
    setHintsRemaining(prev => prev - 1);
    const target = unfound[0];
    setHintedCell(target.positions[0]);
  };

  const handleVictory = () => {
    sound.playVictory();
    setGameState('SUMMARY');

    const score = 500;
    const stars = 3;
    storage.recordGameCompletion('word-search', score, stars);
    if (onGameCompleted) {
      onGameCompleted(score, stars);
    }
  };

  const isCellInFoundWord = (r: number, c: number) => {
    return placedWords.some(pw =>
      foundWords.includes(pw.word) && pw.positions.some(pos => pos.r === r && pos.c === c)
    );
  };

  const isCellSelected = (r: number, c: number) => {
    return selectedCells.some(cell => cell.r === r && cell.c === c);
  };

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Top Header Bar */}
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
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 bg-sky-500/20 rounded-xl border border-sky-400/20 shadow-inner shrink-0">
              <Search className="w-6 h-6 text-sky-400" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight leading-none truncate">
                {t.games['word-search'].title}
              </h1>
              <p className="text-xs sm:text-sm font-bold text-sky-400/80 uppercase tracking-wide sm:tracking-wider mt-1.5 break-words">
                {lang === 'es' ? 'Atención y Lenguaje' : lang === 'fr' ? 'Attention et Langage' : 'Attention & Language'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 ml-auto">
          {gameState === 'PLAYING' && (
            <button
              onClick={handleUseHint}
              disabled={hintsRemaining <= 0}
              className="flex items-center gap-2 px-5 py-2.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 rounded-xl transition-all text-sm font-black cursor-pointer border border-amber-500/40 disabled:opacity-40 shadow-lg shadow-amber-900/20"
            >
              <Lightbulb className="w-5 h-5 text-amber-400" />
              <span>{t.common.hint} ({hintsRemaining})</span>
            </button>
          )}
        </div>
      </div>

      {/* VIEW: SETUP */}
      {gameState === 'SETUP' && (
        <div className="bg-slate-800/60 border border-slate-700/80 rounded-3xl p-8 sm:p-12 space-y-10 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-4">
            <div className="w-20 h-20 bg-gradient-to-tr from-sky-500 to-indigo-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-sky-500/20">
              <Search className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
              {t.games['word-search'].title}
            </h2>
            <p className="text-slate-300 text-lg sm:text-xl leading-relaxed max-w-2xl mx-auto font-medium">
              {longDescription || t.games['word-search'].shortDescription}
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
                  <div className="text-xs opacity-90">{lang === 'es' ? '6x6 · 3 palabras horizontales' : lang === 'fr' ? '6x6 · 3 mots horizontaux' : '6x6 · 3 horizontal words'}</div>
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
                  <div className="text-xs opacity-90">{lang === 'es' ? '8x8 · 4 palabras' : lang === 'fr' ? '8x8 · 4 mots' : '8x8 · 4 words'}</div>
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
                  <div className="text-xs opacity-90">{lang === 'es' ? '10x10 · 6 palabras (gran reto)' : lang === 'fr' ? '10x10 · 6 mots (grand défi)' : '10x10 · 6 words (large grid)'}</div>
                </div>
                <span className="text-xs bg-slate-900/30 px-2 py-1 rounded">{t.common.level3Desc}</span>
              </button>
            </div>
          </div>

          <div className="pt-4 flex justify-center">
            <button
              onClick={generateBoard}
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
          <div className="flex flex-col md:flex-row gap-8 items-center justify-center">
          <div className="bg-slate-800/90 p-3 sm:p-4 rounded-2xl border border-slate-700 shadow-xl inline-block overflow-x-auto">
            <div
              className="grid gap-1.5 sm:gap-2"
              style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
            >
              {grid.map((row, r) =>
                row.map((letter, c) => {
                  const inFound = isCellInFoundWord(r, c);
                  const isSel = isCellSelected(r, c);
                  const isHint = hintedCell && hintedCell.r === r && hintedCell.c === c;

                  return (
                    <button
                      key={`cell-${r}-${c}`}
                      onClick={() => handleCellClick(r, c)}
                      className={`rounded-xl flex items-center justify-center transition-all cursor-pointer font-mono font-extrabold ${
                        gridSize >= 10
                          ? 'w-8 h-8 sm:w-10 sm:h-10 text-lg sm:text-xl'
                          : 'w-9 h-9 sm:w-11 sm:h-11 text-xl sm:text-2xl'
                      } ${
                        isHint
                          ? 'bg-amber-400 text-slate-950 ring-4 ring-amber-300 animate-bounce'
                          : inFound
                          ? 'bg-emerald-600/90 text-white border border-emerald-400'
                          : isSel
                          ? 'bg-sky-500 text-slate-950 ring-2 ring-sky-300'
                          : 'bg-slate-700/70 hover:bg-slate-650 text-slate-100 border border-slate-700 active:scale-95'
                      }`}
                    >
                      {letter}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Words checklist */}
          <div className="w-full md:w-56 bg-slate-800/80 p-5 rounded-2xl border border-slate-700 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-700 pb-2">
              <span className="font-bold text-amber-300 text-base">{foundWords.length} / {placedWords.length}</span>
            </div>

            <div className="space-y-1.5">
              {placedWords.map(pw => {
                const isFound = foundWords.includes(pw.word);
                return (
                  <div
                    key={`word-${pw.word}`}
                    className={`flex items-center justify-between p-2 rounded-xl border text-sm font-bold transition-all ${
                      isFound
                        ? 'bg-emerald-950/60 border-emerald-600/50 text-emerald-300 line-through opacity-70'
                        : 'bg-slate-700/50 border-slate-650 text-white'
                    }`}
                  >
                    <span>{pw.word}</span>
                    {isFound && <Check className="w-4 h-4 text-emerald-400" />}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        </div>
      )}

      {/* VIEW: SUMMARY */}
      {gameState === 'SUMMARY' && (
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-8 sm:p-12 shadow-2xl text-center">
          <div className="flex flex-col items-center justify-center text-center space-y-8">
          <div className="w-20 h-20 rounded-3xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-900/20">
            <Award className="w-12 h-12" />
          </div>

          <div className="space-y-3">
            <h2 className="text-4xl font-black text-white tracking-tight">{t.common.completedTitle}</h2>
            <p className="text-slate-300 text-lg max-w-2xl mx-auto">{t.common.completedDesc}</p>
          </div>

          <div className="grid grid-cols-2 gap-8 w-full max-w-lg bg-slate-900/60 p-8 rounded-2xl border border-slate-700/50 shadow-inner">
            <div>
              <div className="text-slate-400 text-xs font-black uppercase tracking-widest mb-2">{t.common.hits}</div>
              <div className="text-3xl font-black text-emerald-400">{placedWords.length}</div>
            </div>
            <div>
              <div className="text-slate-400 text-xs font-black uppercase tracking-widest mb-2">{t.common.stars}</div>
              <div className="text-2xl font-black text-amber-400">⭐⭐⭐</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 pt-2">
            <button
              onClick={generateBoard}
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
