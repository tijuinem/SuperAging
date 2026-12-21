import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Clock,
  Mail,
  Bell,
  CheckCircle2,
  XCircle,
  Info,
  Sparkles,
  Lightbulb,
  Zap,
  FolderOpen,
  Timer,
  ListChecks,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

/**
 * Planificación · Memoria Prospectiva y Multitarea Ecológica
 * -----------------------------------------------------------------------------
 * El jugador ejecuta una tarea principal continua (clasificar elementos en una
 * bandeja) mientras debe recordar POR INICIATIVA PROPIA ejecutar acciones
 * secundarias diferidas en el tiempo (por evento o por reloj), sin avisos en el
 * centro de la pantalla. Adaptación ecológica de las tareas de memoria
 * prospectiva basadas en evento y en tiempo.
 */

type LevelId = 1 | 2 | 3;
type Side = 'left' | 'right';
type Rule = 'color' | 'parity' | 'shape';
type Mode = 'event' | 'time' | 'mixed';

interface LevelConfig {
  id: LevelId;
  name: string;
  mode: Mode;
  rule: Rule;
  ruleText: string;
  recordatorio: string;
  primaryAction: string;
  secondaryAction: string;
  emergencyAction?: string;
  items?: number;
  postcardEvery?: number;
  marginMs?: number;
  durationMs?: number;
  targets?: number[];
  tolerance?: number;
  alerts?: number[];
  alertWindow?: number;
}

const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: 'Básico',
    mode: 'event',
    rule: 'color',
    ruleText: 'Azul → Izquierda · Ámbar → Derecha',
    recordatorio: 'Cuando aparezca un SOBRE en la bandeja, pulsa REGISTRAR antes de clasificar el elemento.',
    primaryAction: 'Clasificar',
    secondaryAction: 'REGISTRAR',
    items: 16,
    postcardEvery: 4,
    marginMs: 5000,
  },
  {
    id: 2,
    name: 'Intermedio',
    mode: 'time',
    rule: 'parity',
    ruleText: 'Número PAR → Izquierda · IMPAR → Derecha',
    recordatorio: 'Pulsa VERIFICAR cada 2 minutos exactos (cuando el reloj marque 02:00 y 04:00). El sistema no avisa.',
    primaryAction: 'Clasificar',
    secondaryAction: 'VERIFICAR',
    durationMs: 260000,
    targets: [120000, 240000],
    tolerance: 15000,
  },
  {
    id: 3,
    name: 'Avanzado',
    mode: 'mixed',
    rule: 'shape',
    ruleText: 'Círculo → Izquierda · Cuadrado → Derecha',
    recordatorio:
      'Pulsa VERIFICAR cada 90 segundos (±5 s). Si aparece la ALERTA azul arriba, NO verifiques: pulsa EMERGENCIA.',
    primaryAction: 'Clasificar',
    secondaryAction: 'VERIFICAR',
    emergencyAction: 'EMERGENCIA',
    durationMs: 200000,
    targets: [90000, 180000],
    tolerance: 5000,
    alerts: [60000, 150000],
    alertWindow: 6000,
  },
];

interface Item {
  id: number;
  rule: Rule;
  color?: 'blue' | 'amber';
  number?: number;
  shape?: 'circle' | 'square';
  folder: Side;
  postcard: boolean;
}

const randomItem = (rule: Rule, id: number, postcard: boolean): Item => {
  if (rule === 'color') {
    const color: 'blue' | 'amber' = Math.random() < 0.5 ? 'blue' : 'amber';
    return { id, rule, color, folder: color === 'blue' ? 'left' : 'right', postcard };
  }
  if (rule === 'parity') {
    const number = 1 + Math.floor(Math.random() * 9);
    return { id, rule, number, folder: number % 2 === 0 ? 'left' : 'right', postcard };
  }
  const shape: 'circle' | 'square' = Math.random() < 0.5 ? 'circle' : 'square';
  return { id, rule, shape, folder: shape === 'circle' ? 'left' : 'right', postcard };
};

const makeItem = (rule: Rule, id: number, postcard: boolean, avoid: Side | null): Item => {
  for (let i = 0; i < 6; i += 1) {
    const it = randomItem(rule, id, postcard);
    if (!avoid || it.folder !== avoid) return it;
  }
  return randomItem(rule, id, postcard);
};

const formatClock = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

/** Tarjeta del elemento que hay que clasificar en la bandeja principal. */
const ItemCard: React.FC<{ item: Item; flash: 'good' | 'bad' | null }> = ({ item, flash }) => {
  const ring =
    flash === 'good'
      ? 'ring-4 ring-emerald-400'
      : flash === 'bad'
      ? 'ring-4 ring-red-400'
      : 'ring-1 ring-slate-300';

  return (
    <div className={`relative bg-white rounded-3xl shadow-lg w-40 h-40 sm:w-48 sm:h-48 flex items-center justify-center transition-all ${ring}`}>
      {item.rule === 'color' && (
        <div
          className={`w-24 h-24 sm:w-28 sm:h-28 rounded-2xl shadow-inner ${
            item.color === 'blue' ? 'bg-blue-500' : 'bg-amber-400'
          }`}
        />
      )}

      {item.rule === 'parity' && (
        <span className="text-7xl sm:text-8xl font-black text-slate-800 tabular-nums">{item.number}</span>
      )}

      {item.rule === 'shape' && (
        <div
          className={`w-24 h-24 sm:w-28 sm:h-28 border-8 border-slate-800 ${
            item.shape === 'circle' ? 'rounded-full' : 'rounded-md'
          }`}
        />
      )}

      {/* Marca de evento: carta postal (sobre) */}
      {item.postcard && (
        <div className="absolute -top-3 -right-3 w-12 h-12 rounded-2xl bg-violet-600 text-white flex items-center justify-center shadow-lg ring-4 ring-white">
          <Mail className="w-6 h-6" />
        </div>
      )}
    </div>
  );
};

export const PlanificacionGame: React.FC<BaseGameProps> = ({ onBackToMenu, onGameCompleted }) => {
  const [level, setLevel] = useState<LevelId>(1);
  const [stage, setStage] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');
  const [elapsed, setElapsed] = useState(0);
  const [item, setItem] = useState<Item | null>(null);
  const [itemCount, setItemCount] = useState(0);
  const [mainCorrect, setMainCorrect] = useState(0);
  const [mainErrors, setMainErrors] = useState(0);
  const [hits, setHits] = useState(0);
  const [omissions, setOmissions] = useState(0);
  const [commissions, setCommissions] = useState(0);
  const [score, setScore] = useState(0);
  const [flash, setFlash] = useState<'good' | 'bad' | null>(null);
  const [notice, setNotice] = useState<{ kind: 'good' | 'bad' | 'info'; text: string } | null>(null);
  const [alertActive, setAlertActive] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  // Se congela el reloj: al volver, el tiempo jugado es el mismo que al salir.
  usePageVisibilityGuard({
    active: stage === 'playing',
    keepAwake: stage === 'playing',
    onHidden: () => {
      clearAllTimers();
      const e = engineRef.current;
      if (e.running) pausedElapsedRef.current = performance.now() - e.startTime;
      e.running = false;
      setNotice(null);
      setFlash(null);
      setAlertActive(false);
      setStage('paused');
    },
  });

  const engineRef = useRef({
    running: false,
    level: 1 as LevelId,
    startTime: 0,
    itemIndex: 0,
    lastFolder: null as Side | null,
    postcardActive: false,
    postcardRegistered: false,
    lastPostcardMissed: false,
    mainCorrect: 0,
    mainErrors: 0,
    hits: 0,
    omissions: 0,
    commissions: 0,
    targetDone: [false, false, false],
    alertShown: [false, false, false],
    alertPressed: [false, false, false],
    activeAlert: null as number | null,
  });

  const tickRef = useRef<() => void>(() => {});
  const nextItemRef = useRef<() => void>(() => {});
  const finishRef = useRef<() => void>(() => {});
  const marginTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundMutedRef = useRef(false);
  // Tiempo jugado acumulado cuando la partida se pausó (reloj de pared congelable)
  const pausedElapsedRef = useRef(0);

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

  const showNotice = useCallback((kind: 'good' | 'bad' | 'info', text: string, ms = 1600) => {
    setNotice({ kind, text });
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), ms);
  }, []);

  const triggerFlash = useCallback((kind: 'good' | 'bad') => {
    setFlash(kind);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlash(null), 450);
  }, []);

  const clearAllTimers = useCallback(() => {
    if (marginTimerRef.current) clearTimeout(marginTimerRef.current);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    marginTimerRef.current = null;
    flashTimerRef.current = null;
    noticeTimerRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      engineRef.current.running = false;
      clearAllTimers();
    };
  }, [clearAllTimers]);

  // ---------------------------------------------------------------------------
  // Finalización
  // ---------------------------------------------------------------------------
  const finish = useCallback(() => {
    const e = engineRef.current;
    e.running = false;
    if (marginTimerRef.current) clearTimeout(marginTimerRef.current);
    setItem(null);
    setAlertActive(false);
    showNotice('info', 'Sesión completada', 2500);
    setStage('gameover');
    sfx(() => sound.playVictory());
  }, [sfx, showNotice]);

  // ---------------------------------------------------------------------------
  // Reparto del siguiente elemento de la tarea principal
  // ---------------------------------------------------------------------------
  const nextItem = useCallback(() => {
    const e = engineRef.current;
    if (!e.running) return;
    const cfg = LEVELS[e.level - 1];

    if (cfg.mode === 'event' && cfg.items && e.itemIndex >= cfg.items) {
      finishRef.current();
      return;
    }

    e.itemIndex += 1;
    setItemCount(e.itemIndex);

    const isPostcard = cfg.mode === 'event' && !!cfg.postcardEvery && e.itemIndex % cfg.postcardEvery === 0;
    const it = makeItem(cfg.rule, e.itemIndex, isPostcard, e.lastFolder);
    e.lastFolder = it.folder;

    e.postcardActive = isPostcard;
    e.postcardRegistered = false;
    e.lastPostcardMissed = false;

    setItem(it);

    // Margen para pulsar la acción secundaria ante un evento
    if (isPostcard && cfg.marginMs) {
      if (marginTimerRef.current) clearTimeout(marginTimerRef.current);
      marginTimerRef.current = setTimeout(() => {
        const en = engineRef.current;
        if (!en.running) return;
        if (en.postcardActive && !en.postcardRegistered) {
          en.postcardActive = false;
          en.lastPostcardMissed = true;
          en.omissions += 1;
          setOmissions(en.omissions);
          showNotice('bad', 'Olvidaste registrar el sobre');
          sfx(() => sound.playError());
        }
      }, cfg.marginMs);
    }
  }, [sfx, showNotice]);

  // ---------------------------------------------------------------------------
  // Reloj / ventanas temporales / alertas
  // ---------------------------------------------------------------------------
  const tick = useCallback(() => {
    const e = engineRef.current;
    if (!e.running) return;
    const cfg = LEVELS[e.level - 1];
    const now = performance.now() - e.startTime;
    setElapsed(now);

    if (cfg.mode === 'time' || cfg.mode === 'mixed') {
      // Cierre de ventanas temporales no atendidas → omisión
      (cfg.targets || []).forEach((t, i) => {
        if (!e.targetDone[i] && now > t + (cfg.tolerance || 0)) {
          e.targetDone[i] = true;
          e.omissions += 1;
          setOmissions(e.omissions);
          showNotice('bad', 'Has olvidado verificar a tiempo');
          sfx(() => sound.playError());
        }
      });

      // Aparición y cierre de alertas basadas en evento
      if (cfg.mode === 'mixed' && cfg.alerts) {
        cfg.alerts.forEach((at, i) => {
          if (!e.alertShown[i] && now >= at) {
            e.alertShown[i] = true;
            e.activeAlert = i;
            setAlertActive(true);
            sfx(() => sound.playTone(520, 'triangle', 0.12));
          }
        });

        if (e.activeAlert !== null) {
          const i = e.activeAlert;
          if (now >= cfg.alerts[i] + (cfg.alertWindow || 6000)) {
            e.activeAlert = null;
            setAlertActive(false);
            if (!e.alertPressed[i]) {
              e.alertPressed[i] = true;
              e.omissions += 1;
              setOmissions(e.omissions);
              showNotice('bad', 'No atendiste la alerta azul');
            }
          }
        }
      }

      if (cfg.durationMs && now >= cfg.durationMs) {
        finishRef.current();
      }
    }
  }, [sfx, showNotice]);

  // ---------------------------------------------------------------------------
  // Tarea principal: clasificar en la bandeja izquierda / derecha
  // ---------------------------------------------------------------------------
  const classify = useCallback(
    (side: Side) => {
      const e = engineRef.current;
      if (!e.running || !item) return;
      const cfg = LEVELS[e.level - 1];

      // Clasificar un sobre sin haber pulsado REGISTRAR cuenta como olvido
      if (cfg.mode === 'event' && e.postcardActive && !e.postcardRegistered) {
        e.postcardActive = false;
        if (marginTimerRef.current) clearTimeout(marginTimerRef.current);
        e.omissions += 1;
        setOmissions(e.omissions);
      }

      if (side === item.folder) {
        e.mainCorrect += 1;
        setMainCorrect(e.mainCorrect);
        triggerFlash('good');
        sfx(() => sound.playClick());
      } else {
        e.mainErrors += 1;
        setMainErrors(e.mainErrors);
        triggerFlash('bad');
        sfx(() => sound.playError());
        vibrate(50);
      }

      nextItemRef.current();
    },
    [item, sfx, triggerFlash]
  );

  // ---------------------------------------------------------------------------
  // Acción secundaria diferida (Registrar / Verificar)
  // ---------------------------------------------------------------------------
  const pressSecondary = useCallback(() => {
    const e = engineRef.current;
    if (!e.running) return;
    const cfg = LEVELS[e.level - 1];

    if (cfg.mode === 'event') {
      if (e.postcardActive && !e.postcardRegistered) {
        e.postcardRegistered = true;
        e.postcardActive = false;
        e.hits += 1;
        setHits(e.hits);
        if (marginTimerRef.current) clearTimeout(marginTimerRef.current);
        triggerFlash('good');
        showNotice('good', '¡Sobre registrado!');
        sfx(() => sound.playCorrect());
      } else {
        e.commissions += 1;
        setCommissions(e.commissions);
        showNotice('bad', 'No había ningún sobre que registrar');
        sfx(() => sound.playError());
      }
      return;
    }

    // Modos con reloj: durante una alerta activa la acción de tiempo debe omitirse
    if (cfg.mode === 'mixed' && e.activeAlert !== null) {
      e.commissions += 1;
      setCommissions(e.commissions);
      showNotice('bad', 'Con la alerta activa debías pulsar EMERGENCIA');
      sfx(() => sound.playError());
      return;
    }

    const now = performance.now() - e.startTime;
    let hitIdx = -1;
    (cfg.targets || []).forEach((t, i) => {
      if (hitIdx === -1 && !e.targetDone[i] && Math.abs(now - t) <= (cfg.tolerance || 0)) hitIdx = i;
    });

    if (hitIdx >= 0) {
      e.targetDone[hitIdx] = true;
      e.hits += 1;
      setHits(e.hits);
      triggerFlash('good');
      showNotice('good', '¡Verificación a tiempo!');
      sfx(() => sound.playCorrect());
    } else {
      e.commissions += 1;
      setCommissions(e.commissions);
      showNotice('bad', 'Todavía no tocaba verificar');
      sfx(() => sound.playError());
    }
  }, [sfx, triggerFlash, showNotice]);

  // ---------------------------------------------------------------------------
  // Acción de emergencia (nivel avanzado)
  // ---------------------------------------------------------------------------
  const pressEmergency = useCallback(() => {
    const e = engineRef.current;
    if (!e.running) return;
    const cfg = LEVELS[e.level - 1];
    if (cfg.mode !== 'mixed') return;

    if (e.activeAlert !== null) {
      const i = e.activeAlert;
      e.alertPressed[i] = true;
      e.activeAlert = null;
      setAlertActive(false);
      e.hits += 1;
      setHits(e.hits);
      triggerFlash('good');
      showNotice('good', '¡Alerta atendida!');
      sfx(() => sound.playCorrect());
    } else {
      e.commissions += 1;
      setCommissions(e.commissions);
      showNotice('bad', 'No hay ninguna alerta activa');
      sfx(() => sound.playError());
    }
  }, [sfx, triggerFlash, showNotice]);

  // ---------------------------------------------------------------------------
  // Inicio de nivel
  // ---------------------------------------------------------------------------
  const startLevel = useCallback(
    (lv: LevelId) => {
      clearAllTimers();
      const e = engineRef.current;
      const resuming = pausedElapsedRef.current > 0 && lv === e.level;
      const base = resuming ? pausedElapsedRef.current : 0;
      e.running = true;
      e.level = lv;
      e.startTime = performance.now() - base;
      if (!resuming) {
        e.itemIndex = 0;
        e.lastFolder = null;
        e.postcardActive = false;
        e.postcardRegistered = false;
        e.lastPostcardMissed = false;
        e.mainCorrect = 0;
        e.mainErrors = 0;
        e.hits = 0;
        e.omissions = 0;
        e.commissions = 0;
        e.targetDone = [false, false, false];
        e.alertShown = [false, false, false];
        e.alertPressed = [false, false, false];
        e.activeAlert = null;
      }

      pausedElapsedRef.current = 0;
      setLevel(lv);
      if (!resuming) {
        setElapsed(0);
        setItem(null);
        setItemCount(0);
        setMainCorrect(0);
        setMainErrors(0);
        setHits(0);
        setOmissions(0);
        setCommissions(0);
        setScore(0);
      } else {
        setElapsed(base);
        if (!item) nextItemRef.current();
      }
      setFlash(null);
      setNotice(null);
      setAlertActive(false);
      setStage('playing');

      sfx(() => sound.playClick());
      setTimeout(() => nextItemRef.current(), 350);
    },
    [clearAllTimers, sfx]
  );

  useEffect(() => {
    tickRef.current = tick;
  }, [tick]);
  useEffect(() => {
    nextItemRef.current = nextItem;
  }, [nextItem]);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  // Reloj maestro (250 ms)
  useEffect(() => {
    if (stage !== 'playing') return;
    const id = setInterval(() => tickRef.current(), 250);
    return () => clearInterval(id);
  }, [stage]);

  // Puntuación acumulada
  useEffect(() => {
    setScore(mainCorrect * 10 + hits * 40);
  }, [mainCorrect, hits]);

  // Atajos de teclado: flechas para la tarea principal
  useEffect(() => {
    if (stage !== 'playing') return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        classify('left');
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        classify('right');
      } else if (ev.key === ' ' || ev.key === 'Enter') {
        ev.preventDefault();
        pressSecondary();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, classify, pressSecondary]);

  // Persistencia del resultado
  useEffect(() => {
    if (stage === 'gameover') {
      const prospectiveTotal = hits + omissions;
      const prospectiveRate = prospectiveTotal > 0 ? hits / prospectiveTotal : 1;
      const mainTotal = mainCorrect + mainErrors;
      const mainAcc = mainTotal > 0 ? mainCorrect / mainTotal : 1;
      const starsEarned =
        prospectiveRate >= 0.8 && mainAcc >= 0.85 ? 3 : prospectiveRate >= 0.5 && mainAcc >= 0.7 ? 2 : 1;
      storage.recordGameCompletion('planificacion', score, starsEarned);
      if (onGameCompleted) onGameCompleted(score, starsEarned);
    }
  }, [stage, score, hits, omissions, mainCorrect, mainErrors, onGameCompleted]);

  const backToSetup = () => {
    clearAllTimers();
    engineRef.current.running = false;
    sound.playClick();
    setItem(null);
    setFlash(null);
    setNotice(null);
    setAlertActive(false);
    setStage('setup');
  };

  const handleBack = () => {
    clearAllTimers();
    engineRef.current.running = false;
    sound.playClick();
    onBackToMenu();
  };

  const cfg = LEVELS[level - 1];
  const mainTotal = mainCorrect + mainErrors;
  const mainAccuracy = mainTotal > 0 ? Math.round((mainCorrect / mainTotal) * 100) : 100;
  const prospectiveTotal = hits + omissions;
  const prospectiveRate = prospectiveTotal > 0 ? Math.round((hits / prospectiveTotal) * 100) : 100;

  const levelInfo: Record<LevelId, { icon: string; desc: string; detail: string }> = {
    1: {
      icon: '🟢',
      desc: 'Memoria prospectiva por evento',
      detail:
        'Clasifica los elementos al ritmo que quieras (azul a la izquierda, ámbar a la derecha). Cuando aparezca un SOBRE en la bandeja, pulsa REGISTRAR antes de clasificar. Margen amplio de 5 segundos, sin penalización estricta.',
    },
    2: {
      icon: '🟡',
      desc: 'Memoria prospectiva por tiempo',
      detail:
        'Gestiona el inventario clasificando números (par a la izquierda, impar a la derecha). Debes pulsar VERIFICAR cada 2 minutos exactos mirando el reloj. Sin ningún aviso del sistema. Tolerancia: ±15 segundos.',
    },
    3: {
      icon: '🔴',
      desc: 'Multitarea dual y reglas complejas',
      detail:
        'Clasificación rápida por forma (círculo a la izquierda, cuadrado a la derecha). Pulsa VERIFICAR cada 90 segundos (±5 s) y, si aparece la ALERTA azul en la esquina, omite la verificación y pulsa EMERGENCIA.',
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
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">Planificación</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase bg-violet-500/20 text-violet-300 border border-violet-400/30">
                Memoria Prospectiva
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">
              {stage === 'playing'
                ? `${cfg.name} · No olvides tus pendientes`
                : 'Multitarea ecológica · Pendientes diferidos'}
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
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Pendientes</span>
                <span className="text-base font-black text-emerald-400">{hits}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* VISTA 1: SELECCIÓN DE NIVEL */}
      {stage === 'setup' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-2xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-violet-500 to-indigo-600 text-white shadow-lg mb-2">
              <ListChecks className="w-9 h-9" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">Tu bandeja y tus pendientes</h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Clasifica los elementos de la bandeja con los botones <strong className="text-white">Izquierda</strong> y{' '}
              <strong className="text-white">Derecha</strong>. Al mismo tiempo, recuerda <strong>por iniciativa propia</strong>{' '}
              ejecutar la acción pendiente (registrar o verificar) mirando el reloj y los avisos laterales. El sistema
              nunca te interrumpirá con avisos en el centro de la pantalla.
            </p>
          </div>

          {/* Esquema de pantalla dividida */}
          <div className="max-w-2xl mx-auto">
            <div className="grid grid-cols-[7fr_3fr] gap-2 h-40">
              <div className="rounded-2xl bg-[#F4F4F9] border-4 border-slate-200 flex flex-col items-center justify-center text-slate-500">
                <FolderOpen className="w-7 h-7 mb-1" />
                <span className="text-[11px] font-black uppercase tracking-widest">Panel principal</span>
                <span className="text-[10px] font-semibold">Clasificar en la bandeja</span>
              </div>
              <div className="rounded-2xl bg-[#F4F4F9] border-4 border-slate-200 flex flex-col items-center justify-center text-slate-500 px-1">
                <Clock className="w-6 h-6 mb-1" />
                <span className="text-lg font-black tabular-nums text-slate-700">02:45</span>
                <span className="text-[10px] font-black uppercase tracking-widest mt-1">Reloj</span>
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

          {/* Regla de oro */}
          <div className="max-w-3xl mx-auto p-4 bg-violet-950/40 rounded-2xl border border-violet-600/40 text-xs sm:text-sm text-violet-200 flex items-start gap-2.5">
            <Info className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
            <span>
              <strong>Regla de oro:</strong> mantén la atención en la tarea principal, pero reserva una parte de tu
              atención para vigilar el reloj y los estímulos y recordar tus pendientes <strong>a tiempo</strong>. No
              recibirás ningún aviso central.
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
                const timeLabel =
                  lvl.mode === 'event'
                    ? `${lvl.items} elementos · margen ${(lvl.marginMs || 0) / 1000} s`
                    : `${formatClock(lvl.durationMs || 0)} de sesión · tolerancia ±${(lvl.tolerance || 0) / 1000} s`;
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
                      <Timer className="w-3.5 h-3.5" />
                      <span>{timeLabel}</span>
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

      {/* VISTA 2: ÁREA DE JUEGO (PANTALLA DIVIDIDA) */}
      {stage === 'playing' && (
        <div className="space-y-4">
          {/* Indicadores discretos */}
          <div className="bg-slate-800/80 p-3.5 rounded-2xl border border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold text-slate-200 flex items-center gap-2">
              <span>{levelInfo[level].icon} Nivel {level} · {cfg.name}</span>
              <span className="hidden sm:inline text-xs font-semibold text-slate-400">· {cfg.ruleText}</span>
            </span>
            <div className="flex items-center gap-4 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> {mainCorrect}
              </span>
              <span className="flex items-center gap-1.5 text-red-400">
                <XCircle className="w-4 h-4" /> {mainErrors}
              </span>
              <span className="flex items-center gap-1.5 text-violet-400">
                <Sparkles className="w-4 h-4" /> {hits}
              </span>
              <span className="flex items-center gap-1.5 text-amber-400">
                <Clock className="w-4 h-4" /> {omissions}
              </span>
            </div>
          </div>

          {/* Pantalla dividida */}
          <div className="grid grid-cols-1 lg:grid-cols-[7fr_3fr] gap-4">
            {/* PANEL PRINCIPAL */}
            <div className="rounded-3xl bg-[#F4F4F9] border-4 border-slate-200 shadow-inner p-5 sm:p-7 flex flex-col items-center justify-between gap-6 min-h-[420px]">
              <div className="w-full flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-600">
                  <FolderOpen className="w-5 h-5" />
                  <span className="text-xs font-black uppercase tracking-widest">Bandeja de trabajo</span>
                </div>
                <span className="text-[11px] font-bold text-slate-500 bg-white/80 px-3 py-1 rounded-full border border-slate-200">
                  Elemento {itemCount}
                  {cfg.mode === 'event' && cfg.items ? ` / ${cfg.items}` : ''}
                </span>
              </div>

              <div className="flex-1 flex items-center justify-center w-full">
                {item ? (
                  <ItemCard item={item} flash={flash} />
                ) : (
                  <div className="text-slate-400 font-bold text-sm">Preparando la bandeja…</div>
                )}
              </div>

              {/* Controles de la tarea principal */}
              <div className="grid grid-cols-2 gap-4 w-full max-w-lg">
                <button
                  onPointerDown={() => classify('left')}
                  className="py-6 rounded-2xl bg-white border-2 border-slate-300 hover:border-blue-400 hover:bg-blue-50 active:scale-97 transition-all cursor-pointer select-none flex flex-col items-center gap-1 shadow-sm"
                >
                  <ArrowLeft className="w-7 h-7 text-blue-500" strokeWidth={3} />
                  <span className="text-slate-700 font-black text-sm">IZQUIERDA</span>
                </button>
                <button
                  onPointerDown={() => classify('right')}
                  className="py-6 rounded-2xl bg-white border-2 border-slate-300 hover:border-blue-400 hover:bg-blue-50 active:scale-97 transition-all cursor-pointer select-none flex flex-col items-center gap-1 shadow-sm"
                >
                  <ArrowRight className="w-7 h-7 text-blue-500" strokeWidth={3} />
                  <span className="text-slate-700 font-black text-sm">DERECHA</span>
                </button>
              </div>

              <p className="text-[11px] font-bold text-slate-500 text-center">
                Regla: <span className="text-slate-700">{cfg.ruleText}</span>
              </p>
            </div>

            {/* PANEL SECUNDARIO */}
            <div className="space-y-3 flex flex-col">
              {/* Reloj digital */}
              <div className="rounded-3xl bg-slate-900 border border-slate-700 p-4 text-center shadow-lg">
                <div className="flex items-center justify-center gap-2 text-slate-400 mb-1">
                  <Clock className="w-4 h-4" />
                  <span className="text-[10px] font-black uppercase tracking-widest">Reloj en vivo</span>
                </div>
                <span className="block text-4xl sm:text-5xl font-black tabular-nums text-white tracking-tight">
                  {formatClock(elapsed)}
                </span>
              </div>

              {/* Espacio de notificaciones pasivas */}
              <div className="rounded-3xl bg-[#F4F4F9] border-4 border-slate-200 p-3 flex-1 flex flex-col gap-3">
                <div className="flex items-center gap-2 text-slate-600">
                  <Bell className="w-4 h-4" />
                  <span className="text-[10px] font-black uppercase tracking-widest">Avisos laterales</span>
                </div>

                {/* Alerta azul basada en evento (nivel 3) */}
                {cfg.mode === 'mixed' && (
                  <div
                    className={`h-16 rounded-2xl flex items-center justify-center gap-2 border-2 transition-all ${
                      alertActive
                        ? 'bg-blue-500 border-blue-600 text-white shadow-lg animate-pulse'
                        : 'bg-white border-slate-200 text-slate-300'
                    }`}
                  >
                    <Bell className="w-6 h-6" />
                    <span className="text-xs font-black uppercase tracking-wider">
                      {alertActive ? '¡Alerta!' : 'Sin alertas'}
                    </span>
                  </div>
                )}

                {/* Recordatorio de la tarea pendiente (constante) */}
                <div className="flex-1 rounded-2xl bg-white border border-slate-200 p-3 flex flex-col gap-2">
                  <div className="flex items-center gap-1.5 text-slate-500">
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Tu pendiente</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed font-semibold">{cfg.recordatorio}</p>
                </div>

                {/* Feedback no invasivo */}
                <div className="h-8 flex items-center justify-center">
                  {notice && (
                    <span
                      className={`text-[11px] font-black px-3 py-1 rounded-full ${
                        notice.kind === 'good'
                          ? 'bg-emerald-100 text-emerald-700'
                          : notice.kind === 'bad'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {notice.text}
                    </span>
                  )}
                </div>
              </div>

              {/* Controles de acción secundaria */}
              <div className="space-y-2">
                <button
                  onPointerDown={pressSecondary}
                  className={`w-full py-4 rounded-2xl font-black text-sm transition-all cursor-pointer select-none border-2 ${
                    cfg.mode === 'event'
                      ? 'bg-violet-500 hover:bg-violet-400 border-violet-600 text-white'
                      : 'bg-sky-500 hover:bg-sky-400 border-sky-600 text-white'
                  } active:scale-97 shadow-lg`}
                >
                  {cfg.secondaryAction}
                </button>

                {cfg.emergencyAction && (
                  <button
                    onPointerDown={pressEmergency}
                    className={`w-full py-4 rounded-2xl font-black text-sm transition-all cursor-pointer select-none border-2 active:scale-97 shadow-lg ${
                      alertActive
                        ? 'bg-red-500 hover:bg-red-400 border-red-600 text-white animate-pulse'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    }`}
                  >
                    {cfg.emergencyAction}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-5 text-xs text-slate-400 font-bold">
            <span>
              Ítems: <span className="text-white">{mainTotal}</span>
            </span>
            <span>
              Pendientes logrados: <span className="text-white">{hits}</span>
            </span>
            <span>
              Olvidos: <span className="text-white">{omissions}</span>
            </span>
            <span>
              Falsas alarmas: <span className="text-white">{commissions}</span>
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
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl text-center mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 mx-auto flex items-center justify-center shadow-lg border border-amber-400/30">
            <Play className="w-9 h-9" />
          </div>
          <div className="space-y-3">
            <h2 className="text-3xl font-black text-white">Partida en pausa</h2>
            <p className="text-slate-300 text-sm">
              Has salido de la aplicación. El reloj está detenido en {formatClock(pausedElapsedRef.current)}.
              Pulsa para continuar donde lo dejaste.
            </p>
          </div>
          <button
            onClick={() => startLevel(level)}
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
            <h2 className="text-3xl font-black text-white">¡Sesión completada!</h2>
            <p className="text-slate-300 text-sm">
              Has ejercitado tu memoria prospectiva: recordar hacer algo en el futuro mientras estás ocupado con otra
              tarea.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-900/80 p-5 rounded-2xl border border-slate-700/80">
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Puntos</span>
              <span className="text-2xl font-black text-amber-400">{score}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Pendientes logrados</span>
              <span className="text-2xl font-black text-emerald-400">{hits}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Olvidos</span>
              <span className="text-2xl font-black text-amber-400">{omissions}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Falsas alarmas</span>
              <span className="text-2xl font-black text-red-400">{commissions}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Precisión bandeja</span>
              <span className="text-2xl font-black text-white">{mainAccuracy}%</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Ítems</span>
              <span className="text-2xl font-black text-sky-400">{mainTotal}</span>
            </div>
          </div>

          <div className="p-4 bg-slate-850 rounded-2xl border border-slate-700 flex items-start gap-3 text-left">
            <Info className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Aciertos de pendientes: <strong className="text-white">{prospectiveRate}%</strong>. Esta habilidad —
              recordar intenciones futuras sin que nadie te avise — es clave para la autonomía diaria: citas médicas,
              medicación y horarios.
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
        <span>Adaptación ecológica de memoria prospectiva (basada en evento y en tiempo) · SuperAging</span>
      </div>
    </div>
  );
};
