import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  RotateCcw,
  Trophy,
  ArrowLeft,
  Sparkles,
  HelpCircle,
  Volume2,
  VolumeX,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Brain,
  Info,
  ChevronRight,
  ChevronLeft,
  Layers,
  Zap,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';
import { InteractiveNBackTutorial } from './InteractiveNBackTutorial';

// 9 positions on the 3x3 grid
const POSITION_NAMES = [
  'Arriba Izquierda',
  'Arriba Centro',
  'Arriba Derecha',
  'Centro Izquierda',
  'Centro',
  'Centro Derecha',
  'Abajo Izquierda',
  'Abajo Centro',
  'Abajo Derecha',
];

// Available stimulus letters
const LETTERS = ['A', 'C', 'H', 'K', 'L', 'O', 'Q', 'R', 'T'];

// Distinct stimulus colors for Level 3
const COLOR_PALETTE = [
  { id: 'blue', label: 'Azul', hex: '#3b82f6', bgClass: 'bg-blue-500 shadow-blue-500/50', borderClass: 'border-blue-400' },
  { id: 'red', label: 'Rojo', hex: '#ef4444', bgClass: 'bg-red-500 shadow-red-500/50', borderClass: 'border-red-400' },
  { id: 'green', label: 'Verde', hex: '#10b981', bgClass: 'bg-emerald-500 shadow-emerald-500/50', borderClass: 'border-emerald-400' },
  { id: 'yellow', label: 'Amarillo', hex: '#f59e0b', bgClass: 'bg-amber-400 shadow-amber-400/50', borderClass: 'border-amber-300' },
];

export type NBackLevel = 1 | 2 | 3; // 1 = Position only, 2 = Position + Audio, 3 = Position + Audio + Color

interface TurnStimulus {
  position: number; // 0..8
  letter: string;
  colorId: string;
  matchPosition: boolean;
  matchAudio: boolean;
  matchColor: boolean;
}

interface UserResponses {
  positionPressed: boolean;
  audioPressed: boolean;
  colorPressed: boolean;
}

interface TurnResult {
  turnIndex: number;
  positionMatch: boolean;
  audioMatch: boolean;
  colorMatch: boolean;
  positionHit: boolean;
  positionMiss: boolean;
  positionFalseAlarm: boolean;
  audioHit: boolean;
  audioMiss: boolean;
  audioFalseAlarm: boolean;
  colorHit: boolean;
  colorMiss: boolean;
  colorFalseAlarm: boolean;
  scoreDelta: number;
}

export const DualNBackGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
}) => {
  // Game states: 'setup' | 'playing' | 'gameover'
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');
  const [level, setLevel] = useState<NBackLevel>(1);
  const stepN = 2; // Default 2 steps back
  const [turnDurationMs, setTurnDurationMs] = useState<number>(2600); // 2.6s per stimulus for clarity
  const [totalTurns] = useState<number>(20);

  // In-game tutorial modal
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(false);

  // Playing state
  const [currentTurn, setCurrentTurn] = useState<number>(0);
  const [sequence, setSequence] = useState<TurnStimulus[]>([]);
  const [activeStimulus, setActiveStimulus] = useState<TurnStimulus | null>(null);
  const [turnTimeLeft, setTurnTimeLeft] = useState<number>(100); // percentage 100 -> 0
  const [userResponses, setUserResponses] = useState<UserResponses>({
    positionPressed: false,
    audioPressed: false,
    colorPressed: false,
  });
  const [turnFeedback, setTurnFeedback] = useState<string | null>(null);
  const [feedbackColor, setFeedbackColor] = useState<'green' | 'amber' | 'red' | 'neutral'>('neutral');

  // Stats for the round
  const [score, setScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [maxStreak, setMaxStreak] = useState<number>(0);
  const [resultsLog, setResultsLog] = useState<TurnResult[]>([]);
  const [soundMuted, setSoundMuted] = useState<boolean>(false);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'playing',
    keepAwake: gameState === 'playing',
    onHidden: () => {
      if (turnTimerRef.current) clearTimeout(turnTimerRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setGameState('paused');
    },
  });

  // Timers and refs
  const turnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const turnStartTimeRef = useRef<number>(0);
  const userResponsesRef = useRef<UserResponses>({
    positionPressed: false,
    audioPressed: false,
    colorPressed: false,
  });

  // Keep ref in sync
  useEffect(() => {
    userResponsesRef.current = userResponses;
  }, [userResponses]);

  // Ref espejo del estado: evita que un timer pendiente reanude la partida tras pausarla
  const gameStateRef = useRef(gameState);
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  // Voice utterance generator for letters
  const speakLetter = useCallback((letter: string) => {
    if (soundMuted) return;

    // Direct synthesis for crisp letter pronunciation
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(letter);
        utter.lang = lang === 'en' ? 'en-US' : lang === 'fr' ? 'fr-FR' : 'es-ES';
        utter.rate = 1.0;
        utter.pitch = 1.05;
        window.speechSynthesis.speak(utter);
      } catch {
        // Fallback tone
        sound.playTone(440, 'triangle', 0.2);
      }
    } else {
      sound.playTone(440, 'triangle', 0.2);
    }
  }, [lang, soundMuted]);

  // Generate sequence of stimuli with controlled match probability (~30% per modality)
  const generateStimulusSequence = useCallback((lvl: NBackLevel, nSteps: number, count: number): TurnStimulus[] => {
    const list: TurnStimulus[] = [];

    for (let i = 0; i < count; i++) {
      let pos: number;
      let letter: string;
      let colorId: string;

      let matchPos = false;
      let matchAud = false;
      let matchCol = false;

      if (i < nSteps) {
        // First N steps cannot match anything
        pos = Math.floor(Math.random() * 9);
        letter = LETTERS[Math.floor(Math.random() * LETTERS.length)];
        colorId = COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)].id;
      } else {
        const prevN = list[i - nSteps];

        // Position match chance: 30%
        if (Math.random() < 0.32) {
          pos = prevN.position;
          matchPos = true;
        } else {
          const others = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(p => p !== prevN.position);
          pos = others[Math.floor(Math.random() * others.length)];
        }

        // Audio match chance: 30% (if level >= 2)
        if (lvl >= 2) {
          if (Math.random() < 0.32) {
            letter = prevN.letter;
            matchAud = true;
          } else {
            const otherLetters = LETTERS.filter(l => l !== prevN.letter);
            letter = otherLetters[Math.floor(Math.random() * otherLetters.length)];
          }
        } else {
          letter = 'A';
        }

        // Color match chance: 30% (if level 3)
        if (lvl === 3) {
          if (Math.random() < 0.32) {
            colorId = prevN.colorId;
            matchCol = true;
          } else {
            const otherColors = COLOR_PALETTE.filter(c => c.id !== prevN.colorId);
            colorId = otherColors[Math.floor(Math.random() * otherColors.length)].id;
          }
        } else {
          colorId = 'blue';
        }
      }

      list.push({
        position: pos,
        letter,
        colorId,
        matchPosition: matchPos,
        matchAudio: matchAud,
        matchColor: matchCol,
      });
    }

    return list;
  }, []);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (turnTimerRef.current) clearTimeout(turnTimerRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Start turn execution
  const executeTurn = useCallback(
    (turnIdx: number, seq: TurnStimulus[]) => {
      if (turnIdx >= seq.length) {
        // Game complete!
        setGameState('gameover');
        sound.playVictory();
        return;
      }

      const stim = seq[turnIdx];
      setCurrentTurn(turnIdx);
      setActiveStimulus(stim);
      setUserResponses({
        positionPressed: false,
        audioPressed: false,
        colorPressed: false,
      });
      setTurnFeedback(null);

      // Play audio letter if Level 2 or 3
      if (level >= 2) {
        speakLetter(stim.letter);
      } else {
        // Gentle beep for position
        sound.playTone(330, 'sine', 0.08);
      }

      turnStartTimeRef.current = performance.now();

      // Progress bar loop
      const updateProgressBar = () => {
        const elapsed = performance.now() - turnStartTimeRef.current;
        const remaining = Math.max(0, 100 - (elapsed / turnDurationMs) * 100);
        setTurnTimeLeft(remaining);

        if (elapsed < turnDurationMs) {
          animFrameRef.current = requestAnimationFrame(updateProgressBar);
        }
      };
      animFrameRef.current = requestAnimationFrame(updateProgressBar);

      // End of turn evaluation
      turnTimerRef.current = setTimeout(() => {
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

        const responses = userResponsesRef.current;
        let deltaScore = 0;
        let hits = 0;
        let errors = 0;

        // Position evaluation
        const posMatch = stim.matchPosition;
        const posHit = posMatch && responses.positionPressed;
        const posMiss = posMatch && !responses.positionPressed;
        const posFA = !posMatch && responses.positionPressed;

        if (posHit) {
          deltaScore += 100;
          hits++;
        } else if (posMiss) {
          deltaScore -= 20;
          errors++;
        } else if (posFA) {
          deltaScore -= 30;
          errors++;
        } else {
          // Correct rejection
          deltaScore += 15;
        }

        // Audio evaluation (if level >= 2)
        let audHit = false;
        let audMiss = false;
        let audFA = false;
        if (level >= 2) {
          const audMatch = stim.matchAudio;
          audHit = audMatch && responses.audioPressed;
          audMiss = audMatch && !responses.audioPressed;
          audFA = !audMatch && responses.audioPressed;

          if (audHit) {
            deltaScore += 100;
            hits++;
          } else if (audMiss) {
            deltaScore -= 20;
            errors++;
          } else if (audFA) {
            deltaScore -= 30;
            errors++;
          } else {
            deltaScore += 15;
          }
        }

        // Color evaluation (if level 3)
        let colHit = false;
        let colMiss = false;
        let colFA = false;
        if (level === 3) {
          const colMatch = stim.matchColor;
          colHit = colMatch && responses.colorPressed;
          colMiss = colMatch && !responses.colorPressed;
          colFA = !colMatch && responses.colorPressed;

          if (colHit) {
            deltaScore += 100;
            hits++;
          } else if (colMiss) {
            deltaScore -= 20;
            errors++;
          } else if (colFA) {
            deltaScore -= 30;
            errors++;
          } else {
            deltaScore += 15;
          }
        }

        // Feedback sound and banner
        if (hits > 0 && errors === 0) {
          sound.playTone(660, 'sine', 0.12);
          setTurnFeedback(hits > 1 ? `¡Excelente! +${deltaScore} pts` : `¡Acierto! +${deltaScore} pts`);
          setFeedbackColor('green');
          setStreak(s => {
            const next = s + 1;
            setMaxStreak(m => Math.max(m, next));
            return next;
          });
        } else if (errors > 0) {
          sound.playTone(220, 'square', 0.1);
          setTurnFeedback(`Fallo: ${deltaScore < 0 ? deltaScore : 0} pts`);
          setFeedbackColor('amber');
          setStreak(0);
        } else {
          // Both non-matches correctly rejected
          setTurnFeedback('Correcto');
          setFeedbackColor('neutral');
        }

        setScore(s => Math.max(0, s + deltaScore));

        const result: TurnResult = {
          turnIndex: turnIdx,
          positionMatch: posMatch,
          audioMatch: stim.matchAudio,
          colorMatch: stim.matchColor,
          positionHit: posHit,
          positionMiss: posMiss,
          positionFalseAlarm: posFA,
          audioHit: audHit,
          audioMiss: audMiss,
          audioFalseAlarm: audFA,
          colorHit: colHit,
          colorMiss: colMiss,
          colorFalseAlarm: colFA,
          scoreDelta: deltaScore,
        };
        setResultsLog(prev => [...prev, result]);

        // Inter-turn brief pause (350ms) to clear mind
        turnTimerRef.current = setTimeout(() => {
          if (gameStateRef.current !== 'playing') return;
          executeTurn(turnIdx + 1, seq);
        }, 400);
      }, turnDurationMs);
    },
    [level, turnDurationMs, speakLetter]
  );

  // Start new game
  const handleStartGame = () => {
    sound.playClick();
    const newSeq = generateStimulusSequence(level, stepN, totalTurns);
    setSequence(newSeq);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setResultsLog([]);
    setGameState('playing');

    // Slight delay before first turn
    setTimeout(() => {
      executeTurn(0, newSeq);
    }, 600);
  };

  // Keyboard shortcut listener
  useEffect(() => {
    if (gameState !== 'playing') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft' || (level === 1 && e.key === ' ')) {
        e.preventDefault();
        handleToggleResponse('position');
      } else if ((e.key === 'l' || e.key === 'L' || e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') && level >= 2) {
        e.preventDefault();
        handleToggleResponse('audio');
      } else if ((e.key === 'd' || e.key === 'D' || e.key === 'c' || e.key === 'C' || e.key === 'ArrowRight') && level === 3) {
        e.preventDefault();
        handleToggleResponse('color');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, level]);

  const handleToggleResponse = (type: 'position' | 'audio' | 'color') => {
    sound.playTone(520, 'sine', 0.05);
    setUserResponses(prev => {
      if (type === 'position') return { ...prev, positionPressed: !prev.positionPressed };
      if (type === 'audio') return { ...prev, audioPressed: !prev.audioPressed };
      if (type === 'color') return { ...prev, colorPressed: !prev.colorPressed };
      return prev;
    });
  };

  // Save score when game ends
  useEffect(() => {
    if (gameState === 'gameover') {
      const starsEarned = score >= 1200 ? 3 : score >= 600 ? 2 : 1;
      storage.recordGameCompletion('dual-n-back', score, starsEarned);
      if (onGameCompleted) {
        onGameCompleted(score, starsEarned);
      }
    }
  }, [gameState, score, onGameCompleted]);

  // Compute accuracy statistics
  const totalOpportunities = resultsLog.reduce((acc, r) => {
    let opp = 0;
    if (r.positionMatch) opp++;
    if (level >= 2 && r.audioMatch) opp++;
    if (level === 3 && r.colorMatch) opp++;
    return acc + opp;
  }, 0);

  const totalHits = resultsLog.reduce((acc, r) => {
    let hits = 0;
    if (r.positionHit) hits++;
    if (level >= 2 && r.audioHit) hits++;
    if (level === 3 && r.colorHit) hits++;
    return acc + hits;
  }, 0);

  const accuracyPct = totalOpportunities > 0 ? Math.round((totalHits / totalOpportunities) * 100) : 100;

  // Active color styling
  const activeColorObj = activeStimulus
    ? COLOR_PALETTE.find(c => c.id === activeStimulus.colorId) || COLOR_PALETTE[0]
    : COLOR_PALETTE[0];

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Top Header Bar - Homogeneous with the platform */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (turnTimerRef.current) clearTimeout(turnTimerRef.current);
              if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
              onBackToMenu();
            }}
            className="flex items-center gap-2 px-3.5 py-2 bg-slate-700 hover:bg-slate-600 active:bg-slate-500 rounded-xl font-bold text-slate-200 transition-colors cursor-pointer text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver</span>
          </button>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                N pasos atrás
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                Dual N-Back
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">
              {level === 1 && 'Nivel 1: Solo Posición (Single N-Back)'}
              {level === 2 && 'Nivel 2: Posición + Voz (Dual N-Back Clásico)'}
              {level === 3 && 'Nivel 3: Posición + Voz + Color (Triple N-Back)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Tutorial Button */}
          <button
            onClick={() => {
              sound.playClick();
              setIsTutorialOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 rounded-xl font-bold text-xs sm:text-sm cursor-pointer transition-colors"
          >
            <HelpCircle className="w-4 h-4 text-amber-400" />
            <span>Tutorial de aprendizaje</span>
          </button>

          {/* Sound Toggle */}
          <button
            onClick={() => setSoundMuted(m => !m)}
            aria-label="Silenciar estímulos de voz"
            className="p-2 bg-slate-700 hover:bg-slate-600 rounded-xl text-slate-200 border border-slate-600 cursor-pointer"
          >
            {soundMuted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
          </button>

          {/* Score & Turn counters in PLAYING mode */}
          {gameState === 'playing' && (
            <div className="flex items-center gap-3 bg-slate-900/80 px-3 py-1.5 rounded-xl border border-slate-700">
              <div className="text-right">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Puntos</span>
                <span className="text-base font-black text-amber-400">{score}</span>
              </div>
              <div className="w-px h-6 bg-slate-700" />
              <div className="text-left">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Turno</span>
                <span className="text-base font-black text-white">{currentTurn + 1}/{totalTurns}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* VIEW 1: SETUP SCREEN (Direct Level Selector, homogeneous with platform) */}
      {gameState === 'setup' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-2xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-500 to-indigo-700 text-white shadow-lg mb-2">
              <Brain className="w-9 h-9" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              Entrenamiento de Memoria de Trabajo (N=2)
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Compara el estímulo actual con el que apareció exactamente <strong>hace 2 turnos</strong>.
              Elige el nivel de complejidad sensorial que deseas entrenar:
            </p>
          </div>

          {/* Level Cards Selector */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {/* Level 1: Solo Posición */}
            <button
              onClick={() => {
                sound.playClick();
                setLevel(1);
              }}
              className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-4 ${
                level === 1
                  ? 'bg-emerald-950/40 border-emerald-400 ring-2 ring-emerald-400/50 shadow-lg scale-102'
                  : 'bg-slate-850 border-slate-700 hover:border-slate-500'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                    🟢 Nivel 1
                  </span>
                  <span className="text-xs font-bold text-slate-400">1 Variable</span>
                </div>
                <h3 className="text-lg font-black text-white">Solo Posición</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Single N-Back: memoriza la cuadrícula 3x3. Sin sonidos ni colores. Pulsa cuando el cuadrado repita la misma casilla que hace 2 turnos.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-700/60 flex items-center gap-1.5 text-xs text-emerald-400 font-bold">
                <CheckCircle2 className="w-4 h-4" />
                <span>1 Botón de Coincidencia</span>
              </div>
            </button>

            {/* Level 2: Posición y Voz */}
            <button
              onClick={() => {
                sound.playClick();
                setLevel(2);
              }}
              className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-4 ${
                level === 2
                  ? 'bg-blue-950/40 border-blue-400 ring-2 ring-blue-400/50 shadow-lg scale-102'
                  : 'bg-slate-850 border-slate-700 hover:border-slate-500'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-blue-500/20 text-blue-300 border border-blue-400/40">
                    🔵 Nivel 2
                  </span>
                  <span className="text-xs font-bold text-slate-400">2 Variables</span>
                </div>
                <h3 className="text-lg font-black text-white">Posición y Voz</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Dual N-Back clásico: cuadrícula visual + letra pronunciada a la vez. Dos secuencias simultáneas e independientes.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-700/60 flex items-center gap-1.5 text-xs text-blue-400 font-bold">
                <Layers className="w-4 h-4" />
                <span>2 Botones Independientes</span>
              </div>
            </button>

            {/* Level 3: Posición, Voz y Color */}
            <button
              onClick={() => {
                sound.playClick();
                setLevel(3);
              }}
              className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-4 ${
                level === 3
                  ? 'bg-red-950/40 border-red-400 ring-2 ring-red-400/50 shadow-lg scale-102'
                  : 'bg-slate-850 border-slate-700 hover:border-slate-500'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-red-500/20 text-red-300 border border-red-400/40">
                    🔴 Nivel 3
                  </span>
                  <span className="text-xs font-bold text-slate-400">3 Variables</span>
                </div>
                <h3 className="text-lg font-black text-white">Posición, Voz y Color</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Triple N-Back: añade cambio de color en el cuadrado. Pulsa los botones correspondientes a cada variable que coincida.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-700/60 flex items-center gap-1.5 text-xs text-red-400 font-bold">
                <Zap className="w-4 h-4" />
                <span>3 Botones Independientes</span>
              </div>
            </button>
          </div>

          {/* Cadence Speed Control */}
          <div className="bg-slate-850 p-4 sm:p-5 rounded-2xl border border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-bold text-white">Ritmo por estímulo:</h4>
              <p className="text-xs text-slate-400">Tiempo de exposición y ventana de respuesta para personas mayores</p>
            </div>
            <div className="flex items-center gap-2">
              {[
                { label: 'Pausado (3.2s)', val: 3200 },
                { label: 'Estándar (2.6s)', val: 2600 },
                { label: 'Rápido (2.0s)', val: 2000 },
              ].map(opt => (
                <button
                  key={opt.val}
                  onClick={() => {
                    sound.playClick();
                    setTurnDurationMs(opt.val);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                    turnDurationMs === opt.val
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
            <button
              onClick={handleStartGame}
              className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-lg shadow-xl hover:shadow-amber-400/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
            >
              <Play className="w-6 h-6 fill-slate-950" />
              <span>COMENZAR PARTIDA ({totalTurns} turnos)</span>
            </button>

            <button
              onClick={() => {
                sound.playClick();
                setIsTutorialOpen(true);
              }}
              className="w-full sm:w-auto px-6 py-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-2xl text-base transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <HelpCircle className="w-5 h-5 text-amber-400" />
              <span>Ver Tutorial de Aprendizaje</span>
            </button>
          </div>
        </div>
      )}

      {/* VIEW 2: PLAYING ARENA */}
      {gameState === 'playing' && (
        <div className="space-y-6">
          {/* Top Status and Timer */}
          <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/80 space-y-2">
            <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
              <span className="text-slate-300 flex items-center gap-1.5">
                <Brain className="w-4 h-4 text-indigo-400" />
                <span>Compara con el turno de hace 2 pasos</span>
              </span>
              <span className="text-amber-400 font-extrabold">
                {turnFeedback || (currentTurn < 2 ? 'Memorizando turnos iniciales...' : '¿Coincide con hace 2 turnos?')}
              </span>
            </div>

            {/* Smooth Progress Bar */}
            <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-700">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-indigo-400 transition-all duration-75"
                style={{ width: `${turnTimeLeft}%` }}
              />
            </div>
          </div>

          {/* Central 3x3 Grid Arena */}
          <div className="flex flex-col items-center justify-center py-4">
            <div className="relative w-72 h-72 sm:w-80 sm:h-80 bg-slate-950/90 rounded-3xl p-3 sm:p-4 border-2 border-slate-700 shadow-2xl grid grid-cols-3 gap-2.5 sm:gap-3">
              {Array.from({ length: 9 }).map((_, index) => {
                const isActive = activeStimulus?.position === index;

                return (
                  <div
                    key={index}
                    className={`relative rounded-2xl flex items-center justify-center transition-all duration-150 border-2 select-none ${
                      isActive
                        ? level === 3
                          ? `${activeColorObj.bgClass} ${activeColorObj.borderClass} scale-102 ring-4 ring-white/20 text-white font-black text-3xl shadow-xl`
                          : 'bg-gradient-to-tr from-amber-400 to-amber-300 border-amber-200 text-slate-950 font-black text-3xl shadow-lg shadow-amber-400/40 scale-102'
                        : 'bg-slate-850/90 border-slate-700/70'
                    }`}
                  >
                    {/* Position hint or center dot */}
                    {index === 4 && !isActive && (
                      <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                    )}

                    {/* Active Stimulus Visualization: En nivel 3 la letra NO sale en pantalla, solo se escucha */}
                    {isActive && (
                      <div className="flex flex-col items-center justify-center animate-in zoom-in-95 duration-100">
                        {level === 2 && (
                          <span className="drop-shadow-md text-2xl sm:text-3xl font-black">
                            {activeStimulus.letter}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Audio Indicator Subtitle */}
            {level === 2 && activeStimulus && (
              <div className="mt-3 flex items-center gap-2 px-3 py-1 bg-slate-800 rounded-full border border-slate-700 text-xs text-slate-300">
                <Volume2 className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                <span>Letra hablada: <strong className="text-white text-sm">{activeStimulus.letter}</strong></span>
                <button
                  onClick={() => speakLetter(activeStimulus.letter)}
                  className="ml-1 text-[10px] text-amber-400 hover:underline cursor-pointer"
                >
                  (Repetir)
                </button>
              </div>
            )}
            {level === 3 && activeStimulus && (
              <div className="mt-3 flex items-center gap-2 px-3 py-1 bg-slate-800 rounded-full border border-slate-700 text-xs text-slate-300">
                <Volume2 className="w-3.5 h-3.5 text-red-400 animate-pulse" />
                <span>Estímulo auditivo activo: <em>(Solo por voz, sin letra en pantalla)</em></span>
                <button
                  onClick={() => speakLetter(activeStimulus.letter)}
                  className="ml-1 text-[10px] text-amber-400 hover:underline cursor-pointer"
                >
                  (Repetir voz)
                </button>
              </div>
            )}
          </div>

          {/* RESPONSE BUTTONS SECTION */}
          <div className="space-y-3 max-w-2xl mx-auto">
            <p className="text-xs text-center text-slate-400 uppercase font-bold tracking-wider">
              {currentTurn < 2
                ? '⏳ Turnos 1 y 2: Solo observa y memoriza. A partir del Turno 3 podrás comparar.'
                : 'Pulsa el botón si la variable coincide con la de hace 2 turnos:'}
            </p>

            <div className={`grid gap-3 sm:gap-4 ${
              level === 1 ? 'grid-cols-1' : level === 2 ? 'grid-cols-2' : 'grid-cols-3'
            }`}>
              {/* BUTTON 1: Posición */}
              <button
                onClick={() => handleToggleResponse('position')}
                disabled={currentTurn < 2}
                className={`py-4 sm:py-5 px-4 rounded-2xl border-2 font-black transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-97 select-none ${
                  userResponses.positionPressed
                    ? 'bg-amber-400 border-amber-300 text-slate-950 ring-4 ring-amber-400/30 scale-102'
                    : 'bg-slate-800 border-slate-650 hover:border-slate-500 text-slate-200 hover:bg-slate-750'
                } ${currentTurn < 2 ? 'opacity-40 cursor-not-allowed' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-lg">📍</span>
                  <span className="text-base sm:text-lg">Posición</span>
                </div>
                <span className="text-[11px] font-semibold opacity-80">
                  {userResponses.positionPressed ? '✓ Pulsado' : 'Tecla [A]'}
                </span>
              </button>

              {/* BUTTON 2: Sonido / Audio (Nivel 2 and 3) */}
              {level >= 2 && (
                <button
                  onClick={() => handleToggleResponse('audio')}
                  disabled={currentTurn < 2}
                  className={`py-4 sm:py-5 px-4 rounded-2xl border-2 font-black transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-97 select-none ${
                    userResponses.audioPressed
                      ? 'bg-blue-400 border-blue-300 text-slate-950 ring-4 ring-blue-400/30 scale-102'
                      : 'bg-slate-800 border-slate-650 hover:border-slate-500 text-slate-200 hover:bg-slate-750'
                  } ${currentTurn < 2 ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🔊</span>
                    <span className="text-base sm:text-lg">Sonido (Voz)</span>
                  </div>
                  <span className="text-[11px] font-semibold opacity-80">
                    {userResponses.audioPressed ? '✓ Pulsado' : level === 3 ? 'Tecla [S]' : 'Tecla [L]'}
                  </span>
                </button>
              )}

              {/* BUTTON 3: Color (Nivel 3 only) */}
              {level === 3 && (
                <button
                  onClick={() => handleToggleResponse('color')}
                  disabled={currentTurn < 2}
                  className={`py-4 sm:py-5 px-4 rounded-2xl border-2 font-black transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-97 select-none ${
                    userResponses.colorPressed
                      ? 'bg-red-400 border-red-300 text-slate-950 ring-4 ring-red-400/30 scale-102'
                      : 'bg-slate-800 border-slate-650 hover:border-slate-500 text-slate-200 hover:bg-slate-750'
                  } ${currentTurn < 2 ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🎨</span>
                    <span className="text-base sm:text-lg">Color</span>
                  </div>
                  <span className="text-[11px] font-semibold opacity-80">
                    {userResponses.colorPressed ? '✓ Pulsado' : 'Tecla [D]'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2b: PAUSA */}
      {gameState === 'paused' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl text-center mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 mx-auto flex items-center justify-center shadow-lg border border-amber-400/30">
            <Play className="w-9 h-9" />
          </div>
          <div className="space-y-3">
            <h2 className="text-3xl font-black text-white">Partida en pausa</h2>
            <p className="text-slate-300 text-sm">
              Has salido de la aplicación. Pulsa para retomar en el turno {currentTurn + 1} de {totalTurns}.
            </p>
          </div>
          <button
            onClick={() => {
              sound.playClick();
              setGameState('playing');
              executeTurn(currentTurn, sequence);
            }}
            className="px-8 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base transition-colors cursor-pointer inline-flex items-center gap-2"
          >
            <Play className="w-5 h-5" />
            Continuar
          </button>
        </div>
      )}

      {/* VIEW 3: GAME OVER / RESULTS */}
      {gameState === 'gameover' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl text-center mx-auto">
          <div className="space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 mx-auto flex items-center justify-center shadow-lg border border-amber-400/30">
              <Trophy className="w-9 h-9" />
            </div>
            <h2 className="text-3xl font-black text-white">¡Sesión Completada!</h2>
            <p className="text-slate-300 text-sm">
              Has entrenado tu memoria de trabajo ejecutiva en el nivel {level}.
            </p>
          </div>

          {/* Key Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-900/80 p-5 rounded-2xl border border-slate-700/80">
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Puntos</span>
              <span className="text-2xl font-black text-amber-400">{score}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Precisión</span>
              <span className="text-2xl font-black text-emerald-400">{accuracyPct}%</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Aciertos</span>
              <span className="text-2xl font-black text-white">{totalHits} / {totalOpportunities}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Racha Máx</span>
              <span className="text-2xl font-black text-indigo-400">{maxStreak}</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={handleStartGame}
              className="w-full sm:w-auto px-8 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
              <span>Jugar Otra Vez</span>
            </button>
            <button
              onClick={() => setGameState('setup')}
              className="w-full sm:w-auto px-6 py-3.5 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-base transition-colors cursor-pointer"
            >
              Cambiar Nivel o Ajustes
            </button>
            <button
              onClick={onBackToMenu}
              className="w-full sm:w-auto px-6 py-3.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-base transition-colors cursor-pointer"
            >
              Volver al Menú
            </button>
          </div>
        </div>
      )}

      {/* INTEGRATED INTERACTIVE LEARNING TUTORIAL */}
      {isTutorialOpen && (
        <InteractiveNBackTutorial
          lang={lang}
          onClose={() => setIsTutorialOpen(false)}
          onStartPlaying={() => {
            setIsTutorialOpen(false);
            handleStartGame();
          }}
        />
      )}
    </div>
  );
};
