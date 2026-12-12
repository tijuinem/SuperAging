import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Clock,
  Timer,
  Info,
  Sparkles,
  Lightbulb,
  Zap,
  Target,
  Palette,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';

/**
 * El reto de los colores y letras · Efecto Stroop
 * -----------------------------------------------------------------------------
 * Prueba clásica de control inhibitorio: aparece una palabra que nombra un color
 * pintada con una tinta distinta. El jugador debe inhibir la lectura automática
 * y responder al COLOR REAL de la tinta, no a lo que dice la palabra. Se mide el
 * tiempo de reacción en ensayos congruentes e incongruentes y el efecto de
 * interferencia (RT incongruente − RT congruente).
 */

type LevelId = 1 | 2 | 3;
type ColorName = 'rojo' | 'verde' | 'azul' | 'amarillo' | 'naranja';
type Phase = 'idle' | 'stimulus' | 'feedback';

const COLORS: Record<ColorName, { name: string; ink: string; label: string }> = {
  rojo: { name: 'ROJO', ink: '#F87171', label: '#DC2626' },
  verde: { name: 'VERDE', ink: '#4ADE80', label: '#16A34A' },
  azul: { name: 'AZUL', ink: '#60A5FA', label: '#2563EB' },
  amarillo: { name: 'AMARILLO', ink: '#FACC15', label: '#CA8A04' },
  naranja: { name: 'NARANJA', ink: '#FB923C', label: '#EA580C' },
};

const NEUTRAL_LABEL = '#18181B';
const GAP_MS = 500;

interface LevelConfig {
  id: LevelId;
  name: string;
  palette: ColorName[];
  incongruentRate: number;
  windowMs: number;
  trials: number;
  shuffleButtons: boolean;
  coloredLabels: boolean;
}

const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: 'Básico',
    palette: ['rojo', 'verde', 'azul'],
    incongruentRate: 0.5,
    windowMs: 2500,
    trials: 24,
    shuffleButtons: false,
    coloredLabels: false,
  },
  {
    id: 2,
    name: 'Intermedio',
    palette: ['rojo', 'verde', 'azul', 'amarillo', 'naranja'],
    incongruentRate: 0.8,
    windowMs: 1200,
    trials: 30,
    shuffleButtons: false,
    coloredLabels: false,
  },
  {
    id: 3,
    name: 'Avanzado',
    palette: ['rojo', 'verde', 'azul', 'amarillo', 'naranja'],
    incongruentRate: 1,
    windowMs: 800,
    trials: 30,
    shuffleButtons: true,
    coloredLabels: true,
  },
];

interface Trial {
  word: ColorName;
  ink: ColorName;
  congruent: boolean;
}

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const makeTrial = (palette: ColorName[], incongruentRate: number): Trial => {
  const ink = pick(palette);
  const wantIncongruent = Math.random() < incongruentRate;
  let word: ColorName = ink;
  if (wantIncongruent) {
    word = pick(palette.filter(c => c !== ink));
  }
  return { word, ink, congruent: word === ink };
};

const formatTime = (ms: number): string => {
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const d = Math.floor((total % 1000) / 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
};

interface ResponseButton {
  value: ColorName;
  labelColor: string;
}

export const StroopGame: React.FC<BaseGameProps> = ({ onBackToMenu, onGameCompleted, longDescription }) => {
  const [level, setLevel] = useState<LevelId>(1);
  const [stage, setStage] = useState<'setup' | 'playing' | 'gameover'>('setup');
  const [trialIdx, setTrialIdx] = useState(0);
  const [stimulus, setStimulus] = useState<Trial | null>(null);
  const [buttons, setButtons] = useState<ResponseButton[]>([]);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | 'timeout' | null>(null);
  const [selected, setSelected] = useState<ColorName | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [score, setScore] = useState(0);
  const [stats, setStats] = useState({ correct: 0, errors: 0, omissions: 0 });
  const [rtCongruent, setRtCongruent] = useState<number | null>(null);
  const [rtIncongruent, setRtIncongruent] = useState<number | null>(null);
  const [soundMuted, setSoundMuted] = useState(false);

  const engineRef = useRef({
    running: false,
    level: 1 as LevelId,
    phase: 'idle' as Phase,
    trialIndex: 0,
    trialsTotal: 0,
    current: null as Trial | null,
    startTime: 0,
    stimStart: 0,
    correct: 0,
    errors: 0,
    omissions: 0,
    rtCongSum: 0,
    rtCongN: 0,
    rtIncongSum: 0,
    rtIncongN: 0,
    timeoutId: null as ReturnType<typeof setTimeout> | null,
    gapId: null as ReturnType<typeof setTimeout> | null,
  });

  const showTrialRef = useRef<() => void>(() => {});
  const handleTimeoutRef = useRef<() => void>(() => {});
  const finishRef = useRef<() => void>(() => {});
  const soundMutedRef = useRef(false);

  useEffect(() => {
    soundMutedRef.current = soundMuted;
  }, [soundMuted]);

  const sfx = useCallback((fn: () => void) => {
    if (!soundMutedRef.current) fn();
  }, []);

  const vibrate = (ms: number) => {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch {
      // Vibración no disponible
    }
  };

  const syncStats = useCallback(() => {
    const e = engineRef.current;
    setStats({ correct: e.correct, errors: e.errors, omissions: e.omissions });
  }, []);

  // ---------------------------------------------------------------------------
  // Reloj de sesión
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (stage !== 'playing') return;
    const id = setInterval(() => setElapsed(performance.now() - engineRef.current.startTime), 100);
    return () => clearInterval(id);
  }, [stage]);

  useEffect(() => {
    return () => {
      const e = engineRef.current;
      e.running = false;
      if (e.timeoutId) clearTimeout(e.timeoutId);
      if (e.gapId) clearTimeout(e.gapId);
    };
  }, []);

  // ---------------------------------------------------------------------------
  // Finalización
  // ---------------------------------------------------------------------------
  const finish = useCallback(() => {
    const e = engineRef.current;
    e.running = false;
    e.phase = 'idle';
    if (e.timeoutId) clearTimeout(e.timeoutId);
    if (e.gapId) clearTimeout(e.gapId);
    setStimulus(null);
    setFeedback(null);
    setRtCongruent(e.rtCongN > 0 ? Math.round(e.rtCongSum / e.rtCongN) : null);
    setRtIncongruent(e.rtIncongN > 0 ? Math.round(e.rtIncongSum / e.rtIncongN) : null);
    setStage('gameover');
    sfx(() => sound.playVictory());
  }, [sfx]);

  // ---------------------------------------------------------------------------
  // Presentación del siguiente ensayo
  // ---------------------------------------------------------------------------
  const showTrial = useCallback(() => {
    const e = engineRef.current;
    if (!e.running) return;
    if (e.trialIndex >= e.trialsTotal) {
      finishRef.current();
      return;
    }
    const cfg = LEVELS[e.level - 1];
    const trial = makeTrial(cfg.palette, cfg.incongruentRate);
    const order = cfg.shuffleButtons ? shuffle(cfg.palette) : cfg.palette;

    e.current = trial;
    e.phase = 'stimulus';
    e.stimStart = performance.now();

    setTrialIdx(e.trialIndex + 1);
    setStimulus(trial);
    setSelected(null);
    setFeedback(null);
    setButtons(
      order.map(value => ({
        value,
        labelColor: cfg.coloredLabels
          ? COLORS[pick(cfg.palette.filter(c => c !== value))].label
          : NEUTRAL_LABEL,
      }))
    );

    if (e.timeoutId) clearTimeout(e.timeoutId);
    e.timeoutId = setTimeout(() => {
      if (engineRef.current.phase === 'stimulus') handleTimeoutRef.current();
    }, cfg.windowMs);
  }, []);

  // ---------------------------------------------------------------------------
  // Omisión por tiempo agotado
  // ---------------------------------------------------------------------------
  const handleTimeout = useCallback(() => {
    const e = engineRef.current;
    if (!e.running || e.phase !== 'stimulus') return;
    e.phase = 'feedback';
    e.omissions += 1;
    syncStats();
    setFeedback('timeout');
    setSelected(null);
    sfx(() => sound.playError());
    vibrate(40);
    e.gapId = setTimeout(() => {
      e.trialIndex += 1;
      showTrialRef.current();
    }, GAP_MS);
  }, [sfx, syncStats]);

  // ---------------------------------------------------------------------------
  // Respuesta del jugador
  // ---------------------------------------------------------------------------
  const answer = useCallback(
    (value: ColorName) => {
      const e = engineRef.current;
      if (!e.running || e.phase !== 'stimulus' || !e.current) return;
      const rt = performance.now() - e.stimStart;
      e.phase = 'feedback';
      if (e.timeoutId) clearTimeout(e.timeoutId);
      setSelected(value);

      if (value === e.current.ink) {
        e.correct += 1;
        if (e.current.congruent) {
          e.rtCongSum += rt;
          e.rtCongN += 1;
        } else {
          e.rtIncongSum += rt;
          e.rtIncongN += 1;
        }
        setFeedback('correct');
        sfx(() => sound.playCorrect());
      } else {
        e.errors += 1;
        setFeedback('wrong');
        sfx(() => sound.playError());
        vibrate(50);
      }
      syncStats();

      e.gapId = setTimeout(() => {
        e.trialIndex += 1;
        showTrialRef.current();
      }, GAP_MS);
    },
    [sfx, syncStats]
  );

  // ---------------------------------------------------------------------------
  // Inicio de nivel
  // ---------------------------------------------------------------------------
  const startLevel = useCallback(
    (lv: LevelId) => {
      const cfg = LEVELS[lv - 1];
      const e = engineRef.current;
      if (e.timeoutId) clearTimeout(e.timeoutId);
      if (e.gapId) clearTimeout(e.gapId);
      e.running = true;
      e.level = lv;
      e.phase = 'idle';
      e.trialIndex = 0;
      e.trialsTotal = cfg.trials;
      e.current = null;
      e.startTime = performance.now();
      e.stimStart = 0;
      e.correct = 0;
      e.errors = 0;
      e.omissions = 0;
      e.rtCongSum = 0;
      e.rtCongN = 0;
      e.rtIncongSum = 0;
      e.rtIncongN = 0;

      setLevel(lv);
      setTrialIdx(0);
      setStimulus(null);
      setButtons([]);
      setFeedback(null);
      setSelected(null);
      setElapsed(0);
      setScore(0);
      setStats({ correct: 0, errors: 0, omissions: 0 });
      setRtCongruent(null);
      setRtIncongruent(null);
      setStage('playing');
      sfx(() => sound.playClick());
      setTimeout(() => showTrialRef.current(), 500);
    },
    [sfx]
  );

  useEffect(() => {
    showTrialRef.current = showTrial;
  }, [showTrial]);
  useEffect(() => {
    handleTimeoutRef.current = handleTimeout;
  }, [handleTimeout]);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  // Puntuación
  useEffect(() => {
    if (stage !== 'playing') return;
    setScore(Math.max(0, stats.correct * 10 - stats.errors * 6));
  }, [stage, stats]);

  // Persistencia del resultado
  useEffect(() => {
    if (stage !== 'gameover') return;
    const total = stats.correct + stats.errors + stats.omissions;
    const accuracy = total > 0 ? stats.correct / total : 1;
    const starsEarned = accuracy >= 0.9 ? 3 : accuracy >= 0.75 ? 2 : 1;
    storage.recordGameCompletion('stroop-colores', score, starsEarned);
    if (onGameCompleted) onGameCompleted(score, starsEarned);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  // Atajos de teclado (1-5) para responder
  useEffect(() => {
    if (stage !== 'playing') return;
    const onKeyDown = (ev: KeyboardEvent) => {
      const n = parseInt(ev.key, 10);
      if (n >= 1 && n <= buttons.length) {
        ev.preventDefault();
        answer(buttons[n - 1].value);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, buttons, answer]);

  const backToSetup = () => {
    const e = engineRef.current;
    e.running = false;
    e.phase = 'idle';
    if (e.timeoutId) clearTimeout(e.timeoutId);
    if (e.gapId) clearTimeout(e.gapId);
    sound.playClick();
    setStimulus(null);
    setFeedback(null);
    setStage('setup');
  };

  const handleBack = () => {
    const e = engineRef.current;
    e.running = false;
    if (e.timeoutId) clearTimeout(e.timeoutId);
    if (e.gapId) clearTimeout(e.gapId);
    sound.playClick();
    onBackToMenu();
  };

  const cfg = LEVELS[level - 1];
  const totalTrials = cfg.trials;
  const progress = Math.round((Math.max(0, trialIdx - 1) / totalTrials) * 100);
  const statTotal = stats.correct + stats.errors + stats.omissions;
  const accuracy = statTotal > 0 ? Math.round((stats.correct / statTotal) * 100) : 100;
  const interference =
    rtCongruent !== null && rtIncongruent !== null ? rtIncongruent - rtCongruent : null;

  const levelInfo: Record<LevelId, { icon: string; tag: string; desc: string; detail: string }> = {
    1: {
      icon: '🟢',
      tag: 'Conflicto básico',
      desc: 'Facilitación y primeras interferencias',
      detail:
        'Solo 3 colores (rojo, verde, azul). La mitad de los ensayos son congruentes (palabra y tinta coinciden) y la otra mitad incongruentes. Sin límite estricto: hasta 2,5 s por ensayo para adaptarte a la mecánica.',
    },
    2: {
      icon: '🟡',
      tag: 'Incongruencia completa',
      desc: 'Efecto Stroop clásico',
      detail:
        'Paleta ampliada a 5 colores (rojo, verde, azul, amarillo, naranja). El 80% de los ensayos son incongruentes. El tiempo máximo por ensayo baja a 1,2 s, forzando respuestas rápidas y aumentando el riesgo de fallo por impulso de lectura.',
    },
    3: {
      icon: '🔴',
      tag: 'Conflicto cruzado',
      desc: 'Doble incongruencia bajo presión',
      detail:
        'Conflicto en los botones: sus etiquetas están escritas en colores cruzados (la opción "VERDE" puede estar en tinta amarilla). Debes pulsar según lo que DICE la etiqueta, no el color con el que está pintada. La posición de los botones cambia cada ensayo y el límite es de 800 ms.',
    },
  };

  return (
    <div className="w-full mx-auto space-y-6">
      {/* Barra superior */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-800/80 p-4 rounded-2xl border border-slate-700/80 shadow-md">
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
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">El reto de los colores y letras</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase bg-rose-500/20 text-rose-300 border border-rose-400/30">
                Stroop
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">
              {stage === 'playing'
                ? `${cfg.name} · Responde al color de la tinta`
                : 'Efecto Stroop · Inhibición de la lectura'}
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

          {stage === 'playing' && (
            <div className="flex items-center gap-3 bg-slate-900/80 px-3 py-1.5 rounded-xl border border-slate-700">
              <div className="text-right">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Puntos</span>
                <span className="text-base font-black text-amber-400">{score}</span>
              </div>
              <div className="w-px h-6 bg-slate-700" />
              <div className="text-left">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Ensayos</span>
                <span className="text-base font-black text-rose-400 tabular-nums">
                  {trialIdx}/{totalTrials}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* VISTA 1: SELECCIÓN DE NIVEL */}
      {stage === 'setup' && (
        <div className="bg-slate-800/60 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-rose-500 to-red-600 text-white shadow-lg mb-2">
              <Palette className="w-9 h-9" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">Di el color, no la palabra</h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {longDescription}
            </p>
          </div>

          {/* Esquema del estímulo */}
          <div className="max-w-2xl mx-auto space-y-3">
            <div className="rounded-2xl border-4 border-slate-200 bg-[#1E1E24] h-40 flex flex-col items-center justify-center gap-1">
              <span className="text-5xl sm:text-6xl font-black tracking-wide" style={{ color: COLORS.verde.ink }}>
                ROJO
              </span>
              <span className="text-[11px] font-bold text-slate-500">La palabra dice «ROJO», la tinta es verde</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(['rojo', 'verde', 'azul'] as ColorName[]).map(c => (
                <div
                  key={c}
                  className="py-3 rounded-xl bg-[#E4E4E7] border-2 border-slate-300 text-center font-black text-sm"
                  style={{ color: NEUTRAL_LABEL }}
                >
                  {COLORS[c].name}
                </div>
              ))}
            </div>
            <p className="text-center text-xs font-bold text-emerald-400">
              ✓ Correcto: pulsar «VERDE» (el color de la tinta)
            </p>
          </div>

          {/* Regla de oro */}
          <div className="max-w-2xl mx-auto p-4 bg-rose-950/40 rounded-2xl border border-rose-600/40 text-xs sm:text-sm text-rose-200 flex items-start gap-2.5">
            <Info className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <span>
              <strong>Regla de oro:</strong> inhibe la lectura. El cerebro lee la palabra de forma automática; debes
              suprimir ese impulso y elegir el color que <strong>ves</strong>, no la palabra que lees. Se mide tu tiempo
              de reacción ante ensayos fáciles (congruentes) y conflictivos (incongruentes).
            </span>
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
                    <p className="text-xs text-slate-400 font-bold mb-2">{info.tag}</p>
                    <p className="text-xs text-slate-300 leading-relaxed">{info.detail}</p>
                    <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-bold text-slate-400">
                      <Timer className="w-3.5 h-3.5" />
                      <span>
                        {lvl.palette.length} colores · {lvl.trials} ensayos · {lvl.windowMs / 1000} s
                      </span>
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

      {/* VISTA 2: ZONA DE ESTÍMULO */}
      {stage === 'playing' && (
        <div className="space-y-4">
          {/* Marcadores: progreso + cronómetro */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-widest text-slate-400">Progreso</span>
              <div className="w-32 sm:w-52 h-3 rounded-full bg-slate-800 border border-slate-700 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-red-600 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-sm font-black text-rose-400 tabular-nums">{progress}%</span>
            </div>
            <div className="flex items-center gap-2 text-slate-200">
              <Clock className="w-4 h-4 text-slate-400" />
              <span className="text-lg font-black tabular-nums">{formatTime(elapsed)}</span>
            </div>
          </div>

          {/* Estímulo central */}
          <div
            className={`relative rounded-3xl border-4 h-56 sm:h-72 flex items-center justify-center overflow-hidden transition-colors duration-150 ${
              feedback === 'correct'
                ? 'border-emerald-400'
                : feedback === 'wrong' || feedback === 'timeout'
                ? 'border-red-400'
                : 'border-slate-200'
            }`}
            style={{ backgroundColor: '#1E1E24' }}
          >
            {stimulus ? (
              <span
                className="text-6xl sm:text-8xl font-black tracking-wide select-none"
                style={{ color: COLORS[stimulus.ink].ink }}
              >
                {COLORS[stimulus.word].name}
              </span>
            ) : (
              <span className="text-slate-500 font-bold">Preparando…</span>
            )}

            {/* Feedback no invasivo en esquina */}
            <div className="absolute top-4 right-4">
              {feedback === 'correct' && <CheckCircle2 className="w-7 h-7 text-emerald-400" />}
              {feedback === 'wrong' && <XCircle className="w-7 h-7 text-red-400" />}
              {feedback === 'timeout' && <Clock className="w-7 h-7 text-amber-400" />}
            </div>
          </div>

          {/* Panel de respuesta */}
          <div
            className={`grid gap-3 ${buttons.length >= 5 ? 'grid-cols-5' : buttons.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}
          >
            {buttons.map((btn, i) => {
              const isSelected = selected === btn.value;
              return (
                <button
                  key={`${btn.value}-${i}`}
                  onPointerDown={() => answer(btn.value)}
                  disabled={feedback !== null}
                  className={`py-5 sm:py-7 rounded-2xl border-2 font-black text-base sm:text-lg transition-all cursor-pointer select-none ${
                    isSelected ? 'scale-97' : 'hover:scale-[1.02]'
                  } ${feedback !== null ? 'opacity-90' : ''} ${
                    isSelected && feedback === 'correct'
                      ? 'border-emerald-500 bg-emerald-100'
                      : isSelected && (feedback === 'wrong' || feedback === 'timeout')
                      ? 'border-red-500 bg-red-100'
                      : 'border-slate-300 bg-[#E4E4E7]'
                  }`}
                  style={{ color: btn.labelColor }}
                >
                  {COLORS[btn.value].name}
                </button>
              );
            })}
          </div>

          {/* Leyenda y controles */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400 font-bold">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-rose-400" /> Pulsa el botón del color de la TINTA
              </span>
              {cfg.coloredLabels && (
                <span className="flex items-center gap-1.5 text-amber-400">
                  <Sparkles className="w-3.5 h-3.5" /> ¡Ojo! Los botones están pintados con tintas cruzadas: guíate por su texto
                </span>
              )}
            </div>
            <button
              onClick={backToSetup}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-700 cursor-pointer font-bold"
            >
              Cambiar nivel
            </button>
          </div>
        </div>
      )}

      {/* VISTA 3: RESULTADO */}
      {stage === 'gameover' && (
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-2xl text-center max-w-2xl mx-auto">
          <div className="space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 mx-auto flex items-center justify-center shadow-lg border border-amber-400/30">
              <Trophy className="w-9 h-9" />
            </div>
            <h2 className="text-3xl font-black text-white">¡Sesión completada!</h2>
            <p className="text-slate-300 text-sm">
              Has ejercitado tu control inhibitorio: suprimir la lectura automática para responder al color que ves.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-900/80 p-5 rounded-2xl border border-slate-700/80">
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Puntos</span>
              <span className="text-2xl font-black text-amber-400">{score}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Aciertos</span>
              <span className="text-2xl font-black text-emerald-400">{stats.correct}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Errores</span>
              <span className="text-2xl font-black text-red-400">{stats.errors}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Omisiones</span>
              <span className="text-2xl font-black text-amber-400">{stats.omissions}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Precisión</span>
              <span className="text-2xl font-black text-white">{accuracy}%</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Nivel</span>
              <span className="text-2xl font-black text-white">{level}</span>
            </div>
          </div>

          {/* Tiempos de reacción */}
          <div className="grid grid-cols-3 gap-3 bg-slate-900/60 p-4 rounded-2xl border border-slate-700/60">
            <div>
              <span className="text-[10px] font-bold text-emerald-400 uppercase block">TR congruente</span>
              <span className="text-lg font-black text-white tabular-nums">
                {rtCongruent !== null ? `${rtCongruent} ms` : '—'}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-red-400 uppercase block">TR incongruente</span>
              <span className="text-lg font-black text-white tabular-nums">
                {rtIncongruent !== null ? `${rtIncongruent} ms` : '—'}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-amber-400 uppercase block">Efecto Stroop</span>
              <span className="text-lg font-black text-white tabular-nums">
                {interference !== null ? `${interference > 0 ? '+' : ''}${interference} ms` : '—'}
              </span>
            </div>
          </div>

          <div className="p-4 bg-rose-950/40 rounded-2xl border border-rose-600/40 flex items-start gap-3 text-left">
            <Lightbulb className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-rose-200 leading-relaxed">
              {interference !== null && interference > 0
                ? `Tu efecto de conflicto fue de ${interference} ms: tardaste más en los ensayos incongruentes, lo esperable cuando el cerebro debe inhibir la lectura automática.`
                : 'Un efecto de conflicto pequeño indica una buena inhibición de la lectura automática. ¡Sigue entrenando para reducir los tiempos!'}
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
        <Zap className="w-3.5 h-3.5" />
        <span>Adaptación del Stroop Color and Word Test · SuperAging</span>
      </div>
    </div>
  );
};
