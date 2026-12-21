import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Brain,
  ShieldAlert,
  Info,
  CheckCircle2,
  XCircle,
  Clock,
  Zap,
  Hand,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

/**
 * El Clasificador — Tarea de inhibición con 3 fases progresivas:
 *   1. Go / No-Go simple
 *   2. Elección coherente (flechas)
 *   3. Stop-Signal (cancelación de acción con SSD adaptativo)
 * La sesión finaliza automáticamente a los 3 minutos.
 */

const SESSION_MS = 180_000; // 3 minutos de sesión saludable
const PHASE1_END = 60_000;  // Fase 1: 0-60s
const PHASE2_END = 120_000; // Fase 2: 60-120s
const RESPONSE_WINDOW = 1500; // Ventana de respuesta por ensayo
const SSD_START = 350;      // Stop-Signal Delay inicial (ms)
const SSD_STEP = 50;        // Ajuste adaptativo por ensayo
const SSD_MIN = 120;
const SSD_MAX = 750;
const STOP_PROBABILITY = 0.45; // % de ensayos con señal de STOP en Fase 3

type Phase = 1 | 2 | 3;
type Direction = 'left' | 'right';
type StimulusKind =
  | 'go-square'
  | 'nogo-square'
  | 'go-arrow-left'
  | 'go-arrow-right'
  | 'nogo-circle'
  | 'stop-arrow-left'
  | 'stop-arrow-right';

type Outcome =
  | 'go-correct'
  | 'go-wrong'
  | 'go-omission'
  | 'inhibit-correct'
  | 'commission'
  | 'stop-fail';

interface Trial {
  id: number;
  phase: Phase;
  isGo: boolean;
  direction?: Direction;
  hasStop: boolean;
  ssd: number;
  redShown: boolean;
  responded: boolean;
  responseTime: number;
  resolved: boolean;
  startTime: number;
}

interface SessionStats {
  correct: number;
  errors: number;
  stopSuccess: number;
  stopTotal: number;
}

const EMPTY_STATS: SessionStats = {
  correct: 0,
  errors: 0,
  stopSuccess: 0,
  stopTotal: 0,
};

export const ElClasificadorGame: React.FC<BaseGameProps> = ({
  onBackToMenu,
  onGameCompleted,
}) => {
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');
  const [phase, setPhase] = useState<Phase>(1);
  const [stimulus, setStimulus] = useState<StimulusKind | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(SESSION_MS);
  const [score, setScore] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ text: string; tone: 'good' | 'bad' | 'neutral' } | null>(null);
  const [sessionStats, setSessionStats] = useState<SessionStats>(EMPTY_STATS);
  const [lastRt, setLastRt] = useState<number | null>(null);
  const [soundMuted, setSoundMuted] = useState<boolean>(false);
  const [phaseBanner, setPhaseBanner] = useState<string | null>(null);
  const [adaptiveLevel, setAdaptiveLevel] = useState<number>(SSD_START);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'playing',
    keepAwake: gameState === 'playing',
    onHidden: () => {
      runningRef.current = false;
      if (sessionStartRef.current > 0) {
        pausedElapsedRef.current = Math.min(SESSION_MS, performance.now() - sessionStartRef.current);
      }
      clearTimers();
      setStimulus(null);
      setPhaseBanner(null);
      setFeedback(null);
      setGameState('paused');
    },
  });

  // Engine refs (evitan cierres obsoletos en los temporizadores)
  const runningRef = useRef<boolean>(false);
  const sessionStartRef = useRef<number>(0);
  const trialRef = useRef<Trial | null>(null);
  const trialIdRef = useRef<number>(0);
  const ssdRef = useRef<number>(SSD_START);
  const phaseRef = useRef<Phase>(1);
  const statsRef = useRef<SessionStats>({ ...EMPTY_STATS });
  const soundMutedRef = useRef<boolean>(false);
  const presentTrialRef = useRef<() => void>(() => {});
  // Tiempo de sesión acumulado antes de pausar (reloj de pared congelable)
  const pausedElapsedRef = useRef(0);

  const windowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    soundMutedRef.current = soundMuted;
  }, [soundMuted]);

  const clearTimers = useCallback(() => {
    if (windowTimerRef.current) clearTimeout(windowTimerRef.current);
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    windowTimerRef.current = null;
    stopTimerRef.current = null;
    nextTimerRef.current = null;
    intervalRef.current = null;
    bannerTimerRef.current = null;
  }, []);

  // Limpieza al desmontar
  useEffect(() => {
    return () => {
      runningRef.current = false;
      clearTimers();
    };
  }, [clearTimers]);

  const playTone = useCallback((freq: number, type: OscillatorType, dur: number) => {
    if (soundMutedRef.current) return;
    sound.playTone(freq, type, dur);
  }, []);

  const endSession = useCallback(() => {
    if (!runningRef.current) return;
    runningRef.current = false;
    clearTimers();
    setStimulus(null);
    setGameState('gameover');
    sound.playVictory();
  }, [clearTimers]);

  const scheduleNextTrial = useCallback((delay: number) => {
    nextTimerRef.current = setTimeout(() => {
      if (runningRef.current) presentTrialRef.current();
    }, delay);
  }, []);

  // ---------------------------------------------------------------------------
  // Resolución del ensayo actual
  // ---------------------------------------------------------------------------
  const resolveTrial = useCallback(
    (outcome: Outcome, rt: number | null) => {
      const trial = trialRef.current;
      if (!trial || trial.resolved) return;
      trial.resolved = true;

      if (windowTimerRef.current) clearTimeout(windowTimerRef.current);
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);

      const stats = { ...statsRef.current };
      let delta = 0;
      let fb: { text: string; tone: 'good' | 'bad' | 'neutral' } | null = null;

      switch (outcome) {
        case 'go-correct':
          delta = 10;
          stats.correct += 1;
          fb = { text: '¡Rápido y correcto!', tone: 'good' };
          playTone(660, 'sine', 0.08);
          break;
        case 'go-wrong':
          delta = -5;
          stats.errors += 1;
          fb = { text: 'Lado equivocado', tone: 'bad' };
          playTone(220, 'sawtooth', 0.12);
          break;
        case 'go-omission':
          delta = -2;
          stats.errors += 1;
          fb = { text: 'Demasiado lento', tone: 'bad' };
          playTone(240, 'sawtooth', 0.1);
          break;
        case 'inhibit-correct':
          delta = 15;
          stats.correct += 1;
          fb = { text: '¡Bien frenado!', tone: 'good' };
          playTone(740, 'sine', 0.09);
          break;
        case 'commission':
          delta = -5;
          stats.errors += 1;
          fb = { text: 'No debías pulsar', tone: 'bad' };
          playTone(220, 'sawtooth', 0.12);
          break;
        case 'stop-fail':
          delta = -5;
          stats.errors += 1;
          fb = { text: 'No frenaste a tiempo', tone: 'bad' };
          playTone(196, 'sawtooth', 0.14);
          break;
      }

      // Adaptación invisible del Stop-Signal Delay (solo Fase 3 con señal)
      if (trial.hasStop && trial.redShown) {
        stats.stopTotal += 1;
        if (outcome === 'inhibit-correct') {
          // Frenó a tiempo: se vuelve más difícil (la roja tarda más en salir)
          ssdRef.current = Math.min(SSD_MAX, ssdRef.current + SSD_STEP);
          stats.stopSuccess += 1;
        } else if (outcome === 'stop-fail') {
          // Falló: se vuelve más fácil (la roja sale casi de inmediato)
          ssdRef.current = Math.max(SSD_MIN, ssdRef.current - SSD_STEP);
        }
        setAdaptiveLevel(ssdRef.current);
      }

      statsRef.current = stats;
      setSessionStats(stats);
      setScore(s => Math.max(0, s + delta));
      setFeedback(fb);
      setLastRt(rt);

      // Breve pausa inter-ensayo y siguiente estímulo
      scheduleNextTrial(600);
    },
    [playTone, scheduleNextTrial]
  );

  // ---------------------------------------------------------------------------
  // Presentación de un nuevo ensayo
  // ---------------------------------------------------------------------------
  const presentTrial = useCallback(() => {
    if (!runningRef.current) return;

    // Limpia el feedback del ensayo anterior antes de mostrar el nuevo estímulo
    setFeedback(null);
    setLastRt(null);

    const elapsed = performance.now() - sessionStartRef.current;
    const currentPhase: Phase = elapsed < PHASE1_END ? 1 : elapsed < PHASE2_END ? 2 : 3;

    if (currentPhase !== phaseRef.current) {
      phaseRef.current = currentPhase;
      setPhase(currentPhase);
      const banner =
        currentPhase === 2
          ? 'Fase 2: Sigue la flecha azul con el botón correcto'
          : 'Fase 3: ¡Atención! Si la flecha se vuelve ROJA, frena tu mano';
      setPhaseBanner(banner);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = setTimeout(() => setPhaseBanner(null), 2600);
      sound.playTone(520, 'triangle', 0.12);
    }

    let trial: Trial;

    if (currentPhase === 1) {
      // 80% GO (cuadrado azul → botón derecho) / 20% NO-GO (cuadrado naranja)
      const isGo = Math.random() < 0.8;
      trial = {
        id: ++trialIdRef.current,
        phase: 1,
        isGo,
        direction: isGo ? 'right' : undefined,
        hasStop: false,
        ssd: 0,
        redShown: false,
        responded: false,
        responseTime: 0,
        resolved: false,
        startTime: performance.now(),
      };
      setStimulus(isGo ? 'go-square' : 'nogo-square');
    } else if (currentPhase === 2) {
      // GO: flecha azul izquierda/derecha · NO-GO: círculo naranja
      const isGo = Math.random() < 0.7;
      const direction: Direction = Math.random() < 0.5 ? 'left' : 'right';
      trial = {
        id: ++trialIdRef.current,
        phase: 2,
        isGo,
        direction: isGo ? direction : undefined,
        hasStop: false,
        ssd: 0,
        redShown: false,
        responded: false,
        responseTime: 0,
        resolved: false,
        startTime: performance.now(),
      };
      setStimulus(isGo ? (direction === 'left' ? 'go-arrow-left' : 'go-arrow-right') : 'nogo-circle');
    } else {
      // Fase 3: Stop-Signal. Siempre empieza como flecha azul (GO).
      const direction: Direction = Math.random() < 0.5 ? 'left' : 'right';
      const hasStop = Math.random() < STOP_PROBABILITY;
      trial = {
        id: ++trialIdRef.current,
        phase: 3,
        isGo: true,
        direction,
        hasStop,
        ssd: ssdRef.current,
        redShown: false,
        responded: false,
        responseTime: 0,
        resolved: false,
        startTime: performance.now(),
      };
      setStimulus(direction === 'left' ? 'go-arrow-left' : 'go-arrow-right');

      if (hasStop) {
        stopTimerRef.current = setTimeout(() => {
          const t = trialRef.current;
          if (!runningRef.current || !t || t.resolved || t.id !== trial.id) return;
          t.redShown = true;
          setStimulus(direction === 'left' ? 'stop-arrow-left' : 'stop-arrow-right');
          playTone(880, 'square', 0.14); // pitido corto de alerta
        }, trial.ssd);
      }
    }

    trialRef.current = trial;

    // Fin de la ventana de respuesta → evaluación sin pulsación
    windowTimerRef.current = setTimeout(() => {
      const t = trialRef.current;
      if (!runningRef.current || !t || t.resolved || t.id !== trial.id) return;
      if (t.isGo && !t.hasStop && !t.responded) {
        resolveTrial('go-omission', null);
      } else if (!t.isGo) {
        resolveTrial('inhibit-correct', null);
      } else {
        // Ensayo GO (con o sin señal) sin respuesta: freno correcto en Fase 3
        resolveTrial('inhibit-correct', null);
      }
    }, RESPONSE_WINDOW);
  }, [playTone, resolveTrial]);

  // Referencia estable para el bucle de ensayos
  useEffect(() => {
    presentTrialRef.current = presentTrial;
  }, [presentTrial]);

  // ---------------------------------------------------------------------------
  // Pulsación de botón (izquierda / derecha)
  // ---------------------------------------------------------------------------
  const handlePress = useCallback(
    (dir: Direction) => {
      const trial = trialRef.current;
      if (!runningRef.current || !trial || trial.resolved) return;

      const rt = performance.now() - trial.startTime;
      trial.responded = true;
      trial.responseTime = rt;

      if (trial.hasStop) {
        if (trial.redShown) {
          // Pulsó después de ver la roja → fallo de cancelación
          resolveTrial('stop-fail', rt);
        } else {
          // Pulsó antes de la señal de stop → respuesta GO válida
          resolveTrial(trial.direction === dir ? 'go-correct' : 'go-wrong', rt);
        }
      } else if (trial.isGo) {
        resolveTrial(trial.direction === dir ? 'go-correct' : 'go-wrong', rt);
      } else {
        // Estímulo NO-GO → comisión (error de impulso)
        resolveTrial('commission', rt);
      }
    },
    [resolveTrial]
  );

  // ---------------------------------------------------------------------------
  // Inicio de la sesión
  // ---------------------------------------------------------------------------
  const startSession = useCallback(() => {
    clearTimers();
    sound.playClick();
    pausedElapsedRef.current = 0;

    statsRef.current = { ...EMPTY_STATS };
    setSessionStats({ ...EMPTY_STATS });
    ssdRef.current = SSD_START;
    setAdaptiveLevel(SSD_START);
    phaseRef.current = 1;
    trialIdRef.current = 0;
    trialRef.current = null;
    setPhase(1);
    setScore(0);
    setFeedback(null);
    setLastRt(null);
    setPhaseBanner(null);
    setRemainingMs(SESSION_MS);
    setStimulus(null);
    setGameState('playing');

    runningRef.current = true;
    sessionStartRef.current = performance.now() - pausedElapsedRef.current;

    // Cuenta atrás de la sesión (3 minutos)
    intervalRef.current = setInterval(() => {
      const left = Math.max(0, SESSION_MS - (performance.now() - sessionStartRef.current));
      setRemainingMs(left);
      if (left <= 0) endSession();
    }, 100);

    // Primer ensayo tras una breve preparación
    scheduleNextTrial(900);
  }, [clearTimers, endSession, scheduleNextTrial]);

  // Atajos de teclado (flechas izquierda / derecha), con anti-repetición
  useEffect(() => {
    if (gameState !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        handlePress('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        handlePress('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, handlePress]);

  // Persistencia del resultado al finalizar
  useEffect(() => {
    if (gameState === 'gameover') {
      const starsEarned = score >= 450 ? 3 : score >= 250 ? 2 : 1;
      storage.recordGameCompletion('el-clasificador', score, starsEarned);
      if (onGameCompleted) onGameCompleted(score, starsEarned);
    }
  }, [gameState, score, onGameCompleted]);

  const handleBack = () => {
    runningRef.current = false;
    clearTimers();
    sound.playClick();
    onBackToMenu();
  };

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const mm = Math.floor(secondsLeft / 60);
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const accuracy =
    sessionStats.correct + sessionStats.errors > 0
      ? Math.round((sessionStats.correct / (sessionStats.correct + sessionStats.errors)) * 100)
      : 100;

  const phaseInfo: Record<Phase, { name: string; desc: string; badge: string }> = {
    1: {
      name: 'Fase 1 · Filtro básico',
      desc: 'Cuadrado azul → pulsa DERECHA · Cuadrado naranja → no pulses',
      badge: '🟢',
    },
    2: {
      name: 'Fase 2 · Elección coherente',
      desc: 'Flecha azul → pulsa su lado · Círculo naranja → no pulses',
      badge: '🟡',
    },
    3: {
      name: 'Fase 3 · Señal de alerta',
      desc: 'Flecha azul → pulsa su lado · Si se vuelve ROJA → frena tu mano',
      badge: '🔴',
    },
  };

  // Render del estímulo central
  const renderStimulus = () => {
    if (!stimulus) return null;
    const arrowBase = 'w-32 h-32 sm:w-44 sm:h-44';
    switch (stimulus) {
      case 'go-square':
        return <div className="w-28 h-28 sm:w-40 sm:h-40 rounded-xl bg-blue-500 shadow-2xl shadow-blue-500/40 animate-in zoom-in-95 duration-100" />;
      case 'nogo-square':
        return <div className="w-28 h-28 sm:w-40 sm:h-40 rounded-xl bg-orange-500 shadow-2xl shadow-orange-500/40 animate-in zoom-in-95 duration-100" />;
      case 'nogo-circle':
        return <div className="w-28 h-28 sm:w-40 sm:h-40 rounded-full bg-orange-500 shadow-2xl shadow-orange-500/40 animate-in zoom-in-95 duration-100" />;
      case 'go-arrow-left':
        return <ArrowLeft className={`${arrowBase} text-blue-500 animate-in zoom-in-95 duration-100`} strokeWidth={2.5} />;
      case 'go-arrow-right':
        return <ArrowRight className={`${arrowBase} text-blue-500 animate-in zoom-in-95 duration-100`} strokeWidth={2.5} />;
      case 'stop-arrow-left':
        return <ArrowLeft className={`${arrowBase} text-red-600 animate-pulse`} strokeWidth={3} />;
      case 'stop-arrow-right':
        return <ArrowRight className={`${arrowBase} text-red-600 animate-pulse`} strokeWidth={3} />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Barra superior homogénea con la plataforma */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3">
          <button
            onClick={handleBack}
            className="flex items-center gap-2 px-3.5 py-2 bg-slate-700 hover:bg-slate-600 active:bg-slate-500 rounded-xl font-bold text-slate-200 transition-colors cursor-pointer text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver</span>
          </button>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                El Clasificador
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase bg-orange-500/20 text-orange-300 border border-orange-400/30">
                Inhibición
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">
              {gameState === 'playing' ? phaseInfo[phase].desc : 'Control inhibitorio y cancelación de acción'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => {
              sound.playClick();
              setSoundMuted(m => !m);
            }}
            aria-label="Silenciar sonidos"
            className="p-2 bg-slate-700 hover:bg-slate-600 rounded-xl text-slate-200 border border-slate-600 cursor-pointer"
          >
            {soundMuted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
          </button>

          {gameState === 'playing' && (
            <div className="flex items-center gap-3 bg-slate-900/80 px-3 py-1.5 rounded-xl border border-slate-700">
              <div className="text-right">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Puntos</span>
                <span className="text-base font-black text-amber-400">{score}</span>
              </div>
              <div className="w-px h-6 bg-slate-700" />
              <div className="text-left">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Tiempo</span>
                <span className="text-base font-black text-white tabular-nums">{mm}:{ss}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* VISTA 1: PREPARACIÓN */}
      {gameState === 'setup' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-2xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-orange-500 to-red-600 text-white shadow-lg mb-2">
              <ShieldAlert className="w-9 h-9" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              Frena tus impulsos a tiempo
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Entrena el <strong>control inhibitorio</strong> en tres fases progresivas. La sesión
              dura 3 minutos y termina sola. Pulsa los dos botones grandes de abajo (o las flechas del teclado).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {/* Fase 1 */}
            <div className="p-5 rounded-2xl border border-emerald-500/50 bg-emerald-950/30 space-y-3">
              <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                🟢 Fase 1
              </span>
              <h3 className="text-lg font-black text-white">El Filtro Básico</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-blue-400">Cuadrado azul</strong> → pulsa el botón DERECHO rápido.
                <br />
                <strong className="text-orange-400">Cuadrado naranja</strong> → no pulses nada; desaparece solo.
              </p>
            </div>

            {/* Fase 2 */}
            <div className="p-5 rounded-2xl border border-amber-500/50 bg-amber-950/20 space-y-3">
              <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-400/40">
                🟡 Fase 2
              </span>
              <h3 className="text-lg font-black text-white">Elección Coherente</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-blue-400">Flecha azul</strong> → pulsa el botón hacia donde apunta.
                <br />
                <strong className="text-orange-400">Círculo naranja</strong> → señal de alto: no pulses.
              </p>
            </div>

            {/* Fase 3 */}
            <div className="p-5 rounded-2xl border border-red-500/50 bg-red-950/30 space-y-3">
              <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-red-500/20 text-red-300 border border-red-400/40">
                🔴 Fase 3
              </span>
              <h3 className="text-lg font-black text-white">La Señal de Alerta</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Aparece una flecha azul y empiezas a moverte… pero de repente se vuelve
                <strong className="text-red-400"> ROJA con un pitido</strong>. ¡Aborta la pulsación!
              </p>
            </div>
          </div>

          <div className="p-4 bg-slate-850 rounded-2xl border border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Zap className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                <strong className="text-white">Dificultad adaptativa:</strong> si frenas bien, la
                flecha roja tardará un poco más en aparecer (menos margen). Si fallas, aparecerá casi
                de inmediato para recuperar tu confianza.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 font-bold shrink-0">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>Duración: 3 minutos</span>
            </div>
          </div>

          <div className="flex items-center justify-center">
            <button
              onClick={startSession}
              className="w-full sm:w-auto px-10 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-lg shadow-xl hover:shadow-amber-400/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
            >
              <Play className="w-6 h-6 fill-slate-950" />
              <span>COMENZAR SESIÓN</span>
            </button>
          </div>
        </div>
      )}

      {/* VISTA 2: ARENA DE JUEGO */}
      {gameState === 'playing' && (
        <div className="space-y-5">
          {/* Indicadores de fase, tiempo y dificultad */}
          <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold">
              <span className="text-slate-200 flex items-center gap-1.5">
                <Brain className="w-4 h-4 text-orange-400" />
                <span>{phaseInfo[phase].badge} {phaseInfo[phase].name}</span>
              </span>
              <span className="text-slate-400 flex items-center gap-2">
                <span className="tabular-nums">Dificultad adaptativa: {Math.round((adaptiveLevel / SSD_MAX) * 100)}%</span>
              </span>
            </div>

            {/* Barra de tiempo restante */}
            <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-700">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-red-500 transition-all duration-100"
                style={{ width: `${(remainingMs / SESSION_MS) * 100}%` }}
              />
            </div>
          </div>

          {/* Mesa de trabajo: fondo gris neutro muy limpio */}
          <div className="relative w-full h-72 sm:h-96 rounded-3xl bg-neutral-100 border-4 border-neutral-300 shadow-inner flex items-center justify-center overflow-hidden">
            {/* Rejilla sutil para dar sensación de mesa */}
            <div
              className="absolute inset-0 opacity-[0.35]"
              style={{
                backgroundImage:
                  'linear-gradient(#cbd5e1 1px, transparent 1px), linear-gradient(90deg, #cbd5e1 1px, transparent 1px)',
                backgroundSize: '48px 48px',
              }}
            />

            {stimulus ? (
              renderStimulus()
            ) : (
              <p className="text-neutral-400 font-bold text-sm animate-pulse">Prepárate…</p>
            )}

          </div>

          {/* Aviso flotante de fase */}
          {phaseBanner && (
            <div className="flex justify-center">
              <div className="px-4 py-2 rounded-2xl bg-slate-900/90 text-amber-300 font-black text-xs sm:text-sm shadow-xl border border-amber-400/40 text-center max-w-full">
                {phaseBanner}
              </div>
            </div>
          )}

          {/* Feedback del ensayo */}
          {feedback && (
            <div className="flex justify-center">
              <div
                className={`px-4 py-2 rounded-2xl font-black text-sm shadow-lg flex items-center gap-2 ${
                  feedback.tone === 'good'
                    ? 'bg-emerald-500 text-white'
                    : feedback.tone === 'bad'
                    ? 'bg-red-500 text-white'
                    : 'bg-slate-700 text-white'
                }`}
              >
                {feedback.tone === 'good' ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                <span>{feedback.text}</span>
                {lastRt !== null && <span className="opacity-80 font-bold">· {Math.round(lastRt)} ms</span>}
              </div>
            </div>
          )}

          {/* Botones grandes Izquierda / Derecha */}
          <div className="grid grid-cols-2 gap-4 sm:gap-6 max-w-2xl mx-auto">
            <button
              onPointerDown={() => handlePress('left')}
              className="py-8 sm:py-10 rounded-3xl border-2 border-slate-600 bg-slate-800 hover:bg-slate-700 active:scale-97 text-slate-100 font-black text-xl sm:text-2xl transition-all cursor-pointer select-none shadow-lg flex flex-col items-center justify-center gap-2"
            >
              <ArrowLeft className="w-9 h-9 text-blue-400" strokeWidth={3} />
              <span>IZQUIERDA</span>
              <span className="text-[11px] font-semibold text-slate-400 opacity-80">Tecla ←</span>
            </button>

            <button
              onPointerDown={() => handlePress('right')}
              className="py-8 sm:py-10 rounded-3xl border-2 border-slate-600 bg-slate-800 hover:bg-slate-700 active:scale-97 text-slate-100 font-black text-xl sm:text-2xl transition-all cursor-pointer select-none shadow-lg flex flex-col items-center justify-center gap-2"
            >
              <ArrowRight className="w-9 h-9 text-blue-400" strokeWidth={3} />
              <span>DERECHA</span>
              <span className="text-[11px] font-semibold text-slate-400 opacity-80">Tecla →</span>
            </button>
          </div>

          <div className="flex items-center justify-center gap-6 text-xs text-slate-400 font-bold">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Aciertos: <span className="text-white">{sessionStats.correct}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <XCircle className="w-4 h-4 text-red-400" />
              Errores: <span className="text-white">{sessionStats.errors}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Hand className="w-4 h-4 text-amber-400" />
              Frenos correctos: <span className="text-white">{sessionStats.stopSuccess}</span>
            </span>
          </div>
        </div>
      )}

      {/* VISTA 2b: PAUSA */}
      {gameState === 'paused' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl text-center mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 mx-auto flex items-center justify-center shadow-lg border border-amber-400/30">
            <Play className="w-9 h-9" />
          </div>
          <div className="space-y-3">
            <h2 className="text-3xl font-black text-white">Sesión en pausa</h2>
            <p className="text-slate-300 text-sm">
              Has salido de la aplicación. El cronómetro está detenido en {mm}:{ss}.
              Pulsa para continuar la sesión.
            </p>
          </div>
          <button
            onClick={startSession}
            className="px-8 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base transition-colors cursor-pointer inline-flex items-center gap-2"
          >
            <Play className="w-5 h-5" />
            Continuar
          </button>
        </div>
      )}

      {/* VISTA 3: RESULTADO */}
      {gameState === 'gameover' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl text-center mx-auto">
          <div className="space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 mx-auto flex items-center justify-center shadow-lg border border-amber-400/30">
              <Trophy className="w-9 h-9" />
            </div>
            <h2 className="text-3xl font-black text-white">¡Sesión completada!</h2>
            <p className="text-slate-300 text-sm">
              Has entrenado tu control inhibitorio durante 3 minutos. ¡Buen trabajo!
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-900/80 p-5 rounded-2xl border border-slate-700/80">
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Puntos</span>
              <span className="text-2xl font-black text-amber-400">{score}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Precisión</span>
              <span className="text-2xl font-black text-emerald-400">{accuracy}%</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Aciertos</span>
              <span className="text-2xl font-black text-white">{sessionStats.correct}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Frenos OK</span>
              <span className="text-2xl font-black text-orange-400">{sessionStats.stopSuccess}</span>
            </div>
          </div>

          <div className="p-4 bg-slate-850 rounded-2xl border border-slate-700 flex items-start gap-3 text-left">
            <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Has completado <strong className="text-white">{sessionStats.correct + sessionStats.errors}</strong> ensayos.
              Cuantos más frenos correctos logres ante la flecha roja, más se afinará tu autocontrol.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={startSession}
              className="w-full sm:w-auto px-8 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
              <span>Jugar Otra Vez</span>
            </button>
            <button
              onClick={() => setGameState('setup')}
              className="w-full sm:w-auto px-6 py-3.5 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-base transition-colors cursor-pointer"
            >
              Ver Instrucciones
            </button>
            <button
              onClick={handleBack}
              className="w-full sm:w-auto px-6 py-3.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-base transition-colors cursor-pointer"
            >
              Volver al Menú
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
