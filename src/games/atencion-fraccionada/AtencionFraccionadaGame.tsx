import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Crosshair,
  Info,
  CheckCircle2,
  XCircle,
  Sparkles,
  Layers,
  Lightbulb,
  Target,
  Clock,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

/**
 * Atención Fraccionada · Attention Network Test (ANT)
 * -----------------------------------------------------------------------------
 * Adaptación accesible del test ANT. El jugador debe indicar la dirección de la
 * flecha CENTRAL de una hilera de cinco, ignorando los flancos (distractores).
 * Evalúa de forma progresiva las tres redes atencionales: alerta, orientación
 * espacial y control ejecutivo (resistencia a la interferencia).
 */

type Direction = 'left' | 'right';
type FlankerType = 'congruent' | 'incongruent' | 'neutral';
type FlankerDir = Direction | 'neutral';
type Pos = 'center' | 'top' | 'bottom';
type LevelId = 1 | 2 | 3;
type Feedback = 'good' | 'bad' | 'timeout' | null;

interface Trial {
  flanker: FlankerType;
  pos: Pos;
  direction: Direction;
  cue: Pos | null;
  pulse: boolean;
}

interface LevelConfig {
  id: LevelId;
  name: string;
  trials: number;
  positions: Pos[];
  weights: { congruent: number; incongruent: number; neutral: number };
  cueMode: 'center' | 'valid-or-none' | 'invalid-heavy';
  window: number;
}

const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: 'Básico',
    trials: 20,
    positions: ['center'],
    weights: { congruent: 50, incongruent: 0, neutral: 50 },
    cueMode: 'center',
    window: 1500,
  },
  {
    id: 2,
    name: 'Intermedio',
    trials: 24,
    positions: ['top', 'bottom'],
    weights: { congruent: 40, incongruent: 40, neutral: 20 },
    cueMode: 'valid-or-none',
    window: 1000,
  },
  {
    id: 3,
    name: 'Avanzado',
    trials: 20,
    positions: ['top', 'bottom'],
    weights: { congruent: 10, incongruent: 80, neutral: 10 },
    cueMode: 'invalid-heavy',
    window: 800,
  },
];

const FIXATION_MS = 500;
const CUE_MS: Record<LevelId, number> = { 1: 450, 2: 150, 3: 150 };
const GAP_MS: Record<LevelId, number> = { 1: 0, 2: 120, 3: 120 };
const FEEDBACK_MS = 650;
const STEP_MS = FEEDBACK_MS + 120;

const POS_CLASS: Record<Pos, string> = {
  center: 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2',
  top: 'left-1/2 top-[13%] -translate-x-1/2',
  bottom: 'left-1/2 bottom-[13%] -translate-x-1/2',
};

const opposite = (p: Pos): Pos => (p === 'top' ? 'bottom' : 'top');

const weightedFlanker = (w: { congruent: number; incongruent: number; neutral: number }): FlankerType => {
  const total = w.congruent + w.incongruent + w.neutral;
  let r = Math.random() * total;
  if ((r -= w.congruent) < 0) return 'congruent';
  if ((r -= w.incongruent) < 0) return 'incongruent';
  return 'neutral';
};

// ---------------------------------------------------------------------------
// Dibujo de flechas geométricas (por código, sin recursos externos)
// ---------------------------------------------------------------------------
const ARROW_PATHS: Record<FlankerDir, string> = {
  right: 'M2 24 L62 24 L62 8 L96 30 L62 52 L62 36 L2 36 Z',
  left: 'M98 24 L38 24 L38 8 L4 30 L38 52 L38 36 L98 36 Z',
  neutral: 'M18 26 L82 26 L82 34 L18 34 Z',
};

const ArrowGlyph: React.FC<{ dir: FlankerDir; color: string; size: number; glow?: string; pulse?: boolean }> = ({
  dir,
  color,
  size,
  glow,
  pulse,
}) => (
  <svg
    width={size}
    height={size * 0.6}
    viewBox="0 0 100 60"
    aria-hidden="true"
    className={pulse ? 'animate-pulse' : ''}
    style={glow ? { filter: `drop-shadow(0 0 8px ${glow})` } : undefined}
  >
    <path d={ARROW_PATHS[dir]} fill={color} />
  </svg>
);

const ArrowRow: React.FC<{ flanker: FlankerType; direction: Direction; feedback: Feedback; pulse: boolean }> = ({
  flanker,
  direction,
  feedback,
  pulse,
}) => {
  const opp: Direction = direction === 'left' ? 'right' : 'left';
  let dirs: FlankerDir[];
  if (flanker === 'neutral') dirs = ['neutral', 'neutral', direction, 'neutral', 'neutral'];
  else if (flanker === 'congruent') dirs = [direction, direction, direction, direction, direction];
  else dirs = [opp, opp, direction, opp, opp];

  const centerColor =
    feedback === 'good'
      ? '#059669'
      : feedback === 'bad'
      ? '#dc2626'
      : feedback === 'timeout'
      ? '#d97706'
      : '#0f172a';
  const centerGlow =
    feedback === 'good'
      ? 'rgba(16,185,129,0.75)'
      : feedback === 'bad'
      ? 'rgba(239,68,68,0.75)'
      : feedback === 'timeout'
      ? 'rgba(245,158,11,0.75)'
      : undefined;

  return (
    <div className="flex items-center gap-1.5 sm:gap-2.5">
      {dirs.map((d, i) => {
        const isCenter = i === 2;
        return (
          <ArrowGlyph
            key={i}
            dir={d}
            size={isCenter ? 46 : 42}
            color={isCenter ? centerColor : '#475569'}
            glow={isCenter ? centerGlow : undefined}
            pulse={isCenter && pulse && !feedback}
          />
        );
      })}
    </div>
  );
};

const FixationCross: React.FC = () => (
  <div className="relative w-11 h-11" aria-hidden="true">
    <span className="absolute left-1/2 top-0 -translate-x-1/2 w-1.5 h-11 bg-slate-400 rounded-full" />
    <span className="absolute top-1/2 left-0 -translate-y-1/2 h-1.5 w-11 bg-slate-400 rounded-full" />
  </div>
);

export const AtencionFraccionadaGame: React.FC<BaseGameProps> = ({ onBackToMenu, onGameCompleted }) => {
  const [level, setLevel] = useState<LevelId>(1);
  const [stage, setStage] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');
  const [arrows, setArrows] = useState<{ pos: Pos; flanker: FlankerType; direction: Direction; pulse: boolean } | null>(null);
  const [cue, setCue] = useState<Pos | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [trialIndex, setTrialIndex] = useState(0);
  const [totalTrials, setTotalTrials] = useState(LEVELS[0].trials);
  const [correct, setCorrect] = useState(0);
  const [errors, setErrors] = useState(0);
  const [omissions, setOmissions] = useState(0);
  const [score, setScore] = useState(0);
  const [avgRt, setAvgRt] = useState(0);
  const [conflict, setConflict] = useState<number | null>(null);
  const [soundMuted, setSoundMuted] = useState(false);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: stage === 'playing',
    keepAwake: stage === 'playing',
    onHidden: () => {
      clearTimer();
      engineRef.current.running = false;
      engineRef.current.phase = 'idle';
      setArrows(null);
      setCue(null);
      setFeedback(null);
      setNotice(null);
      setStage('paused');
    },
  });

  const engineRef = useRef({
    running: false,
    level: 1 as LevelId,
    phase: 'idle' as 'idle' | 'fixation' | 'cue' | 'stimulus' | 'feedback',
    responded: false,
    trial: 0,
    totalTrials: LEVELS[0].trials,
    current: null as Trial | null,
    stimulusStart: 0,
    correct: 0,
    errors: 0,
    omissions: 0,
    score: 0,
    rtSum: 0,
    rtCount: 0,
    rtCongSum: 0,
    rtCongCount: 0,
    rtIncSum: 0,
    rtIncCount: 0,
    leftCount: 0,
    rightCount: 0,
  });

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startTrialRef = useRef<() => void>(() => {});
  const endTrialRef = useRef<(choice: Direction | null) => void>(() => {});
  const finishRef = useRef<() => void>(() => {});
  const soundMutedRef = useRef(false);

  useEffect(() => {
    soundMutedRef.current = soundMuted;
  }, [soundMuted]);

  const vibrate = (ms: number) => {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch {
      // Vibración no disponible
    }
  };

  /** Ejecuta un sonido respetando el silencio local del ejercicio. */
  const sfx = useCallback((fn: () => void) => {
    if (!soundMutedRef.current) fn();
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const schedule = useCallback(
    (delay: number, fn: () => void) => {
      clearTimer();
      timerRef.current = setTimeout(fn, delay);
    },
    [clearTimer]
  );

  useEffect(() => {
    return () => {
      engineRef.current.running = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // ---------------------------------------------------------------------------
  // Finalización de la sesión
  // ---------------------------------------------------------------------------
  const finish = useCallback(() => {
    clearTimer();
    const e = engineRef.current;
    e.running = false;
    e.phase = 'idle';

    setArrows(null);
    setCue(null);
    setFeedback(null);
    setNotice(null);

    const avg = e.rtCount > 0 ? e.rtSum / e.rtCount : 0;
    setAvgRt(avg);
    const cAvg = e.rtCongCount > 0 ? e.rtCongSum / e.rtCongCount : 0;
    const iAvg = e.rtIncCount > 0 ? e.rtIncSum / e.rtIncCount : 0;
    setConflict(e.rtCongCount > 0 && e.rtIncCount > 0 ? iAvg - cAvg : null);

    setStage('gameover');
    sfx(() => sound.playVictory());
  }, [clearTimer, sfx]);

  // ---------------------------------------------------------------------------
  // Resolución de un ensayo (respuesta o tiempo agotado)
  // ---------------------------------------------------------------------------
  const endTrial = useCallback(
    (choice: Direction | null) => {
      const e = engineRef.current;
      if (!e.running || !e.current) return;
      const trial = e.current;
      e.phase = 'feedback';

      const isCorrect = choice !== null && choice === trial.direction;

      if (isCorrect) {
        const rt = performance.now() - e.stimulusStart;
        e.correct += 1;
        e.score += 10 + (rt < 550 ? 5 : 0);
        e.rtSum += rt;
        e.rtCount += 1;
        if (trial.flanker === 'congruent') {
          e.rtCongSum += rt;
          e.rtCongCount += 1;
        } else if (trial.flanker === 'incongruent') {
          e.rtIncSum += rt;
          e.rtIncCount += 1;
        }
        setCorrect(e.correct);
        setScore(e.score);
        setFeedback('good');
        sfx(() => sound.playCorrect());
      } else if (choice !== null) {
        e.errors += 1;
        setErrors(e.errors);
        setFeedback('bad');
        setNotice(null);
        sfx(() => sound.playError());
        vibrate(70);
      } else {
        e.omissions += 1;
        setOmissions(e.omissions);
        setFeedback('timeout');
        setNotice('Sin respuesta');
        sfx(() => sound.playError());
      }

      schedule(FEEDBACK_MS, () => {
        const en = engineRef.current;
        if (!en.running) return;
        setFeedback(null);
        setNotice(null);
        // Al volver de una pausa el ensayo ya estaba resuelto: se pasa al siguiente
        if (e.trial >= e.totalTrials) {
          finishRef.current();
          return;
        }
        startTrialRef.current();
      });
    },
    [schedule, sfx]
  );

  // ---------------------------------------------------------------------------
  // Reparto y secuencia temporal de un ensayo
  // ---------------------------------------------------------------------------
  const startTrial = useCallback(() => {
    const e = engineRef.current;
    if (!e.running) return;
    if (e.trial >= e.totalTrials) {
      finishRef.current();
      return;
    }
    e.trial += 1;
    setTrialIndex(e.trial);

    const cfg = LEVELS[e.level - 1];
    const pos = cfg.positions[Math.floor(Math.random() * cfg.positions.length)];
    const flanker = weightedFlanker(cfg.weights);

    // Dirección equilibrada (aprox. 50% izquierda / 50% derecha)
    let direction: Direction;
    if (e.leftCount === e.rightCount) direction = Math.random() < 0.5 ? 'left' : 'right';
    else direction = e.leftCount > e.rightCount ? 'right' : 'left';
    if (direction === 'left') e.leftCount += 1;
    else e.rightCount += 1;

    // Pista previa según el nivel
    let cuePos: Pos | null = null;
    if (cfg.cueMode === 'center') cuePos = 'center';
    else if (cfg.cueMode === 'valid-or-none') cuePos = Math.random() < 0.5 ? pos : null;
    else cuePos = Math.random() < 0.7 ? opposite(pos) : null;

    const trial: Trial = {
      flanker,
      pos,
      direction,
      cue: cuePos,
      pulse: e.level === 3 && Math.random() < 0.25,
    };
    e.current = trial;
    e.responded = false;
    e.phase = 'fixation';

    setArrows(null);
    setCue(null);
    setFeedback(null);
    setNotice(null);

    // 1) Fijación
    schedule(FIXATION_MS, () => {
      const en = engineRef.current;
      if (!en.running || en.current !== trial) return;

      // 2) Pista
      en.phase = 'cue';
      if (trial.cue) {
        setCue(trial.cue);
        if (en.level === 1) sfx(() => sound.playTone(660, 'sine', 0.08));
      }

      schedule(CUE_MS[en.level], () => {
        const en2 = engineRef.current;
        if (!en2.running || en2.current !== trial) return;
        setCue(null);

        const showStimulus = () => {
          const en3 = engineRef.current;
          if (!en3.running || en3.current !== trial) return;
          en3.phase = 'stimulus';
          en3.stimulusStart = performance.now();
          en3.responded = false;
          setArrows({ pos: trial.pos, flanker: trial.flanker, direction: trial.direction, pulse: trial.pulse });
          schedule(LEVELS[en3.level - 1].window, () => endTrialRef.current(null));
        };

        // 3) Intervalo pista-estímulo
        const gap = GAP_MS[en2.level];
        if (gap > 0) schedule(gap, showStimulus);
        else showStimulus();
      });
    });
  }, [schedule, sfx]);

  // ---------------------------------------------------------------------------
  // Respuesta del usuario
  // ---------------------------------------------------------------------------
  const handleChoose = useCallback(
    (side: Direction) => {
      const e = engineRef.current;
      if (!e.running || e.phase !== 'stimulus' || e.responded) return;
      e.responded = true;
      clearTimer();
      endTrialRef.current(side);
    },
    [clearTimer]
  );

  // ---------------------------------------------------------------------------
  // Inicio de partida
  // ---------------------------------------------------------------------------
  const startLevel = useCallback(
    (lv: LevelId) => {
      clearTimer();
      const e = engineRef.current;
      const cfg = LEVELS[lv - 1];

      e.level = lv;
      e.running = true;
      e.phase = 'idle';
      e.trial = 0;
      e.totalTrials = cfg.trials;
      e.current = null;
      e.responded = false;
      e.correct = 0;
      e.errors = 0;
      e.omissions = 0;
      e.score = 0;
      e.rtSum = 0;
      e.rtCount = 0;
      e.rtCongSum = 0;
      e.rtCongCount = 0;
      e.rtIncSum = 0;
      e.rtIncCount = 0;
      e.leftCount = 0;
      e.rightCount = 0;

      setLevel(lv);
      setTotalTrials(cfg.trials);
      setTrialIndex(0);
      setCorrect(0);
      setErrors(0);
      setOmissions(0);
      setScore(0);
      setAvgRt(0);
      setConflict(null);
      setArrows(null);
      setCue(null);
      setFeedback(null);
      setNotice(null);
      setStage('playing');

      sfx(() => sound.playClick());
      schedule(300, () => startTrialRef.current());
    },
    [clearTimer, schedule, sfx]
  );

  useEffect(() => {
    startTrialRef.current = startTrial;
  }, [startTrial]);
  useEffect(() => {
    endTrialRef.current = endTrial;
  }, [endTrial]);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  const backToSetup = () => {
    clearTimer();
    engineRef.current.running = false;
    engineRef.current.phase = 'idle';
    sound.playClick();
    setArrows(null);
    setCue(null);
    setFeedback(null);
    setNotice(null);
    setStage('setup');
  };

  const handleBack = () => {
    clearTimer();
    engineRef.current.running = false;
    engineRef.current.phase = 'idle';
    sound.playClick();
    onBackToMenu();
  };

  // Atajos de teclado
  useEffect(() => {
    if (stage !== 'playing') return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        handleChoose('left');
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        handleChoose('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, handleChoose]);

  // Persistencia del resultado
  useEffect(() => {
    if (stage === 'gameover') {
      const acc = totalTrials > 0 ? correct / totalTrials : 1;
      const starsEarned = acc >= 0.85 ? 3 : acc >= 0.65 ? 2 : 1;
      storage.recordGameCompletion('atencion-fraccionada', score, starsEarned);
      if (onGameCompleted) onGameCompleted(score, starsEarned);
    }
  }, [stage, score, correct, totalTrials, onGameCompleted]);

  const cfg = LEVELS[level - 1];
  const answered = correct + errors + omissions;
  const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 100;
  const rtLabel = avgRt === 0 ? '—' : `${Math.round(avgRt)} ms`;
  const conflictLabel = conflict === null ? '—' : `${Math.round(conflict)} ms`;

  const levelInfo: Record<LevelId, { icon: string; desc: string; detail: string }> = {
    1: {
      icon: '🟢',
      desc: 'Flechas centradas · sin conflicto',
      detail:
        'Las flechas salen siempre en el centro (sobre la cruz). Solo hay filas congruentes y neutras (flancos sin punta). Una pista central avisa de que el estímulo llega. Tiempo de respuesta: hasta 1.500 ms.',
    },
    2: {
      icon: '🟡',
      desc: 'Arriba o abajo · primeras incongruencias',
      detail:
        'Las flechas aparecen arriba o abajo, sin aviso o con una pista válida. Se introducen filas incongruentes (los flancos apuntan al lado contrario). Tiempo de respuesta: hasta 1.000 ms.',
    },
    3: {
      icon: '🔴',
      desc: 'Pistas engañosas y máximo conflicto',
      detail:
        'El 80% de los ensayos son incongruentes y las pistas aparecen en el lado opuesto (engañosas). Ocasionalmente la flecha central late de forma sutil. Tiempo de respuesta: 600-800 ms.',
    },
  };

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Barra superior */}
      <div className="bg-slate-800/90 p-4 sm:p-6 rounded-2xl shadow-xl border border-slate-700/50 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
          <button
            onClick={handleBack}
            className="flex items-center gap-2 px-3 sm:px-4 py-2.5 bg-slate-700/50 hover:bg-slate-600/50 active:bg-slate-500/50 rounded-xl font-bold text-slate-200 transition-all cursor-pointer group shrink-0"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            <span className="hidden sm:inline">Volver</span>
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight truncate">Atención Fraccionada</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase bg-sky-500/20 text-sky-300 border border-sky-400/30">
                Atención
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 font-medium break-words">
              {stage === 'playing'
                ? `${cfg.name} · Mira solo la flecha central`
                : 'Redes atencionales · Adaptación del ANT'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 ml-auto">
          <button
            onClick={() => {
              sound.playClick();
              setSoundMuted(m => !m);
            }}
            aria-label="Silenciar sonidos"
            className="p-3 bg-slate-700/50 hover:bg-slate-600/50 rounded-xl text-slate-200 border border-slate-600/50 cursor-pointer transition-colors"
          >
            {soundMuted ? <VolumeX className="w-5 h-5 text-slate-400" /> : <Volume2 className="w-5 h-5 text-amber-400" />}
          </button>

          {stage === 'playing' && (
            <div className="flex items-center gap-4 bg-slate-900/60 px-4 py-2 rounded-xl border border-slate-700/50 shadow-inner">
              <div className="text-right">
                <span className="text-[10px] text-slate-400 uppercase font-bold block leading-none mb-1">Puntos</span>
                <span className="text-lg font-black text-amber-400 leading-none">{score}</span>
              </div>
              <div className="w-px h-8 bg-slate-700/50" />
              <div className="text-left">
                <span className="text-[10px] text-slate-400 uppercase font-bold block leading-none mb-1">Ensayo</span>
                <span className="text-lg font-black text-white leading-none">
                  {trialIndex}/{totalTrials}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* VISTA 1: SELECCIÓN DE NIVEL */}
      {stage === 'setup' && (
        <div className="bg-slate-800/60 border border-slate-700/80 rounded-3xl p-8 sm:p-12 space-y-10 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-4">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-tr from-sky-500 to-indigo-600 text-white shadow-lg mb-2">
              <Crosshair className="w-10 h-10" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">El reto de las flechas y la cruz</h2>
            <p className="text-slate-300 text-lg leading-relaxed max-w-2xl mx-auto">
              Mantén la vista en la cruz central (+) y observa la hilera de cinco flechas.
              Responde <strong className="text-white">únicamente hacia dónde apunta la flecha del centro</strong>,
              ignorando las de los lados. A veces aparece un asterisco (*) como pista antes del estímulo.
            </p>
          </div>

          {/* Diagrama de la zona de juego */}
          <div className="max-w-md mx-auto">
            <div className="relative h-56 rounded-3xl bg-[#F4F4F9] border-4 border-slate-200 shadow-inner overflow-hidden">
              <div className="absolute left-1/2 top-[13%] -translate-x-1/2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                Zona superior
              </div>
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 scale-75">
                <FixationCross />
              </div>
              <div className="absolute left-1/2 bottom-[13%] -translate-x-1/2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                Zona inferior
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div className="py-3 rounded-2xl bg-slate-700 text-slate-100 font-black text-sm flex items-center justify-center gap-2">
                <ArrowLeft className="w-4 h-4 text-blue-400" /> IZQUIERDA
              </div>
              <div className="py-3 rounded-2xl bg-slate-700 text-slate-100 font-black text-sm flex items-center justify-center gap-2">
                DERECHA <ArrowRight className="w-4 h-4 text-blue-400" />
              </div>
            </div>
          </div>

          {/* Cómo se juega */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto">
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-700 flex items-start gap-3">
              <Target className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Mira solo el centro:</strong> la flecha central manda; los flancos son distractores.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-700 flex items-start gap-3">
              <Lightbulb className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Usa la pista (*):</strong> te anticipa dónde saldrá el estímulo. En el nivel 3 puede engañar.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-700 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Rápido y preciso:</strong> responde en cuanto lo veas, sin sacrificar el acierto.
              </p>
            </div>
          </div>

          {/* Selector de nivel */}
          <div className="space-y-4">
            <h3 className="text-center text-sm font-black uppercase tracking-widest text-slate-400">Elige tu nivel</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {LEVELS.map(lvl => {
                const info = levelInfo[lvl.id];
                const accent =
                  lvl.id === 1
                    ? 'border-emerald-500/50 bg-emerald-950/30 hover:border-emerald-400'
                    : lvl.id === 2
                    ? 'border-amber-500/50 bg-amber-950/20 hover:border-amber-400'
                    : 'border-red-500/50 bg-red-950/30 hover:border-red-400';
                const textAccent = lvl.id === 1 ? 'text-emerald-400' : lvl.id === 2 ? 'text-amber-400' : 'text-red-400';
                return (
                  <button
                    key={lvl.id}
                    onClick={() => startLevel(lvl.id)}
                    className={`text-left p-5 rounded-2xl border-2 transition-all cursor-pointer hover:scale-[1.02] active:scale-98 ${accent}`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-2xl">{info.icon}</span>
                      <span className={`text-lg font-black ${textAccent}`}>Nivel {lvl.id}</span>
                    </div>
                    <h4 className="text-base font-black text-white mb-1">{lvl.name}</h4>
                    <p className="text-xs text-slate-400 font-bold mb-2">{info.desc}</p>
                    <p className="text-xs text-slate-300 leading-relaxed">{info.detail}</p>
                    <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-bold text-slate-400">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{lvl.window} ms por ensayo · {lvl.trials} ensayos</span>
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-xs font-black text-slate-950 bg-amber-400 rounded-lg px-3 py-2 justify-center">
                      <Play className="w-3.5 h-3.5 fill-slate-950" />
                      JUGAR
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VISTA 2: ARENA DE JUEGO */}
      {stage === 'playing' && (
        <div className="space-y-5">
          {/* Estado */}
          <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold text-slate-200 flex items-center gap-2">
              <span>{levelInfo[level].icon} Nivel {level} · {cfg.name}</span>
            </span>
            <div className="flex items-center gap-4 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> {correct}
              </span>
              <span className="flex items-center gap-1.5 text-red-400">
                <XCircle className="w-4 h-4" /> {errors}
              </span>
              <span className="flex items-center gap-1.5 text-amber-400">
                <Clock className="w-4 h-4" /> {omissions}
              </span>
            </div>
          </div>

          {/* Zona de juego (fondo neutro claro) */}
          <div className="relative w-full h-[360px] sm:h-[420px] rounded-3xl bg-[#F4F4F9] border-4 border-slate-200 shadow-inner overflow-hidden">
            {/* Punto de fijación central, siempre presente */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-0">
              <FixationCross />
            </div>

            {/* Pista previa (*) */}
            {cue && (
              <div className={`absolute z-10 ${POS_CLASS[cue]}`}>
                <span className="text-5xl font-black text-slate-500 leading-none select-none">*</span>
              </div>
            )}

            {/* Hilera de flechas */}
            {arrows && (
              <div className={`absolute z-10 ${POS_CLASS[arrows.pos]}`}>
                <ArrowRow
                  flanker={arrows.flanker}
                  direction={arrows.direction}
                  feedback={feedback}
                  pulse={arrows.pulse}
                />
              </div>
            )}

          </div>

          {/* Aviso (p. ej. falta de respuesta) */}
          {notice && (
            <div className="flex justify-center">
              <div className="px-4 py-2 rounded-2xl bg-amber-400 text-slate-950 font-black text-xs sm:text-sm shadow-xl text-center">
                {notice}
              </div>
            </div>
          )}

          {/* Instrucción de foco */}
          <div className="text-[11px] font-black uppercase tracking-widest text-slate-400 text-center select-none">
            Mira solo la flecha central
          </div>

          {/* Botones grandes de respuesta */}
          <div className="grid grid-cols-2 gap-4 sm:gap-6 max-w-2xl mx-auto">
            <button
              onPointerDown={() => handleChoose('left')}
              className="py-7 sm:py-9 rounded-3xl border-2 border-slate-600 bg-slate-800 hover:bg-slate-700 active:scale-97 text-slate-100 font-black text-lg sm:text-2xl transition-all cursor-pointer select-none shadow-lg flex flex-col items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-8 h-8 text-blue-400" strokeWidth={3} />
              <span>IZQUIERDA</span>
              <span className="text-[11px] font-semibold text-slate-400 opacity-80">Tecla ←</span>
            </button>

            <button
              onPointerDown={() => handleChoose('right')}
              className="py-7 sm:py-9 rounded-3xl border-2 border-slate-600 bg-slate-800 hover:bg-slate-700 active:scale-97 text-slate-100 font-black text-lg sm:text-2xl transition-all cursor-pointer select-none shadow-lg flex flex-col items-center justify-center gap-1.5"
            >
              <ArrowRight className="w-8 h-8 text-blue-400" strokeWidth={3} />
              <span>DERECHA</span>
              <span className="text-[11px] font-semibold text-slate-400 opacity-80">Tecla →</span>
            </button>
          </div>

          <div className="flex items-center justify-center gap-5 text-xs text-slate-400 font-bold">
            <span>
              Aciertos: <span className="text-white">{correct}</span>
            </span>
            <span>
              Errores: <span className="text-white">{errors}</span>
            </span>
            <span>
              Sin respuesta: <span className="text-white">{omissions}</span>
            </span>
            <button
              onClick={backToSetup}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-700 cursor-pointer font-bold"
            >
              Cambiar nivel
            </button>
          </div>
        </div>
      )}

      {/* VISTA PAUSA */}
      {stage === 'paused' && (
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-8 sm:p-12 space-y-8 shadow-2xl text-center">
          <div className="w-20 h-20 rounded-3xl bg-amber-400/20 text-amber-400 mx-auto flex items-center justify-center shadow-lg border border-amber-400/30">
            <Clock className="w-10 h-10" />
          </div>
          <div className="space-y-3">
            <h2 className="text-3xl font-black text-white">Partida en pausa</h2>
            <p className="text-slate-300 text-base max-w-xl mx-auto">
              Has salido de la aplicación. Pulsa para continuar en el ensayo {trialIndex} de {totalTrials}.
            </p>
          </div>
          <button
            onClick={() => {
              sound.playClick();
              setStage('playing');
              engineRef.current.running = true;
              schedule(600, () => startTrialRef.current());
            }}
            className="px-10 py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-lg transition-colors cursor-pointer inline-flex items-center gap-2"
          >
            <Play className="w-5 h-5" />
            Continuar
          </button>
        </div>
      )}

      {/* VISTA 3: RESULTADO */}
      {stage === 'gameover' && (
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-8 sm:p-12 space-y-10 shadow-2xl text-center">
          <div className="space-y-4">
            <div className="w-20 h-20 rounded-3xl bg-amber-400/20 text-amber-400 mx-auto flex items-center justify-center shadow-lg border border-amber-400/30">
              <Trophy className="w-10 h-10" />
            </div>
            <h2 className="text-4xl font-black text-white tracking-tight">¡Sesión completada!</h2>
            <p className="text-slate-300 text-lg max-w-2xl mx-auto">
              Has entrenado tu atención sostenida, la orientación espacial y el control de la interferencia. ¡Buen trabajo!
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 bg-slate-900/60 p-8 rounded-2xl border border-slate-700/50 shadow-inner">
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
              <span className="text-2xl font-black text-white">{correct}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Errores</span>
              <span className="text-2xl font-black text-red-400">{errors}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Sin respuesta</span>
              <span className="text-2xl font-black text-amber-400">{omissions}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">TR medio</span>
              <span className="text-2xl font-black text-sky-400">{rtLabel}</span>
            </div>
          </div>

          <div className="p-4 bg-slate-850 rounded-2xl border border-slate-700 flex items-start gap-3 text-left">
            <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Has completado <strong className="text-white">{totalTrials}</strong> ensayos en el nivel{' '}
              <strong className="text-white">{cfg.name}</strong>. Efecto de conflicto (coste de ignorar los flancos):{' '}
              <strong className="text-white">{conflictLabel}</strong>. Cuanto menor sea, mejor es tu resistencia a la
              interferencia visual.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => startLevel(level)}
              className="w-full sm:w-auto px-8 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
              <span>Jugar Otra Vez</span>
            </button>
            <button
              onClick={backToSetup}
              className="w-full sm:w-auto px-6 py-3.5 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-base transition-colors cursor-pointer"
            >
              Cambiar Nivel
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

      {/* Pie informativo */}
      <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500 font-semibold">
        <Layers className="w-3.5 h-3.5" />
        <span>Adaptación accesible del Attention Network Test (ANT) · SuperAging</span>
      </div>
    </div>
  );
};
