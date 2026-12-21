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
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

/**
 * Conecta puntos y letras · Trail Making Test (TMT)
 * -----------------------------------------------------------------------------
 * Prueba de velocidad de procesamiento visual, rastreo óculo-motor y alternancia
 * cognitiva. El jugador une con un trazo continuo los círculos siguiendo la
 * secuencia: sólo números (Parte A) o alternando números y letras (Parte B).
 * Si toca un nodo equivocado, el trazo se cancela y el cronómetro sigue en
 * marcha (con penalización en los niveles superiores).
 */

type LevelId = 1 | 2 | 3;
type LevelKind = 'numeric' | 'alternating' | 'advanced';

interface LevelConfig {
  id: LevelId;
  name: string;
  kind: LevelKind;
  cols: number;
  goodTimeSec: number;
  errorPenaltyMs: number;
  ruleText: string;
}

const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: 'Básico',
    kind: 'numeric',
    cols: 4,
    goodTimeSec: 45,
    errorPenaltyMs: 0,
    ruleText: '1 → 2 → 3 → … → 12',
  },
  {
    id: 2,
    name: 'Intermedio',
    kind: 'alternating',
    cols: 5,
    goodTimeSec: 70,
    errorPenaltyMs: 2000,
    ruleText: '1 → A → 2 → B → … → 7 → G',
  },
  {
    id: 3,
    name: 'Avanzado',
    kind: 'advanced',
    cols: 8,
    goodTimeSec: 100,
    errorPenaltyMs: 2000,
    ruleText: '1 → A → 2 → B → … → 12 → L · ¡Ignora los nodos trampa!',
  },
];

const LETTERS = 'ABCDEFGHIJKL';
const TRAP_LABELS = ['#', '@', 'Z', 'X', '%', '?', '&', '★'];

interface PhysNode {
  uid: number;
  label: string;
  isTrap: boolean;
  x: number; // porcentaje 0-100
  y: number; // porcentaje 0-100
}

const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const buildSequence = (kind: LevelKind): string[] => {
  if (kind === 'numeric') return Array.from({ length: 12 }, (_, i) => String(i + 1));
  const pairs = kind === 'alternating' ? 7 : 12;
  const seq: string[] = [];
  for (let i = 0; i < pairs; i += 1) {
    seq.push(String(i + 1));
    seq.push(LETTERS[i]);
  }
  return seq;
};

/** Distribuye los nodos sobre una rejilla con jitter para equilibrar el lienzo. */
const layoutNodes = (count: number, cols: number): { x: number; y: number }[] => {
  const rows = Math.ceil(count / cols);
  const marginX = 7;
  const marginY = 10;
  const usableW = 100 - marginX * 2;
  const usableH = 100 - marginY * 2;
  const cellW = usableW / cols;
  const cellH = usableH / rows;
  const cells: { x: number; y: number }[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const jx = (Math.random() - 0.5) * cellW * 0.45;
      const jy = (Math.random() - 0.5) * cellH * 0.45;
      cells.push({
        x: marginX + (c + 0.5) * cellW + jx,
        y: marginY + (r + 0.5) * cellH + jy,
      });
    }
  }
  return shuffle(cells).slice(0, count);
};

interface BuiltLevel {
  nodes: PhysNode[];
  order: number[];
  total: number;
}

const buildLevel = (level: LevelId): BuiltLevel => {
  const cfg = LEVELS[level - 1];
  const active = buildSequence(cfg.kind);
  const traps = cfg.kind === 'advanced' ? TRAP_LABELS : [];
  const items = shuffle([
    ...active.map(label => ({ label, isTrap: false })),
    ...traps.map(label => ({ label, isTrap: true })),
  ]);
  const positions = layoutNodes(items.length, cfg.cols);
  const nodes: PhysNode[] = items.map((it, i) => ({
    uid: i,
    label: it.label,
    isTrap: it.isTrap,
    x: positions[i].x,
    y: positions[i].y,
  }));
  const order = active.map(label => nodes.findIndex(n => !n.isTrap && n.label === label));
  return { nodes, order, total: active.length };
};

const formatTime = (ms: number): string => {
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const d = Math.floor((total % 1000) / 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
};

export const ConectaPuntosGame: React.FC<BaseGameProps> = ({ onBackToMenu, onGameCompleted }) => {
  const [level, setLevel] = useState<LevelId>(1);
  const [stage, setStage] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');
  const [nodes, setNodes] = useState<PhysNode[]>([]);
  const [order, setOrder] = useState<number[]>([]);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [wrongUid, setWrongUid] = useState<number | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [score, setScore] = useState(0);
  const [soundMuted, setSoundMuted] = useState(false);

  const startRef = useRef(0);
  const runningRef = useRef(false);
  const totalRef = useRef(0);
  const areaRef = useRef<HTMLDivElement | null>(null);
  const wrongTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundMutedRef = useRef(false);
  // Cronómetro congelable: tiempo acumulado antes de pausar
  const pausedElapsedRef = useRef(0);

  useEffect(() => {
    soundMutedRef.current = soundMuted;
  }, [soundMuted]);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: stage === 'playing',
    keepAwake: stage === 'playing',
    onHidden: () => {
      if (runningRef.current) {
        pausedElapsedRef.current = performance.now() - startRef.current;
      }
      runningRef.current = false;
      setCursor(null);
      setStage('paused');
    },
  });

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

  const cfg = LEVELS[level - 1];

  // ---------------------------------------------------------------------------
  // Cronómetro
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (stage !== 'playing') return;
    const id = setInterval(() => {
      setElapsed(performance.now() - startRef.current);
    }, 100);
    return () => clearInterval(id);
  }, [stage]);

  // ---------------------------------------------------------------------------
  // Medición del área de juego (coordenadas en píxeles para el trazo)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (stage !== 'playing') return;
    const el = areaRef.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [stage]);

  // ---------------------------------------------------------------------------
  // Finalización
  // ---------------------------------------------------------------------------
  const finish = useCallback(() => {
    if (!runningRef.current) return;
    runningRef.current = false;
    setCursor(null);
    setStage('gameover');
    sfx(() => sound.playVictory());
  }, [sfx]);

  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  // ---------------------------------------------------------------------------
  // Interacción sobre un nodo
  // ---------------------------------------------------------------------------
  const handleNodeDown = useCallback(
    (uid: number) => {
      if (!runningRef.current) return;
      const target = order[step];
      if (uid === target) {
        const nextStep = step + 1;
        setStep(nextStep);
        setWrongUid(null);
        setCursor(null);
        sfx(() => sound.playClick());
        if (nextStep >= totalRef.current) {
          runningRef.current = false;
          sfx(() => sound.playCorrect());
          setTimeout(() => finishRef.current(), 260);
        }
      } else {
        // Nodo equivocado (o trampa): el trazo se cancela y se penaliza
        setWrongUid(uid);
        setCursor(null);
        setErrors(e => e + 1);
        sfx(() => sound.playError());
        vibrate(50);
        if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = setTimeout(() => setWrongUid(null), 420);
      }
    },
    [order, step, sfx]
  );

  const handlePointerMove = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (!runningRef.current || !areaRef.current) return;
    const rect = areaRef.current.getBoundingClientRect();
    setCursor({ x: ev.clientX - rect.left, y: ev.clientY - rect.top });
  };

  // ---------------------------------------------------------------------------
  // Inicio de nivel
  // ---------------------------------------------------------------------------
  const startLevel = useCallback(
    (lv: LevelId) => {
      const built = buildLevel(lv);
      if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
      totalRef.current = built.total;
      startRef.current = performance.now();
      pausedElapsedRef.current = 0;
      runningRef.current = true;
      setLevel(lv);
      setNodes(built.nodes);
      setOrder(built.order);
      setStep(0);
      setErrors(0);
      setElapsed(0);
      setWrongUid(null);
      setCursor(null);
      setScore(0);
      setStage('playing');
      sfx(() => sound.playClick());
    },
    [sfx]
  );

  // ---------------------------------------------------------------------------
  // Puntuación
  // ---------------------------------------------------------------------------
  const penaltyMs = errors * cfg.errorPenaltyMs;
  const totalMs = elapsed + penaltyMs;
  const totalSec = totalMs / 1000;

  useEffect(() => {
    if (stage !== 'playing') return;
    setScore(Math.max(50, Math.round(1000 - totalSec * 8 - errors * 40)));
  }, [stage, totalSec, errors]);

  // ---------------------------------------------------------------------------
  // Persistencia del resultado
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (stage !== 'gameover') return;
    const starsEarned =
      errors === 0 && totalSec <= cfg.goodTimeSec
        ? 3
        : errors <= 2 && totalSec <= cfg.goodTimeSec * 1.6
        ? 2
        : 1;
    storage.recordGameCompletion('conecta-puntos-letras', score, starsEarned);
    if (onGameCompleted) onGameCompleted(score, starsEarned);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  useEffect(() => {
    return () => {
      runningRef.current = false;
      if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
    };
  }, []);

  const backToSetup = () => {
    runningRef.current = false;
    if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
    sound.playClick();
    setCursor(null);
    setWrongUid(null);
    setStage('setup');
  };

  const handleBack = () => {
    runningRef.current = false;
    sound.playClick();
    onBackToMenu();
  };

  const nodeByUid = (uid: number) => nodes.find(n => n.uid === uid);
  const toPx = (n: PhysNode) => ({ x: (n.x / 100) * size.w, y: (n.y / 100) * size.h });

  const connectedUids = order.slice(0, step);
  const nextLabel = step < order.length ? nodeByUid(order[step])?.label : undefined;
  const progress = Math.round((step / Math.max(1, totalRef.current || order.length)) * 100);
  const ready = size.w > 0 && size.h > 0;

  const polyline =
    ready && connectedUids.length > 0
      ? connectedUids.map(uid => { const n = nodeByUid(uid); const p = n ? toPx(n) : { x: 0, y: 0 }; return `${p.x},${p.y}`; }).join(' ')
      : '';

  const liveFrom = ready && step > 0 && step < order.length ? nodeByUid(order[step - 1]) : undefined;
  const liveTo = ready && cursor ? cursor : undefined;
  const liveLine = liveFrom && liveTo ? { x1: toPx(liveFrom).x, y1: toPx(liveFrom).y, x2: liveTo.x, y2: liveTo.y } : null;

  const levelInfo: Record<LevelId, { icon: string; tag: string; desc: string; detail: string }> = {
    1: {
      icon: '🟢',
      tag: 'Secuencia numérica',
      desc: 'Rastreo visual y velocidad de procesamiento',
      detail:
        'Une los números del 1 al 12 en orden con un trazo continuo. Distribución amplia y rutas intuitivas para adaptarte al control del ratón o del dedo. Si tocas un número equivocado, el trazo se cancela y retomas desde donde ibas.',
    },
    2: {
      icon: '🟡',
      tag: 'Alternancia numérica y alfabética',
      desc: 'Flexibilidad mental y memoria de trabajo',
      detail:
        'Alterna sin titubear entre números y letras: 1 → A → 2 → B … hasta 7 → G (14 nodos). Números y letras están mezclados en el espacio, así que deberás omitir los nodos cercanos que no tocan. Cada error añade 2 s de penalización.',
    },
    3: {
      icon: '🔴',
      tag: 'Alternancia con distractores',
      desc: 'Inhibición y velocidad bajo presión',
      detail:
        'Alternancia completa 1 → A → 2 → B … hasta 12 → L (24 nodos) sobre un lienzo de alta densidad. Se añaden nodos trampa (#, @, Z, X, %) que no pertenecen a la secuencia y debes ignorar por completo. Alta sensibilidad a los toques accidentales.',
    },
  };

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Barra superior */}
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
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">Conecta puntos y letras</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase bg-sky-500/20 text-sky-300 border border-sky-400/30">
                TMT
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">
              {stage === 'playing'
                ? `${cfg.name} · ${cfg.ruleText}`
                : 'Trail Making Test · Velocidad y alternancia'}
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
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Tiempo</span>
                <span className="text-base font-black text-sky-400 tabular-nums">{formatTime(totalMs)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* VISTA 1: SELECCIÓN DE NIVEL */}
      {stage === 'setup' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-2xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-sky-500 to-blue-700 text-white shadow-lg mb-2">
              <Target className="w-9 h-9" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">Une los puntos en el orden correcto</h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Dibuja un <strong className="text-white">trazo continuo</strong> uniendo los círculos en la secuencia
              indicada, en el <strong className="text-white">menor tiempo posible</strong>. Empieza con números y
              avanza hacia la alternancia entre números y letras. Si tocas el nodo equivocado, el trazo se cancela.
            </p>
          </div>

          {/* Esquema del lienzo */}
          <div className="max-w-2xl mx-auto">
            <div className="relative rounded-2xl bg-[#F8F9FA] border-4 border-slate-200 h-44 overflow-hidden">
              <div
                className="absolute inset-0 opacity-60"
                style={{
                  backgroundImage:
                    'linear-gradient(#e2e8f0 1px, transparent 1px), linear-gradient(90deg, #e2e8f0 1px, transparent 1px)',
                  backgroundSize: '32px 32px',
                }}
              />
              <div className="absolute inset-0 flex items-center justify-between px-6">
                <span className="w-12 h-12 rounded-full bg-white border-2 border-slate-700 flex items-center justify-center font-black text-slate-700 text-lg shadow-sm">1</span>
                <span className="w-12 h-12 rounded-full bg-white border-2 border-slate-700 flex items-center justify-center font-black text-slate-700 text-lg shadow-sm">2</span>
                <span className="w-12 h-12 rounded-full bg-white border-2 border-slate-700 flex items-center justify-center font-black text-slate-700 text-lg shadow-sm">3</span>
              </div>
              <svg className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
                <line x1="15%" y1="50%" x2="50%" y2="50%" stroke="#2B6CB0" strokeWidth="5" strokeLinecap="round" />
                <line x1="50%" y1="50%" x2="85%" y2="50%" stroke="#2B6CB0" strokeWidth="5" strokeLinecap="round" opacity="0.4" />
              </svg>
            </div>
            <div className="flex items-center justify-center gap-6 mt-3 text-xs font-bold text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#2B6CB0] inline-block" /> Trazo azul continuo
              </span>
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Progreso y cronómetro discretos
              </span>
            </div>
          </div>

          {/* Regla de oro */}
          <div className="max-w-3xl mx-auto p-4 bg-sky-950/40 rounded-2xl border border-sky-600/40 text-xs sm:text-sm text-sky-200 flex items-start gap-2.5">
            <Info className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <span>
              <strong>Regla de oro:</strong> fluidez y precisión. El tiempo total y la corrección de errores son la
              clave. En los niveles avanzados el cerebro debe cambiar constantemente de canal cognitivo
              (Número → Letra → Número → Letra).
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
                const nodeCount = lvl.kind === 'numeric' ? 12 : lvl.kind === 'alternating' ? 14 : 32;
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
                      <span>{nodeCount} nodos · objetivo &lt; {lvl.goodTimeSec} s</span>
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

      {/* VISTA 2: LIENZO DE JUEGO */}
      {stage === 'playing' && (
        <div className="space-y-4">
          {/* Indicadores discretos */}
          <div className="bg-slate-800/80 p-3.5 rounded-2xl border border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold text-slate-200 flex items-center gap-2">
              <span>{levelInfo[level].icon} Nivel {level} · {cfg.name}</span>
            </span>
            <div className="flex items-center gap-4 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-sky-400">
                <Target className="w-4 h-4" /> Siguiente: <span className="text-white">{nextLabel ?? '—'}</span>
              </span>
              <span className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> {step}
              </span>
              <span className="flex items-center gap-1.5 text-red-400">
                <XCircle className="w-4 h-4" /> {errors}
              </span>
            </div>
          </div>

          {/* Marcadores: progreso + cronómetro */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-widest text-slate-400">Progreso</span>
              <div className="w-32 sm:w-52 h-3 rounded-full bg-slate-800 border border-slate-700 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-blue-600 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-sm font-black text-sky-400 tabular-nums">{progress}%</span>
            </div>
            <div className="flex items-center gap-2 text-slate-200">
              <Clock className="w-4 h-4 text-slate-400" />
              <span className="text-lg font-black tabular-nums">{formatTime(totalMs)}</span>
              {cfg.errorPenaltyMs > 0 && errors > 0 && (
                <span className="text-[11px] font-bold text-red-400">(+{errors * (cfg.errorPenaltyMs / 1000)} s)</span>
              )}
            </div>
          </div>

          {/* Lienzo */}
          <div
            ref={areaRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setCursor(null)}
            className="relative w-full h-[440px] sm:h-[540px] rounded-3xl border-4 border-slate-200 shadow-inner overflow-hidden touch-none select-none"
            style={{
              backgroundColor: '#F8F9FA',
              backgroundImage:
                'linear-gradient(#edf0f4 1px, transparent 1px), linear-gradient(90deg, #edf0f4 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          >
            {/* Trazo */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              {polyline && (
                <polyline
                  points={polyline}
                  fill="none"
                  stroke="#2B6CB0"
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {liveLine && (
                <line
                  x1={liveLine.x1}
                  y1={liveLine.y1}
                  x2={liveLine.x2}
                  y2={liveLine.y2}
                  stroke="#2B6CB0"
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeDasharray="10 8"
                  opacity={0.5}
                />
              )}
            </svg>

            {/* Nodos */}
            {nodes.map(node => {
              const isDone = connectedUids.includes(node.uid);
              const isWrong = wrongUid === node.uid;
              let cls =
                'bg-white border-slate-700 text-slate-800';
              if (node.isTrap) cls = 'bg-white border-slate-400 text-slate-400 border-dashed';
              if (isDone) cls = 'bg-[#2B6CB0] border-[#2B6CB0] text-white';
              if (isWrong) cls = 'bg-red-500 border-red-600 text-white animate-pulse';

              return (
                <button
                  key={node.uid}
                  onPointerDown={e => {
                    e.preventDefault();
                    handleNodeDown(node.uid);
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 font-black flex items-center justify-center shadow-md transition-colors duration-150 cursor-pointer touch-none ${cls}`}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  tabIndex={-1}
                  aria-label={`Nodo ${node.label}`}
                >
                  <span className="text-lg sm:text-xl leading-none">{node.label}</span>
                </button>
              );
            })}
          </div>

          {/* Leyenda y controles */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400 font-bold">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-white border-2 border-slate-700 inline-block" /> Nodo
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-[#2B6CB0] inline-block" /> Conectado
              </span>
              {cfg.kind === 'advanced' && (
                <span className="flex items-center gap-1.5">
                  <span className="w-3.5 h-3.5 rounded-full bg-white border-2 border-dashed border-slate-400 inline-block" /> Trampa (ignorar)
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

      {/* VISTA 2b: PAUSA */}
      {stage === 'paused' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl text-center mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 mx-auto flex items-center justify-center shadow-lg border border-amber-400/30">
            <Clock className="w-9 h-9" />
          </div>
          <div className="space-y-3">
            <h2 className="text-3xl font-black text-white">Partida en pausa</h2>
            <p className="text-slate-300 text-sm">
              Has salido de la aplicación. El cronómetro está detenido en {formatTime(pausedElapsedRef.current)}.
              Pulsa para continuar desde el nodo {step}.
            </p>
          </div>
          <button
            onClick={() => {
              sound.playClick();
              startRef.current = performance.now() - pausedElapsedRef.current;
              runningRef.current = true;
              setStage('playing');
            }}
            className="px-8 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base transition-colors cursor-pointer inline-flex items-center gap-2"
          >
            <Play className="w-5 h-5" />
            Continuar
          </button>
        </div>
      )}

      {/* VISTA 3: RESULTADO */}
      {stage === 'gameover' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl text-center mx-auto">
          <div className="space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 mx-auto flex items-center justify-center shadow-lg border border-amber-400/30">
              <Trophy className="w-9 h-9" />
            </div>
            <h2 className="text-3xl font-black text-white">¡Secuencia completada!</h2>
            <p className="text-slate-300 text-sm">
              Has unido todos los nodos en orden. Este ejercicio entrena tu velocidad de procesamiento visual y tu
              agilidad para alternar entre tareas.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-900/80 p-5 rounded-2xl border border-slate-700/80">
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Puntos</span>
              <span className="text-2xl font-black text-amber-400">{score}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Tiempo total</span>
              <span className="text-2xl font-black text-sky-400 tabular-nums">{formatTime(totalMs)}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Errores</span>
              <span className="text-2xl font-black text-red-400">{errors}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Nivel</span>
              <span className="text-2xl font-black text-white">{level}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Tiempo de trazo</span>
              <span className="text-2xl font-black text-white tabular-nums">{formatTime(elapsed)}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Objetivo</span>
              <span className="text-2xl font-black text-emerald-400 tabular-nums">&lt; {cfg.goodTimeSec} s</span>
            </div>
          </div>

          <div className="p-4 bg-sky-950/40 rounded-2xl border border-sky-600/40 flex items-start gap-3 text-left">
            <Lightbulb className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-sky-200 leading-relaxed">
              {totalSec <= cfg.goodTimeSec && errors === 0
                ? '¡Excelente! Has completado la secuencia dentro del objetivo y sin errores.'
                : 'La fluidez y la corrección mejoran con la práctica. Repite el ejercicio intentando reducir el tiempo y los errores.'}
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
        <span>Adaptación del Trail Making Test (TMT Partes A y B) · SuperAging</span>
      </div>
    </div>
  );
};
