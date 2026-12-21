import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  RotateCcw,
  Play,
  Award,
  Pencil,
  Eraser,
  Undo2,
  Trash2,
  Check,
  Timer,
  Eye,
} from 'lucide-react';
import { BaseGameProps, DifficultyLevel } from '../../types';
import { translations } from '../../i18n/translations';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { useGameTimeouts } from '../../hooks/useGameTimeouts';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

/**
 * Dibuja de Memoria
 * -----------------------------------------------------------------------------
 * Memoria visual icónica + reproducción visoespacial. Se muestra una figura
 * geométrica unos segundos; después desaparece y el jugador debe trazarla de
 * memoria en el lienzo. La puntuación se calcula comparando el dibujo con la
 * figura original mediante solapamiento de píxeles (tolerante a pequeñas
 * imprecisiones), de modo que no hace falta calcar: basta con que la forma y
 * su posición se parezcan.
 *
 * Regla del proyecto: ninguna instrucción/aviso se dibuja DENTRO del canvas.
 * Todo el texto vive en HTML fuera del lienzo.
 */

// Lienzo lógico (16:10-ish). Se muestra responsive conservando la proporción.
const W = 720;
const H = 460;
const BG = '#0b1220';

const TOTAL_ROUNDS = 5;
const MEMO_SECONDS: Record<DifficultyLevel, number> = { easy: 6, medium: 5, hard: 4 };
const POINT_MULT: Record<DifficultyLevel, number> = { easy: 5, medium: 7, hard: 10 };

type Pt = { x: number; y: number };
interface Stroke {
  points: Pt[];
  color: string;
  width: number;
  isEraser?: boolean;
}
interface Figure {
  id: string;
  strokes: Stroke[];
}

// ---------------------------------------------------------------------------
// Generadores de figuras (todo por código, sin recursos externos)
// ---------------------------------------------------------------------------
const cx = W / 2;
const cy = H / 2;

const line = (pts: [number, number][]): Pt[] => pts.map(([x, y]) => ({ x, y }));
const closed = (pts: [number, number][]): Pt[] => line([...pts, pts[0]]);

const ellipsePt = (ecx: number, ecy: number, rx: number, ry: number, seg = 56): Pt[] =>
  Array.from({ length: seg + 1 }, (_, i) => {
    const a = (i / seg) * Math.PI * 2 - Math.PI / 2;
    return { x: ecx + Math.cos(a) * rx, y: ecy + Math.sin(a) * ry };
  });

const starPt = (scx: number, scy: number, outer: number, inner: number, tips = 5): Pt[] => {
  const pts: Pt[] = [];
  for (let i = 0; i < tips * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (tips * 2)) * Math.PI * 2 - Math.PI / 2;
    pts.push({ x: scx + Math.cos(a) * r, y: scy + Math.sin(a) * r });
  }
  return [...pts, pts[0]];
};

const spiralPt = (scx: number, scy: number): Pt[] => {
  const pts: Pt[] = [];
  const turns = 3;
  const steps = turns * 44;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2 * turns;
    const r = (i / steps) * 130;
    pts.push({ x: scx + Math.cos(a) * r, y: scy + Math.sin(a) * r });
  }
  return pts;
};

const polygonVerts = (radius: number, sides: number): [number, number][] =>
  Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
    return [cx + Math.cos(a) * radius, cy + Math.sin(a) * radius] as [number, number];
  });

const fig = (id: string, ...strokes: Pt[][]): Figure => ({
  id,
  strokes: strokes.map(points => ({ points, color: '#fcd34d', width: 10 })),
});

const FIGURES: Record<DifficultyLevel, Figure[]> = {
  easy: [
    fig('circle', ellipsePt(cx, cy, 130, 130)),
    fig('square', closed([[cx - 120, cy - 120], [cx + 120, cy - 120], [cx + 120, cy + 120], [cx - 120, cy + 120]])),
    fig('triangle', closed([[cx, cy - 140], [cx + 150, cy + 110], [cx - 150, cy + 110]])),
    fig('diamond', closed([[cx, cy - 150], [cx + 150, cy], [cx, cy + 150], [cx - 150, cy]])),
    fig('plus', line([[cx - 140, cy], [cx + 140, cy]]), line([[cx, cy - 140], [cx, cy + 140]])),
    fig('rectangle', closed([[cx - 150, cy - 85], [cx + 150, cy - 85], [cx + 150, cy + 85], [cx - 150, cy + 85]])),
  ],
  medium: [
    fig('star', starPt(cx, cy, 150, 62, 5)),
    fig('house', closed([[cx - 120, cy + 110], [cx - 120, cy - 10], [cx, cy - 130], [cx + 120, cy - 10], [cx + 120, cy + 110]])),
    fig('arrow', closed([[cx - 150, cy - 65], [cx + 20, cy - 65], [cx + 20, cy - 125], [cx + 155, cy], [cx + 20, cy + 125], [cx + 20, cy + 65], [cx - 150, cy + 65]])),
    fig('zigzag', line([[cx - 170, cy - 80], [cx - 85, cy + 80], [cx, cy - 80], [cx + 85, cy + 80], [cx + 170, cy - 80]])),
    fig('hexagon', closed(polygonVerts(145, 6))),
    fig('letterT', line([[cx - 145, cy - 115], [cx + 145, cy - 115]]), line([[cx, cy - 115], [cx, cy + 140]])),
    fig('letterL', line([[cx - 70, cy - 130], [cx - 70, cy + 130]]), line([[cx - 70, cy + 130], [cx + 130, cy + 130]])),
  ],
  hard: [
    fig('spiral', spiralPt(cx, cy)),
    fig('doubleSquare', closed([[cx - 150, cy - 120], [cx + 150, cy - 120], [cx + 150, cy + 120], [cx - 150, cy + 120]]), closed([[cx - 70, cy - 55], [cx + 70, cy - 55], [cx + 70, cy + 55], [cx - 70, cy + 55]])),
    fig('concentric', ellipsePt(cx, cy, 150, 150, 56), ellipsePt(cx, cy, 80, 80, 48)),
    fig('star6', starPt(cx, cy, 150, 70, 6)),
    fig('bolt', closed([[cx + 40, cy - 155], [cx - 80, cy + 15], [cx + 5, cy + 15], [cx - 40, cy + 155], [cx + 85, cy - 15], [cx, cy - 15]])),
    fig('key', ellipsePt(cx - 105, cy, 62, 62, 44), line([[cx - 43, cy], [cx + 155, cy]]), line([[cx + 105, cy], [cx + 105, cy + 55]])),
  ],
};

const pickFigure = (diff: DifficultyLevel, avoidId?: string): Figure => {
  const pool = FIGURES[diff];
  const candidates = pool.length > 1 ? pool.filter(f => f.id !== avoidId) : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
};

// ---------------------------------------------------------------------------
// Comparación dibujo vs figura (solapamiento de píxeles tolerante)
// ---------------------------------------------------------------------------
const GW = 120;
const GH = 76;
const INK_THRESHOLD = 150; // suma RGB mínima para considerar un píxel "tinta"

const drawStrokePath = (ctx: CanvasRenderingContext2D, points: Pt[]) => {
  if (points.length === 0) return;
  ctx.beginPath();
  if (points.length === 1) {
    ctx.arc(points[0].x, points[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fillStyle = ctx.strokeStyle as string;
    ctx.fill();
    return;
  }
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length - 1; i++) {
    const xc = (points[i].x + points[i + 1].x) / 2;
    const yc = (points[i].y + points[i + 1].y) / 2;
    ctx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
};

const inkCells = (src: HTMLCanvasElement): Uint8Array => {
  const ctx = src.getContext('2d');
  const cells = new Uint8Array(GW * GH);
  if (!ctx) return cells;
  const { width, height } = src;
  const data = ctx.getImageData(0, 0, width, height).data;
  const cw = width / GW;
  const ch = height / GH;
  for (let y = 0; y < height; y++) {
    const rowBase = ((y / ch) | 0) * GW;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i] + data[i + 1] + data[i + 2] > INK_THRESHOLD) {
        cells[rowBase + ((x / cw) | 0)] = 1;
      }
    }
  }
  return cells;
};

const dilate = (cells: Uint8Array, radius: number): Uint8Array => {
  const out = new Uint8Array(GW * GH);
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      if (!cells[y * GW + x]) continue;
      for (let dy = -radius; dy <= radius; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= GH) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= GW) continue;
          out[ny * GW + nx] = 1;
        }
      }
    }
  }
  return out;
};

/** Devuelve una puntuación 0-100 de similitud entre el dibujo y la figura. */
const compareDrawing = (userCanvas: HTMLCanvasElement, figure: Figure): number => {
  const target = document.createElement('canvas');
  target.width = W;
  target.height = H;
  const tctx = target.getContext('2d');
  if (!tctx) return 0;
  tctx.strokeStyle = '#ffffff';
  tctx.fillStyle = '#ffffff';
  tctx.lineWidth = 12;
  tctx.lineCap = 'round';
  tctx.lineJoin = 'round';
  figure.strokes.forEach(s => drawStrokePath(tctx, s.points));

  const targetCells = inkCells(target);
  const userCells = inkCells(userCanvas);

  const targetDil = dilate(targetCells, 2);
  const userDil = dilate(userCells, 2);

  let tCount = 0;
  let uCount = 0;
  let tCovered = 0;
  let uNear = 0;
  for (let i = 0; i < GW * GH; i++) {
    if (targetCells[i]) {
      tCount++;
      if (userDil[i]) tCovered++;
    }
    if (userCells[i]) {
      uCount++;
      if (targetDil[i]) uNear++;
    }
  }
  if (tCount === 0 || uCount === 0) return 0;

  const recall = tCovered / tCount;
  const precision = uNear / uCount;
  const score = 0.55 * recall + 0.45 * precision;
  return Math.max(0, Math.min(100, Math.round(score * 100)));
};

// ---------------------------------------------------------------------------
// Componente auxiliar: dibuja un conjunto de trazos en un canvas
// ---------------------------------------------------------------------------
const ShapeCanvas: React.FC<{
  strokes: Pt[][];
  color: string;
  lineWidth: number;
  className?: string;
}> = ({ strokes, color, lineWidth, className }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    strokes.forEach(pts => drawStrokePath(ctx, pts));
  }, [strokes, color, lineWidth]);

  return <canvas ref={ref} width={W} height={H} className={className} />;
};

// ---------------------------------------------------------------------------
// Textos de la interfaz
// ---------------------------------------------------------------------------
const STRINGS = {
  es: {
    memorizeTitle: 'Memoriza la figura',
    memorizeHint: 'Obsérvala bien: desaparecerá en unos segundos.',
    drawTitle: 'Dibújala de memoria',
    drawHint: 'Toca «Comprobar» cuando hayas terminado.',
    check: 'Comprobar',
    next: 'Siguiente',
    seeResults: 'Ver resultados',
    yourDrawing: 'Tu dibujo',
    original: 'Original',
    accuracy: 'Precisión',
    round: 'Ronda',
    pencil: 'Lápiz',
    eraser: 'Borrador',
    undo: 'Deshacer',
    clear: 'Limpiar',
    tip: 'Dibuja con el dedo o con el ratón',
    pausedTitle: 'Partida en pausa',
    pausedDesc: 'Has salido de la aplicación. Pulsa para continuar.',
  },
  en: {
    memorizeTitle: 'Memorise the shape',
    memorizeHint: 'Look closely: it will vanish in a few seconds.',
    drawTitle: 'Draw it from memory',
    drawHint: 'Tap "Check" when you are done.',
    check: 'Check',
    next: 'Next',
    seeResults: 'See results',
    yourDrawing: 'Your drawing',
    original: 'Original',
    accuracy: 'Accuracy',
    round: 'Round',
    pencil: 'Pencil',
    eraser: 'Eraser',
    undo: 'Undo',
    clear: 'Clear',
    tip: 'Draw with your finger or the mouse',
    pausedTitle: 'Game paused',
    pausedDesc: 'You left the app. Tap to continue.',
  },
  fr: {
    memorizeTitle: 'Mémorisez la forme',
    memorizeHint: 'Regardez bien : elle disparaîtra dans quelques secondes.',
    drawTitle: 'Dessinez-la de mémoire',
    drawHint: 'Touchez « Vérifier » quand vous avez fini.',
    check: 'Vérifier',
    next: 'Suivant',
    seeResults: 'Voir les résultats',
    yourDrawing: 'Votre dessin',
    original: 'Original',
    accuracy: 'Précision',
    round: 'Manche',
    pencil: 'Crayon',
    eraser: 'Gomme',
    undo: 'Annuler',
    clear: 'Effacer',
    tip: 'Dessinez avec le doigt ou la souris',
    pausedTitle: 'Partie en pause',
    pausedDesc: 'Vous avez quitté l’application. Touchez pour continuer.',
  },
} as const;

const PALETTE = ['#fbbf24', '#f8fafc', '#38bdf8', '#34d399'];

type Phase = 'MEMORIZE' | 'DRAW' | 'RESULT';

export const DibujaMemoriaGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  const t = translations[lang] || translations.es;
  const gameTrans = t.games['dibuja-memoria'];
  const L = STRINGS[lang] || STRINGS.es;
  const { setSafeTimeout, clearAllTimeouts, cancelPending } = useGameTimeouts();

  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'SUMMARY'>('SETUP');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [phase, setPhase] = useState<Phase>('MEMORIZE');
  const [figure, setFigure] = useState<Figure>(() => FIGURES.easy[0]);
  const [secondsLeft, setSecondsLeft] = useState(MEMO_SECONDS.easy);
  const [roundIndex, setRoundIndex] = useState(0);
  const [roundScore, setRoundScore] = useState<number | null>(null);
  const [roundScores, setRoundScores] = useState<number[]>([]);
  const [totalScore, setTotalScore] = useState(0);
  const [userImage, setUserImage] = useState('');

  // Herramientas de dibujo
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState(PALETTE[0]);
  const [canUndo, setCanUndo] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const currentRef = useRef<Stroke | null>(null);
  const drawingRef = useRef(false);
  const lastFigureIdRef = useRef<string | undefined>(undefined);

  // Pausa automática al salir de la app + pantalla siempre encendida
  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => {
      cancelPending();
      setGameState('PAUSED');
    },
  });

  const redraw = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    strokesRef.current.forEach(stroke => {
      if (stroke.points.length === 0) return;
      ctx.beginPath();
      ctx.strokeStyle = stroke.isEraser ? BG : stroke.color;
      ctx.fillStyle = stroke.isEraser ? BG : stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (stroke.points.length === 1) {
        ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.width / 2, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length - 1; i++) {
        const xc = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
        const yc = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
        ctx.quadraticCurveTo(stroke.points[i].x, stroke.points[i].y, xc, yc);
      }
      const last = stroke.points[stroke.points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    });
    ctx.restore();
  }, []);

  // Limpia el lienzo al empezar partida o cambiar de ronda
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    strokesRef.current = [];
    currentRef.current = null;
    drawingRef.current = false;
    setCanUndo(false);
    redraw();
  }, [gameState, roundIndex, redraw]);

  // Cuenta atrás de la fase de memorización
  useEffect(() => {
    if (gameState !== 'PLAYING' || phase !== 'MEMORIZE') return;
    const id = window.setInterval(() => {
      setSecondsLeft(s => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameState, phase]);

  const startRound = useCallback(() => {
    const fig = pickFigure(difficulty, lastFigureIdRef.current);
    lastFigureIdRef.current = fig.id;
    setFigure(fig);
    setPhase('MEMORIZE');
    setSecondsLeft(MEMO_SECONDS[difficulty]);
    setRoundScore(null);
    setUserImage('');
    setSafeTimeout(() => {
      sound.playFlip();
      setPhase('DRAW');
    }, MEMO_SECONDS[difficulty] * 1000);
  }, [difficulty, setSafeTimeout]);

  const startGame = () => {
    sound.playClick();
    clearAllTimeouts();
    setRoundScores([]);
    setTotalScore(0);
    setRoundIndex(0);
    setRoundScore(null);
    setUserImage('');
    setGameState('PLAYING');
    startRound();
  };

  const goNext = () => {
    sound.playClick();
    clearAllTimeouts();
    if (roundIndex + 1 >= TOTAL_ROUNDS) {
      finishGame();
      return;
    }
    setRoundIndex(i => i + 1);
    startRound();
  };

  const finishGame = () => {
    clearAllTimeouts();
    sound.playVictory();
    const avg = roundScores.length > 0 ? roundScores.reduce((a, b) => a + b, 0) / roundScores.length : 0;
    const stars = avg >= 85 ? 3 : avg >= 60 ? 2 : 1;
    storage.recordGameCompletion('dibuja-memoria', totalScore, stars);
    setGameState('SUMMARY');
    if (onGameCompleted) onGameCompleted(totalScore, stars);
  };

  const checkDrawing = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const score = compareDrawing(canvas, figure);
    setUserImage(canvas.toDataURL('image/png'));
    setRoundScore(score);
    setRoundScores(prev => [...prev, score]);
    setTotalScore(prev => prev + score * POINT_MULT[difficulty]);
    if (score >= 60) sound.playCorrect();
    else sound.playFlip();
    setPhase('RESULT');
  };

  // ---- Handlers de dibujo (coordenadas convertidas a espacio del lienzo) ----
  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Pt => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (W / rect.width),
      y: (e.clientY - rect.top) * (H / rect.height),
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'PLAYING' || phase !== 'DRAW') return;
    const c = canvasRef.current;
    if (!c) return;
    try {
      c.setPointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
    drawingRef.current = true;
    const stroke: Stroke = {
      points: [toCanvasPoint(e)],
      color,
      width: tool === 'eraser' ? 26 : 8,
      isEraser: tool === 'eraser',
    };
    strokesRef.current.push(stroke);
    currentRef.current = stroke;
    setCanUndo(true);
    redraw();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !currentRef.current) return;
    currentRef.current.points.push(toCanvasPoint(e));
    redraw();
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    currentRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
  };

  const undo = () => {
    if (strokesRef.current.length === 0) return;
    sound.playClick();
    strokesRef.current.pop();
    setCanUndo(strokesRef.current.length > 0);
    redraw();
  };

  const clearBoard = () => {
    sound.playClick();
    strokesRef.current = [];
    currentRef.current = null;
    setCanUndo(false);
    redraw();
  };

  const resume = () => {
    sound.playClick();
    setGameState('PLAYING');
    if (phase === 'MEMORIZE') {
      setSecondsLeft(MEMO_SECONDS[difficulty]);
      setSafeTimeout(() => {
        sound.playFlip();
        setPhase('DRAW');
      }, MEMO_SECONDS[difficulty] * 1000);
    }
  };

  const showOverlay = phase === 'MEMORIZE' || phase === 'RESULT';
  const scoreStars = roundScore === null ? 0 : roundScore >= 85 ? 3 : roundScore >= 60 ? 2 : 1;

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Cabecera */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4 shadow-lg">
        <button
          onClick={onBackToMenu}
          className="flex items-center gap-2 px-3 sm:px-4 py-2.5 bg-slate-700/70 hover:bg-slate-600 active:bg-slate-500 text-slate-200 text-base font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-5 h-5 text-amber-400" />
          <span className="hidden sm:inline">{t.common.backToMenu}</span>
        </button>

        <span className="order-last w-full sm:order-none sm:w-auto sm:flex-1 min-w-0 text-center text-lg sm:text-2xl font-bold tracking-tight text-amber-300 truncate px-1">
          {gameTrans.title}
        </span>

        <div className="hidden sm:block w-20" />
      </div>

      {/* Cuerpo */}
      <div className="flex flex-col min-h-[520px] p-4 sm:p-6 bg-slate-900/90 rounded-2xl border border-slate-800 shadow-2xl text-slate-100">
        {/* VISTA: CONFIGURACIÓN */}
        {gameState === 'SETUP' && (
          <div className="flex-1 flex flex-col justify-between py-2 space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-white">{gameTrans.title}</h2>
              <p className="text-slate-300 text-base sm:text-lg max-w-lg mx-auto">
                {longDescription || gameTrans.shortDescription}
              </p>
            </div>

            <div className="max-w-md mx-auto w-full bg-slate-800/80 p-5 rounded-2xl border border-slate-700 space-y-3">
              <label className="block text-base font-bold text-amber-300 text-center">{t.common.level}</label>
              <div className="space-y-2">
                {(['easy', 'medium', 'hard'] as DifficultyLevel[]).map(level => (
                  <button
                    key={level}
                    onClick={() => {
                      sound.playClick();
                      setDifficulty(level);
                    }}
                    className={`w-full p-4 rounded-xl text-left transition-colors flex items-center justify-between gap-3 cursor-pointer border ${
                      difficulty === level
                        ? 'bg-emerald-500 text-slate-950 font-bold border-emerald-400 shadow'
                        : 'bg-slate-700/60 text-slate-200 border-slate-600 hover:bg-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-base font-bold">{t.difficulty[level]}</div>
                      <div className="text-xs opacity-90">
                        {level === 'easy'
                          ? lang === 'fr'
                            ? 'Formes simples · 6 s'
                            : lang === 'en'
                              ? 'Simple shapes · 6 s'
                              : 'Figuras sencillas · 6 s'
                          : level === 'medium'
                            ? lang === 'fr'
                              ? 'Formes composées · 5 s'
                              : lang === 'en'
                                ? 'Compound shapes · 5 s'
                                : 'Figuras compuestas · 5 s'
                            : lang === 'fr'
                              ? 'Formes complexes · 4 s'
                              : lang === 'en'
                                ? 'Complex shapes · 4 s'
                                : 'Figuras complejas · 4 s'}
                      </div>
                    </div>
                    <span className="text-xs bg-slate-900/30 px-2 py-1 rounded shrink-0">
                      {level === 'easy' ? t.common.level1Desc : level === 'medium' ? t.common.level2Desc : t.common.level3Desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-center">
              <button
                onClick={startGame}
                className="inline-flex items-center gap-3 px-10 py-4 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold text-xl rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer"
              >
                <Play className="w-6 h-6 fill-current" />
                {t.common.startPlaying}
              </button>
            </div>
          </div>
        )}

        {/* VISTA: JUGANDO */}
        {gameState === 'PLAYING' && (
          <div className="flex-1 flex flex-col space-y-4">
            {/* Barra de estado */}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 bg-slate-800/80 px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-base">
              <div>
                {L.round} {roundIndex + 1} / {TOTAL_ROUNDS}
              </div>
              <div className="flex items-center gap-3 sm:gap-4 font-semibold">
                <span className="text-amber-300">{t.common.points}: {totalScore}</span>
                {roundScore !== null && (
                  <span className="text-emerald-400">
                    {L.accuracy}: {roundScore}%
                  </span>
                )}
              </div>
            </div>

            {/* Lienzo */}
            <div className="relative rounded-2xl overflow-hidden border-2 border-slate-700 bg-[#0b1220] shadow-inner mx-auto w-full max-w-[720px]">
              <canvas
                ref={canvasRef}
                width={W}
                height={H}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onPointerLeave={onPointerUp}
                style={{ aspectRatio: `${W} / ${H}` }}
                className={`block w-full touch-none ${phase === 'DRAW' ? 'cursor-crosshair' : 'cursor-default'}`}
              />
              {showOverlay && (
                <ShapeCanvas
                  strokes={figure.strokes.map(s => s.points)}
                  color="#fcd34d"
                  lineWidth={10}
                  className={`pointer-events-none absolute inset-0 w-full h-full ${
                    phase === 'RESULT' ? 'opacity-30' : ''
                  }`}
                />
              )}
            </div>

            {/* Aviso de estado (fuera del lienzo) */}
            <div className="flex flex-col items-center text-center gap-1">
              {phase === 'MEMORIZE' && (
                <>
                  <div className="flex items-center gap-2 text-amber-300 font-black text-lg sm:text-xl">
                    <Eye className="w-5 h-5" />
                    <span>{L.memorizeTitle}</span>
                  </div>
                  <p className="text-slate-400 text-sm max-w-md">{L.memorizeHint}</p>
                  <div className="mt-1 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-slate-200 font-bold">
                    <Timer className="w-4 h-4 text-amber-400" />
                    <span className="tabular-nums">{secondsLeft}s</span>
                  </div>
                </>
              )}

              {phase === 'DRAW' && (
                <>
                  <div className="text-emerald-300 font-black text-lg sm:text-xl">{L.drawTitle}</div>
                  <p className="text-slate-400 text-sm max-w-md">{L.drawHint}</p>
                </>
              )}
            </div>

            {/* Barra de herramientas (solo en fase de dibujo) */}
            {phase === 'DRAW' && (
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                <button
                  onClick={() => {
                    sound.playClick();
                    setTool('pen');
                  }}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    tool === 'pen' ? 'bg-amber-400 text-slate-950 shadow-md' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  <Pencil className="w-4 h-4" />
                  <span>{L.pencil}</span>
                </button>

                <button
                  onClick={() => {
                    sound.playClick();
                    setTool('eraser');
                  }}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    tool === 'eraser' ? 'bg-amber-400 text-slate-950 shadow-md' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  <Eraser className="w-4 h-4" />
                  <span>{L.eraser}</span>
                </button>

                {tool === 'pen' && (
                  <div className="flex items-center gap-2 bg-slate-800/80 p-1.5 rounded-xl border border-slate-700">
                    {PALETTE.map(c => (
                      <button
                        key={c}
                        onClick={() => {
                          sound.playClick();
                          setColor(c);
                        }}
                        aria-label={c}
                        style={{ backgroundColor: c }}
                        className={`w-7 h-7 rounded-lg transition-transform cursor-pointer border ${
                          color === c
                            ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-slate-900 border-white'
                            : 'border-transparent opacity-80 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                )}

                <button
                  onClick={undo}
                  disabled={!canUndo}
                  className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-sm font-semibold rounded-xl border border-slate-700 transition-colors cursor-pointer"
                >
                  <Undo2 className="w-4 h-4 text-amber-400" />
                  <span className="hidden sm:inline">{L.undo}</span>
                </button>

                <button
                  onClick={clearBoard}
                  className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-rose-300 text-sm font-semibold rounded-xl border border-slate-700 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 text-rose-400" />
                  <span className="hidden sm:inline">{L.clear}</span>
                </button>
              </div>
            )}

            {/* Panel de resultado de la ronda */}
            {phase === 'RESULT' && roundScore !== null && (
              <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div className="space-y-1">
                    <div className="text-xs uppercase font-bold tracking-wider text-slate-400">{L.original}</div>
                    <div className="rounded-xl border border-slate-700 bg-[#0b1220] overflow-hidden">
                      <ShapeCanvas strokes={figure.strokes.map(s => s.points)} color="#fcd34d" lineWidth={12} className="block w-full h-auto" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs uppercase font-bold tracking-wider text-slate-400">{L.yourDrawing}</div>
                    <div className="rounded-xl border border-slate-700 bg-[#0b1220] overflow-hidden">
                      {userImage ? (
                        <img src={userImage} alt={L.yourDrawing} className="block w-full h-auto" />
                      ) : (
                        <div className="aspect-[720/460]" />
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="text-slate-300">
                      <span className="text-sm">{L.accuracy}: </span>
                      <span className="text-2xl font-black text-emerald-400">{roundScore}%</span>
                    </div>
                    <div className="text-lg" aria-label={t.common.stars}>
                      {roundScore >= 85 ? '⭐⭐⭐' : roundScore >= 60 ? '⭐⭐' : '⭐'}
                    </div>
                  </div>

                  <button
                    onClick={goNext}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold text-base rounded-xl shadow-lg transition-transform active:scale-95 cursor-pointer"
                  >
                    <Check className="w-5 h-5" />
                    {roundIndex + 1 >= TOTAL_ROUNDS ? L.seeResults : L.next}
                  </button>
                </div>
              </div>
            )}

            {/* Botón comprobar (siempre disponible durante el dibujo) */}
            {phase === 'DRAW' && (
              <div className="flex justify-center pt-1">
                <button
                  onClick={checkDrawing}
                  className="inline-flex items-center gap-2 px-8 py-3.5 bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 text-slate-950 font-extrabold text-lg rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer"
                >
                  <Check className="w-5 h-5" />
                  {L.check}
                </button>
              </div>
            )}

            <p className="text-center text-xs text-slate-500">{L.tip}</p>
          </div>
        )}

        {/* VISTA: PAUSA */}
        {gameState === 'PAUSED' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 py-8">
            <div className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300">
              <Play className="w-10 h-10 fill-current" />
            </div>
            <div className="space-y-1">
              <h2 className="text-3xl font-extrabold text-white">{L.pausedTitle}</h2>
              <p className="text-slate-300 text-base">{L.pausedDesc}</p>
            </div>
            <button
              onClick={resume}
              className="px-10 py-4 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold text-xl rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer"
            >
              {t.common.startPlaying}
            </button>
          </div>
        )}

        {/* VISTA: RESUMEN */}
        {gameState === 'SUMMARY' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 py-8">
            <div className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300">
              <Award className="w-12 h-12" />
            </div>

            <div className="space-y-1">
              <h2 className="text-3xl font-extrabold text-white">{t.common.completedTitle}</h2>
              <p className="text-slate-300 text-base">{t.common.completedDesc}</p>
            </div>

            <div className="grid grid-cols-2 gap-4 w-full max-w-xs bg-slate-800/80 p-5 rounded-2xl border border-slate-700">
              <div>
                <div className="text-slate-400 text-xs">{t.common.points}</div>
                <div className="text-2xl font-bold text-emerald-400">{totalScore}</div>
              </div>
              <div>
                <div className="text-slate-400 text-xs">{t.common.stars}</div>
                <div className="text-xl font-bold text-amber-400">
                  {(() => {
                    const avg = roundScores.length > 0 ? roundScores.reduce((a, b) => a + b, 0) / roundScores.length : 0;
                    return avg >= 85 ? '⭐⭐⭐' : avg >= 60 ? '⭐⭐' : '⭐';
                  })()}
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
        )}
      </div>
    </div>
  );
};
