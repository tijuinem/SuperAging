import React, { useState, useEffect, useRef } from 'react';
import {
  RotateCcw,
  Volume2,
  RefreshCw,
  HelpCircle,
  Play,
  Trophy,
  Star,
  Sparkles,
  Award,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { BaseGameProps, DifficultyLevel, Language } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { animalSounds } from '../../services/animalSounds';
import { useGameTimeouts } from '../../hooks/useGameTimeouts';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

interface AnimalDef {
  id: string;
  name: { es: string; en: string; fr: string };
  soundText: { es: string; en: string; fr: string };
  emoji: string;
  badgeBg: string;
  badgeBorder: string;
  activeGlow: string;
  accentColor: string;
  ringClass: string;
}

export const ANIMALS: AnimalDef[] = [
  {
    id: 'perro',
    name: { es: 'Perro', en: 'Dog', fr: 'Chien' },
    soundText: { es: '¡Guau!', en: 'Woof!', fr: 'Ouaf !' },
    emoji: '🐶',
    badgeBg: 'bg-sky-950/80',
    badgeBorder: 'border-sky-500/60',
    activeGlow: 'bg-sky-950/80 border-sky-300 ring-4 ring-sky-300/70 shadow-[0_0_35px_rgba(56,189,248,0.7)]',
    accentColor: '#38bdf8',
    ringClass: 'border-sky-400 text-sky-400',
  },
  {
    id: 'gato',
    name: { es: 'Gato', en: 'Cat', fr: 'Chat' },
    soundText: { es: '¡Miau!', en: 'Meow!', fr: 'Miaou !' },
    emoji: '🐱',
    badgeBg: 'bg-orange-950/80',
    badgeBorder: 'border-orange-500/60',
    activeGlow: 'bg-orange-950/80 border-orange-300 ring-4 ring-orange-300/70 shadow-[0_0_35px_rgba(251,146,60,0.7)]',
    accentColor: '#fb923c',
    ringClass: 'border-orange-400 text-orange-400',
  },
  {
    id: 'vaca',
    name: { es: 'Vaca', en: 'Cow', fr: 'Vache' },
    soundText: { es: '¡Muuu!', en: 'Moo!', fr: 'Meuh !' },
    emoji: '🐮',
    badgeBg: 'bg-rose-950/80',
    badgeBorder: 'border-rose-500/60',
    activeGlow: 'bg-rose-950/80 border-rose-300 ring-4 ring-rose-300/70 shadow-[0_0_35px_rgba(244,63,94,0.7)]',
    accentColor: '#f43f5e',
    ringClass: 'border-rose-400 text-rose-400',
  },
  {
    id: 'pato',
    name: { es: 'Pato', en: 'Duck', fr: 'Canard' },
    soundText: { es: '¡Cuak!', en: 'Quack!', fr: 'Coin !' },
    emoji: '🦆',
    badgeBg: 'bg-amber-950/80',
    badgeBorder: 'border-amber-500/60',
    activeGlow: 'bg-amber-950/80 border-amber-300 ring-4 ring-amber-300/70 shadow-[0_0_35px_rgba(250,204,21,0.7)]',
    accentColor: '#facc15',
    ringClass: 'border-amber-400 text-amber-400',
  },
  {
    id: 'oveja',
    name: { es: 'Oveja', en: 'Sheep', fr: 'Mouton' },
    soundText: { es: '¡Beee!', en: 'Baa!', fr: 'Bêê !' },
    emoji: '🐑',
    badgeBg: 'bg-purple-950/80',
    badgeBorder: 'border-purple-500/60',
    activeGlow: 'bg-purple-950/80 border-purple-300 ring-4 ring-purple-300/70 shadow-[0_0_35px_rgba(168,85,247,0.7)]',
    accentColor: '#a855f7',
    ringClass: 'border-purple-400 text-purple-400',
  },
  {
    id: 'rana',
    name: { es: 'Rana', en: 'Frog', fr: 'Grenouille' },
    soundText: { es: '¡Croac!', en: 'Ribbit!', fr: 'Croâ !' },
    emoji: '🐸',
    badgeBg: 'bg-emerald-950/80',
    badgeBorder: 'border-emerald-500/60',
    activeGlow: 'bg-emerald-950/80 border-emerald-300 ring-4 ring-emerald-300/70 shadow-[0_0_35px_rgba(52,211,153,0.7)]',
    accentColor: '#34d399',
    ringClass: 'border-emerald-400 text-emerald-400',
  },
];

export const SimonAnimalesGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  const { setSafeTimeout, clearAllTimeouts, cancelPending } = useGameTimeouts();

  // State
  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'SUMMARY'>('SETUP');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [sequence, setSequence] = useState<number[]>([]);
  const [userStep, setUserStep] = useState<number>(0);
  const [activeAnimalIndex, setActiveAnimalIndex] = useState<number | null>(null);
  const [soundWaveText, setSoundWaveText] = useState<string | null>(null);
  const [isPlayingBack, setIsPlayingBack] = useState<boolean>(false);
  const [round, setRound] = useState<number>(1);
  const [repeatCountRemaining, setRepeatCountRemaining] = useState<number>(3);
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [score, setScore] = useState<number>(0);
  const [earnedStars, setEarnedStars] = useState<number>(0);

  // Active animals count based on difficulty (equal to SequenceGame)
  // easy -> 3 animals (Perro, Gato, Vaca)
  // medium -> 4 animals (Perro, Gato, Vaca, Pato)
  // hard -> 6 animals (+ Oveja, Rana)
  const activeAnimalsCount = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 4 : 6;
  const currentAnimals = ANIMALS.slice(0, activeAnimalsCount);

  // Calibrated playback speed (in ms)
  const speedMs = difficulty === 'easy' ? 700 : difficulty === 'medium' ? 520 : 380;

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => {
      speech.stop();
      cancelPending();
      setActiveAnimalIndex(null);
      setSoundWaveText(null);
      setGameState('PAUSED');
    },
  });

  // Speak Instruction Helper
  const speakInstructions = () => {
    let msg = '';
    if (difficulty === 'easy') {
      msg =
        'Nivel Fácil: Juegas con 3 animales. Escucha los sonidos y memoriza el orden en que se mueven y cantan. Luego pulsa los animales en esa misma secuencia.';
    } else if (difficulty === 'medium') {
      msg =
        'Nivel Medio: Juegas con 4 animales. Presta atención al orden en que cantan y repite la cadena de sonidos.';
    } else {
      msg =
        'Nivel Experto: Seis animales en juego a un ritmo más vivo. Si lo necesitas, puedes pulsar el botón de repetir secuencia.';
    }
    speech.speak(msg);
  };

  // Trigger sound & visual effect for an animal
  const triggerAnimalAudio = (index: number) => {
    const animal = ANIMALS[index];
    if (!animal) return;

    animalSounds.playAnimalSound(animal.id);
    const soundText = animal.soundText[lang as 'es' | 'en' | 'fr'] || animal.soundText.es;
    setSoundWaveText(soundText);
    setSafeTimeout(() => {
      setSoundWaveText(null);
    }, 450);
  };

  // Start new game
  const startGame = () => {
    sound.playClick();
    clearAllTimeouts();
    const firstStep = Math.floor(Math.random() * activeAnimalsCount);
    setSequence([firstStep]);
    setUserStep(0);
    setRound(1);
    setRepeatCountRemaining(3);
    setGameState('PLAYING');

    setSafeTimeout(() => {
      playSequence([firstStep]);
    }, 700);
  };

  // Playback sequence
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

      const animalIdx = seqToPlay[stepIndex];
      setActiveAnimalIndex(animalIdx);
      triggerAnimalAudio(animalIdx);

      setSafeTimeout(() => {
        setActiveAnimalIndex(null);
        stepIndex++;
        setSafeTimeout(playNext, speedMs * 0.45);
      }, speedMs);
    };

    playNext();
  };

  // Repeat sequence button
  const handleRepeatSequence = () => {
    if (isPlayingBack || repeatCountRemaining <= 0 || gameState !== 'PLAYING') return;
    sound.playClick();
    setRepeatCountRemaining(prev => prev - 1);
    playSequence(sequence);
  };

  // Handle user tapping an animal
  const handleAnimalClick = (index: number) => {
    if (isPlayingBack || gameState !== 'PLAYING') return;

    setActiveAnimalIndex(index);
    triggerAnimalAudio(index);
    setSafeTimeout(() => setActiveAnimalIndex(null), 420);

    // Correct step?
    if (index === sequence[userStep]) {
      const nextUserStep = userStep + 1;
      setUserStep(nextUserStep);

      // Completed the full sequence for this round!
      if (nextUserStep === sequence.length) {
        sound.playSuccess();
        const nextRound = round + 1;
        setRound(nextRound);

        // Add a new random animal to the sequence
        const nextStep = Math.floor(Math.random() * activeAnimalsCount);
        const nextSeq = [...sequence, nextStep];
        setSequence(nextSeq);

        setSafeTimeout(() => {
          playSequence(nextSeq);
        }, 900);
      }
    } else {
      // Mistake -> end of game
      sound.playError();
      finishGame();
    }
  };

  // Finish Game & compute score
  const finishGame = () => {
    clearAllTimeouts();
    setGameState('SUMMARY');
    const finalScore = round * 150;
    const target = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 6 : 8;
    const stars = round >= target ? 3 : round >= Math.ceil(target / 2) ? 2 : 1;

    setScore(finalScore);
    setEarnedStars(stars);

    storage.recordGameCompletion('simon-animales', finalScore, stars);
    if (onGameCompleted) {
      onGameCompleted(finalScore, stars);
    }
  };

  const getAnimalName = (animal: AnimalDef) => {
    return animal.name[lang as 'es' | 'en' | 'fr'] || animal.name.es;
  };

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Top Header */}
      <div className="bg-slate-800/90 p-4 sm:p-6 rounded-2xl shadow-xl border border-slate-700/50 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
          <button
            onClick={() => {
              sound.playClick();
              clearAllTimeouts();
              onBackToMenu();
            }}
            className="flex items-center gap-2 px-3 sm:px-4 py-2.5 bg-slate-700/50 hover:bg-slate-600/50 active:bg-slate-500/50 rounded-xl font-bold text-slate-200 transition-all cursor-pointer group shrink-0"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            <span className="hidden sm:inline">Volver</span>
          </button>
          <div className="h-8 w-px bg-slate-700/50 mx-1 hidden sm:block"></div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight leading-none flex items-center gap-2">
              <span className="shrink-0">🐾</span>
              <span className="truncate">Sonidos de Animales</span>
            </h1>
            <p className="text-xs sm:text-sm font-bold text-amber-400/80 uppercase tracking-wide sm:tracking-wider mt-1.5 break-words">
              Memoria Auditiva y Secuencial
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 shrink-0 ml-auto">
          {gameState === 'PLAYING' && (
            <div className="flex items-center gap-4 bg-slate-900/60 px-4 py-2 rounded-xl border border-slate-700/50 shadow-inner">
              <div className="text-center">
                <span className="text-[10px] uppercase font-bold text-slate-400 block leading-none mb-1">Ronda</span>
                <span className="text-lg font-black text-amber-400 leading-none">{round}</span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                sound.playClick();
                speakInstructions();
              }}
              className="p-3 rounded-xl bg-slate-700/50 hover:bg-slate-600/50 text-amber-400 cursor-pointer transition-colors"
              title="Escuchar instrucciones"
            >
              <Volume2 className="w-5 h-5" />
            </button>
            <button
              onClick={() => {
                sound.playClick();
                setShowHelp(prev => !prev);
              }}
              className="p-3 rounded-xl bg-slate-700/50 hover:bg-slate-600/50 text-slate-300 hover:text-white cursor-pointer transition-colors"
              title="Ayuda del juego"
            >
              <HelpCircle className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Help Banner if open */}
      {showHelp && (
        <div className="bg-slate-850 border-2 border-amber-400/80 rounded-2xl p-5 mb-6 space-y-3 animate-in fade-in">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <span>Instrucciones de Sonidos de Animales</span>
            </h3>
            <button
              onClick={() => setShowHelp(false)}
              className="text-xs text-slate-400 hover:text-white font-bold px-2 py-1 bg-slate-700 rounded-lg cursor-pointer"
            >
              Cerrar ✕
            </button>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            1. En cada turno, los animales se moverán y emitirán sus sonidos en una secuencia que se irá haciendo más larga.<br />
            2. Cuando termine la reproducción, pulsa sobre los animales en el mismo orden.<br />
            3. Si necesitas volver a oírla, usa el botón <strong>«Repetir secuencia»</strong> (dispones de hasta 3 ayudas).
          </p>
        </div>
      )}

      {/* VIEW 1: SETUP SCREEN */}
      {gameState === 'SETUP' && (
        <div className="bg-slate-800/60 border border-slate-700/80 rounded-3xl p-8 sm:p-12 space-y-10 shadow-xl">
          {/* Animated Animal Parade Preview */}
          <div className="flex items-center justify-center gap-3 sm:gap-4 py-2">
            {ANIMALS.slice(0, 5).map(a => (
              <div
                key={a.id}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-slate-900/60 border border-slate-700/50 flex items-center justify-center text-4xl sm:text-5xl shadow-lg hover:scale-110 transition-all cursor-pointer hover:border-amber-400/50"
                onClick={() => {
                  animalSounds.playAnimalSound(a.id);
                }}
                title={`Probar sonido de ${a.name.es}`}
              >
                {a.emoji}
              </div>
            ))}
          </div>

          <div className="max-w-3xl mx-auto text-center space-y-4">
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
              Memoriza la Secuencia Sonora
            </h2>
            <p className="text-slate-300 text-lg sm:text-xl leading-relaxed max-w-2xl mx-auto font-medium">
              {longDescription ||
                'Escucha con atención los sonidos de los animales y reprodúcelos en el mismo orden. Elige el nivel de dificultad:'}
            </p>
          </div>

          {/* Difficulty Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
            {/* EASY */}
            <button
              onClick={() => {
                sound.playClick();
                setDifficulty('easy');
              }}
              className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                difficulty === 'easy'
                  ? 'bg-emerald-950/40 border-emerald-400 ring-2 ring-emerald-400/50 shadow-lg scale-102'
                  : 'bg-slate-800/80 border-slate-700 hover:border-slate-500'
              }`}
            >
              <div className="space-y-1">
                <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 inline-block">
                  🟢 Fácil
                </span>
                <h3 className="text-lg font-black text-white">3 Animales</h3>
                <p className="text-xs text-slate-300">
                  🐶 Perro, 🐱 Gato, 🐮 Vaca.<br />
                  Ritmo tranquilo y relajado.
                </p>
              </div>
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1 pt-2 border-t border-slate-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>Meta: 4 rondas</span>
              </div>
            </button>

            {/* MEDIUM */}
            <button
              onClick={() => {
                sound.playClick();
                setDifficulty('medium');
              }}
              className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                difficulty === 'medium'
                  ? 'bg-blue-950/40 border-blue-400 ring-2 ring-blue-400/50 shadow-lg scale-102'
                  : 'bg-slate-800/80 border-slate-700 hover:border-slate-500'
              }`}
            >
              <div className="space-y-1">
                <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-blue-500/20 text-blue-300 border border-blue-400/40 inline-block">
                  🔵 Medio
                </span>
                <h3 className="text-lg font-black text-white">4 Animales</h3>
                <p className="text-xs text-slate-300">
                  Añade el 🦆 Pato.<br />
                  Ritmo moderado.
                </p>
              </div>
              <div className="text-xs text-blue-400 font-bold flex items-center gap-1 pt-2 border-t border-slate-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>Meta: 6 rondas</span>
              </div>
            </button>

            {/* HARD */}
            <button
              onClick={() => {
                sound.playClick();
                setDifficulty('hard');
              }}
              className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                difficulty === 'hard'
                  ? 'bg-purple-950/40 border-purple-400 ring-2 ring-purple-400/50 shadow-lg scale-102'
                  : 'bg-slate-800/80 border-slate-700 hover:border-slate-500'
              }`}
            >
              <div className="space-y-1">
                <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-purple-500/20 text-purple-300 border border-purple-400/40 inline-block">
                  🟣 Experto
                </span>
                <h3 className="text-lg font-black text-white">6 Animales</h3>
                <p className="text-xs text-slate-300">
                  Incluye 🐑 Oveja y 🐸 Rana.<br />
                  Ritmo más dinámico.
                </p>
              </div>
              <div className="text-xs text-purple-400 font-bold flex items-center gap-1 pt-2 border-t border-slate-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>Meta: 8 rondas</span>
              </div>
            </button>
          </div>

          <button
            onClick={startGame}
            className="w-full sm:w-auto px-12 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-lg shadow-xl active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
          >
            <Play className="w-6 h-6 fill-slate-950" />
            <span>COMENZAR PARTIDA</span>
          </button>
        </div>
      )}

      {/* VIEW 2: PLAYING ARENA */}
      {gameState === 'PLAYING' && (
        <div className="flex-1 flex flex-col items-center justify-center space-y-6 animate-in fade-in max-w-2xl mx-auto w-full">
          {/* Status HUD */}
          <div className="w-full bg-slate-800/80 border border-slate-700 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-lg">
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">Ronda Actual</span>
              <span className="text-2xl font-black text-amber-400">Ronda {round}</span>
            </div>

            {/* Turn Prompt Badge */}
            <div className="flex items-center gap-2">
              <span
                className={`px-4 py-2 rounded-xl text-sm font-black flex items-center gap-2 transition-all ${
                  isPlayingBack
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/50 animate-pulse'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                }`}
              >
                {isPlayingBack ? (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>Escucha con atención...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>¡Tu turno! Pulsa los animales</span>
                  </>
                )}
              </span>
            </div>

            {/* Repeat Button */}
            <button
              onClick={handleRepeatSequence}
              disabled={isPlayingBack || repeatCountRemaining <= 0}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                isPlayingBack || repeatCountRemaining <= 0
                  ? 'bg-slate-800/50 border-slate-700 text-slate-500 cursor-not-allowed opacity-50'
                  : 'bg-slate-750 hover:bg-slate-700 border-amber-400/40 text-amber-300 hover:text-white shadow-sm'
              }`}
              title="Escuchar de nuevo la secuencia"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Repetir ({repeatCountRemaining})</span>
            </button>
          </div>

          {/* Sound Onomatopoeia Toast Floating when animal sounds */}
          <div className="h-8 flex items-center justify-center">
            {soundWaveText && (
              <span className="px-4 py-1.5 rounded-full bg-amber-400 text-slate-950 font-black text-sm shadow-xl animate-bounce">
                {soundWaveText}
              </span>
            )}
          </div>

          {/* Animals Grid */}
          <div
            className={`grid gap-4 sm:gap-6 w-full ${
              activeAnimalsCount === 3
                ? 'grid-cols-3'
                : activeAnimalsCount === 4
                ? 'grid-cols-2 max-w-md'
                : 'grid-cols-2 sm:grid-cols-3'
            }`}
          >
            {currentAnimals.map((animal, idx) => {
              const isActive = activeAnimalIndex === idx;

              return (
                <button
                  key={animal.id}
                  disabled={isPlayingBack}
                  onClick={() => handleAnimalClick(idx)}
                  className={`relative p-5 sm:p-7 rounded-3xl border-2 flex flex-col items-center justify-center gap-3 transition-all duration-150 cursor-pointer select-none shadow-xl ${
                    isActive
                      ? animal.activeGlow
                      : `${animal.badgeBg} ${animal.badgeBorder} hover:scale-102 hover:border-slate-400 active:scale-95`
                  } ${isPlayingBack ? 'cursor-default' : 'cursor-pointer'}`}
                >
                  <span
                    className={`inline-block text-5xl sm:text-6xl filter drop-shadow-md ${
                      isActive ? 'animal-speak' : ''
                    }`}
                  >
                    {animal.emoji}
                  </span>

                  <span className="text-base sm:text-lg font-black text-white tracking-wide">
                    {getAnimalName(animal)}
                  </span>

                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${animal.ringClass} bg-slate-950/40`}
                  >
                    {animal.soundText[lang as 'es' | 'en' | 'fr'] || animal.soundText.es}
                  </span>
                </button>
              );
            })}
          </div>

          {/* User Progress Dots in Current Sequence */}
          <div className="flex items-center justify-center gap-2 pt-2">
            <span className="text-xs text-slate-400 font-semibold mr-2">Progreso del turno:</span>
            {sequence.map((_, i) => (
              <div
                key={i}
                className={`w-3.5 h-3.5 rounded-full transition-all ${
                  i < userStep
                    ? 'bg-emerald-400 ring-2 ring-emerald-300 scale-110'
                    : i === userStep && !isPlayingBack
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {/* VIEW: PAUSED */}
      {gameState === 'PAUSED' && (
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-8 sm:p-12 space-y-10 shadow-2xl text-center">
          <div className="flex flex-col items-center justify-center text-center space-y-8">
            <div className="w-20 h-20 rounded-3xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center text-amber-400 shadow-lg shadow-amber-900/20">
              <Play className="w-10 h-10 fill-current" />
            </div>

            <div className="space-y-3">
              <h2 className="text-4xl font-black text-white tracking-tight">Partida en pausa</h2>
              <p className="text-slate-300 text-lg max-w-2xl mx-auto">
                Has salido de la aplicación. Pulsa para volver a escuchar la secuencia y continuar en la ronda {round}.
              </p>
            </div>

            <button
              onClick={() => {
                sound.playClick();
                setGameState('PLAYING');
                setSafeTimeout(() => playSequence(sequence), 400);
              }}
              className="px-10 py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-lg rounded-xl shadow-xl transition-all active:scale-95 cursor-pointer flex items-center gap-2"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              <span>Continuar</span>
            </button>
          </div>
        </div>
      )}

      {/* VIEW 3: SUMMARY SCREEN */}
      {gameState === 'SUMMARY' && (
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-8 sm:p-12 space-y-10 shadow-2xl text-center">
          <div className="flex flex-col items-center justify-center text-center space-y-8">
            <div className="w-20 h-20 rounded-3xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center text-amber-400 shadow-lg shadow-amber-900/20">
              <Trophy className="w-10 h-10" />
            </div>

            <div className="space-y-3">
              <h2 className="text-4xl font-black text-white tracking-tight">¡Fin de la Partida!</h2>
              <p className="text-slate-300 text-lg max-w-2xl mx-auto">
                Has alcanzado la ronda <strong className="text-amber-400">{round}</strong>.
              </p>
            </div>

            {/* Stars */}
            <div className="flex items-center justify-center gap-2 text-5xl">
              {[1, 2, 3].map(s => (
                <Star
                  key={s}
                  className={`w-12 h-12 transition-all ${
                    s <= earnedStars
                      ? 'fill-amber-400 text-amber-400 scale-110 drop-shadow-[0_0_15px_rgba(251,191,36,0.6)]'
                      : 'fill-slate-800 text-slate-700'
                  }`}
                />
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <button
                onClick={startGame}
                className="px-10 py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-lg rounded-xl shadow-xl transition-all active:scale-95 cursor-pointer flex items-center gap-2"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Jugar de nuevo</span>
              </button>
              <button
                onClick={onBackToMenu}
                className="px-10 py-4 bg-slate-700 hover:bg-slate-600 text-white font-bold text-lg rounded-xl transition-all active:scale-95 cursor-pointer border border-slate-600 shadow-lg"
              >
                <span>Volver al menú</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
