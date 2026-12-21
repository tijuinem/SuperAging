import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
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
  Heart,
  Bird,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

type Level = 1 | 2 | 3;

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  row: number;
  color: string;
}

interface Crow {
  id: number;
  x: number;
  y: number;
  vx: number;
  wingPhase: number;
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
  ballSpeed: number;
  paddleW: number;
  // Cada "pantalla" es una lista de filas; cada fila indica cuántos ladrillos tiene.
  screens: number[][];
  crow: boolean;
  crowMin: number;
  crowMax: number;
  flipOnCrow: boolean;
}

// ---------------------------------------------------------------------------
// Espacio virtual de juego VERTICAL (480 x 720). El lienzo escala de forma
// responsiva. Estética de pala y pelota clásica, en la línea de Tele Tenis.
// ---------------------------------------------------------------------------
const V_WIDTH = 480;
const V_HEIGHT = 720;
const WALL_W = 10;
const PADDLE_H = 16;
const PADDLE_MARGIN = 56; // distancia del centro de la pala al borde de su lado
const BALL_R = 9;
const BRICK_W = 62;
const BRICK_H = 26;
const BRICK_GAP = 8;
const BRICK_FIRST_Y = 88; // centro de la primera fila de ladrillos
const MAX_BOUNCE_ANGLE = Math.PI / 3;
const START_LIVES = 3;
const BRICK_POINTS = 50;
const CROW_POINTS = 150;
const SCREEN_BONUS = 100;
const CROW_HIT_R = 42; // radio generoso para acertar al cuervo con el ratón

const ROW_COLORS = ['#fbbf24', '#38bdf8', '#4ade80', '#f472b6', '#c084fc', '#fb7185'];

const LEVEL_CONFIGS: Record<Level, LevelConfig> = {
  1: {
    ballSpeed: 240,
    paddleW: 116,
    screens: [[3], [4, 2], [4, 3, 2], [5, 3, 2]],
    crow: false,
    crowMin: 99,
    crowMax: 99,
    flipOnCrow: false,
  },
  2: {
    ballSpeed: 295,
    paddleW: 106,
    screens: [[4, 2], [5, 3, 2], [5, 4, 3]],
    crow: true,
    crowMin: 5.5,
    crowMax: 8.5,
    flipOnCrow: false,
  },
  3: {
    ballSpeed: 345,
    paddleW: 96,
    screens: [[5, 3, 2], [5, 4, 2], [6, 4, 3]],
    crow: true,
    crowMin: 13,
    crowMax: 19,
    flipOnCrow: true,
  },
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const RompeParedesGame: React.FC<BaseGameProps> = ({ onBackToMenu, onGameCompleted, longDescription }) => {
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
  const [inverted, setInverted] = useState(false);
  const [stars, setStars] = useState(0);
  const [won, setWon] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const cfg = LEVEL_CONFIGS[level];
  const totalScreens = cfg.screens.length;

  // Refs del motor
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);

  const paddleXRef = useRef(V_WIDTH / 2);
  const ballRef = useRef({ x: V_WIDTH / 2, y: V_HEIGHT - 120, vx: 0, vy: 0, speed: 0 });
  const bricksRef = useRef<Brick[]>([]);
  const crowRef = useRef<Crow | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const keysRef = useRef({ left: false, right: false });
  const invertedRef = useRef(false);
  const scoreRef = useRef(0);
  const livesRef = useRef(START_LIVES);
  const screenIndexRef = useRef(0);
  const endedRef = useRef(false);
  const serveTimerRef = useRef(0); // > 0 => la pelota espera sobre la pala
  const clearTimerRef = useRef(0); // > 0 => pausa entre pantallas
  const crowTimerRef = useRef(0);
  const flashRef = useRef({ text: '', timer: 0, color: '#ffffff' });

  const paddleY = () => (invertedRef.current ? PADDLE_MARGIN : V_HEIGHT - PADDLE_MARGIN);

  const brickY = (row: number) =>
    invertedRef.current
      ? V_HEIGHT - BRICK_FIRST_Y - row * (BRICK_H + BRICK_GAP)
      : BRICK_FIRST_Y + row * (BRICK_H + BRICK_GAP);

  const addParticles = (x: number, y: number, color: string, count = 12) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 140;
      particlesRef.current.push({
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

  // -------------------------------------------------------------------------
  // Construcción de la pantalla (nivel de ladrillos)
  // -------------------------------------------------------------------------
  const layoutBricks = useCallback(
    (idx: number) => {
      const rows = cfg.screens[idx] || [];
      const bricks: Brick[] = [];
      rows.forEach((count, r) => {
        const totalW = count * BRICK_W + (count - 1) * BRICK_GAP;
        const startX = (V_WIDTH - totalW) / 2;
        for (let c = 0; c < count; c++) {
          bricks.push({
            x: startX + BRICK_W / 2 + c * (BRICK_W + BRICK_GAP),
            y: brickY(r),
            w: BRICK_W,
            h: BRICK_H,
            row: r,
            color: ROW_COLORS[r % ROW_COLORS.length],
          });
        }
      });
      bricksRef.current = bricks;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cfg]
  );

  const resetBallOnPaddle = useCallback(() => {
    const b = ballRef.current;
    b.x = paddleXRef.current;
    b.y = paddleY() + (invertedRef.current ? 1 : -1) * (PADDLE_H / 2 + BALL_R + 2);
    b.vx = 0;
    b.vy = 0;
    b.speed = cfg.ballSpeed;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg]);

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
      storage.recordGameCompletion('rompe-paredes', scoreRef.current, earnedStars);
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
        'Fase fácil: es el rompe ladrillos de toda la vida. Mueve la barra de abajo con el ratón o las flechas y no dejes que la pelota caiga. Cuando rompas todos los ladrillos, pasarás a la siguiente pantalla con un par de ladrillos más.';
    } else if (level === 2) {
      msg =
        'Fase media: como la pantalla clásica, pero de vez en cuando cruza un cuervo. Haz clic sobre él con el ratón para eliminarlo y ganar puntos extra.';
    } else {
      msg =
        'Fase difícil: el cuervo aparece de vez en cuando. Cada vez que hagas clic sobre él, el juego se dará la vuelta: los ladrillos pasarán abajo y tu barra arriba. ¡Presta mucha atención a la nueva posición!';
    }
    speech.speak(msg);
  }, [level]);

  // -------------------------------------------------------------------------
  // Clic sobre el cuervo
  // -------------------------------------------------------------------------
  const handleCrowClick = useCallback(
    (vx: number, vy: number) => {
      const crow = crowRef.current;
      if (!crow) return false;
      if (Math.hypot(vx - crow.x, vy - crow.y) > CROW_HIT_R) return false;

      crowRef.current = null;
      addParticles(crow.x, crow.y, '#1f2937', 20);
      scoreRef.current += CROW_POINTS;
      setScore(scoreRef.current);
      sound.playBonus();
      crowTimerRef.current = cfg.crowMin + Math.random() * (cfg.crowMax - cfg.crowMin);

      if (cfg.flipOnCrow) {
        invertedRef.current = !invertedRef.current;
        setInverted(invertedRef.current);
        // Reposicionar los ladrillos al lado contrario conservando los que quedan
        bricksRef.current = bricksRef.current.map(b => ({ ...b, y: brickY(b.row) }));
        resetBallOnPaddle();
        serveTimerRef.current = 1.3;
        flashRef.current = {
          text: invertedRef.current ? '¡PANTALLA INVERTIDA!' : '¡VUELTA A LA NORMALIDAD!',
          timer: 1.6,
          color: '#38bdf8',
        };
        sound.playFlip();
      }
      return true;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cfg, resetBallOnPaddle]
  );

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
    invertedRef.current = false;
    setInverted(false);
    endedRef.current = false;
    particlesRef.current = [];
    crowRef.current = null;
    keysRef.current = { left: false, right: false };
    flashRef.current = { text: '', timer: 0, color: '#ffffff' };
    paddleXRef.current = V_WIDTH / 2;
    clearTimerRef.current = 0;

    layoutBricks(0);
    resetBallOnPaddle();
    serveTimerRef.current = 1.4;
    crowTimerRef.current = 3 + Math.random() * 2;
    lastTimeRef.current = 0;
    setStars(0);
    setWon(false);
    setGameState('playing');
  };

  // -------------------------------------------------------------------------
  // Entrada de puntero: la pala sigue el dedo / ratón en horizontal
  // -------------------------------------------------------------------------
  const toVirtual = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * V_WIDTH,
      y: ((clientY - rect.top) / rect.height) * V_HEIGHT,
    };
  };

  const movePaddleTo = (x: number) => {
    const half = cfg.paddleW / 2;
    paddleXRef.current = clamp(x, WALL_W + half, V_WIDTH - WALL_W - half);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'playing') return;
    const p = toVirtual(e.clientX, e.clientY);
    if (p) movePaddleTo(p.x);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'playing') return;
    const p = toVirtual(e.clientX, e.clientY);
    if (!p) return;
    // Primero intenta golpear al cuervo; si no, mueve la pala a ese punto
    if (!handleCrowClick(p.x, p.y)) movePaddleTo(p.x);
  };

  // -------------------------------------------------------------------------
  // Entrada de teclado
  // -------------------------------------------------------------------------
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D'].includes(e.key)) {
        e.preventDefault();
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
        else keysRef.current.right = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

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

    const paddleW = cfg.paddleW;
    const half = paddleW / 2;
    const keysSpeed = 520;

    const keepBallAngled = () => {
      const b = ballRef.current;
      const sp = Math.hypot(b.vx, b.vy) || b.speed;
      if (Math.abs(b.vy) < sp * 0.32) {
        const vy = (b.vy >= 0 ? 1 : -1) * sp * 0.32;
        const vxMag = Math.sqrt(Math.max(sp * sp - vy * vy, 0));
        b.vx = (b.vx >= 0 ? 1 : -1) * vxMag;
        b.vy = vy;
      }
    };

    const launchBall = () => {
      const b = ballRef.current;
      const angle = ((Math.random() * 40 - 20) * Math.PI) / 180;
      const dir = invertedRef.current ? 1 : -1;
      b.vx = Math.sin(angle) * b.speed;
      b.vy = dir * Math.cos(angle) * b.speed;
    };

    const loseLife = () => {
      livesRef.current -= 1;
      setLives(livesRef.current);
      sound.playError();
      addParticles(ballRef.current.x, invertedRef.current ? 0 : V_HEIGHT, '#fb7185', 20);
      if (livesRef.current <= 0) {
        finishGame(false);
      } else {
        crowRef.current = null;
        resetBallOnPaddle();
        serveTimerRef.current = 1.3;
        flashRef.current = { text: '¡VIDA PERDIDA!', timer: 1.2, color: '#fb7185' };
      }
    };

    const advanceScreen = () => {
      const next = screenIndexRef.current + 1;
      if (next >= cfg.screens.length) {
        finishGame(true);
        return;
      }
      screenIndexRef.current = next;
      setScreenIndex(next);
      crowRef.current = null;
      layoutBricks(next);
      resetBallOnPaddle();
      serveTimerRef.current = 1.2;
      flashRef.current = { text: `PANTALLA ${next + 1}`, timer: 1.3, color: '#fbbf24' };
    };

    const spawnCrow = () => {
      const fromRight = Math.random() < 0.5;
      crowRef.current = {
        id: Date.now(),
        x: fromRight ? V_WIDTH + 40 : -40,
        y: 250 + Math.random() * (V_HEIGHT - 520),
        vx: (fromRight ? -1 : 1) * (85 + Math.random() * 45),
        wingPhase: 0,
      };
    };

    const gameLoop = (timestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.033);
      lastTimeRef.current = timestamp;

      const ball = ballRef.current;

      // ---------------- Movimiento de la pala (teclado) ----------------
      const dir = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
      if (dir !== 0) {
        paddleXRef.current = clamp(paddleXRef.current + dir * keysSpeed * dt, WALL_W + half, V_WIDTH - WALL_W - half);
      }

      if (flashRef.current.timer > 0) flashRef.current.timer = Math.max(0, flashRef.current.timer - dt);

      // ---------------- Estados de espera ----------------
      if (serveTimerRef.current > 0) {
        serveTimerRef.current -= dt;
        if (serveTimerRef.current <= 0) {
          ball.x = paddleXRef.current;
          ball.y = paddleY() + (invertedRef.current ? 1 : -1) * (PADDLE_H / 2 + BALL_R + 2);
          launchBall();
          sound.playTone(520, 'square', 0.06);
        }
      } else if (clearTimerRef.current > 0) {
        clearTimerRef.current -= dt;
        if (clearTimerRef.current <= 0) advanceScreen();
      } else {
        // ---------------- Física de la pelota ----------------
        if (ball.vx === 0 && ball.vy === 0) {
          // Aún sobre la pala: la sigue
          ball.x = paddleXRef.current;
          ball.y = paddleY() + (invertedRef.current ? 1 : -1) * (PADDLE_H / 2 + BALL_R + 2);
        } else {
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          // Paredes laterales
          if (ball.x - BALL_R < WALL_W) {
            ball.x = WALL_W + BALL_R;
            ball.vx = Math.abs(ball.vx);
            sound.playTone(300, 'square', 0.04);
          } else if (ball.x + BALL_R > V_WIDTH - WALL_W) {
            ball.x = V_WIDTH - WALL_W - BALL_R;
            ball.vx = -Math.abs(ball.vx);
            sound.playTone(300, 'square', 0.04);
          }

          // Pared sólida y meta, según la orientación
          if (invertedRef.current) {
            // Meta arriba (pasa la pala), pared abajo
            if (ball.y + BALL_R < 0) {
              loseLife();
            } else if (ball.y + BALL_R > V_HEIGHT) {
              ball.y = V_HEIGHT - BALL_R;
              ball.vy = -Math.abs(ball.vy);
              sound.playTone(300, 'square', 0.04);
            }
          } else {
            // Meta abajo (pasa la pala), pared arriba
            if (ball.y - BALL_R > V_HEIGHT) {
              loseLife();
            } else if (ball.y - BALL_R < 0) {
              ball.y = BALL_R;
              ball.vy = Math.abs(ball.vy);
              sound.playTone(300, 'square', 0.04);
            }
          }

          // ---------------- Pala ----------------
          const py = paddleY();
          const px = paddleXRef.current;
          const overPaddleX = ball.x + BALL_R > px - half && ball.x - BALL_R < px + half;
          const overPaddleY = ball.y + BALL_R > py - PADDLE_H / 2 && ball.y - BALL_R < py + PADDLE_H / 2;
          const movingToward = invertedRef.current ? ball.vy < 0 : ball.vy > 0;

          if (overPaddleX && overPaddleY && movingToward) {
            const bounceDir = invertedRef.current ? 1 : -1;
            ball.y = py + bounceDir * (PADDLE_H / 2 + BALL_R);
            const rel = clamp((ball.x - px) / half, -1, 1);
            const angle = rel * MAX_BOUNCE_ANGLE;
            ball.speed = cfg.ballSpeed;
            ball.vx = Math.sin(angle) * ball.speed;
            ball.vy = bounceDir * Math.cos(angle) * ball.speed;
            keepBallAngled();
            sound.playTone(440, 'square', 0.06);
            addParticles(ball.x, py, '#fbbf24', 8);
          }

          // ---------------- Ladrillos ----------------
          const remaining: Brick[] = [];
          let bounced = false;
          for (const brick of bricksRef.current) {
            if (!bounced) {
              const bx = brick.x - brick.w / 2;
              const by = brick.y - brick.h / 2;
              const nearestX = clamp(ball.x, bx, bx + brick.w);
              const nearestY = clamp(ball.y, by, by + brick.h);
              const dx = ball.x - nearestX;
              const dy = ball.y - nearestY;
              if (dx * dx + dy * dy <= BALL_R * BALL_R) {
                const penX = brick.w / 2 + BALL_R - Math.abs(ball.x - brick.x);
                const penY = brick.h / 2 + BALL_R - Math.abs(ball.y - brick.y);
                if (penX < penY) {
                  ball.vx = ball.x < brick.x ? -Math.abs(ball.vx) : Math.abs(ball.vx);
                  ball.x += ball.x < brick.x ? -penX : penX;
                } else {
                  ball.vy = ball.y < brick.y ? -Math.abs(ball.vy) : Math.abs(ball.vy);
                  ball.y += ball.y < brick.y ? -penY : penY;
                }
                keepBallAngled();
                scoreRef.current += BRICK_POINTS;
                setScore(scoreRef.current);
                addParticles(brick.x, brick.y, brick.color, 14);
                sound.playCorrect();
                bounced = true;
                continue; // el ladrillo se destruye
              }
            }
            remaining.push(brick);
          }
          if (bounced) bricksRef.current = remaining;

          // ¿Pantalla completada?
          if (!bounced && bricksRef.current.length === 0 && clearTimerRef.current <= 0) {
            scoreRef.current += SCREEN_BONUS;
            setScore(scoreRef.current);
            sound.playBonus();
            flashRef.current = { text: '¡PANTALLA SUPERADA!', timer: 1.5, color: '#4ade80' };
            clearTimerRef.current = 1.5;
          }
        }
      }

      // ---------------- Cuervo ----------------
      if (cfg.crow) {
        if (!crowRef.current) {
          crowTimerRef.current -= dt;
          if (crowTimerRef.current <= 0) spawnCrow();
        } else {
          const crow = crowRef.current;
          crow.x += crow.vx * dt;
          crow.wingPhase += dt * 9;
          if (crow.x < -60 || crow.x > V_WIDTH + 60) {
            crowRef.current = null;
            crowTimerRef.current = cfg.crowMin + Math.random() * (cfg.crowMax - cfg.crowMin);
          }
        }
      }

      // ---------------- Partículas ----------------
      particlesRef.current = particlesRef.current.filter(p => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        p.alpha = Math.max(0, p.life * 2);
        return p.life > 0;
      });

      // ---------------------------------------------------------------------
      // RENDER
      // ---------------------------------------------------------------------
      ctx.clearRect(0, 0, V_WIDTH, V_HEIGHT);

      const bg = ctx.createLinearGradient(0, 0, 0, V_HEIGHT);
      bg.addColorStop(0, '#0b1526');
      bg.addColorStop(0.5, '#0a1020');
      bg.addColorStop(1, '#0b1526');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, V_WIDTH, V_HEIGHT);

      // Paredes laterales (estilo clásico)
      ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.fillRect(0, 0, WALL_W, V_HEIGHT);
      ctx.fillRect(V_WIDTH - WALL_W, 0, WALL_W, V_HEIGHT);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(WALL_W, 0);
      ctx.lineTo(WALL_W, V_HEIGHT);
      ctx.moveTo(V_WIDTH - WALL_W, 0);
      ctx.lineTo(V_WIDTH - WALL_W, V_HEIGHT);
      ctx.stroke();

      // Línea de peligro (el lado por el que se pierde la pelota)
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.5)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 12]);
      ctx.beginPath();
      if (invertedRef.current) {
        ctx.moveTo(WALL_W, 3);
        ctx.lineTo(V_WIDTH - WALL_W, 3);
      } else {
        ctx.moveTo(WALL_W, V_HEIGHT - 3);
        ctx.lineTo(V_WIDTH - WALL_W, V_HEIGHT - 3);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Ladrillos
      for (const b of bricksRef.current) {
        const x = b.x - b.w / 2;
        const y = b.y - b.h / 2;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 8;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.roundRect(x, y, b.w, b.h, 6);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.beginPath();
        ctx.roundRect(x + 3, y + 3, b.w - 6, 6, 3);
        ctx.fill();
      }

      // Pala
      const py = paddleY();
      const px = paddleXRef.current;
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 22;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.roundRect(px - half, py - PADDLE_H / 2, paddleW, PADDLE_H, 8);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Pelota
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(ball.x - BALL_R, ball.y - BALL_R, BALL_R * 2, BALL_R * 2, 4);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Cuervo
      const crow = crowRef.current;
      if (crow) {
        ctx.save();
        ctx.translate(crow.x, crow.y);
        ctx.scale(crow.vx > 0 ? 1 : -1, 1);
        const flap = Math.sin(crow.wingPhase);

        // Ala trasera
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.quadraticCurveTo(-16, -14 - flap * 20, -36, -6 - flap * 22);
        ctx.quadraticCurveTo(-16, 2, 0, 8);
        ctx.closePath();
        ctx.fill();

        // Cola
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(-38, -8);
        ctx.lineTo(-38, 8);
        ctx.closePath();
        ctx.fill();

        // Cuerpo
        ctx.fillStyle = '#1f2937';
        ctx.beginPath();
        ctx.ellipse(0, 0, 25, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        // Cabeza
        ctx.beginPath();
        ctx.arc(20, -9, 11, 0, Math.PI * 2);
        ctx.fill();

        // Pico
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(28, -12);
        ctx.lineTo(44, -8);
        ctx.lineTo(28, -3);
        ctx.closePath();
        ctx.fill();

        // Ojo rojo
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(23, -12, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Ala delantera
        ctx.fillStyle = '#374151';
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.quadraticCurveTo(-14, -12 - flap * 18, -32, -4 - flap * 20);
        ctx.quadraticCurveTo(-14, 4, 0, 8);
        ctx.closePath();
        ctx.fill();

        ctx.restore();

        // Pista visual: cruz de puntería
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(crow.x, crow.y, CROW_HIT_R - 8, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Partículas
      for (const p of particlesRef.current) {
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Aviso "prepárate" al servir
      if (serveTimerRef.current > 0) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('PREPÁRATE...', V_WIDTH / 2, V_HEIGHT / 2);
      }

      // Mensaje de estado (pantalla superada, vida perdida, inversión...)
      if (flashRef.current.timer > 0 && flashRef.current.text) {
        ctx.globalAlpha = Math.min(1, flashRef.current.timer * 1.6);
        ctx.fillStyle = flashRef.current.color;
        ctx.font = 'bold 30px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(flashRef.current.text, V_WIDTH / 2, V_HEIGHT / 2 - 40);
        ctx.globalAlpha = 1;
      }

      ctx.textBaseline = 'alphabetic';
      animFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState, level, cfg, finishGame, layoutBricks, resetBallOnPaddle]);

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
              <Gamepad2 className="w-6 h-6 text-amber-400" />
              <span>Rompe Paredes</span>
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

            {cfg.crow && (
              <>
                <div className="w-px h-8 bg-slate-700" />
                <div className="text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Orientación</span>
                  <span className={`text-xs font-black font-mono ${inverted ? 'text-sky-400' : 'text-emerald-400'}`}>
                    {inverted ? 'INVERTIDA' : 'NORMAL'}
                  </span>
                </div>
              </>
            )}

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
            <h2 className="text-2xl sm:text-4xl font-black text-white">Rompe Paredes</h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {longDescription}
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
                  ? 'bg-emerald-950/40 border-emerald-400 ring-2 ring-emerald-400/50 shadow-lg scale-102'
                  : 'bg-slate-850 border-slate-700 hover:border-slate-500'
              }`}
            >
              <div className="space-y-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 inline-block">
                  🟢 Fase 1 · Fácil
                </span>
                <h3 className="text-lg font-black text-white">Lo de siempre</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Rompe ladrillos clásico con <strong>pocos ladrillos</strong> y pelota lenta. Al superar
                  cada pantalla se añade <strong>un par de ladrillos</strong>. {LEVEL_CONFIGS[1].screens.length}{' '}
                  pantallas en total.
                </p>
              </div>
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Sin cuervo · Ritmo tranquilo</span>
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
                  ? 'bg-blue-950/40 border-blue-400 ring-2 ring-blue-400/50 shadow-lg scale-102'
                  : 'bg-slate-850 border-slate-700 hover:border-slate-500'
              }`}
            >
              <div className="space-y-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-blue-500/20 text-blue-300 border border-blue-400/40 inline-block">
                  🔵 Fase 2 · Media
                </span>
                <h3 className="text-lg font-black text-white">Aparece el cuervo</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Más ladrillos y pelota algo más rápida. De vez en cuando un <strong>cuervo</strong> cruza
                  la pantalla: haz <strong>clic sobre él</strong> para eliminarlo y ganar
                  <strong> puntos extra</strong>.
                </p>
              </div>
              <div className="text-xs text-blue-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Atención dividida y puntería</span>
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
                  ? 'bg-rose-950/40 border-rose-400 ring-2 ring-rose-400/50 shadow-lg scale-102'
                  : 'bg-slate-850 border-slate-700 hover:border-slate-500'
              }`}
            >
              <div className="space-y-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase bg-rose-500/20 text-rose-300 border border-rose-400/40 inline-block">
                  🔴 Fase 3 · Difícil
                </span>
                <h3 className="text-lg font-black text-white">La pantalla se da la vuelta</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  El cuervo aparece de vez en cuando. Cada vez que hagas <strong>clic sobre él</strong>, el
                  juego se transforma: los <strong>ladrillos pasan abajo</strong> y tu
                  <strong> barra sube arriba</strong>. ¡Atención a la nueva orientación!
                </p>
              </div>
              <div className="text-xs text-rose-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <AlertTriangle className="w-4 h-4" />
                <span>Flexibilidad cognitiva</span>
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
              width={V_WIDTH}
              height={V_HEIGHT}
              onPointerMove={handlePointerMove}
              onPointerDown={handlePointerDown}
              className="w-full max-w-[420px] h-auto aspect-[480/720] touch-none cursor-pointer"
            />

          </div>

          <div className="flex justify-center px-2">
            <div className="bg-slate-900/80 border border-slate-700/80 px-3 py-1.5 rounded-full text-xs text-slate-300 text-center">
              {cfg.crow ? (
                <span className="text-amber-300 font-bold flex items-center gap-1.5">
                  <Bird className="w-3.5 h-3.5" />
                  {cfg.flipOnCrow ? 'Clic en el cuervo: el juego se da la vuelta' : 'Clic en el cuervo: puntos extra'}
                </span>
              ) : (
                <span>Mueve la barra con el ratón, el dedo o las flechas ← →</span>
              )}
            </div>
          </div>

          {/* Controles grandes (accesibilidad táctil) */}
          <div className="grid grid-cols-2 gap-4 max-w-[420px] mx-auto">
            <button
              onPointerDown={() => {
                keysRef.current.left = true;
              }}
              onPointerUp={() => {
                keysRef.current.left = false;
              }}
              onPointerLeave={() => {
                keysRef.current.left = false;
              }}
              className="py-5 bg-gradient-to-r from-slate-700 to-slate-600 hover:from-slate-600 hover:to-slate-500 text-white font-black rounded-2xl text-lg shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2 touch-none"
            >
              <ChevronLeft className="w-7 h-7" />
              <span>IZQUIERDA</span>
            </button>
            <button
              onPointerDown={() => {
                keysRef.current.right = true;
              }}
              onPointerUp={() => {
                keysRef.current.right = false;
              }}
              onPointerLeave={() => {
                keysRef.current.right = false;
              }}
              className="py-5 bg-gradient-to-r from-slate-700 to-slate-600 hover:from-slate-600 hover:to-slate-500 text-white font-black rounded-2xl text-lg shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2 touch-none"
            >
              <span>DERECHA</span>
              <ChevronRight className="w-7 h-7" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-1 text-center text-xs text-slate-400 px-2 max-w-[420px] mx-auto">
            <span>Táctil: arrastra el dedo por la pista o usa IZQUIERDA / DERECHA</span>
            <span>Teclado: Flechas ← → · A · D</span>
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
              {won ? '¡Paredes Derribadas!' : '¡Fin de la Partida!'}
            </h2>
            <p className="text-slate-300 text-sm mt-1">
              {won
                ? 'Has superado todas las pantallas. Gran trabajo de reflejos y atención'
                : 'Se han acabado las vidas. ¡Vuelve a intentarlo, cada vez irás mejor!'}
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
              <span>Cómo se juega a Rompe Paredes</span>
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
              • <strong>Mover la barra:</strong> arrastra el ratón o el dedo por la pista, o usa las
              flechas <strong>←</strong> y <strong>→</strong> (también A y D).
            </li>
            <li>
              • <strong>Objetivo:</strong> rompe todos los ladrillos sin que la pelota caiga por abajo.
              Tienes 3 vidas.
            </li>
            <li>
              • <strong>Fase 1:</strong> rompe ladrillos clásico y tranquilo. Cada pantalla añade un par
              de ladrillos. Sin cuervo.
            </li>
            <li>
              • <strong>Fase 2:</strong> más ladrillos y un <strong>cuervo</strong> que cruza la pantalla.
              Haz <strong>clic sobre él</strong> para eliminarlo y ganar puntos extra.
            </li>
            <li>
              • <strong>Fase 3:</strong> el cuervo aparece menos veces, pero cada clic sobre él
              <strong> da la vuelta al juego</strong>: los ladrillos pasan abajo y tu barra sube arriba,
              y la pelota se vuelve a servir. Atento a la nueva orientación.
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};
