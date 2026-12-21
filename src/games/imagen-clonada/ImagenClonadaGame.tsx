import React, { useRef, useState } from 'react';
import { ArrowLeft, Award, Check, Eye, RotateCcw, X, Play } from 'lucide-react';
import { BaseGameProps, DifficultyLevel, Language } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { translations } from '../../i18n/translations';
import { useGameTimeouts } from '../../hooks/useGameTimeouts';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

/**
 * ---------------------------------------------------------------------------
 * LA IMAGEN CLONADA · percepción visual y comparación de imágenes
 * ---------------------------------------------------------------------------
 * Arriba se muestra un collage aleatorio de figuras geométricas (contorno de
 * color, sin relleno). Abajo aparecen tres collages casi idénticos y el usuario
 * debe tocar el que es EXACTAMENTE igual al de arriba.
 *
 * Nº de figuras por collage (dificultad creciente):
 *   Fácil    -> 2 o 3 figuras
 *   Medio    -> 4 a 6 figuras
 *   Avanzado -> 7 u 8 figuras
 * ---------------------------------------------------------------------------
 */

type ShapeKind = 'square' | 'rectangle' | 'circle' | 'ellipse' | 'triangle' | 'diamond' | 'star' | 'cross';

interface Figure {
  key: string;
  kind: ShapeKind;
  color: string;
  x: number;
  y: number;
  size: number;
  rotation: number;
}

interface OptionCollage {
  id: number;
  figures: Figure[];
  isClone: boolean;
}

const STROKE_COLORS = [
  '#FACC15', // amarillo
  '#EF4444', // rojo
  '#22C55E', // verde
  '#3B82F6', // azul
  '#F97316', // naranja
  '#A855F7', // violeta
  '#06B6D4', // cian
  '#EC4899', // rosa
  '#84CC16', // lima
  '#F1F5F9', // blanco
];

const SHAPE_POOL: ShapeKind[] = ['triangle', 'diamond', 'star', 'rectangle', 'ellipse', 'cross', 'circle', 'square'];

const ALTERNATE_KIND: Record<ShapeKind, ShapeKind> = {
  square: 'rectangle',
  rectangle: 'square',
  circle: 'ellipse',
  ellipse: 'circle',
  triangle: 'diamond',
  diamond: 'triangle',
  star: 'diamond',
  cross: 'star',
};

/**
 * Anclas de colocación por número de figuras (coordenadas 0-100 del viewBox).
 * Mantienen las figuras separadas para que el collage sea legible.
 */
const ANCHORS: Record<number, [number, number][]> = {
  2: [[30, 30], [70, 70]],
  3: [[26, 28], [74, 26], [50, 74]],
  4: [[27, 27], [73, 27], [27, 73], [73, 73]],
  5: [[24, 24], [76, 24], [50, 50], [24, 76], [76, 76]],
  6: [[24, 22], [76, 22], [24, 50], [76, 50], [24, 78], [76, 78]],
  7: [[22, 22], [50, 22], [78, 22], [22, 50], [78, 50], [35, 78], [65, 78]],
  8: [[20, 22], [40, 22], [60, 22], [80, 22], [20, 78], [40, 78], [60, 78], [80, 78]],
};

const FIGURE_COUNT: Record<DifficultyLevel, [number, number]> = {
  easy: [2, 3],
  medium: [4, 6],
  hard: [7, 8],
};

const TOTAL_ROUNDS = 8;

const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function pick<T>(arr: T[]): T {
  return arr[randInt(0, arr.length - 1)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function figureSpan(count: number): [number, number] {
  if (count <= 3) return [18, 22];
  if (count <= 6) return [13, 16];
  return [10, 12];
}

function generateFigures(count: number): Figure[] {
  const anchors = ANCHORS[count] || ANCHORS[8].slice(0, count);
  const colors = shuffle(STROKE_COLORS).slice(0, count);
  // Siempre incluimos al menos un cuadrado y un círculo (referencia clásica del collage)
  const extra = Array.from({ length: Math.max(0, count - 2) }, () => pick(SHAPE_POOL));
  const kinds = shuffle<ShapeKind>(['square', 'circle', ...extra]);
  const [minSize, maxSize] = figureSpan(count);

  return anchors.map(([anchorX, anchorY], index) => ({
    key: `fig-${index}`,
    kind: kinds[index],
    color: colors[index],
    x: clamp(anchorX + randInt(-4, 4), 14, 86),
    y: clamp(anchorY + randInt(-4, 4), 14, 86),
    size: randInt(minSize, maxSize),
    rotation: randInt(0, 359),
  }));
}

function signature(figures: Figure[]): string {
  return figures
    .map(f => `${f.key}|${f.kind}|${f.color}|${Math.round(f.x)}|${Math.round(f.y)}|${Math.round(f.size)}|${Math.round(f.rotation)}`)
    .join(';');
}

/**
 * Crea un collage "parecido" al original: clona todas las figuras y modifica
 * un único atributo de una única figura (color, forma, tamaño, giro o posición).
 * Así el usuario debe comparar con atención para encontrar el clon exacto.
 */
function makeDistractor(base: Figure[], allowStrong: boolean): Figure[] {
  const clone = base.map(f => ({ ...f }));
  const types = allowStrong
    ? ['color', 'kind', 'size', 'swap', 'rotation']
    : ['color', 'kind', 'size', 'swap'];

  for (const type of shuffle(types)) {
    if (type === 'color') {
      const used = new Set(clone.map(f => f.color));
      const free = STROKE_COLORS.filter(c => !used.has(c));
      if (free.length === 0) continue;
      clone[randInt(0, clone.length - 1)].color = pick(free);
      return clone;
    }

    if (type === 'kind') {
      const target = clone[randInt(0, clone.length - 1)];
      target.kind = ALTERNATE_KIND[target.kind];
      return clone;
    }

    if (type === 'size') {
      const target = clone[randInt(0, clone.length - 1)];
      const delta = (Math.random() < 0.5 ? -1 : 1) * (allowStrong ? 3 : 2);
      target.size = Math.max(8, target.size + delta);
      return clone;
    }

    if (type === 'swap' && clone.length >= 2) {
      const i = randInt(0, clone.length - 1);
      let j = randInt(0, clone.length - 1);
      while (j === i) j = randInt(0, clone.length - 1);
      const tmpX = clone[i].x;
      const tmpY = clone[i].y;
      clone[i].x = clone[j].x;
      clone[i].y = clone[j].y;
      clone[j].x = tmpX;
      clone[j].y = tmpY;
      return clone;
    }

    if (type === 'rotation') {
      const rotatable = clone
        .map((f, index) => (f.kind === 'circle' || f.kind === 'ellipse' ? -1 : index))
        .filter(index => index >= 0);
      if (rotatable.length === 0) continue;
      const target = clone[pick(rotatable)];
      target.rotation = (target.rotation + randInt(30, 60)) % 360;
      return clone;
    }
  }

  // Reserva: cambio de color forzado para garantizar una imagen distinta
  const used = new Set(clone.map(f => f.color));
  const free = STROKE_COLORS.filter(c => !used.has(c));
  clone[0].color = free[0] || '#F1F5F9';
  return clone;
}

function buildRound(difficulty: DifficultyLevel): { base: Figure[]; options: OptionCollage[] } {
  const [minCount, maxCount] = FIGURE_COUNT[difficulty];
  const base = generateFigures(randInt(minCount, maxCount));

  const seen = new Set([signature(base)]);
  const distractors: Figure[][] = [];
  let guard = 0;

  while (distractors.length < 2 && guard < 60) {
    guard++;
    const candidate = makeDistractor(base, difficulty === 'hard');
    const sig = signature(candidate);
    if (seen.has(sig)) continue;
    seen.add(sig);
    distractors.push(candidate);
  }

  if (distractors.length < 2) {
    const fallback = makeDistractor(base, false);
    fallback[0].rotation = (fallback[0].rotation + 45) % 360;
    distractors.push(fallback);
  }

  const options: OptionCollage[] = shuffle([
    { figures: base, isClone: true },
    { figures: distractors[0], isClone: false },
    { figures: distractors[1], isClone: false },
  ]).map((option, index) => ({ id: index, ...option }));

  return { base, options };
}

function starPoints(size: number): string {
  const outer = size / 2;
  const inner = outer * 0.45;
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    points.push(`${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`);
  }
  return points.join(' ');
}

const FigureNode: React.FC<{ figure: Figure }> = ({ figure }) => {
  const s = figure.size;
  const stroke = {
    fill: 'none',
    stroke: figure.color,
    strokeWidth: Math.max(1.8, s * 0.16),
    strokeLinejoin: 'round' as const,
    strokeLinecap: 'round' as const,
  };

  switch (figure.kind) {
    case 'circle':
      return <circle r={s / 2} {...stroke} />;
    case 'ellipse':
      return <ellipse rx={s * 0.68} ry={s * 0.44} {...stroke} />;
    case 'rectangle':
      return <rect x={-s * 0.68} y={-s * 0.38} width={s * 1.36} height={s * 0.76} rx={s * 0.08} {...stroke} />;
    case 'triangle':
      return <polygon points={`0,${-s / 2} ${s / 2},${s / 2} ${-s / 2},${s / 2}`} {...stroke} />;
    case 'diamond':
      return <polygon points={`0,${-s / 2} ${s / 2},0 0,${s / 2} ${-s / 2},0`} {...stroke} />;
    case 'star':
      return <polygon points={starPoints(s)} {...stroke} />;
    case 'cross':
      return (
        <path
          d={`M ${-s * 0.5} 0 H ${s * 0.5} M 0 ${-s * 0.5} V ${s * 0.5}`}
          {...stroke}
        />
      );
    case 'square':
    default:
      return <rect x={-s / 2} y={-s / 2} width={s} height={s} rx={s * 0.08} {...stroke} />;
  }
};

const Collage: React.FC<{ figures: Figure[]; className?: string }> = ({ figures, className }) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
    {figures.map(figure => (
      <g key={figure.key} transform={`translate(${figure.x} ${figure.y}) rotate(${figure.rotation})`}>
        <FigureNode figure={figure} />
      </g>
    ))}
  </svg>
);

interface GameTexts {
  intro: string;
  targetLabel: string;
  question: string;
  correct: string;
  wrong: string;
  easyDesc: string;
  mediumDesc: string;
  hardDesc: string;
  chosen: string;
}

const TEXTS: Record<Language, GameTexts> = {
  es: {
    intro: 'Arriba verás un collage de figuras geométricas. Abajo aparecen tres imágenes casi idénticas: toca la que sea exactamente igual.',
    targetLabel: 'Imagen original',
    question: '¿Cuál de las tres imágenes es exactamente igual?',
    correct: '¡Correcto! Es la imagen clonada.',
    wrong: 'No era esa. La correcta está marcada en verde.',
    easyDesc: '2 o 3 figuras por imagen',
    mediumDesc: '4 a 6 figuras por imagen',
    hardDesc: '7 u 8 figuras por imagen',
    chosen: 'Imagen elegida',
  },
  en: {
    intro: 'Above you will see a collage of geometric shapes. Below are three nearly identical images: tap the one that is exactly the same.',
    targetLabel: 'Original image',
    question: 'Which of the three images is exactly the same?',
    correct: 'Correct! That is the cloned image.',
    wrong: 'Not that one. The right answer is marked in green.',
    easyDesc: '2 or 3 shapes per image',
    mediumDesc: '4 to 6 shapes per image',
    hardDesc: '7 or 8 shapes per image',
    chosen: 'Chosen image',
  },
  fr: {
    intro: 'En haut, vous voyez un collage de figures géométriques. En bas, trois images presque identiques : touchez celle qui est exactement la même.',
    targetLabel: 'Image originale',
    question: 'Laquelle des trois images est exactement la même ?',
    correct: 'Correct ! C\'est l\'image clonée.',
    wrong: 'Ce n\'était pas celle-là. La bonne est marquée en vert.',
    easyDesc: '2 ou 3 figures par image',
    mediumDesc: '4 à 6 figures par image',
    hardDesc: '7 ou 8 figures par image',
    chosen: 'Image choisie',
  },
};

export const ImagenClonadaGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  longDescription,
  onBackToMenu,
  onGameCompleted,
}) => {
  const t = translations[lang] || translations.es;
  const L = TEXTS[lang] || TEXTS.es;
  const { setSafeTimeout, clearAllTimeouts, cancelPending } = useGameTimeouts();

  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'SUMMARY'>('SETUP');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [round, setRound] = useState(1);
  const [hits, setHits] = useState(0);
  const [score, setScore] = useState(0);
  const [target, setTarget] = useState<Figure[]>([]);
  const [options, setOptions] = useState<OptionCollage[]>([]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [wasCorrect, setWasCorrect] = useState<boolean | null>(null);

  // Refs espejo para que el cierre de partida no lea valores obsoletos del estado
  const hitsRef = useRef(0);
  const scoreRef = useRef(0);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => {
      speech.stop();
      cancelPending();
      setGameState('PAUSED');
    },
  });

  const spawnRound = (roundNumber: number) => {
    if (roundNumber > TOTAL_ROUNDS) {
      finishGame();
      return;
    }

    const { base, options: builtOptions } = buildRound(difficulty);
    setTarget(base);
    setOptions(builtOptions);
    setSelectedOption(null);
    setWasCorrect(null);
    speech.speak(L.question);
  };

  const handleSelect = (option: OptionCollage) => {
    if (selectedOption !== null) return;

    setSelectedOption(option.id);
    setWasCorrect(option.isClone);

    if (option.isClone) {
      sound.playCorrect();
      hitsRef.current += 1;
      scoreRef.current += difficulty === 'easy' ? 100 : difficulty === 'medium' ? 150 : 200;
      setHits(hitsRef.current);
      setScore(scoreRef.current);
    } else {
      sound.playError();
    }

    setSafeTimeout(() => {
      const next = round + 1;
      setRound(next);
      spawnRound(next);
    }, 1600);
  };

  const startGame = () => {
    sound.playClick();
    clearAllTimeouts();
    hitsRef.current = 0;
    scoreRef.current = 0;
    setHits(0);
    setScore(0);
    setRound(1);
    setSelectedOption(null);
    setWasCorrect(null);
    setGameState('PLAYING');
    const { base, options: builtOptions } = buildRound(difficulty);
    setTarget(base);
    setOptions(builtOptions);
    speech.speak(L.question);
  };

  const finishGame = () => {
    clearAllTimeouts();
    sound.playVictory();
    setGameState('SUMMARY');
    const stars = hitsRef.current >= 7 ? 3 : hitsRef.current >= 5 ? 2 : 1;
    storage.recordGameCompletion('imagen-clonada', scoreRef.current, stars);
    if (onGameCompleted) {
      onGameCompleted(scoreRef.current, stars);
    }
  };

  const difficultySummary = (level: DifficultyLevel) =>
    level === 'easy' ? L.easyDesc : level === 'medium' ? L.mediumDesc : L.hardDesc;

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Cabecera */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4 shadow-lg">
        <button
          onClick={onBackToMenu}
          className="flex items-center gap-2 px-3 sm:px-4 py-2.5 bg-slate-700/70 hover:bg-slate-600 active:bg-slate-500 text-slate-200 text-base font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-5 h-5 text-amber-400" />
          <span className="hidden sm:inline">{t.common.backToMenu}</span>
        </button>

        <span className="order-last w-full sm:order-none sm:w-auto sm:flex-1 min-w-0 text-center text-lg sm:text-2xl font-bold tracking-tight text-amber-300 truncate px-1">
          {t.games['imagen-clonada'].title}
        </span>

        <div className="hidden sm:block w-20" />
      </div>

      {/* Body card */}
      <div className="flex flex-col min-h-[520px] p-4 sm:p-6 bg-slate-900/90 rounded-2xl border border-slate-800 shadow-2xl text-slate-100">

      {/* VISTA: CONFIGURACIÓN */}
      {gameState === 'SETUP' && (
        <div className="flex-1 flex flex-col justify-between py-2 space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              {t.games['imagen-clonada'].title}
            </h2>
            <p className="text-slate-300 text-base sm:text-lg max-w-2xl mx-auto">
              {t.games['imagen-clonada'].shortDescription}
            </p>
          </div>

          <div className="max-w-md mx-auto w-full bg-slate-800/80 p-5 rounded-2xl border border-slate-700 space-y-3">
            <label className="block text-base font-bold text-amber-300 text-center">
              {t.common.level}
            </label>
            <div className="space-y-2">
              {(['easy', 'medium', 'hard'] as DifficultyLevel[]).map((level, index) => (
                <button
                  key={level}
                  onClick={() => setDifficulty(level)}
                  className={`w-full p-4 rounded-xl text-left transition-colors flex items-center justify-between cursor-pointer border ${
                    difficulty === level
                      ? 'bg-emerald-500 text-slate-950 font-bold border-emerald-400 shadow'
                      : 'bg-slate-700/60 text-slate-200 border-slate-600 hover:bg-slate-700'
                  }`}
                >
                  <div>
                    <div className="text-base font-bold">{t.difficulty[level]}</div>
                    <div className="text-xs opacity-90">{difficultySummary(level)}</div>
                  </div>
                  <span className="text-xs bg-slate-900/30 px-2 py-1 rounded">
                    {index === 0 ? t.common.level1Desc : index === 1 ? t.common.level2Desc : t.common.level3Desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-slate-400 text-sm max-w-2xl mx-auto">{longDescription || L.intro}</p>

          <div className="pt-2 flex justify-center">
            <button
              onClick={startGame}
              className="px-10 py-4 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold text-xl rounded-2xl shadow-xl transition-transform active:scale-95 cursor-pointer"
            >
              {t.common.startPlaying}
            </button>
          </div>
        </div>
      )}

      {/* VISTA: JUGANDO */}
      {gameState === 'PLAYING' && (
        <div className="flex-1 flex flex-col space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 bg-slate-800/80 px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-base">
            <div>
              {t.common.round} {round} / {TOTAL_ROUNDS}
            </div>
            <div className="flex items-center gap-3 sm:gap-4 font-semibold">
              <span className="text-emerald-400">{t.common.hits}: {hits}</span>
              <span className="text-amber-300">{t.common.points}: {score}</span>
            </div>
          </div>

          {/* Imagen original */}
          <div className="rounded-3xl border-2 border-amber-400/60 bg-slate-950/70 p-3 sm:p-4">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm uppercase tracking-wider mb-2">
              <Eye className="w-4 h-4" />
              <span>{L.targetLabel}</span>
            </div>
            <div className="w-full max-w-xs sm:max-w-sm mx-auto aspect-square">
              <Collage figures={target} className="w-full h-full" />
            </div>
          </div>

          <p className="text-center text-slate-200 text-base sm:text-lg font-semibold">{L.question}</p>

          {/* Opciones */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {options.map((option, index) => {
              const isSelected = selectedOption === option.id;
              const revealClone = selectedOption !== null && option.isClone;

              return (
                <button
                  key={option.id}
                  onClick={() => handleSelect(option)}
                  disabled={selectedOption !== null}
                  aria-label={`${L.chosen} ${index + 1}`}
                  className={`relative aspect-square rounded-2xl border-4 bg-slate-950/70 p-2 transition-all cursor-pointer active:scale-95 disabled:cursor-default ${
                    revealClone
                      ? 'border-emerald-400 ring-4 ring-emerald-400/40'
                      : isSelected
                        ? 'border-red-500 ring-4 ring-red-500/30'
                        : 'border-slate-700 hover:border-amber-400'
                  } ${isSelected && !option.isClone ? 'opacity-90' : ''}`}
                >
                  <span className="absolute -top-3 left-2 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-600 text-xs font-bold text-slate-200">
                    {index + 1}
                  </span>
                  <Collage figures={option.figures} className="w-full h-full" />
                  {revealClone && (
                    <span className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center">
                      <Check className="w-4 h-4" />
                    </span>
                  )}
                  {isSelected && !option.isClone && (
                    <span className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-red-500 text-white flex items-center justify-center">
                      <X className="w-4 h-4" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="min-h-[32px] text-center font-bold text-base">
            {wasCorrect === true && <span className="text-emerald-400">{L.correct}</span>}
            {wasCorrect === false && <span className="text-red-400">{L.wrong}</span>}
          </div>
        </div>
      )}

      {/* VISTA: PAUSA */}
      {gameState === 'PAUSED' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 py-8">
          <div className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300">
            <Play className="w-10 h-10 fill-current" />
          </div>

          <div className="space-y-1">
            <h2 className="text-3xl font-extrabold text-white">Partida en pausa</h2>
            <p className="text-slate-300 text-base">Has salido de la aplicación. Pulsa para continuar en la ronda {round}.</p>
          </div>

          <button
            onClick={() => {
              sound.playClick();
              setGameState('PLAYING');
            }}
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
              <div className="text-slate-400 text-xs">{t.common.hits}</div>
              <div className="text-2xl font-bold text-emerald-400">{hits} / {TOTAL_ROUNDS}</div>
            </div>
            <div>
              <div className="text-slate-400 text-xs">{t.common.points}</div>
              <div className="text-2xl font-bold text-amber-400">{score}</div>
            </div>
          </div>

          <div className="text-2xl">{hits >= 7 ? '⭐⭐⭐' : hits >= 5 ? '⭐⭐' : '⭐'}</div>

          <div className="flex flex-col sm:flex-row gap-4 pt-2">
            <button
              onClick={startGame}
              className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-lg rounded-xl shadow cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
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
