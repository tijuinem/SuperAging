import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Shuffle,
  Info,
  CheckCircle2,
  XCircle,
  Sparkles,
  Layers,
  Lightbulb,
  Target,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

/**
 * FlexiMente · Cambio de Regla
 * Adaptación accesible del Wisconsin Card Sorting Test (WCST).
 * Entrena la flexibilidad cognitiva (set-shifting): el usuario debe descubrir
 * una regla implícita (color, forma o número) y adaptarse cuando cambia.
 */

type CardColor = 'red' | 'blue';
type CardShape = 'triangle' | 'circle';
type Rule = 'color' | 'shape' | 'number';
type Side = 'left' | 'right';
type LevelId = 1 | 2 | 3;

interface ShapeCardData {
  color: CardColor;
  shape: CardShape;
  count: 1 | 2;
}

// Cartas de referencia fijas (idénticas en los 3 niveles)
const LEFT_CARD: ShapeCardData = { color: 'red', shape: 'triangle', count: 1 };
const RIGHT_CARD: ShapeCardData = { color: 'blue', shape: 'circle', count: 2 };

const TARGET_BLOCKS = 4;  // Reglas que hay que descubrir para completar la sesión
const MAX_TRIALS = 60;    // Salvaguarda para sesiones muy largas

interface LevelConfig {
  id: LevelId;
  name: string;
  threshold: number;
  rules: Rule[];
  aids: boolean;    // Ayudas visuales (solo Nivel 1)
  fluency: boolean; // Indicador suave de fluidez (solo Nivel 3)
}

const LEVELS: LevelConfig[] = [
  { id: 1, name: 'Básico', threshold: 6, rules: ['color', 'shape'], aids: true, fluency: false },
  { id: 2, name: 'Intermedio', threshold: 5, rules: ['color', 'shape', 'number'], aids: false, fluency: false },
  { id: 3, name: 'Avanzado', threshold: 3, rules: ['color', 'shape', 'number'], aids: false, fluency: true },
];

const RULE_LABEL: Record<Rule, string> = {
  color: 'color',
  shape: 'forma',
  number: 'cantidad',
};

/** Devuelve el lado correcto de una carta según la regla activa. */
const sideFor = (card: ShapeCardData, rule: Rule): Side => {
  if (rule === 'color') return card.color === 'red' ? 'left' : 'right';
  if (rule === 'shape') return card.shape === 'triangle' ? 'left' : 'right';
  return card.count === 1 ? 'left' : 'right';
};

/** Genera una carta activa válida para el nivel, evitando repeticiones. */
const generateCard = (
  level: LevelId,
  rule: Rule,
  oldRule: Rule,
  mustDiscriminate: boolean,
  avoid: ShapeCardData | null
): ShapeCardData => {
  const colors: CardColor[] = ['red', 'blue'];
  const shapes: CardShape[] = ['triangle', 'circle'];
  const counts: (1 | 2)[] = level === 1 ? [1] : [1, 2];

  let pool: ShapeCardData[] = [];
  for (const color of colors) {
    for (const shape of shapes) {
      for (const count of counts) pool.push({ color, shape, count });
    }
  }

  if (avoid) {
    pool = pool.filter(
      c => !(c.color === avoid.color && c.shape === avoid.shape && c.count === avoid.count)
    );
  }

  // Ajuste adaptativo del Nivel 3: carta discriminativa que fuerza a romper la regla anterior
  if (mustDiscriminate) {
    const discriminative = pool.filter(c => sideFor(c, rule) !== sideFor(c, oldRule));
    if (discriminative.length > 0) pool = discriminative;
  }

  return pool[Math.floor(Math.random() * pool.length)];
};

const pickNextRule = (level: LevelId, exclude: Rule): Rule => {
  const candidates = LEVELS[level - 1].rules.filter(r => r !== exclude);
  const pool = candidates.length > 0 ? candidates : LEVELS[level - 1].rules;
  return pool[Math.floor(Math.random() * pool.length)];
};

// ---------------------------------------------------------------------------
// Renderizado de cartas geométricas (dibujadas por código, sin recursos externos)
// ---------------------------------------------------------------------------
const ShapeGlyph: React.FC<{ shape: CardShape; color: CardColor; size: number }> = ({ shape, color, size }) => {
  const fill = color === 'red' ? '#dc2626' : '#2563eb';
  return shape === 'triangle' ? (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <polygon points="50,10 90,86 10,86" fill={fill} />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="40" fill={fill} />
    </svg>
  );
};

const ShapeCard: React.FC<{
  card: ShapeCardData;
  size: number;
  cardClass: string;
  glow?: 'good' | 'info' | null;
}> = ({ card, size, cardClass, glow }) => (
  <div
    className={`relative bg-white rounded-2xl border-2 flex items-center justify-center gap-2 transition-all duration-200 ${cardClass} ${
      glow === 'good'
        ? 'border-emerald-500 ring-4 ring-emerald-400/60 shadow-emerald-300/60 shadow-xl scale-[1.04]'
        : glow === 'info'
        ? 'border-amber-400 ring-4 ring-amber-300/60 shadow-amber-200/60 shadow-xl'
        : 'border-stone-300 shadow-md'
    }`}
  >
    <ShapeGlyph shape={card.shape} color={card.color} size={size} />
    {card.count === 2 && <ShapeGlyph shape={card.shape} color={card.color} size={size} />}
  </div>
);

export const FlexiMenteGame: React.FC<BaseGameProps> = ({ onBackToMenu, onGameCompleted }) => {
  const [level, setLevel] = useState<LevelId>(1);
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');
  const [activeCard, setActiveCard] = useState<ShapeCardData>(LEFT_CARD);
  const [streak, setStreak] = useState(0);
  const [threshold, setThreshold] = useState(6);
  const [blocks, setBlocks] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [errors, setErrors] = useState(0);
  const [score, setScore] = useState(0);
  const [glowSide, setGlowSide] = useState<{ side: Side; kind: 'good' | 'info' } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [rulePulse, setRulePulse] = useState(false);
  const [fluency, setFluency] = useState<number>(0);
  const [soundMuted, setSoundMuted] = useState(false);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'playing',
    keepAwake: gameState === 'playing',
    onHidden: () => {
      clearTimers();
      engineRef.current.running = false;
      engineRef.current.locked = true;
      setGameState('paused');
    },
  });

  const engineRef = useRef({
    running: false,
    locked: false,
    level: 1 as LevelId,
    currentRule: 'color' as Rule,
    oldRule: 'color' as Rule,
    lastRule: 'color' as Rule,
    streak: 0,
    threshold: 6,
    blocks: 0,
    trial: 0,
    correct: 0,
    errors: 0,
    perseverative: 0,
    consecutiveErrors: 0,
    score: 0,
    activeCard: LEFT_CARD as ShapeCardData,
    dealTime: 0,
    avgRt: 0,
  });

  const nextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dealCardRef = useRef<() => void>(() => {});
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

  /** Ejecuta un sonido del juego respetando el silencio local del ejercicio. */
  const sfx = useCallback((fn: () => void) => {
    if (!soundMutedRef.current) fn();
  }, []);

  const clearTimers = useCallback(() => {
    if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    nextTimerRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      engineRef.current.running = false;
      clearTimers();
    };
  }, [clearTimers]);

  const finish = useCallback(() => {
    clearTimers();
    engineRef.current.running = false;
    setGameState('gameover');
    sfx(() => sound.playVictory());
  }, [clearTimers, sfx]);

  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  // ---------------------------------------------------------------------------
  // Reparto de una nueva carta
  // ---------------------------------------------------------------------------
  const dealCard = useCallback(() => {
    const e = engineRef.current;
    if (!e.running) return;

    if (e.trial >= MAX_TRIALS) {
      finishRef.current();
      return;
    }

    const mustDiscriminate = e.level === 3 && e.consecutiveErrors >= 3;
    const card = generateCard(e.level, e.currentRule, e.oldRule, mustDiscriminate, e.activeCard);
    e.activeCard = card;
    e.dealTime = performance.now();
    e.locked = false;

    setActiveCard(card);
    setGlowSide(null);
    setShake(false);
    setRulePulse(false);
  }, []);

  useEffect(() => {
    dealCardRef.current = dealCard;
  }, [dealCard]);

  const scheduleNextCard = useCallback(
    (delay: number) => {
      clearTimers();
      nextTimerRef.current = setTimeout(() => {
        if (engineRef.current.running) dealCardRef.current();
      }, delay);
    },
    [clearTimers]
  );

  // ---------------------------------------------------------------------------
  // Elección del usuario (Izquierda / Derecha)
  // ---------------------------------------------------------------------------
  const handleChoose = useCallback(
    (side: Side) => {
      const e = engineRef.current;
      if (!e.running || e.locked) return;

      e.locked = true;
      e.trial += 1;
      setNotice(null);

      const correctSide = sideFor(e.activeCard, e.currentRule);
      const isCorrect = side === correctSide;
      const cfg = LEVELS[e.level - 1];

      // Fluidez (solo informativa, nunca penaliza)
      if (cfg.fluency) {
        const rt = performance.now() - e.dealTime;
        e.avgRt = e.avgRt === 0 ? rt : e.avgRt * 0.7 + rt * 0.3;
        setFluency(e.avgRt);
      }

      if (isCorrect) {
        e.correct += 1;
        e.streak += 1;
        e.consecutiveErrors = 0;
        e.score += 10;
        setCorrect(e.correct);
        setStreak(e.streak);
        setScore(e.score);
        setGlowSide({ side, kind: 'good' });
        sfx(() => sound.playCorrect());
      } else {
        e.errors += 1;
        e.streak = 0;
        e.consecutiveErrors += 1;
        if (sideFor(e.activeCard, e.oldRule) === side) e.perseverative += 1;
        setErrors(e.errors);
        setStreak(0);
        sfx(() => sound.playError());
        vibrate(70);
        setShake(true);
        // En el Nivel 1 (asistido) se ilumina suavemente la carta correcta para aprender
        if (cfg.aids) setGlowSide({ side: correctSide, kind: 'info' });
      }

      // ¿Se completa el bloque de regla actual?
      const blockComplete = isCorrect && e.streak >= e.threshold;

      if (blockComplete) {
        e.blocks += 1;
        e.score += 25;
        setBlocks(e.blocks);
        setScore(e.score);

        if (e.blocks >= TARGET_BLOCKS) {
          finishRef.current();
          return;
        }

        sfx(() => sound.playSuccess());

        // Cambio de regla
        const previous = e.currentRule;
        const next = pickNextRule(e.level, previous);
        e.oldRule = previous;
        e.currentRule = next;
        e.lastRule = next;
        e.streak = 0;
        e.consecutiveErrors = 0;
        e.threshold = e.level === 3 ? (Math.random() < 0.5 ? 3 : 4) : cfg.threshold;
        setStreak(0);
        setThreshold(e.threshold);

        if (cfg.aids) {
          // Nivel 1: aviso amable + parpadeo suave de las cartas de referencia
          setNotice('¡La regla ha cambiado!');
          setRulePulse(true);
        }
      }

      // Pausa para asimilar el feedback y siguiente carta
      scheduleNextCard(blockComplete ? 1200 : 700);
    },
    [scheduleNextCard, sfx]
  );

  // ---------------------------------------------------------------------------
  // Inicio de partida
  // ---------------------------------------------------------------------------
  const startLevel = useCallback(
    (lv: LevelId) => {
      clearTimers();
      const e = engineRef.current;
      const cfg = LEVELS[lv - 1];

      e.level = lv;
      e.running = true;
      e.locked = true;
      e.trial = 0;
      e.correct = 0;
      e.errors = 0;
      e.perseverative = 0;
      e.consecutiveErrors = 0;
      e.blocks = 0;
      e.score = 0;
      e.streak = 0;
      e.avgRt = 0;
      e.currentRule = cfg.rules[Math.floor(Math.random() * cfg.rules.length)];
      e.lastRule = e.currentRule;
      e.oldRule = e.currentRule;
      e.threshold = cfg.threshold;

      setLevel(lv);
      setGameState('playing');
      setCorrect(0);
      setErrors(0);
      setScore(0);
      setStreak(0);
      setBlocks(0);
      setThreshold(cfg.threshold);
      setFluency(0);
      setGlowSide(null);
      setNotice(null);
      setShake(false);
      setRulePulse(false);

      sfx(() => sound.playClick());

      const first = generateCard(lv, e.currentRule, e.oldRule, false, null);
      e.activeCard = first;
      e.dealTime = performance.now();
      e.locked = false;
      setActiveCard(first);
    },
    [clearTimers, sfx]
  );

  const backToSetup = () => {
    clearTimers();
    engineRef.current.running = false;
    sound.playClick();
    setGameState('setup');
  };

  const handleBack = () => {
    clearTimers();
    engineRef.current.running = false;
    sound.playClick();
    onBackToMenu();
  };

  // Atajos de teclado
  useEffect(() => {
    if (gameState !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleChoose('left');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleChoose('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, handleChoose]);

  // Persistencia del resultado
  useEffect(() => {
    if (gameState === 'gameover') {
      const total = correct + errors;
      const acc = total > 0 ? correct / total : 1;
      const starsEarned = acc >= 0.8 ? 3 : acc >= 0.6 ? 2 : 1;
      storage.recordGameCompletion('flexi-mente', score, starsEarned);
      if (onGameCompleted) onGameCompleted(score, starsEarned);
    }
  }, [gameState, score, correct, errors, onGameCompleted]);

  const cfg = LEVELS[level - 1];
  const totalAnswered = correct + errors;
  const accuracy = totalAnswered > 0 ? Math.round((correct / totalAnswered) * 100) : 100;

  const fluencyLabel = fluency === 0 ? '—' : fluency < 1400 ? 'Ágil' : fluency < 2600 ? 'Constante' : 'Pausada';
  const fluencyColor = fluency === 0 ? 'text-slate-400' : fluency < 1400 ? 'text-emerald-400' : fluency < 2600 ? 'text-amber-400' : 'text-orange-400';

  const levelInfo: Record<LevelId, { icon: string; desc: string; detail: string }> = {
    1: {
      icon: '🟢',
      desc: 'Solo color y forma · cambio con aviso',
      detail: 'Sin número de elementos. La regla cambia tras 6 aciertos seguidos y el juego te avisa con un mensaje amable. Tiempo ilimitado.',
    },
    2: {
      icon: '🟡',
      desc: 'Color, forma y número · cambio silencioso',
      detail: 'Las tres dimensiones activas. La regla cambia en silencio tras 5 aciertos: tu primer fallo es la pista de que algo ha cambiado.',
    },
    3: {
      icon: '🔴',
      desc: 'Cambios impredecibles y adaptativos',
      detail: 'Rachas cortas de 3 o 4 aciertos y cambios frecuentes. Si perseveras con la regla antigua, el juego reorienta las cartas hacia ti.',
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
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">FlexiMente</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase bg-violet-500/20 text-violet-300 border border-violet-400/30">
                Flexibilidad
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">
              {gameState === 'playing'
                ? `${cfg.name} · Descubre la regla y adáptate cuando cambie`
                : 'Cambio de regla · Adaptación del WCST'}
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
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Reglas</span>
                <span className="text-base font-black text-white">{blocks}/{TARGET_BLOCKS}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* VISTA 1: SELECCIÓN DE NIVEL */}
      {gameState === 'setup' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-2xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-violet-500 to-indigo-600 text-white shadow-lg mb-2">
              <Shuffle className="w-9 h-9" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">Cambio de Regla</h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Empareja la carta de abajo con una de las dos cartas de referencia. La regla no se explica:
              descúbrela por ensayo y error. Cuando aciertes varias veces seguidas,
              <strong className="text-white"> la regla cambiará sin avisar</strong> y tendrás que adaptarte.
            </p>
          </div>

          {/* Cómo se juega */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto">
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-700 flex items-start gap-3">
              <Layers className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">2 cartas fijas</strong> arriba: 1 triángulo rojo (izquierda) y 2 círculos azules (derecha).
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-700 flex items-start gap-3">
              <Lightbulb className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Descubre la regla:</strong> se empareja por color, por forma o por número de elementos.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-700 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-white">Adáptate:</strong> tras una racha de aciertos, la regla cambia y debes deducir la nueva.
              </p>
            </div>
          </div>

          {/* Selector de nivel */}
          <div className="space-y-4">
            <h3 className="text-center text-sm font-black uppercase tracking-widest text-slate-400">
              Elige tu nivel
            </h3>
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
                    <div className="mt-4 flex items-center gap-2 text-xs font-black text-slate-950 bg-amber-400 rounded-lg px-3 py-2 justify-center">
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
      {gameState === 'playing' && (
        <div className="space-y-5">
          {/* Estado: racha (Nivel 1) o contadores */}
          <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold text-slate-200 flex items-center gap-2">
              <Target className="w-4 h-4 text-violet-400" />
              <span>{levelInfo[level].icon} Nivel {level} · {cfg.name}</span>
            </span>

            {cfg.aids ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-400 uppercase">Racha</span>
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: threshold }).map((_, i) => (
                    <span
                      key={i}
                      className={`w-3.5 h-3.5 rounded-full border transition-colors ${
                        i < streak ? 'bg-emerald-400 border-emerald-300' : 'bg-slate-700 border-slate-600'
                      }`}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4 text-xs font-bold">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" /> {correct}
                </span>
                <span className="flex items-center gap-1.5 text-red-400">
                  <XCircle className="w-4 h-4" /> {errors}
                </span>
                {cfg.fluency && (
                  <span className={`flex items-center gap-1.5 ${fluencyColor}`}>
                    <Sparkles className="w-4 h-4" /> Fluidez: {fluencyLabel}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Aviso de cambio de regla (solo Nivel 1) */}
          {notice && (
            <div className="flex justify-center">
              <div className="px-4 py-2 rounded-2xl bg-violet-600 text-white font-black text-xs sm:text-sm shadow-xl border border-violet-300/40 text-center">
                {notice}
              </div>
            </div>
          )}

          {/* Mesa de trabajo: fondo crema neutro */}
          <div className="relative w-full rounded-3xl bg-[#FBF7EF] border-4 border-stone-200 shadow-inner p-5 sm:p-7">
            {/* Cartas de referencia */}
            <div className="flex items-start justify-center gap-6 sm:gap-14 pt-6 pb-4">
              <div className="flex flex-col items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-widest text-stone-500">Izquierda</span>
                <ShapeCard
                  card={LEFT_CARD}
                  size={52}
                  cardClass={`w-28 h-32 sm:w-36 sm:h-40 ${rulePulse ? 'animate-pulse' : ''}`}
                  glow={glowSide?.side === 'left' ? glowSide.kind : null}
                />
              </div>

              <div className="flex flex-col items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-widest text-stone-500">Derecha</span>
                <ShapeCard
                  card={RIGHT_CARD}
                  size={46}
                  cardClass={`w-28 h-32 sm:w-36 sm:h-40 ${rulePulse ? 'animate-pulse' : ''}`}
                  glow={glowSide?.side === 'right' ? glowSide.kind : null}
                />
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 my-2">
              <div className="h-px flex-1 bg-stone-300" />
              <span className="text-[11px] font-black uppercase tracking-widest text-stone-500">
                ¿A qué carta pertenece esta?
              </span>
              <div className="h-px flex-1 bg-stone-300" />
            </div>

            {/* Carta activa */}
            <div className="flex justify-center pt-2 pb-1">
              <div className={`rounded-2xl transition-all duration-200 ${shake ? 'ring-4 ring-red-400/70' : ''}`}>
                <ShapeCard
                  card={activeCard}
                  size={64}
                  cardClass="w-40 h-44 sm:w-48 sm:h-52 shadow-xl"
                />
              </div>
            </div>
          </div>

          {/* Botones grandes de clasificación */}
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
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Aciertos: <span className="text-white">{correct}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <XCircle className="w-4 h-4 text-red-400" /> Errores: <span className="text-white">{errors}</span>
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

      {/* VISTA 2b: PAUSA */}
      {gameState === 'paused' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl text-center mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 mx-auto flex items-center justify-center shadow-lg border border-amber-400/30">
            <Play className="w-9 h-9" />
          </div>
          <div className="space-y-3">
            <h2 className="text-3xl font-black text-white">Partida en pausa</h2>
            <p className="text-slate-300 text-sm">
              Has salido de la aplicación. Pulsa para continuar descubriendo la regla actual.
            </p>
          </div>
          <button
            onClick={() => {
              sound.playClick();
              engineRef.current.running = true;
              engineRef.current.locked = false;
              setGameState('playing');
            }}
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
              Has entrenado tu flexibilidad mental descubriendo y cambiando de regla. ¡Buen trabajo!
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
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Reglas</span>
              <span className="text-2xl font-black text-violet-400">{blocks}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase block">Ensayo</span>
              <span className="text-2xl font-black text-white">{cfg.name}</span>
            </div>
          </div>

          <div className="p-4 bg-slate-850 rounded-2xl border border-slate-700 flex items-start gap-3 text-left">
            <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Has resuelto <strong className="text-white">{totalAnswered}</strong> cartas y superado{' '}
              <strong className="text-white">{blocks}</strong> cambios de regla. Cambiar de estrategia
              cuando el entorno cambia es la clave de la flexibilidad mental.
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
    </div>
  );
};
