import React, { useState } from 'react';
import { RotateCcw, Award, RefreshCw, ArrowLeft, Gamepad2, Play } from 'lucide-react';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { Language, DifficultyLevel } from '../../types';
import { translations } from '../../i18n/translations';
import { useGameTimeouts } from '../../hooks/useGameTimeouts';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

interface SequenceGameProps {
  lang?: Language;
  longDescription?: string;
  onBackToMenu: () => void;
  onGameCompleted?: (score: number, stars: number) => void;
}

const ALL_BUTTONS = [
  { id: 0, label: 'Verde', labelEn: 'Green', labelFr: 'Vert', bgActive: 'bg-emerald-400', bgIdle: 'bg-emerald-600', ring: 'ring-emerald-300' },
  { id: 1, label: 'Rojo', labelEn: 'Red', labelFr: 'Rouge', bgActive: 'bg-rose-400', bgIdle: 'bg-rose-600', ring: 'ring-rose-300' },
  { id: 2, label: 'Amarillo', labelEn: 'Yellow', labelFr: 'Jaune', bgActive: 'bg-amber-300', bgIdle: 'bg-amber-500', ring: 'ring-amber-200' },
  { id: 3, label: 'Azul', labelEn: 'Blue', labelFr: 'Bleu', bgActive: 'bg-sky-400', bgIdle: 'bg-sky-600', ring: 'ring-sky-300' },
  { id: 4, label: 'Morado', labelEn: 'Purple', labelFr: 'Violet', bgActive: 'bg-purple-400', bgIdle: 'bg-purple-600', ring: 'ring-purple-300' },
  { id: 5, label: 'Naranja', labelEn: 'Orange', labelFr: 'Orange', bgActive: 'bg-orange-400', bgIdle: 'bg-orange-500', ring: 'ring-orange-300' },
];

export const SequenceGame: React.FC<SequenceGameProps> = ({ lang = 'es', longDescription, onBackToMenu, onGameCompleted }) => {
  const t = translations[lang] || translations.es;
  const { setSafeTimeout, clearAllTimeouts, cancelPending } = useGameTimeouts();

  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'SUMMARY'>('SETUP');
  // Calibrated difficulty levels:
  // easy -> 3 buttons (Green, Red, Blue), relaxed pace (650ms), target 4
  // medium -> 4 buttons (Green, Red, Yellow, Blue), normal pace (450ms), target 6
  // hard -> 6 buttons (adds Purple and Orange!), dynamic pace (340ms), target 8
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [sequence, setSequence] = useState<number[]>([]);
  const [userStep, setUserStep] = useState<number>(0);
  const [activeButton, setActiveButton] = useState<number | null>(null);
  const [isPlayingBack, setIsPlayingBack] = useState<boolean>(false);
  const [round, setRound] = useState<number>(1);
  const [repeatCountRemaining, setRepeatCountRemaining] = useState<number>(3);

  const activeButtonsCount = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 4 : 6;
  const currentButtons = ALL_BUTTONS.slice(0, activeButtonsCount);

  const speedMs = difficulty === 'easy' ? 650 : difficulty === 'medium' ? 450 : 340;

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => {
      cancelPending();
      setActiveButton(null);
      setGameState('PAUSED');
    },
  });

  const startGame = () => {
    sound.playClick();
    clearAllTimeouts();
    const firstStep = Math.floor(Math.random() * activeButtonsCount);
    setSequence([firstStep]);
    setUserStep(0);
    setRound(1);
    setRepeatCountRemaining(3);
    setGameState('PLAYING');

    setSafeTimeout(() => {
      playSequence([firstStep]);
    }, 600);
  };

  const playSequence = (seqToPlay: number[]) => {
    clearAllTimeouts();
    setIsPlayingBack(true);
    let stepIndex = 0;

    const playNext = () => {
      if (stepIndex >= seqToPlay.length) {
        setIsPlayingBack(false);
        setUserStep(0);
        return;
      }

      const btnId = seqToPlay[stepIndex];
      setActiveButton(btnId);
      sound.playSimonTone(btnId);

      setSafeTimeout(() => {
        setActiveButton(null);
        stepIndex++;
        setSafeTimeout(playNext, speedMs * 0.5);
      }, speedMs);
    };

    playNext();
  };

  const handleRepeatSequence = () => {
    if (isPlayingBack || repeatCountRemaining <= 0 || gameState !== 'PLAYING') return;
    setRepeatCountRemaining(prev => prev - 1);
    playSequence(sequence);
  };

  const handleButtonClick = (btnId: number) => {
    if (isPlayingBack || gameState !== 'PLAYING') return;

    setActiveButton(btnId);
    sound.playSimonTone(btnId);
    setSafeTimeout(() => setActiveButton(null), 180);

    if (btnId === sequence[userStep]) {
      const nextUserStep = userStep + 1;
      setUserStep(nextUserStep);

      if (nextUserStep === sequence.length) {
        sound.playSuccess();
        const nextRound = round + 1;
        setRound(nextRound);

        const nextStep = Math.floor(Math.random() * activeButtonsCount);
        const nextSeq = [...sequence, nextStep];
        setSequence(nextSeq);

        setSafeTimeout(() => {
          playSequence(nextSeq);
        }, 850);
      }
    } else {
      sound.playError();
      finishGame();
    }
  };

  const finishGame = () => {
    clearAllTimeouts();
    setGameState('SUMMARY');
    const finalScore = round * 120;
    const target = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 6 : 8;
    const stars = round >= target ? 3 : round >= Math.ceil(target / 2) ? 2 : 1;
    storage.recordGameCompletion('simon-sequence', finalScore, stars);
    if (onGameCompleted) {
      onGameCompleted(finalScore, stars);
    }
  };

  const getButtonLabel = (btn: typeof ALL_BUTTONS[0]) => {
    if (lang === 'fr') return btn.labelFr;
    if (lang === 'en') return btn.labelEn;
    return btn.label;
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
              <Gamepad2 className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-white leading-none">
                {t.games['simon-sequence'].title}
              </h1>
              <p className="text-xs font-bold text-amber-400/80 uppercase tracking-wider mt-1">
                {lang === 'es' ? 'Memoria Secuencial' : lang === 'fr' ? 'Mémoire Séquentielle' : 'Sequential Memory'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {gameState === 'PLAYING' && (
            <button
              onClick={handleRepeatSequence}
              disabled={isPlayingBack || repeatCountRemaining <= 0}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 rounded-xl transition-colors text-sm font-bold cursor-pointer border border-amber-500/40 disabled:opacity-40"
            >
              <RefreshCw className="w-4 h-4 text-amber-400" />
              <span>{repeatCountRemaining}</span>
            </button>
          )}
        </div>
      </div>

      {/* VIEW: SETUP */}
      {gameState === 'SETUP' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <div className="w-20 h-20 bg-amber-500/20 rounded-3xl flex items-center justify-center mx-auto mb-6 border-2 border-amber-500/30 shadow-lg shadow-amber-500/10">
              <Gamepad2 className="w-10 h-10 text-amber-400" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
              {t.games['simon-sequence'].title}
            </h2>
            <p className="text-slate-300 text-lg sm:text-xl leading-relaxed max-w-2xl mx-auto font-medium">
              {longDescription || t.games['simon-sequence'].shortDescription}
            </p>
          </div>

          {/* 3 Difficulty Levels */}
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
                    {lang === 'es' ? '3 colores · Ritmo pausado' : lang === 'fr' ? '3 couleurs · Rythme posé' : '3 colors · Calm pace'}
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
                    {lang === 'es' ? '4 colores clásicos' : lang === 'fr' ? '4 couleurs classiques' : '4 classic colors'}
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
                    {lang === 'es' ? '6 colores · Reto de memoria' : lang === 'fr' ? '6 couleurs · Défi de mémoire' : '6 colors · Memory challenge'}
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
          <div className="flex flex-col items-center justify-between space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 bg-slate-800/80 px-6 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-base w-full max-w-sm">
            <div>
              {t.common.round}: <span className="font-bold text-amber-300 text-xl">{round}</span>
            </div>
            <div className="text-sm font-semibold">
              {isPlayingBack ? (
                <span className="text-sky-400 animate-pulse">{t.common.listen}...</span>
              ) : (
                <span className="text-emerald-400">OK</span>
              )}
            </div>
          </div>

          {/* Dynamic Grid: 3 buttons (1 col or 3 cols), 4 buttons (2x2), 6 buttons (3x2) */}
          <div
            className={`gap-3 sm:gap-4 w-full p-2 mx-auto ${
              difficulty === 'easy'
                ? 'grid grid-cols-3 max-w-md'
                : difficulty === 'medium'
                ? 'grid grid-cols-2 max-w-xs sm:max-w-sm aspect-square'
                : 'grid grid-cols-3 max-w-md'
            }`}
          >
            {currentButtons.map(btn => {
              const isActive = activeButton === btn.id;
              return (
                <button
                  key={btn.id}
                  onClick={() => handleButtonClick(btn.id)}
                  disabled={isPlayingBack}
                  className={`rounded-2xl sm:rounded-3xl transition-all duration-150 flex items-center justify-center p-4 border-4 shadow-xl cursor-pointer min-h-[90px] sm:min-h-[110px] ${
                    isActive
                      ? `${btn.bgActive} border-white ring-8 ${btn.ring} scale-102`
                      : `${btn.bgIdle} border-white/20 active:scale-95`
                  } disabled:cursor-not-allowed`}
                >
                  <span className="text-lg sm:text-xl font-extrabold text-white drop-shadow">
                    {getButtonLabel(btn)}
                  </span>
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
          <div className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300">
            <Play className="w-10 h-10 fill-current" />
          </div>

          <div className="space-y-1">
            <h2 className="text-3xl font-extrabold text-white">Partida en pausa</h2>
            <p className="text-slate-300 text-base">Has salido de la aplicación. Pulsa para escuchar la secuencia actual y seguir.</p>
          </div>

          <button
            onClick={() => {
              sound.playClick();
              setGameState('PLAYING');
              playSequence(sequence);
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
              <div className="text-slate-400 text-xs">{t.common.round}</div>
              <div className="text-2xl font-bold text-amber-300">{round - 1}</div>
            </div>
            <div>
              <div className="text-slate-400 text-xs">{t.common.stars}</div>
              <div className="text-xl font-bold text-amber-400">
                {round >= (difficulty === 'easy' ? 4 : difficulty === 'medium' ? 6 : 8) ? '⭐⭐⭐' : '⭐⭐'}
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
