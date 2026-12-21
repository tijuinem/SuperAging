import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Play,
  RotateCcw,
  Trophy,
  ArrowLeft,
  Sparkles,
  HelpCircle,
  Volume2,
  Compass,
  Star,
  CheckCircle2,
  Lightbulb,
  ArrowUp,
  ArrowDown,
  ArrowLeft as ArrowLeftIcon,
  ArrowRight as ArrowRightIcon,
  Flag,
  Flame,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

// ---------------------------------------------------------------------------
// Maze Data Types
// ---------------------------------------------------------------------------

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface CellWalls {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

export interface MazeCell {
  col: number;
  row: number;
  walls: CellWalls;
}

export interface CollectibleStar {
  col: number;
  row: number;
  collected: boolean;
}

export interface MazeLevelConfig {
  cols: number;
  rows: number;
  braidFactor: number; // probability of removing extra walls for wider passages (high for Level 1)
  starCount: number;
  label: string;
  badge: string;
  description: string;
}

const LEVEL_CONFIGS: Record<1 | 2 | 3, MazeLevelConfig> = {
  1: {
    cols: 5,
    rows: 4,
    braidFactor: 0.5, // Lots of open loops -> ultra clear & very very easy
    starCount: 1,
    label: 'Nivel 1 · Muy Fácil',
    badge: '🟢 Muy Fácil',
    description: 'Pasillos muy anchos y despejados. Ideal para familiarizarse, sin callejones difíciles.',
  },
  2: {
    cols: 8,
    rows: 6,
    braidFactor: 0.2,
    starCount: 2,
    label: 'Nivel 2 · Medio',
    badge: '🔵 Medio',
    description: 'Laberinto equilibrado con pasillos amplios y 2 estrellas adicionales para recoger.',
  },
  3: {
    cols: 11,
    rows: 8,
    braidFactor: 0.08,
    starCount: 3,
    label: 'Nivel 3 · Avanzado',
    badge: '🟣 Avanzado',
    description: 'Mayor exploración espacial con 3 estrellas secretas antes de alcanzar la salida.',
  },
};

// ---------------------------------------------------------------------------
// Maze Generation Algorithm (DFS + Braid)
// ---------------------------------------------------------------------------

function generateMaze(cols: number, rows: number, braidFactor: number, starCount: number): {
  grid: MazeCell[][];
  stars: CollectibleStar[];
  shortestPath: { col: number; row: number }[];
} {
  // Initialize grid with all walls present
  const grid: MazeCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: MazeCell[] = [];
    for (let c = 0; c < cols; c++) {
      row.push({
        col: c,
        row: r,
        walls: { top: true, right: true, bottom: true, left: true },
      });
    }
    grid.push(row);
  }

  // DFS Recursive Backtracker
  const visited: boolean[][] = Array.from({ length: rows }, () => Array(cols).fill(false));
  const stack: { col: number; row: number }[] = [];

  const startCol = 0;
  const startRow = 0;
  visited[startRow][startCol] = true;
  stack.push({ col: startCol, row: startRow });

  const getUnvisitedNeighbors = (c: number, r: number) => {
    const neighbors: { col: number; row: number; dir: Direction }[] = [];
    if (r > 0 && !visited[r - 1][c]) neighbors.push({ col: c, row: r - 1, dir: 'up' });
    if (r < rows - 1 && !visited[r + 1][c]) neighbors.push({ col: c, row: r + 1, dir: 'down' });
    if (c > 0 && !visited[r][c - 1]) neighbors.push({ col: c - 1, row: r, dir: 'left' });
    if (c < cols - 1 && !visited[r][c + 1]) neighbors.push({ col: c + 1, row: r, dir: 'right' });
    return neighbors;
  };

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const neighbors = getUnvisitedNeighbors(current.col, current.row);

    if (neighbors.length > 0) {
      // Pick random neighbor
      const next = neighbors[Math.floor(Math.random() * neighbors.length)];

      // Knock down walls between current and next
      if (next.dir === 'up') {
        grid[current.row][current.col].walls.top = false;
        grid[next.row][next.col].walls.bottom = false;
      } else if (next.dir === 'down') {
        grid[current.row][current.col].walls.bottom = false;
        grid[next.row][next.col].walls.top = false;
      } else if (next.dir === 'left') {
        grid[current.row][current.col].walls.left = false;
        grid[next.row][next.col].walls.right = false;
      } else if (next.dir === 'right') {
        grid[current.row][current.col].walls.right = false;
        grid[next.row][next.col].walls.left = false;
      }

      visited[next.row][next.col] = true;
      stack.push({ col: next.col, row: next.row });
    } else {
      stack.pop();
    }
  }

  // Braid Maze: remove extra walls to create multiple paths, especially for Level 1
  if (braidFactor > 0) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Count walls of current cell
        const cell = grid[r][c];
        const wallCount =
          (cell.walls.top ? 1 : 0) +
          (cell.walls.bottom ? 1 : 0) +
          (cell.walls.left ? 1 : 0) +
          (cell.walls.right ? 1 : 0);

        // If it's a dead end (3 walls) or randomly based on braidFactor
        if (wallCount >= 3 || Math.random() < braidFactor * 0.4) {
          const removable: Direction[] = [];
          if (r > 0 && cell.walls.top) removable.push('up');
          if (r < rows - 1 && cell.walls.bottom) removable.push('down');
          if (c > 0 && cell.walls.left) removable.push('left');
          if (c < cols - 1 && cell.walls.right) removable.push('right');

          if (removable.length > 0 && Math.random() < braidFactor) {
            const dir = removable[Math.floor(Math.random() * removable.length)];
            if (dir === 'up') {
              cell.walls.top = false;
              grid[r - 1][c].walls.bottom = false;
            } else if (dir === 'down') {
              cell.walls.bottom = false;
              grid[r + 1][c].walls.top = false;
            } else if (dir === 'left') {
              cell.walls.left = false;
              grid[r][c - 1].walls.right = false;
            } else if (dir === 'right') {
              cell.walls.right = false;
              grid[r][c + 1].walls.left = false;
            }
          }
        }
      }
    }
  }

  // Solve shortest path using BFS from (0,0) to (cols-1, rows-1)
  const targetCol = cols - 1;
  const targetRow = rows - 1;
  const queue: { col: number; row: number; path: { col: number; row: number }[] }[] = [];
  const seen: boolean[][] = Array.from({ length: rows }, () => Array(cols).fill(false));

  queue.push({ col: 0, row: 0, path: [{ col: 0, row: 0 }] });
  seen[0][0] = true;

  let shortestPath: { col: number; row: number }[] = [];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.col === targetCol && cur.row === targetRow) {
      shortestPath = cur.path;
      break;
    }

    const cell = grid[cur.row][cur.col];
    // Check 4 directions
    if (!cell.walls.top && cur.row > 0 && !seen[cur.row - 1][cur.col]) {
      seen[cur.row - 1][cur.col] = true;
      queue.push({ col: cur.col, row: cur.row - 1, path: [...cur.path, { col: cur.col, row: cur.row - 1 }] });
    }
    if (!cell.walls.right && cur.col < cols - 1 && !seen[cur.row][cur.col + 1]) {
      seen[cur.row][cur.col + 1] = true;
      queue.push({ col: cur.col + 1, row: cur.row, path: [...cur.path, { col: cur.col + 1, row: cur.row }] });
    }
    if (!cell.walls.bottom && cur.row < rows - 1 && !seen[cur.row + 1][cur.col]) {
      seen[cur.row + 1][cur.col] = true;
      queue.push({ col: cur.col, row: cur.row + 1, path: [...cur.path, { col: cur.col, row: cur.row + 1 }] });
    }
    if (!cell.walls.left && cur.col > 0 && !seen[cur.row][cur.col - 1]) {
      seen[cur.row][cur.col - 1] = true;
      queue.push({ col: cur.col - 1, row: cur.row, path: [...cur.path, { col: cur.col - 1, row: cur.row }] });
    }
  }

  // Place stars at interesting cells (along path or near branches, but not at start or exit)
  const candidateCells: { col: number; row: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if ((c === 0 && r === 0) || (c === targetCol && r === targetRow)) continue;
      candidateCells.push({ col: c, row: r });
    }
  }

  // Shuffle candidate cells
  candidateCells.sort(() => Math.random() - 0.5);

  const stars: CollectibleStar[] = [];
  for (let i = 0; i < Math.min(starCount, candidateCells.length); i++) {
    stars.push({
      col: candidateCells[i].col,
      row: candidateCells[i].row,
      collected: false,
    });
  }

  return { grid, stars, shortestPath };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const EscapeLaberintoGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  // Game Setup & Level
  const [level, setLevel] = useState<1 | 2 | 3>(1);
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'paused' | 'victory'>('setup');
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);

  // Position & Progress
  const [playerPos, setPlayerPos] = useState<{ col: number; row: number }>({ col: 0, row: 0 });
  const [visitedCells, setVisitedCells] = useState<{ col: number; row: number }[]>([{ col: 0, row: 0 }]);
  const [stepsCount, setStepsCount] = useState<number>(0);
  const [stars, setStars] = useState<CollectibleStar[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [earnedStarsTotal, setEarnedStarsTotal] = useState<number>(0);

  // Maze State
  const [mazeGrid, setMazeGrid] = useState<MazeCell[][]>([]);
  const [shortestPath, setShortestPath] = useState<{ col: number; row: number }[]>([]);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'playing',
    keepAwake: gameState === 'playing',
    onHidden: () => setGameState('paused'),
  });

  // Canvas Refs & Dimensions
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const isDraggingRef = useRef<boolean>(false);

  // Target Exit
  const config = LEVEL_CONFIGS[level];

  const targetCol = config.cols - 1;
  const targetRow = config.rows - 1;

  // Speak Instruction Helper
  const speakInstructions = useCallback(() => {
    let msg = '';
    if (level === 1) {
      msg =
        'Nivel 1 muy fácil: Guía la esfera azul por el pasillo ancho desde la casilla verde de inicio hasta la meta dorada. Puedes arrastrar con el ratón, tocar la pantalla o pulsar las flechas.';
    } else if (level === 2) {
      msg =
        'Nivel 2 Medio: Encuentra la salida del laberinto y recoge las estrellas doradas que encuentres por el camino para obtener puntos extra.';
    } else {
      msg =
        'Nivel 3 Avanzado: Pon a prueba tu orientación espacial. Explora las distintas rutas y encuentra la salida.';
    }
    speech.speak(msg);
  }, [level]);

  // Generate / Reset Maze
  const initializeMaze = useCallback((targetLevel: 1 | 2 | 3) => {
    const lvlConfig = LEVEL_CONFIGS[targetLevel];
    const generated = generateMaze(
      lvlConfig.cols,
      lvlConfig.rows,
      lvlConfig.braidFactor,
      lvlConfig.starCount
    );

    setMazeGrid(generated.grid);
    setStars(generated.stars);
    setShortestPath(generated.shortestPath);
    setPlayerPos({ col: 0, row: 0 });
    setVisitedCells([{ col: 0, row: 0 }]);
    setStepsCount(0);
    setElapsedSeconds(0);
    setShowHint(false);
  }, []);

  // Start Game
  const handleStartGame = () => {
    sound.playClick();
    initializeMaze(level);
    setGameState('playing');
    speakInstructions();
  };

  // Timer loop
  useEffect(() => {
    if (gameState === 'playing') {
      timerIntervalRef.current = window.setInterval(() => {
        setElapsedSeconds(prev => prev + 1);
      }, 1000);
    } else {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    }
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [gameState]);

  // Valid move check
  const canMoveTo = useCallback(
    (fromCol: number, fromRow: number, toCol: number, toRow: number): boolean => {
      if (toCol < 0 || toCol >= config.cols || toRow < 0 || toRow >= config.rows) {
        return false;
      }
      if (!mazeGrid[fromRow] || !mazeGrid[fromRow][fromCol]) return false;

      const cell = mazeGrid[fromRow][fromCol];

      // Up
      if (toCol === fromCol && toRow === fromRow - 1) {
        return !cell.walls.top;
      }
      // Down
      if (toCol === fromCol && toRow === fromRow + 1) {
        return !cell.walls.bottom;
      }
      // Left
      if (toCol === fromCol - 1 && toRow === fromRow) {
        return !cell.walls.left;
      }
      // Right
      if (toCol === fromCol + 1 && toRow === fromRow) {
        return !cell.walls.right;
      }
      return false;
    },
    [mazeGrid, config.cols, config.rows]
  );

  // Available valid directions from current position
  const validMoves = useMemo(() => {
    return {
      up: canMoveTo(playerPos.col, playerPos.row, playerPos.col, playerPos.row - 1),
      down: canMoveTo(playerPos.col, playerPos.row, playerPos.col, playerPos.row + 1),
      left: canMoveTo(playerPos.col, playerPos.row, playerPos.col - 1, playerPos.row),
      right: canMoveTo(playerPos.col, playerPos.row, playerPos.col + 1, playerPos.row),
    };
  }, [playerPos, canMoveTo]);

  // Execute Move
  const executeMove = useCallback(
    (nextCol: number, nextRow: number) => {
      if (!canMoveTo(playerPos.col, playerPos.row, nextCol, nextRow)) {
        sound.playTone(220, 'sawtooth', 0.08); // Soft wall bump sound
        return;
      }

      // Play soft step sound
      sound.playTone(480 + (nextCol + nextRow) * 15, 'sine', 0.08);

      const newPos = { col: nextCol, row: nextRow };
      setPlayerPos(newPos);
      setStepsCount(prev => prev + 1);
      setVisitedCells(prev => [...prev, newPos]);

      // Check star collection
      setStars(prevStars =>
        prevStars.map(star => {
          if (!star.collected && star.col === nextCol && star.row === nextRow) {
            sound.playBonus();
            speech.speak('¡Estrella conseguida!');
            return { ...star, collected: true };
          }
          return star;
        })
      );

      // Check Victory!
      if (nextCol === targetCol && nextRow === targetRow) {
        sound.playVictory();
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);

        // Calculate score
        const optimalSteps = shortestPath.length;
        const collectedStarsCount = stars.filter(s => s.collected).length + (stars.some(s => s.col === nextCol && s.row === nextRow) ? 1 : 0);
        const timeBonus = Math.max(0, 300 - elapsedSeconds * 4);
        const stepsBonus = Math.max(0, 400 - Math.max(0, stepsCount - optimalSteps) * 10);
        const starsScore = collectedStarsCount * 250;
        const totalScore = 500 + timeBonus + stepsBonus + starsScore;

        const earnedStars = collectedStarsCount === config.starCount && stepsCount <= optimalSteps * 1.5 ? 3 : totalScore >= 700 ? 2 : 1;

        setScore(totalScore);
        setEarnedStarsTotal(earnedStars);
        setGameState('victory');

        storage.recordGameCompletion('escape-laberinto', totalScore, earnedStars, elapsedSeconds);
        if (onGameCompleted) {
          onGameCompleted(totalScore, earnedStars);
        }
      }
    },
    [playerPos, canMoveTo, targetCol, targetRow, stars, shortestPath.length, elapsedSeconds, stepsCount, config.starCount, onGameCompleted]
  );

  // Keyboard navigation
  useEffect(() => {
    if (gameState !== 'playing') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      let moved = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        executeMove(playerPos.col, playerPos.row - 1);
        moved = true;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        executeMove(playerPos.col, playerPos.row + 1);
        moved = true;
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        executeMove(playerPos.col - 1, playerPos.row);
        moved = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        executeMove(playerPos.col + 1, playerPos.row);
        moved = true;
      }

      if (moved) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, playerPos, executeMove]);

  // Canvas Dimensions & Rendering
  useEffect(() => {
    if (gameState !== 'playing' && gameState !== 'victory') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    const cols = config.cols;
    const rows = config.rows;
    const padding = 20;

    const cellSizeX = (width - padding * 2) / cols;
    const cellSizeY = (height - padding * 2) / rows;

    // Background fill
    ctx.fillStyle = '#0f172a'; // Deep slate
    ctx.fillRect(0, 0, width, height);

    // Subtle inner grid shading
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = padding + c * cellSizeX;
        const y = padding + r * cellSizeY;
        ctx.fillStyle = (c + r) % 2 === 0 ? 'rgba(30, 41, 59, 0.4)' : 'rgba(15, 23, 42, 0.6)';
        ctx.fillRect(x, y, cellSizeX, cellSizeY);
      }
    }

    // Draw Visited Path Trail (glowing blue-green trail)
    if (visitedCells.length > 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = Math.min(cellSizeX, cellSizeY) * 0.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      visitedCells.forEach((pt, index) => {
        const cx = padding + pt.col * cellSizeX + cellSizeX / 2;
        const cy = padding + pt.row * cellSizeY + cellSizeY / 2;
        if (index === 0) {
          ctx.moveTo(cx, cy);
        } else {
          ctx.lineTo(cx, cy);
        }
      });
      ctx.stroke();

      // Inner brighter line
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = Math.min(cellSizeX, cellSizeY) * 0.16;
      ctx.stroke();
      ctx.restore();
    }

    // Draw Hint Shortest Path if enabled
    if (showHint && shortestPath.length > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
      ctx.lineWidth = 6;
      ctx.setLineDash([8, 8]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      shortestPath.forEach((pt, index) => {
        const cx = padding + pt.col * cellSizeX + cellSizeX / 2;
        const cy = padding + pt.row * cellSizeY + cellSizeY / 2;
        if (index === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Draw START Node
    const startX = padding;
    const startY = padding;
    ctx.save();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
    ctx.fillRect(startX + 2, startY + 2, cellSizeX - 4, cellSizeY - 4);
    ctx.fillStyle = '#10b981';
    ctx.font = `bold ${Math.max(11, Math.floor(cellSizeY * 0.2))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('INICIO', startX + cellSizeX / 2, startY + 6);
    ctx.restore();

    // Draw EXIT / GOAL Node
    const exitX = padding + targetCol * cellSizeX;
    const exitY = padding + targetRow * cellSizeY;
    ctx.save();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
    ctx.fillRect(exitX + 2, exitY + 2, cellSizeX - 4, cellSizeY - 4);

    // Goal Star / Flag icon
    ctx.fillStyle = '#f59e0b';
    ctx.font = `bold ${Math.max(12, Math.floor(cellSizeY * 0.22))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('META 🏁', exitX + cellSizeX / 2, exitY + 6);
    ctx.restore();

    // Draw Collectible Stars
    stars.forEach(star => {
      if (star.collected) return;
      const sx = padding + star.col * cellSizeX + cellSizeX / 2;
      const sy = padding + star.row * cellSizeY + cellSizeY / 2;
      const starRadius = Math.min(cellSizeX, cellSizeY) * 0.22;

      ctx.save();
      // Glow
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#fbbf24';

      // Draw 5-pointed star
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const outerAngle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
        const innerAngle = outerAngle + Math.PI / 5;
        const ox = sx + Math.cos(outerAngle) * starRadius;
        const oy = sy + Math.sin(outerAngle) * starRadius;
        const ix = sx + Math.cos(innerAngle) * (starRadius * 0.45);
        const iy = sy + Math.sin(innerAngle) * (starRadius * 0.45);

        if (i === 0) ctx.moveTo(ox, oy);
        else ctx.lineTo(ox, oy);
        ctx.lineTo(ix, iy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // Draw Walls
    ctx.save();
    ctx.strokeStyle = '#475569'; // Slate 600
    const wallThick = level === 1 ? 14 : level === 2 ? 10 : 8;
    ctx.lineWidth = wallThick;
    ctx.lineCap = 'round';

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = mazeGrid[r]?.[c];
        if (!cell) continue;

        const x = padding + c * cellSizeX;
        const y = padding + r * cellSizeY;

        // Top Wall
        if (cell.walls.top) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + cellSizeX, y);
          ctx.stroke();
        }
        // Right Wall
        if (cell.walls.right) {
          ctx.beginPath();
          ctx.moveTo(x + cellSizeX, y);
          ctx.lineTo(x + cellSizeX, y + cellSizeY);
          ctx.stroke();
        }
        // Bottom Wall
        if (cell.walls.bottom) {
          ctx.beginPath();
          ctx.moveTo(x, y + cellSizeY);
          ctx.lineTo(x + cellSizeX, y + cellSizeY);
          ctx.stroke();
        }
        // Left Wall
        if (cell.walls.left) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + cellSizeY);
          ctx.stroke();
        }
      }
    }
    ctx.restore();

    // Outer Maze Border (Solid deep indigo rim)
    ctx.save();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = wallThick + 2;
    ctx.strokeRect(padding, padding, width - padding * 2, height - padding * 2);
    ctx.restore();

    // Draw Available Move Indicators on Adjacent Cells (Senior Guidance)
    const px = padding + playerPos.col * cellSizeX + cellSizeX / 2;
    const py = padding + playerPos.row * cellSizeY + cellSizeY / 2;
    const dotRadius = Math.min(cellSizeX, cellSizeY) * 0.12;

    const moves = [
      { valid: validMoves.up, x: px, y: py - cellSizeY },
      { valid: validMoves.down, x: px, y: py + cellSizeY },
      { valid: validMoves.left, x: px - cellSizeX, y: py },
      { valid: validMoves.right, x: px + cellSizeX, y: py },
    ];

    moves.forEach(m => {
      if (m.valid) {
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.4)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, dotRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });

    // Draw Player Orb
    ctx.save();
    const playerRadius = Math.min(cellSizeX, cellSizeY) * 0.35;

    // Outer glow
    ctx.shadowColor = '#06b6d4';
    ctx.shadowBlur = 18;

    // Sphere gradient
    const pGrad = ctx.createRadialGradient(
      px - playerRadius * 0.3,
      py - playerRadius * 0.3,
      playerRadius * 0.1,
      px,
      py,
      playerRadius
    );
    pGrad.addColorStop(0, '#67e8f9');
    pGrad.addColorStop(0.5, '#06b6d4');
    pGrad.addColorStop(1, '#0e7490');

    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(px, py, playerRadius, 0, Math.PI * 2);
    ctx.fill();

    // Eye / compass marker inside player
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, playerRadius * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(px, py, playerRadius * 0.14, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }, [gameState, level, playerPos, visitedCells, shortestPath, showHint, stars, mazeGrid, config, validMoves, targetCol, targetRow]);

  // Pointer Interaction (Drag & Click)
  const getCellFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const padding = 20;
    const cellSizeX = (canvas.width - padding * 2) / config.cols;
    const cellSizeY = (canvas.height - padding * 2) / config.rows;

    const col = Math.floor((x - padding) / cellSizeX);
    const row = Math.floor((y - padding) / cellSizeY);

    if (col >= 0 && col < config.cols && row >= 0 && row < config.rows) {
      return { col, row };
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'playing') return;
    const cell = getCellFromPointer(e);
    if (!cell) return;

    // If tapped directly on an adjacent cell, move there
    if (canMoveTo(playerPos.col, playerPos.row, cell.col, cell.row)) {
      executeMove(cell.col, cell.row);
    }
    isDraggingRef.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current || gameState !== 'playing') return;
    const cell = getCellFromPointer(e);
    if (!cell) return;

    // If dragged into a valid adjacent neighbor, move!
    if (cell.col !== playerPos.col || cell.row !== playerPos.row) {
      if (canMoveTo(playerPos.col, playerPos.row, cell.col, cell.row)) {
        executeMove(cell.col, cell.row);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isDraggingRef.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  // Format Time
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="space-y-6 mx-auto pb-12">
      {/* Top Header Bar */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              sound.playClick();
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
              <Compass className="w-6 h-6 text-amber-400" />
              <span>Escape del Laberinto</span>
            </h1>
            <span className="text-xs font-bold text-amber-400">
              Coordinación Visomotriz y Planificación Espacial
            </span>
          </div>
        </div>

        {/* Live HUD (when playing) */}
        {gameState === 'playing' && (
          <div className="flex items-center gap-4 bg-slate-850 px-4 py-2 rounded-xl border border-slate-750">
            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Tiempo</span>
              <span className="text-xl font-black text-amber-400 font-mono">
                {formatTime(elapsedSeconds)}
              </span>
            </div>

            <div className="w-px h-8 bg-slate-700" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Pasos</span>
              <span className="text-xl font-black text-emerald-400 font-mono">{stepsCount}</span>
            </div>

            {config.starCount > 0 && (
              <>
                <div className="w-px h-8 bg-slate-700" />
                <div className="text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Estrellas</span>
                  <span className="text-xl font-black text-amber-300 flex items-center gap-1">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400 inline" />
                    <span>
                      {stars.filter(s => s.collected).length}/{config.starCount}
                    </span>
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          {gameState === 'playing' && (
            <>
              <button
                onClick={() => {
                  sound.playClick();
                  setShowHint(prev => !prev);
                  if (!showHint) {
                    speech.speak('Pista activada: sigue la línea dorada discontinua.');
                  }
                }}
                className={`p-2.5 rounded-xl border font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                  showHint
                    ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md shadow-amber-400/30'
                    : 'bg-slate-700/80 hover:bg-slate-600 text-amber-400 border-slate-650'
                }`}
                title="Mostrar pista de camino"
              >
                <Lightbulb className="w-4 h-4" />
                <span className="hidden sm:inline">Pista</span>
              </button>

              <button
                onClick={() => {
                  sound.playClick();
                  initializeMaze(level);
                }}
                className="p-2.5 rounded-xl bg-slate-700/80 hover:bg-slate-600 text-slate-300 hover:text-white cursor-pointer"
                title="Reiniciar laberinto"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </>
          )}

          <button
            onClick={() => {
              sound.playClick();
              speakInstructions();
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

      {/* Help Banner if requested */}
      {showHelp && (
        <div className="bg-slate-800/95 border-2 border-amber-400/70 rounded-2xl p-5 sm:p-6 space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-black text-white flex items-center gap-2">
              <Compass className="w-5 h-5 text-amber-400" />
              <span>Cómo Jugar a Escape del Laberinto</span>
            </h3>
            <button
              onClick={() => setShowHelp(false)}
              className="text-slate-400 hover:text-white text-sm font-bold px-2 py-1 bg-slate-700 rounded-lg cursor-pointer"
            >
              Entendido ✕
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm text-slate-300">
            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-700 space-y-1">
              <span className="font-bold text-amber-400 block">1. Empieza en el INICIO</span>
              <p className="text-xs text-slate-400">
                La casilla verde <strong>INICIO</strong> marca el punto de partida de tu esfera azul.
              </p>
            </div>
            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-700 space-y-1">
              <span className="font-bold text-emerald-400 block">2. Mueve la Esfera</span>
              <p className="text-xs text-slate-400">
                Arrastra con el ratón o el dedo, o pulsa las flechas grandes en pantalla o en el teclado.
              </p>
            </div>
            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-700 space-y-1">
              <span className="font-bold text-blue-400 block">3. Alcanza la META</span>
              <p className="text-xs text-slate-400">
                Llega a la casilla con la bandera de cuadros <strong>META</strong>. ¡Recoge estrellas por el camino!
              </p>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 1: SETUP SCREEN */}
      {gameState === 'setup' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 shadow-lg mb-2 border border-amber-400/30">
              <Compass className="w-8 h-8" />
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white">
              Escape del Laberinto
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {longDescription ||
                'Encuentra la ruta para salir del laberinto. Desarrollado con pasillos amplios, contrastes suaves y controles cómodos para personas mayores.'}
            </p>
          </div>

          {/* Level Cards Selector */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {/* Level 1: Muy Fácil */}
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
                <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 inline-block">
                  🟢 Nivel 1 · Muy Fácil
                </span>
                <h3 className="text-lg font-black text-white">Muy claro y directo</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Pasillos muy anchos (5x4) y despejados. No hay callejones complicados, ideal para jugar relajado.
                </p>
              </div>
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Ruta despejada y garantizada</span>
              </div>
            </button>

            {/* Level 2: Medio */}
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
                <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-blue-500/20 text-blue-300 border border-blue-400/40 inline-block">
                  🔵 Nivel 2 · Medio
                </span>
                <h3 className="text-lg font-black text-white">Laberinto moderado</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Cuadrícula de 8x6 con pasillos generosos y 2 estrellas adicionales repartidas por los senderos.
                </p>
              </div>
              <div className="text-xs text-blue-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                <span>2 estrellas coleccionables</span>
              </div>
            </button>

            {/* Level 3: Avanzado */}
            <button
              onClick={() => {
                sound.playClick();
                setLevel(3);
              }}
              className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-4 ${
                level === 3
                  ? 'bg-purple-950/40 border-purple-400 ring-2 ring-purple-400/50 shadow-lg scale-102'
                  : 'bg-slate-850 border-slate-700 hover:border-slate-500'
              }`}
            >
              <div className="space-y-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-purple-500/20 text-purple-300 border border-purple-400/40 inline-block">
                  🟣 Nivel 3 · Avanzado
                </span>
                <h3 className="text-lg font-black text-white">Desafío espacial</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Laberinto de 11x8 con varias ramificaciones y 3 estrellas secretas para los más intrépidos.
                </p>
              </div>
              <div className="text-xs text-purple-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <Sparkles className="w-4 h-4" />
                <span>Orientación y atención selectiva</span>
              </div>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <button
              onClick={handleStartGame}
              className="w-full sm:w-auto px-10 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-lg shadow-xl active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
            >
              <Play className="w-6 h-6 fill-slate-950" />
              <span>COMENZAR A JUGAR</span>
            </button>
          </div>
        </div>
      )}

      {/* VIEW 2: PLAYING ARENA */}
      {gameState === 'playing' && (
        <div className="space-y-6">
          {/* Maze Canvas Arena */}
          <div className="relative rounded-3xl overflow-hidden border-2 border-slate-700 shadow-2xl bg-slate-950 flex justify-center p-2 sm:p-4">
            <canvas
              ref={canvasRef}
              width={640}
              height={480}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full max-w-[640px] h-auto aspect-[4/3] touch-none cursor-pointer rounded-2xl"
            />
          </div>

          {/* Senior Accessibility D-Pad: Large touch buttons */}
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 sm:p-5 max-w-md mx-auto space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400 font-bold px-1">
              <span>Mando de Dirección Táctil:</span>
              <span className="text-slate-500">También puedes arrastrar con el ratón o dedo</span>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 max-w-[260px] mx-auto">
              <div />
              {/* UP */}
              <button
                disabled={!validMoves.up}
                onClick={() => executeMove(playerPos.col, playerPos.row - 1)}
                className={`p-3.5 sm:p-4 rounded-xl border flex flex-col items-center justify-center gap-1 font-bold text-sm transition-all cursor-pointer shadow-md ${
                  validMoves.up
                    ? 'bg-slate-700 hover:bg-slate-600 border-slate-500 text-white active:scale-95'
                    : 'bg-slate-850/50 border-slate-800 text-slate-600 opacity-40 cursor-not-allowed'
                }`}
                aria-label="Mover arriba"
              >
                <ArrowUp className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="text-[10px]">Arriba</span>
              </button>
              <div />

              {/* LEFT */}
              <button
                disabled={!validMoves.left}
                onClick={() => executeMove(playerPos.col - 1, playerPos.row)}
                className={`p-3.5 sm:p-4 rounded-xl border flex flex-col items-center justify-center gap-1 font-bold text-sm transition-all cursor-pointer shadow-md ${
                  validMoves.left
                    ? 'bg-slate-700 hover:bg-slate-600 border-slate-500 text-white active:scale-95'
                    : 'bg-slate-850/50 border-slate-800 text-slate-600 opacity-40 cursor-not-allowed'
                }`}
                aria-label="Mover izquierda"
              >
                <ArrowLeftIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="text-[10px]">Izquierda</span>
              </button>

              {/* DOWN */}
              <button
                disabled={!validMoves.down}
                onClick={() => executeMove(playerPos.col, playerPos.row + 1)}
                className={`p-3.5 sm:p-4 rounded-xl border flex flex-col items-center justify-center gap-1 font-bold text-sm transition-all cursor-pointer shadow-md ${
                  validMoves.down
                    ? 'bg-slate-700 hover:bg-slate-600 border-slate-500 text-white active:scale-95'
                    : 'bg-slate-850/50 border-slate-800 text-slate-600 opacity-40 cursor-not-allowed'
                }`}
                aria-label="Mover abajo"
              >
                <ArrowDown className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="text-[10px]">Abajo</span>
              </button>

              {/* RIGHT */}
              <button
                disabled={!validMoves.right}
                onClick={() => executeMove(playerPos.col + 1, playerPos.row)}
                className={`p-3.5 sm:p-4 rounded-xl border flex flex-col items-center justify-center gap-1 font-bold text-sm transition-all cursor-pointer shadow-md ${
                  validMoves.right
                    ? 'bg-slate-700 hover:bg-slate-600 border-slate-500 text-white active:scale-95'
                    : 'bg-slate-850/50 border-slate-800 text-slate-600 opacity-40 cursor-not-allowed'
                }`}
                aria-label="Mover derecha"
              >
                <ArrowRightIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="text-[10px]">Derecha</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: VICTORY SCREEN */}
      {gameState === 'victory' && (
        <div className="bg-slate-850 border-2 border-emerald-500/80 rounded-3xl p-6 sm:p-10 text-center space-y-6 max-w-xl mx-auto shadow-2xl animate-in zoom-in-95">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-lg mx-auto">
            <Trophy className="w-10 h-10" />
          </div>

          <div>
            <span className="px-3.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full text-xs font-black uppercase tracking-wider">
              ¡Misión Cumplida!
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-white mt-2">
              ¡Has Escapado del Laberinto!
            </h2>
            <p className="text-slate-300 text-sm mt-1">
              Excelente agilidad visoespacial y control del trayecto.
            </p>
          </div>

          {/* Stars Earned */}
          <div className="flex items-center justify-center gap-2 py-2">
            {[1, 2, 3].map(s => (
              <Star
                key={s}
                className={`w-10 h-10 transition-transform ${
                  s <= earnedStarsTotal
                    ? 'fill-amber-400 text-amber-400 scale-110 drop-shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                    : 'fill-slate-800 text-slate-700'
                }`}
              />
            ))}
          </div>

          {/* Stats Summary */}
          <div className="grid grid-cols-3 gap-3 p-4 bg-slate-900 rounded-2xl border border-slate-750">
            <div>
              <span className="text-xs text-slate-400 block font-semibold">Puntuación</span>
              <span className="text-xl font-black text-amber-400">{score}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block font-semibold">Tiempo</span>
              <span className="text-xl font-black text-white font-mono">{formatTime(elapsedSeconds)}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block font-semibold">Pasos dados</span>
              <span className="text-xl font-black text-emerald-400 font-mono">{stepsCount}</span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              onClick={() => {
                sound.playClick();
                initializeMaze(level);
                setGameState('playing');
              }}
              className="w-full sm:w-auto px-6 py-3.5 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-xl text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Jugar otro laberinto</span>
            </button>

            {level < 3 && (
              <button
                onClick={() => {
                  sound.playClick();
                  const nextLvl = (level + 1) as 2 | 3;
                  setLevel(nextLvl);
                  initializeMaze(nextLvl);
                  setGameState('playing');
                }}
                className="w-full sm:w-auto px-6 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Siguiente Nivel (Nivel {level + 1}) →</span>
              </button>
            )}

            <button
              onClick={() => {
                sound.playClick();
                setGameState('setup');
              }}
              className="w-full sm:w-auto px-5 py-3.5 bg-slate-700 hover:bg-slate-650 text-white font-bold rounded-xl text-sm cursor-pointer"
            >
              Cambiar nivel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
