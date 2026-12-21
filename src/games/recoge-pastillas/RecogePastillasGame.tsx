import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Play,
  RotateCcw,
  Trophy,
  ArrowLeft,
  Pause,
  HelpCircle,
  ShieldCheck,
  Volume2,
  Gamepad2,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Heart,
  Bird,
  Stethoscope,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

type Level = 1 | 2 | 3;

interface Dir {
  x: number;
  y: number;
}

interface Actor {
  col: number;
  row: number;
  dir: Dir;
  nextDir: Dir;
  progress: number; // 0..1 dentro de la casilla actual hacia la siguiente
}

interface Crow extends Actor {
  id: number;
  hopPhase: number;
  chaseProb: number;
  color: string; // color del cuerpo (cada pajarrako tiene el suyo)
  light: string; // tono claro para la barriga
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  life: number;
}

interface LevelConfig {
  cols: number;
  rows: number;
  playerSpeed: number; // casillas por segundo
  crowSpeed: number;
  crowCount: number;
  crowChase: number; // probabilidad de perseguir en cada cruce
  paperMin: number; // espera mínima hasta la "cita con el médico"
  paperMax: number; // espera máxima
  paperLife: number; // segundos que la cita permanece en el laberinto
  crowHide: number; // segundos que los pajarrakos se marchan al conseguirla
}

// ---------------------------------------------------------------------------
// Espacio virtual en cuadrícula. Cada nivel usa un laberinto de distinto
// tamaño (mayor en el modo difícil). El lienzo escala de forma responsiva.
// Personaje y enemigos son diseños originales dibujados en código.
// ---------------------------------------------------------------------------
const CELL = 36;
const START_LIVES = 3;
const PILL_POINTS = 10;
const BONUS_POINTS = 150;
const SCREEN_BONUS = 200;
const CATCH_DIST = CELL * 0.62;

const ALL_DIRS: Dir[] = [
  { x: 0, y: -1 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 1, y: 0 },
];

const LEVEL_CONFIGS: Record<Level, LevelConfig> = {
  1: { cols: 15, rows: 11, playerSpeed: 4.2, crowSpeed: 3.0, crowCount: 1, crowChase: 0.45, paperMin: 8, paperMax: 14, paperLife: 15, crowHide: 10 },
  2: { cols: 19, rows: 13, playerSpeed: 4.7, crowSpeed: 3.8, crowCount: 2, crowChase: 0.6, paperMin: 11, paperMax: 17, paperLife: 13, crowHide: 9 },
  3: { cols: 23, rows: 15, playerSpeed: 5.2, crowSpeed: 4.5, crowCount: 4, crowChase: 0.75, paperMin: 13, paperMax: 20, paperLife: 12, crowHide: 8 },
};

// Cada pajarrako tiene su propio color: nada de pájaros todos negros.
const PAJARRAKO_COLORS: { color: string; light: string }[] = [
  { color: '#ef4444', light: '#fca5a5' }, // rojo
  { color: '#3b82f6', light: '#93c5fd' }, // azul
  { color: '#a855f7', light: '#d8b4fe' }, // morado
  { color: '#22c55e', light: '#86efac' }, // verde
  { color: '#f472b6', light: '#fbcfe8' }, // rosa
  { color: '#14b8a6', light: '#5eead4' }, // turquesa
];

// Dos pantallas por fase. La segunda es una variante del mismo laberinto con
// más pasos abiertos (nunca se rompe la conectividad: solo se quitan muros).
const SCREENS_PER_LEVEL: number[] = [0, 1];

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
const isWall = (wall: boolean[][], col: number, row: number): boolean => {
  if (row < 0 || row >= wall.length) return true;
  const line = wall[row];
  if (col < 0 || col >= line.length) return true;
  return line[col];
};

// Genera un laberinto tipo "celosía" garantizando que todas las casillas
// abiertas están conectadas. `variant` 1 abre algunos huecos adicionales.
const buildMaze = (cols: number, rows: number, variant: number): boolean[][] => {
  const wall: boolean[][] = [];
  for (let r = 0; r < rows; r++) {
    const line: boolean[] = [];
    for (let c = 0; c < cols; c++) {
      const border = r === 0 || c === 0 || r === rows - 1 || c === cols - 1;
      let blocked = false;
      if (border) {
        blocked = true;
      } else if (r % 2 === 0 && c % 2 === 0) {
        const perforated = variant === 1 && (r / 2 + c / 2) % 2 === 0;
        blocked = !perforated;
      }
      line.push(blocked);
    }
    wall.push(line);
  }
  return wall;
};

const actorPos = (a: Actor) => ({
  x: (a.col + a.dir.x * a.progress) * CELL + CELL / 2,
  y: (a.row + a.dir.y * a.progress) * CELL + CELL / 2,
});

const spawnParticles = (
  arr: Particle[],
  x: number,
  y: number,
  color: string,
  count = 12
) => {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 140;
    arr.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color,
      size: 2 + Math.random() * 4,
      alpha: 1,
      life: 0.3 + Math.random() * 0.45,
    });
  }
};

// Avanza un actor por la cuadrícula casilla a casilla, con interpolación suave.
const advanceActor = (
  a: Actor,
  dt: number,
  speedCells: number,
  wall: boolean[][],
  chooseDir: (a: Actor) => Dir,
  onArrive: (a: Actor) => void
) => {
  // Giro instantáneo de 180º si se pide la dirección contraria.
  const nd = a.nextDir;
  if (
    a.progress > 1e-6 &&
    (a.dir.x !== 0 || a.dir.y !== 0) &&
    nd.x === -a.dir.x &&
    nd.y === -a.dir.y &&
    !isWall(wall, a.col + a.dir.x, a.row + a.dir.y)
  ) {
    a.col += a.dir.x;
    a.row += a.dir.y;
    a.progress = 1 - a.progress;
    a.dir = nd;
  }

  let move = speedCells * dt;
  let guard = 0;
  while (move > 1e-6 && guard < 16) {
    guard += 1;
    if (a.progress <= 1e-9) {
      const d = chooseDir(a);
      if (d.x === 0 && d.y === 0) break;
      a.dir = d;
    }
    const step = Math.min(move, 1 - a.progress);
    a.progress += step;
    move -= step;
    if (a.progress >= 1 - 1e-9) {
      a.progress = 0;
      a.col += a.dir.x;
      a.row += a.dir.y;
      onArrive(a);
    }
  }
};

export const RecogePastillasGame: React.FC<BaseGameProps> = ({ onBackToMenu, onGameCompleted, longDescription }) => {
  const [level, setLevel] = useState<Level>(1);
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'playing',
    keepAwake: gameState === 'playing',
    onHidden: () => setGameState('paused'),
  });
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(START_LIVES);
  const [screenIndex, setScreenIndex] = useState(0);
  const [pillsLeft, setPillsLeft] = useState(0);
  const [stars, setStars] = useState(0);
  const [won, setWon] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [crowHideLeft, setCrowHideLeft] = useState(0); // segundos restantes con los pajarrakos fuera

  const cfg = LEVEL_CONFIGS[level];
  const cols = cfg.cols;
  const rows = cfg.rows;
  const totalScreens = SCREENS_PER_LEVEL.length;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);

  const wallRef = useRef<boolean[][]>([]);
  const pillsRef = useRef<Set<string>>(new Set());
  const bonusRef = useRef<Set<string>>(new Set());
  const pillsLeftRef = useRef(0);
  const playerRef = useRef<Actor>({
    col: 0,
    row: 0,
    dir: { x: 0, y: 0 },
    nextDir: { x: 0, y: 0 },
    progress: 0,
  });
  const crowsRef = useRef<Crow[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const playerStartRef = useRef({ col: 0, row: 0 });
  const crowStartsRef = useRef<{ col: number; row: number }[]>([]);

  const scoreRef = useRef(0);
  const livesRef = useRef(START_LIVES);
  const screenIndexRef = useRef(0);
  const endedRef = useRef(false);
  const readyTimerRef = useRef(0); // pausa antes de empezar o tras perder una vida
  const clearTimerRef = useRef(0); // pausa entre pantallas
  const flashRef = useRef({ text: '', timer: 0, color: '#ffffff' });
  const pillToneRef = useRef(0);
  const lastPillSoundRef = useRef(0);
  const paperRef = useRef<{ col: number; row: number } | null>(null); // "cita con el médico"
  const paperTimerRef = useRef(0); // cuenta atrás hasta que aparezca la cita
  const paperLifeRef = useRef(0); // tiempo que la cita permanece visible
  const crowHideRef = useRef(0); // segundos con los pajarrakos fuera
  const crowHideSecsRef = useRef(0); // último valor entero notificado al HUD
  const timeRef = useRef(0); // tiempo acumulado para animaciones

  // -------------------------------------------------------------------------
  // Construcción del laberinto y de las pastillas
  // -------------------------------------------------------------------------
  const layoutMaze = useCallback(
    (idx: number) => {
      const variant = SCREENS_PER_LEVEL[idx] ?? 0;
      const wall = buildMaze(cols, rows, variant);

      const mid = Math.floor((cols - 1) / 2);
      const pStart = { col: mid, row: rows - 2 };

      const crowStarts: { col: number; row: number }[] = [];
      if (cfg.crowCount === 1) {
        crowStarts.push({ col: mid, row: 1 });
      } else if (cfg.crowCount === 2) {
        crowStarts.push({ col: mid - 4, row: 1 }, { col: mid + 4, row: 1 });
      } else {
        crowStarts.push(
          { col: mid - 6, row: 1 },
          { col: mid - 2, row: 1 },
          { col: mid + 2, row: 1 },
          { col: mid + 6, row: 1 }
        );
      }

      const isStart = (c: number, r: number) =>
        (c === pStart.col && r === pStart.row) ||
        crowStarts.some(s => s.col === c && s.row === r);

      const pills = new Set<string>();
      for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < cols - 1; c++) {
          if (wall[r][c]) continue;
          if (isStart(c, r)) continue;
          pills.add(`${c},${r}`);
        }
      }

      const bonus = new Set<string>();
      const bonusCells = [
        { col: 1, row: 1 },
        { col: cols - 2, row: 1 },
        { col: 1, row: rows - 2 },
        { col: cols - 2, row: rows - 2 },
      ];
      bonusCells.forEach(b => {
        if (!wall[b.row][b.col] && pills.has(`${b.col},${b.row}`)) {
          bonus.add(`${b.col},${b.row}`);
        }
      });

      wallRef.current = wall;
      pillsRef.current = pills;
      bonusRef.current = bonus;
      pillsLeftRef.current = pills.size;
      setPillsLeft(pills.size);
      playerStartRef.current = pStart;
      crowStartsRef.current = crowStarts;
    },
    [cfg, cols, rows]
  );

  // Devuelve a los pajarrakos a sus casillas de salida (al empezar o al volver
  // tras una "cita con el médico").
  const resetCrows = useCallback(() => {
    crowsRef.current = crowStartsRef.current.map((s, i) => ({
      id: i,
      col: s.col,
      row: s.row,
      dir: { x: 0, y: 0 },
      nextDir: { x: 0, y: 0 },
      progress: 0,
      hopPhase: Math.random() * Math.PI * 2,
      chaseProb: cfg.crowChase,
      color: PAJARRAKO_COLORS[i % PAJARRAKO_COLORS.length].color,
      light: PAJARRAKO_COLORS[i % PAJARRAKO_COLORS.length].light,
    }));
  }, [cfg]);

  const resetPositions = useCallback(() => {
    const p = playerRef.current;
    p.col = playerStartRef.current.col;
    p.row = playerStartRef.current.row;
    p.dir = { x: 0, y: 0 };
    p.nextDir = { x: 0, y: 0 };
    p.progress = 0;

    resetCrows();

    // Reinicia la "cita con el médico" con una espera aleatoria según la fase.
    paperRef.current = null;
    paperLifeRef.current = 0;
    crowHideRef.current = 0;
    crowHideSecsRef.current = 0;
    setCrowHideLeft(0);
    paperTimerRef.current = cfg.paperMin + Math.random() * (cfg.paperMax - cfg.paperMin);

    particlesRef.current = [];
  }, [cfg, resetCrows]);

  // Elige una casilla libre del laberinto (lejos del abuelo y de los pajarrakos).
  const pickPaperCell = useCallback((): { col: number; row: number } | null => {
    const wall = wallRef.current;
    const p = playerRef.current;
    const open: { col: number; row: number }[] = [];
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (wall[r][c]) continue;
        if (c === p.col && r === p.row) continue;
        if (crowsRef.current.some(cr => cr.col === c && cr.row === r)) continue;
        open.push({ col: c, row: r });
      }
    }
    if (open.length === 0) return null;
    return open[Math.floor(Math.random() * open.length)];
  }, [cols, rows]);

  // -------------------------------------------------------------------------
  // Fin de partida
  // -------------------------------------------------------------------------
  const finishGame = useCallback(
    (playerWon: boolean) => {
      if (endedRef.current) return;
      endedRef.current = true;

      let earnedStars = 0;
      if (playerWon) earnedStars = livesRef.current >= 3 ? 3 : livesRef.current >= 2 ? 2 : 1;
      else earnedStars = screenIndexRef.current > 0 ? 1 : 0;

      setStars(earnedStars);
      setWon(playerWon);
      setGameState('gameover');
      storage.recordGameCompletion('recoge-pastillas', scoreRef.current, earnedStars);
      if (onGameCompleted) onGameCompleted(scoreRef.current, earnedStars);
      if (playerWon) sound.playVictory();
      else sound.playSuccess();
    },
    [onGameCompleted]
  );

  // -------------------------------------------------------------------------
  // Narración por voz
  // -------------------------------------------------------------------------
  const speakInstruction = useCallback(() => {
    let msg = '';
    if (level === 1) {
      msg =
        'Fase fácil: guía al abuelo por el laberinto y recoge todas las pastillas. Hay un solo pajarrako. Muévete con las flechas o con los botones de dirección. Si el pajarrako te toca, pierdes una vida.';
    } else if (level === 2) {
      msg =
        'Fase media: el laberinto es más grande y hay dos pajarrakos persiguiéndote. Recoge todas las pastillas y esquiva a los pajarrakos.';
    } else {
      msg =
        'Fase difícil: el laberinto es el más grande y hay cuatro pajarrakos. Los pajarrakos son más rápidos. Tómate tu tiempo y busca caminos despejados para recoger todas las pastillas.';
    }
    msg +=
      ' Y recuerda: si ves un papel con una cruz roja, es una cita con el médico. Si la coges, los pajarrakos se marchan un buen rato.';
    speech.speak(msg);
  }, [level]);

  // -------------------------------------------------------------------------
  // Inicio de partida
  // -------------------------------------------------------------------------
  const handleStartGame = () => {
    sound.playClick();
    scoreRef.current = 0;
    setScore(0);
    livesRef.current = START_LIVES;
    setLives(START_LIVES);
    screenIndexRef.current = 0;
    setScreenIndex(0);
    endedRef.current = false;
    flashRef.current = { text: '', timer: 0, color: '#ffffff' };
    clearTimerRef.current = 0;
    playerRef.current.nextDir = { x: 0, y: 0 };

    layoutMaze(0);
    resetPositions();
    readyTimerRef.current = 1.6;
    lastTimeRef.current = 0;
    setStars(0);
    setWon(false);
    setGameState('playing');
  };

  // -------------------------------------------------------------------------
  // Entrada de dirección
  // -------------------------------------------------------------------------
  const setPlayerDir = useCallback((d: Dir) => {
    playerRef.current.nextDir = d;
  }, []);

  useEffect(() => {
    const keyMap: Record<string, Dir> = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      w: { x: 0, y: -1 },
      W: { x: 0, y: -1 },
      s: { x: 0, y: 1 },
      S: { x: 0, y: 1 },
      a: { x: -1, y: 0 },
      A: { x: -1, y: 0 },
      d: { x: 1, y: 0 },
      D: { x: 1, y: 0 },
    };
    const down = (e: KeyboardEvent) => {
      const d = keyMap[e.key];
      if (d) {
        e.preventDefault();
        setPlayerDir(d);
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [setPlayerDir]);

  // Deslizar el dedo por el lienzo para cambiar de dirección
  const swipeRef = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'playing') return;
    swipeRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'playing') return;
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) setPlayerDir({ x: dx > 0 ? 1 : -1, y: 0 });
    else setPlayerDir({ x: 0, y: dy > 0 ? 1 : -1 });
    sound.playFlip();
  };

  // -------------------------------------------------------------------------
  // Bucle principal
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (gameState !== 'playing') {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const choosePlayerDir = (a: Actor): Dir => {
      const w = wallRef.current;
      if (!isWall(w, a.col + a.nextDir.x, a.row + a.nextDir.y)) return a.nextDir;
      if (!isWall(w, a.col + a.dir.x, a.row + a.dir.y)) return a.dir;
      return { x: 0, y: 0 };
    };

    const chooseCrowDir = (crow: Crow, a: Actor): Dir => {
      const w = wallRef.current;
      const opts: Dir[] = [];
      for (const d of ALL_DIRS) {
        if (isWall(w, a.col + d.x, a.row + d.y)) continue;
        if ((a.dir.x !== 0 || a.dir.y !== 0) && d.x === -a.dir.x && d.y === -a.dir.y) continue;
        opts.push(d);
      }
      if (opts.length === 0) {
        const rev = { x: -a.dir.x, y: -a.dir.y };
        if ((rev.x !== 0 || rev.y !== 0) && !isWall(w, a.col + rev.x, a.row + rev.y)) return rev;
        return { x: 0, y: 0 };
      }
      if (Math.random() < crow.chaseProb) {
        const p = playerRef.current;
        let best = opts[0];
        let bestD = Infinity;
        for (const d of opts) {
          const dist = Math.abs(a.col + d.x - p.col) + Math.abs(a.row + d.y - p.row);
          if (dist < bestD) {
            bestD = dist;
            best = d;
          }
        }
        return best;
      }
      return opts[Math.floor(Math.random() * opts.length)];
    };

    const onPlayerArrive = (a: Actor) => {
      const key = `${a.col},${a.row}`;
      const cx = a.col * CELL + CELL / 2;
      const cy = a.row * CELL + CELL / 2;

      // ¿Se ha cogido la "cita con el médico"?
      const paper = paperRef.current;
      if (paper && paper.col === a.col && paper.row === a.row) {
        paperRef.current = null;
        paperLifeRef.current = 0;
        crowHideRef.current = cfg.crowHide;
        crowHideSecsRef.current = cfg.crowHide;
        setCrowHideLeft(cfg.crowHide);
        sound.playBonus();
        spawnParticles(particlesRef.current, cx, cy, '#38bdf8', 24);
        flashRef.current = {
          text: '¡CITA CONSEGUIDA!',
          timer: 1.8,
          color: '#38bdf8',
        };
      }

      if (bonusRef.current.has(key)) {
        bonusRef.current.delete(key);
        scoreRef.current += BONUS_POINTS;
        setScore(scoreRef.current);
        sound.playBonus();
        spawnParticles(particlesRef.current, cx, cy, '#fbbf24', 18);
      }

      if (pillsRef.current.has(key)) {
        pillsRef.current.delete(key);
        pillsLeftRef.current -= 1;
        setPillsLeft(pillsLeftRef.current);
        scoreRef.current += PILL_POINTS;
        setScore(scoreRef.current);
        spawnParticles(particlesRef.current, cx, cy, '#e2e8f0', 4);

        const now = Date.now();
        if (now - lastPillSoundRef.current > 55) {
          lastPillSoundRef.current = now;
          pillToneRef.current = (pillToneRef.current + 1) % 2;
          sound.playTone(pillToneRef.current === 0 ? 690 : 560, 'sine', 0.035);
        }

        if (pillsLeftRef.current <= 0) {
          scoreRef.current += SCREEN_BONUS;
          setScore(scoreRef.current);
          sound.playSuccess();
          flashRef.current = { text: '¡PANTALLA SUPERADA!', timer: 1.6, color: '#4ade80' };
          clearTimerRef.current = 1.6;
        }
      }
    };

    const loseLife = () => {
      livesRef.current -= 1;
      setLives(livesRef.current);
      sound.playError();
      const p = actorPos(playerRef.current);
      spawnParticles(particlesRef.current, p.x, p.y, '#fb7185', 20);
      if (livesRef.current <= 0) {
        finishGame(false);
      } else {
        resetPositions();
        readyTimerRef.current = 1.4;
        flashRef.current = { text: '¡CUIDADO CON LOS PAJARRAKOS!', timer: 1.4, color: '#fb7185' };
      }
    };

    const advanceScreen = () => {
      const next = screenIndexRef.current + 1;
      if (next >= totalScreens) {
        finishGame(true);
        return;
      }
      screenIndexRef.current = next;
      setScreenIndex(next);
      layoutMaze(next);
      resetPositions();
      readyTimerRef.current = 1.4;
      flashRef.current = { text: `PANTALLA ${next + 1}`, timer: 1.4, color: '#fbbf24' };
    };

    const gameLoop = (timestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = timestamp;

      if (flashRef.current.timer > 0) flashRef.current.timer = Math.max(0, flashRef.current.timer - dt);

      if (readyTimerRef.current > 0) {
        readyTimerRef.current -= dt;
      } else if (clearTimerRef.current > 0) {
        clearTimerRef.current -= dt;
        if (clearTimerRef.current <= 0) advanceScreen();
      } else {
        const wall = wallRef.current;
        timeRef.current += dt;

        // Bonus de velocidad por pantalla (rampa suave)
        const speedMul = 1 + screenIndexRef.current * 0.12;

        // -------------------------------------------------------------------
        // "Cita con el médico": desaparece un rato a los pajarrakos.
        // -------------------------------------------------------------------
        if (crowHideRef.current > 0) {
          crowHideRef.current = Math.max(0, crowHideRef.current - dt);
          if (crowHideRef.current === 0) {
            resetCrows();
            flashRef.current = {
              text: '¡VUELVEN LOS PAJARRAKOS!',
              timer: 1.4,
              color: '#fb7185',
            };
          }
          const secs = Math.ceil(crowHideRef.current);
          if (secs !== crowHideSecsRef.current) {
            crowHideSecsRef.current = secs;
            setCrowHideLeft(secs);
          }
        } else if (paperRef.current) {
          // La cita permanece un tiempo limitado en el laberinto.
          paperLifeRef.current -= dt;
          if (paperLifeRef.current <= 0) {
            paperRef.current = null;
            paperTimerRef.current =
              cfg.paperMin + Math.random() * (cfg.paperMax - cfg.paperMin);
          }
        } else {
          // Espera aleatoria hasta que aparezca la siguiente cita.
          paperTimerRef.current -= dt;
          if (paperTimerRef.current <= 0) {
            const cell = pickPaperCell();
            if (cell) {
              paperRef.current = cell;
              paperLifeRef.current = cfg.paperLife;
              sound.playTone(880, 'sine', 0.08);
              sound.playTone(1170, 'sine', 0.08, 0.09);
            } else {
              paperTimerRef.current = 2;
            }
          }
        }

        advanceActor(
          playerRef.current,
          dt,
          cfg.playerSpeed * speedMul,
          wall,
          choosePlayerDir,
          onPlayerArrive
        );

        // Con la cita conseguida, los pajarrakos se marchan un buen rato.
        if (crowHideRef.current <= 0) {
          for (const crow of crowsRef.current) {
            advanceActor(
              crow,
              dt,
              cfg.crowSpeed * speedMul,
              wall,
              a => chooseCrowDir(crow, a),
              () => {}
            );
            crow.hopPhase += dt * 10;
          }

          // ¿Algún pajarrako atrapa al abuelo?
          const p = actorPos(playerRef.current);
          for (const crow of crowsRef.current) {
            const cp = actorPos(crow);
            if (Math.hypot(cp.x - p.x, cp.y - p.y) < CATCH_DIST) {
              loseLife();
              break;
            }
          }
        }
      }

      // Partículas
      particlesRef.current = particlesRef.current.filter(p => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        p.alpha = Math.max(0, p.life * 2);
        return p.life > 0;
      });

      // -------------------------------------------------------------------
      // RENDER
      // -------------------------------------------------------------------
      const W = cols * CELL;
      const H = rows * CELL;
      ctx.clearRect(0, 0, W, H);

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0b1526');
      bg.addColorStop(0.5, '#0a1020');
      bg.addColorStop(1, '#0b1526');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Muros
      const wall = wallRef.current;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (!wall[r][c]) continue;
          const x = c * CELL;
          const y = r * CELL;
          ctx.fillStyle = '#14233e';
          ctx.strokeStyle = 'rgba(59, 130, 246, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3, 8);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Pastillas
      for (const key of pillsRef.current) {
        const [cs, rs] = key.split(',');
        const c = Number(cs);
        const r = Number(rs);
        const x = c * CELL + CELL / 2;
        const y = r * CELL + CELL / 2;
        if (bonusRef.current.has(key)) {
          ctx.shadowColor = '#fbbf24';
          ctx.shadowBlur = 16;
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(x, y, CELL * 0.22, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#7c2d12';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x - 4, y);
          ctx.lineTo(x + 4, y);
          ctx.moveTo(x, y - 4);
          ctx.lineTo(x, y + 4);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.roundRect(x - 3, y - 6, 6, 12, 3);
          ctx.fill();
          ctx.fillStyle = '#f472b6';
          ctx.beginPath();
          ctx.roundRect(x - 3, y, 6, 6, 3);
          ctx.fill();
        }
      }

      // "Cita con el médico": papel con una cruz roja
      const paper = paperRef.current;
      if (paper && crowHideRef.current <= 0) {
        const x = paper.col * CELL + CELL / 2;
        const y = paper.row * CELL + CELL / 2;
        const bob = Math.sin(timeRef.current * 4) * 2;
        ctx.save();
        ctx.translate(x, y + bob);
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 16;
        // Hoja de papel
        ctx.fillStyle = '#fefce8';
        ctx.beginPath();
        ctx.roundRect(-CELL * 0.24, -CELL * 0.3, CELL * 0.48, CELL * 0.6, 3);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Cruz roja (asistencia médica)
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-CELL * 0.05, -CELL * 0.22, CELL * 0.1, CELL * 0.26);
        ctx.fillRect(-CELL * 0.14, -CELL * 0.13, CELL * 0.28, CELL * 0.1);
        // Renglones
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-CELL * 0.16, CELL * 0.12, CELL * 0.32, 2);
        ctx.fillRect(-CELL * 0.16, CELL * 0.19, CELL * 0.22, 2);
        ctx.restore();
      }

      // Pajarrakos (cada uno de un color distinto)
      if (crowHideRef.current <= 0) {
        for (const crow of crowsRef.current) {
          const cp = actorPos(crow);
          const hop = Math.abs(Math.sin(crow.hopPhase));
          ctx.save();
          ctx.translate(cp.x, cp.y - hop * CELL * 0.12);
          // Sombra bajo el pajarrako
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath();
          ctx.ellipse(0, CELL * 0.3, CELL * 0.24, CELL * 0.08, 0, 0, Math.PI * 2);
          ctx.fill();
          // Cola
          ctx.fillStyle = crow.color;
          ctx.beginPath();
          ctx.moveTo(-CELL * 0.24, 0);
          ctx.lineTo(-CELL * 0.42, -CELL * 0.14);
          ctx.lineTo(-CELL * 0.42, CELL * 0.14);
          ctx.closePath();
          ctx.fill();
          // Cuerpo
          ctx.fillStyle = crow.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, CELL * 0.3, CELL * 0.24, 0, 0, Math.PI * 2);
          ctx.fill();
          // Barriga en tono claro
          ctx.fillStyle = crow.light;
          ctx.beginPath();
          ctx.ellipse(-CELL * 0.02, CELL * 0.06, CELL * 0.18, CELL * 0.13, 0, 0, Math.PI * 2);
          ctx.fill();
          // Cabeza
          ctx.fillStyle = crow.color;
          ctx.beginPath();
          ctx.arc(CELL * 0.16, -CELL * 0.2, CELL * 0.17, 0, Math.PI * 2);
          ctx.fill();
          // Cresta de plumas
          ctx.beginPath();
          ctx.moveTo(CELL * 0.1, -CELL * 0.34);
          ctx.lineTo(CELL * 0.2, -CELL * 0.46);
          ctx.lineTo(CELL * 0.24, -CELL * 0.32);
          ctx.closePath();
          ctx.fill();
          // Pico
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(CELL * 0.28, -CELL * 0.24);
          ctx.lineTo(CELL * 0.46, -CELL * 0.18);
          ctx.lineTo(CELL * 0.28, -CELL * 0.1);
          ctx.closePath();
          ctx.fill();
          // Ojo
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(CELL * 0.2, -CELL * 0.22, CELL * 0.06, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(CELL * 0.215, -CELL * 0.22, CELL * 0.03, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Abuelo: la cabeza del personaje de la app, orientada por el laberinto
      const pp = actorPos(playerRef.current);
      const pdir = playerRef.current.dir;
      ctx.save();
      ctx.translate(pp.x, pp.y);
      // Resplandor
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 0, CELL * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Cara
      ctx.fillStyle = '#f6c9a8';
      ctx.beginPath();
      ctx.arc(0, 0, CELL * 0.34, 0, Math.PI * 2);
      ctx.fill();
      // Orejas
      ctx.beginPath();
      ctx.arc(-CELL * 0.33, 0, CELL * 0.07, 0, Math.PI * 2);
      ctx.arc(CELL * 0.33, 0, CELL * 0.07, 0, Math.PI * 2);
      ctx.fill();
      // Pelo
      ctx.fillStyle = '#4b2e1e';
      ctx.beginPath();
      ctx.arc(0, -CELL * 0.05, CELL * 0.34, Math.PI * 1.02, Math.PI * 1.98);
      ctx.fill();
      // Ojos mirando en la dirección del movimiento
      const ex = (pdir.x || 0) * CELL * 0.06;
      const ey = (pdir.y || 0) * CELL * 0.05;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-CELL * 0.12 + ex, -CELL * 0.03 + ey, CELL * 0.08, 0, Math.PI * 2);
      ctx.arc(CELL * 0.12 + ex, -CELL * 0.03 + ey, CELL * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-CELL * 0.12 + ex * 1.6, -CELL * 0.03 + ey * 1.6, CELL * 0.04, 0, Math.PI * 2);
      ctx.arc(CELL * 0.12 + ex * 1.6, -CELL * 0.03 + ey * 1.6, CELL * 0.04, 0, Math.PI * 2);
      ctx.fill();
      // Sonrisa
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, CELL * 0.08, CELL * 0.14, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
      ctx.restore();

      // Partículas
      for (const p of particlesRef.current) {
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Aviso previo al inicio
      if (readyTimerRef.current > 0) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('¡PREPÁRATE!', W / 2, H / 2);
      }

      // Mensajes de estado
      if (flashRef.current.timer > 0 && flashRef.current.text) {
        ctx.globalAlpha = Math.min(1, flashRef.current.timer * 1.6);
        ctx.fillStyle = flashRef.current.color;
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(flashRef.current.text, W / 2, H / 2 - 40);
        ctx.globalAlpha = 1;
      }

      ctx.textBaseline = 'alphabetic';
      animFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState, cfg, cols, rows, totalScreens, finishGame, layoutMaze, resetPositions]);

  // -------------------------------------------------------------------------
  // Botones de dirección (accesibilidad táctil)
  // -------------------------------------------------------------------------
  const dirButton = (d: Dir, label: string, icon: React.ReactNode, extra = '') => (
    <button
      onPointerDown={e => {
        e.preventDefault();
        if (gameState !== 'playing') return;
        setPlayerDir(d);
        sound.playClick();
      }}
      className={`py-4 bg-gradient-to-r from-slate-700 to-slate-600 hover:from-slate-600 hover:to-slate-500 text-white font-black rounded-2xl shadow-lg active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2 touch-none ${extra}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Top Header Bar */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              sound.playClick();
              speech.stop();
              onBackToMenu();
            }}
            className="p-2.5 rounded-xl bg-slate-700/70 hover:bg-slate-600 text-slate-200 transition-colors cursor-pointer flex items-center gap-2 text-sm font-bold"
            aria-label="Volver al menú de juegos"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline">Volver</span>
          </button>

          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
              <Activity className="w-6 h-6 text-amber-400" />
              <span>Recoge Pastillas</span>
            </h1>
            <span className="text-xs font-bold text-amber-400">
              Coordinación y Reflejos Arcade
            </span>
          </div>
        </div>

        {/* HUD en juego */}
        {gameState === 'playing' && (
          <div className="flex items-center gap-4 bg-slate-850 px-4 py-2 rounded-xl border border-slate-750">
            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Puntos</span>
              <span className="text-xl font-black text-amber-400 font-mono">{score}</span>
            </div>

            <div className="w-px h-8 bg-slate-700" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Pantalla</span>
              <span className="text-xl font-black text-sky-400 font-mono">
                {Math.min(screenIndex + 1, totalScreens)}/{totalScreens}
              </span>
            </div>

            <div className="w-px h-8 bg-slate-700" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Pastillas</span>
              <span className="text-xl font-black text-emerald-400 font-mono">{pillsLeft}</span>
            </div>

            <div className="w-px h-8 bg-slate-700" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Vidas</span>
              <span className="flex items-center gap-0.5">
                {Array.from({ length: START_LIVES }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`w-4 h-4 ${i < lives ? 'text-rose-400 fill-rose-400' : 'text-slate-600'}`}
                  />
                ))}
              </span>
            </div>

            <button
              onClick={() => {
                sound.playClick();
                setGameState('paused');
              }}
              className="p-2.5 rounded-xl bg-slate-700/80 hover:bg-slate-600 text-amber-300 font-bold cursor-pointer"
              title="Pausar"
            >
              <Pause className="w-5 h-5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              sound.playClick();
              speakInstruction();
            }}
            className="p-2.5 rounded-xl bg-slate-700/80 hover:bg-slate-600 text-amber-400 cursor-pointer"
            title="Escuchar instrucciones"
          >
            <Volume2 className="w-5 h-5" />
          </button>
          <button
            onClick={() => {
              sound.playClick();
              setShowHelp(prev => !prev);
            }}
            className="p-2.5 rounded-xl bg-slate-700/80 hover:bg-slate-600 text-slate-300 hover:text-white cursor-pointer"
            title="Ayuda del juego"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* VISTA 1: CONFIGURACIÓN */}
      {gameState === 'setup' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 shadow-lg mb-2 border border-amber-400/30">
              <Gamepad2 className="w-8 h-8" />
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white">Recoge Pastillas</h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {longDescription}
            </p>
          </div>

          {/* Explicación de la "cita con el médico" */}
          <div className="max-w-2xl mx-auto flex items-start gap-3 rounded-2xl border border-sky-400/40 bg-sky-500/10 p-4 text-left">
            <Stethoscope className="w-6 h-6 text-sky-300 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
              <strong>Cita con el médico:</strong> de vez en cuando aparecerá en el laberinto un papel con
              una <strong>cruz roja</strong>. Si lo coges, es tu cita con el médico y los pajarrakos se
              marcharán durante un buen rato: aprovecha para recorrer el laberinto con tranquilidad.
            </p>
          </div>

          {/* Selector de nivel */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {/* Nivel 1 */}
            <button
              onClick={() => {
                sound.playClick();
                setLevel(1);
              }}
              className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-4 ${
                level === 1
                  ? 'bg-emerald-950/40 border-emerald-400 ring-2 ring-emerald-400/50 shadow-lg'
                  : 'bg-slate-850 border-slate-700 hover:border-slate-500'
              }`}
            >
              <div className="space-y-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 inline-block">
                  🟢 Fase 1 · Fácil
                </span>
                <h3 className="text-lg font-black text-white">Laberinto pequeño</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Laberinto de <strong>15 × 11</strong> y ritmo tranquilo. Solo hay{' '}
                  <strong>un pajarrako</strong> y se mueve despacio. Ideal para empezar.
                </p>
              </div>
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>1 pajarrako · Todo acompasado</span>
              </div>
            </button>

            {/* Nivel 2 */}
            <button
              onClick={() => {
                sound.playClick();
                setLevel(2);
              }}
              className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-4 ${
                level === 2
                  ? 'bg-blue-950/40 border-blue-400 ring-2 ring-blue-400/50 shadow-lg'
                  : 'bg-slate-850 border-slate-700 hover:border-slate-500'
              }`}
            >
              <div className="space-y-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-blue-500/20 text-blue-300 border border-blue-400/40 inline-block">
                  🔵 Fase 2 · Media
                </span>
                <h3 className="text-lg font-black text-white">Laberinto mediano</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Laberinto de <strong>19 × 13</strong> con <strong>dos pajarrakos</strong> patrullando. Un poco
                  más de recorrido y de atención.
                </p>
              </div>
              <div className="text-xs text-blue-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>2 pajarrakos · Más recorrido</span>
              </div>
            </button>

            {/* Nivel 3 */}
            <button
              onClick={() => {
                sound.playClick();
                setLevel(3);
              }}
              className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-4 ${
                level === 3
                  ? 'bg-rose-950/40 border-rose-400 ring-2 ring-rose-400/50 shadow-lg'
                  : 'bg-slate-850 border-slate-700 hover:border-slate-500'
              }`}
            >
              <div className="space-y-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-rose-500/20 text-rose-300 border border-rose-400/40 inline-block">
                  🔴 Fase 3 · Difícil
                </span>
                <h3 className="text-lg font-black text-white">Laberinto grande</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Laberinto de <strong>23 × 15</strong> con <strong>cuatro pajarrakos</strong> más rápidos y
                  bastante más listos. El reto completo.
                </p>
              </div>
              <div className="text-xs text-rose-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <AlertTriangle className="w-4 h-4" />
                <span>4 pajarrakos · Máxima atención</span>
              </div>
            </button>
          </div>

          {/* Botón de inicio */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <button
              onClick={handleStartGame}
              className="w-full sm:w-auto px-10 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-lg shadow-xl hover:shadow-amber-400/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
            >
              <Play className="w-6 h-6 fill-slate-950" />
              <span>COMENZAR PARTIDA</span>
            </button>
          </div>
        </div>
      )}

      {/* VISTA 2: PISTA DE JUEGO */}
      {gameState === 'playing' && (
        <div className="space-y-4">
          <div className="relative rounded-3xl overflow-hidden border-2 border-slate-700 shadow-2xl bg-slate-950 flex justify-center">
            <canvas
              ref={canvasRef}
              width={cols * CELL}
              height={rows * CELL}
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              className="w-full h-auto touch-none cursor-pointer"
            />

          </div>

          <div className="flex flex-col items-center justify-center gap-2 px-2">
            <div className="bg-slate-900/80 border border-slate-700/80 px-3 py-1.5 rounded-full text-xs text-slate-300 flex flex-wrap items-center justify-center gap-2 text-center">
              <Bird className="w-3.5 h-3.5 text-rose-300" />
              <span className="text-rose-300 font-bold">{cfg.crowCount}</span>
              <span className="text-slate-400">|</span>
              <span>Recoge todas las pastillas</span>
              <span className="text-slate-400">|</span>
              <span className="text-amber-300 font-bold">Pastillas restantes: {pillsLeft}</span>
            </div>

            {crowHideLeft > 0 && (
              <div className="bg-sky-500/20 border border-sky-400/60 px-3.5 py-1.5 rounded-full text-xs text-sky-100 flex flex-wrap items-center justify-center gap-2 text-center animate-pulse">
                <Stethoscope className="w-3.5 h-3.5 text-sky-300" />
                <span>
                  ¡Cita conseguida! Los pajarrakos se han ido{' '}
                  <strong className="text-sky-200">{crowHideLeft}s</strong>
                </span>
              </div>
            )}
          </div>

          {/* Controles grandes (accesibilidad táctil) */}
          <div className="grid grid-cols-3 gap-3 max-w-[420px] mx-auto">
            <div />
            {dirButton({ x: 0, y: -1 }, 'ARRIBA', <ChevronUp className="w-7 h-7" />)}
            <div />
            {dirButton({ x: -1, y: 0 }, 'IZQ.', <ChevronLeft className="w-7 h-7" />)}
            <div className="flex items-center justify-center">
              <button
                onClick={() => {
                  sound.playClick();
                  setGameState('paused');
                }}
                className="w-full py-4 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-black rounded-2xl cursor-pointer"
                title="Pausar"
              >
                <Pause className="w-5 h-5 mx-auto" />
              </button>
            </div>
            {dirButton({ x: 1, y: 0 }, 'DER.', <ChevronRight className="w-7 h-7" />)}
            <div />
            {dirButton({ x: 0, y: 1 }, 'ABAJO', <ChevronDown className="w-7 h-7" />)}
            <div />
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-1 text-center text-xs text-slate-400 px-2 max-w-[420px] mx-auto">
            <span>Táctil: usa los botones o desliza el dedo sobre el laberinto</span>
            <span>Teclado: Flechas · W A S D</span>
          </div>
        </div>
      )}

      {/* VISTA 3: PAUSA */}
      {gameState === 'paused' && (
        <div className="bg-slate-800/95 border border-slate-700 rounded-3xl p-8 text-center space-y-6 max-w-md mx-auto shadow-2xl animate-in zoom-in-95">
          <h3 className="text-2xl font-black text-white">Juego Pausado</h3>
          <p className="text-slate-300 text-sm">
            Tómate tu tiempo. Cuando estés listo pulsa Reanudar.
          </p>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => {
                sound.playClick();
                lastTimeRef.current = 0;
                setGameState('playing');
              }}
              className="w-full py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base cursor-pointer"
            >
              Reanudar Partida
            </button>
            <button
              onClick={() => {
                sound.playClick();
                setGameState('setup');
              }}
              className="w-full py-3.5 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-sm cursor-pointer"
            >
              Salir a la Configuración
            </button>
          </div>
        </div>
      )}

      {/* VISTA 4: RESULTADO */}
      {gameState === 'gameover' && (
        <div className="bg-slate-800/95 border border-slate-700 rounded-3xl p-8 sm:p-10 text-center space-y-6 max-w-lg mx-auto shadow-2xl animate-in zoom-in-95">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 mb-2 border border-amber-400/40">
            <Trophy className="w-8 h-8" />
          </div>

          <div>
            <h2 className="text-3xl font-black text-white">
              {won ? '¡Todas las Pastillas Recogidas!' : '¡Fin de la Partida!'}
            </h2>
            <p className="text-slate-300 text-sm mt-1">
              {won
                ? 'Has limpiado el laberinto entero. Gran trabajo de orientación y atención'
                : 'Los pajarrakos te han alcanzado. ¡Vuelve a intentarlo, cada vez irás mejor!'}
            </p>
          </div>

          <div className="flex items-center justify-center gap-2 text-3xl">
            {Array.from({ length: 3 }).map((_, i) => (
              <span key={i} className={i < stars ? 'text-amber-400 scale-110' : 'text-slate-600'}>
                ★
              </span>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3 p-4 bg-slate-850 rounded-2xl border border-slate-750 text-center">
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">Puntuación</span>
              <span className="text-2xl font-black text-amber-400">{score}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">Pantalla</span>
              <span className="text-2xl font-black text-sky-400">
                {Math.min(screenIndex + 1, totalScreens)}/{totalScreens}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">Vidas</span>
              <span className="text-2xl font-black text-rose-400">{Math.max(0, lives)}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <button
              onClick={handleStartGame}
              className="w-full px-5 py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base shadow-lg transition active:scale-98 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <RotateCcw className="w-5 h-5 shrink-0" />
              <span>Jugar Otra Vez</span>
            </button>

            <button
              onClick={() => {
                sound.playClick();
                setGameState('setup');
              }}
              className="w-full py-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-sm transition cursor-pointer"
            >
              Cambiar Fase
            </button>
          </div>
        </div>
      )}

      {/* Modal de ayuda */}
      {showHelp && (
        <div className="bg-slate-850 border border-slate-750 rounded-2xl p-5 space-y-3 text-slate-200 text-sm">
          <div className="flex items-center justify-between border-b border-slate-750 pb-2">
            <h4 className="font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Cómo se juega a Recoge Pastillas</span>
            </h4>
            <button
              onClick={() => setShowHelp(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cerrar
            </button>
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-slate-300">
            <li>
              • <strong>Mover al abuelo:</strong> flechas <strong>← ↑ → ↓</strong> o teclas{' '}
              <strong>W A S D</strong>; en pantalla táctil, los botones de dirección o deslizando el dedo
              sobre el laberinto.
            </li>
            <li>
              • <strong>Objetivo:</strong> recoge <strong>todas las pastillas</strong> del laberinto sin que
              te alcancen los pajarrakos. Tienes 3 vidas.
            </li>
            <li>
              • <strong>Pastilla dorada:</strong> vale <strong>puntos extra</strong>. Están en las cuatro
              esquinas del laberinto.
            </li>
            <li>
              • <strong>Cita con el médico:</strong> aparece de vez en cuando un papel con una{' '}
              <strong>cruz roja</strong>. Si lo coges, los pajarrakos se marchan durante un buen rato.
            </li>
            <li>
              • <strong>Fase 1 (fácil):</strong> laberinto pequeño y <strong>un solo pajarrako</strong> lento.
            </li>
            <li>
              • <strong>Fase 2 (media):</strong> laberinto mediano y <strong>dos pajarrakos</strong>.
            </li>
            <li>
              • <strong>Fase 3 (difícil):</strong> laberinto grande y <strong>cuatro pajarrakos</strong> más
              rápidos.
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};
