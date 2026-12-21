import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  RotateCcw,
  Trophy,
  ArrowLeft,
  Pause,
  HelpCircle,
  ShieldCheck,
  Volume2,
  Heart,
  ArrowUp,
  Bird,
  CheckCircle2,
  AlertTriangle,
  Wind,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

type Level = 1 | 2 | 3;

interface Pipe {
  id: number;
  x: number;
  gapY: number;
  passed: boolean;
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
  gravity: number;
}

interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  vy: number;
}

interface Cloud {
  x: number;
  y: number;
  w: number;
  h: number;
  alpha: number;
  speed: number;
}

interface LevelConfig {
  gravity: number;
  flap: number;
  terminalFall: number;
  pipeSpeed: number;
  gap: number; // altura del hueco entre tuberías
  spacing: number; // separación horizontal entre tuberías
  lives: number;
  forgiveness: number; // margen extra de colisión (hitbox más indulgente)
  target: number;
}

// ---------------------------------------------------------------------------
// Espacio virtual de juego (900 x 560). El lienzo escala de forma responsiva.
// ---------------------------------------------------------------------------
const V_WIDTH = 900;
const V_HEIGHT = 560;
const GROUND_Y = 486;
const CEIL_Y = 0;
const PLAYER_X = 250;
const PLAYER_R = 20;
const PIPE_W = 78;
const HIT_INVULN_MS = 1600;

const LEVEL_CONFIGS: Record<Level, LevelConfig> = {
  // Nivel 1: muy fácil. Todo lento, huecos enormes y 3 vidas.
  1: {
    gravity: 780,
    flap: -300,
    terminalFall: 360,
    pipeSpeed: 130,
    gap: 320,
    spacing: 430,
    lives: 3,
    forgiveness: 10,
    target: 10,
  },
  // Nivel 2: ritmo intermedio y 2 vidas.
  2: {
    gravity: 1020,
    flap: -370,
    terminalFall: 520,
    pipeSpeed: 170,
    gap: 262,
    spacing: 380,
    lives: 2,
    forgiveness: 6,
    target: 15,
  },
  // Nivel 3: como el clásico, pero algo más permisivo (huecos y velocidad algo menores).
  3: {
    gravity: 1260,
    flap: -420,
    terminalFall: 650,
    pipeSpeed: 205,
    gap: 218,
    spacing: 330,
    lives: 1,
    forgiveness: 3,
    target: 20,
  },
};

// ---------------------------------------------------------------------------
// El mismo personaje del juego de los globos, pero tumbado en horizontal,
// mirando hacia la derecha y con la capa al viento.
// ---------------------------------------------------------------------------
function drawFlyingGrandpa(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  time: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const w1 = Math.sin(time * 0.010) * 7;
  const w2 = Math.cos(time * 0.013) * 6;

  // ---- Capa al viento (detrás del cuerpo) ----
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(10, -12);
  ctx.quadraticCurveTo(-20, -36 + w1, -56, -20 + w1);
  ctx.quadraticCurveTo(-38, -8 + w2, -68, 2 + w2);
  ctx.quadraticCurveTo(-34, 8 + w1, -22, 18);
  ctx.quadraticCurveTo(-6, 16, 8, 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 83, 9, 0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // ---- Piernas (hacia atrás) ----
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.roundRect(-46, -10, 26, 9, 4);
  ctx.roundRect(-44, 1, 24, 9, 4);
  ctx.fill();

  // Zapatos
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-56, -11, 12, 10, 4);
  ctx.roundRect(-54, 0, 12, 10, 4);
  ctx.fill();

  // ---- Torso ----
  const bodyGrad = ctx.createLinearGradient(0, -16, 0, 16);
  bodyGrad.addColorStop(0, '#38bdf8');
  bodyGrad.addColorStop(1, '#0284c7');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-28, -15, 50, 30, 12);
  ctx.fill();

  // Cinturón
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.roundRect(-24, -2, 34, 5, 2);
  ctx.fill();

  // ---- Brazo extendido hacia delante ----
  ctx.save();
  ctx.translate(14, -10);
  ctx.rotate(-0.42);
  ctx.fillStyle = '#f6c9a8';
  ctx.beginPath();
  ctx.roundRect(0, -5, 30, 10, 5);
  ctx.fill();
  ctx.restore();

  // ---- Cabeza (al frente) ----
  ctx.fillStyle = '#f6c9a8';
  ctx.beginPath();
  ctx.arc(28, -14, 13, 0, Math.PI * 2);
  ctx.fill();

  // Pelo
  ctx.fillStyle = '#4b2e1e';
  ctx.beginPath();
  ctx.arc(28, -17, 13, Math.PI * 1.02, Math.PI * 2.05);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(21, -24, 5, 0, Math.PI * 2);
  ctx.arc(29, -26, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Ojo (vista de perfil) y ceja
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(33, -15, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(29, -20);
  ctx.lineTo(37, -20);
  ctx.stroke();

  // Sonrisa
  ctx.beginPath();
  ctx.arc(33, -10, 5, 0.15 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Tuberías
// ---------------------------------------------------------------------------
function drawPipe(ctx: CanvasRenderingContext2D, x: number, gapY: number, gap: number) {
  const topH = Math.max(0, gapY - gap / 2);
  const bottomY = gapY + gap / 2;
  const bottomH = Math.max(0, GROUND_Y - bottomY);

  const pipeGrad = (y0: number, y1: number, flipped: boolean) => {
    const g = ctx.createLinearGradient(x, y0, x + PIPE_W, y1);
    if (flipped) {
      g.addColorStop(0, '#15803d');
      g.addColorStop(0.3, '#4ade80');
      g.addColorStop(0.6, '#22c55e');
      g.addColorStop(1, '#166534');
    } else {
      g.addColorStop(0, '#15803d');
      g.addColorStop(0.3, '#4ade80');
      g.addColorStop(0.6, '#22c55e');
      g.addColorStop(1, '#166534');
    }
    return g;
  };

  // Tubería superior
  if (topH > 0) {
    ctx.fillStyle = pipeGrad(0, topH, true);
    ctx.fillRect(x, 0, PIPE_W, topH);
    ctx.fillStyle = '#166534';
    ctx.fillRect(x + PIPE_W - 12, 0, 12, topH);
    // Boquilla
    ctx.fillStyle = pipeGrad(0, 0, true);
    ctx.fillRect(x - 6, topH - 26, PIPE_W + 12, 26);
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 6, topH - 26, PIPE_W + 12, 26);
  }

  // Tubería inferior
  if (bottomH > 0) {
    ctx.fillStyle = pipeGrad(bottomY, GROUND_Y, false);
    ctx.fillRect(x, bottomY, PIPE_W, bottomH);
    ctx.fillStyle = '#166534';
    ctx.fillRect(x + PIPE_W - 12, bottomY, 12, bottomH);
    // Boquilla
    ctx.fillStyle = pipeGrad(bottomY, bottomY, false);
    ctx.fillRect(x - 6, bottomY, PIPE_W + 12, 26);
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 6, bottomY, PIPE_W + 12, 26);
  }
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function circleHitsRect(cx: number, cy: number, r: number, rect: Rect): boolean {
  const nearestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const nearestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < r * r;
}

export const AbueloVoladorGame: React.FC<BaseGameProps> = ({
  longDescription,
  onBackToMenu,
  onGameCompleted,
}) => {
  const [level, setLevel] = useState<Level>(1);
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');
  const [score, setScore] = useState<number>(0);
  const [pipes, setPipes] = useState<number>(0);
  const [lives, setLives] = useState<number>(3);
  const [stars, setStars] = useState<number>(0);
  const [showHelp, setShowHelp] = useState<boolean>(false);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'playing',
    keepAwake: gameState === 'playing',
    onHidden: () => setGameState('paused'),
  });

  const cfg = LEVEL_CONFIGS[level];

  // Refs del motor
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const pipesRef = useRef<Pipe[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const shakeRef = useRef<number>(0);
  const groundOffsetRef = useRef<number>(0);

  const playerRef = useRef<{ y: number; vy: number; invulnUntil: number }>({
    y: V_HEIGHT * 0.42,
    vy: 0,
    invulnUntil: 0,
  });

  // La partida no arranca hasta el primer aleteo
  const startedRef = useRef<boolean>(false);

  const cloudsRef = useRef<Cloud[]>(
    (() => {
      const clouds: Cloud[] = [];
      const make = (count: number, speed: number, alpha: number, scale: number) => {
        for (let i = 0; i < count; i++) {
          clouds.push({
            x: Math.random() * V_WIDTH,
            y: 40 + Math.random() * (GROUND_Y - 170),
            w: (110 + Math.random() * 110) * scale,
            h: (30 + Math.random() * 20) * scale,
            alpha,
            speed,
          });
        }
      };
      make(5, 18, 0.4, 1.4);
      make(4, 38, 0.5, 1.0);
      make(3, 62, 0.6, 0.7);
      return clouds;
    })()
  );

  // -------------------------------------------------------------------------
  // Narración por voz
  // -------------------------------------------------------------------------
  const speakInstruction = useCallback(() => {
    let msg = '';
    if (level === 1) {
      msg = 'Nivel Fácil: el abuelo vuela muy despacio y los huecos entre tuberías son enormes. Toca la pantalla para dar un aleteo y pasar por el hueco. Tienes tres vidas.';
    } else if (level === 2) {
      msg = 'Nivel Medio: las tuberías van un poco más rápidas y los huecos son más pequeños. Tienes dos vidas.';
    } else {
      msg = 'Nivel Experto: como el juego clásico, pero un poco más fácil. Vuelas más rápido y solo tienes una vida: si chocas, se acaba la partida.';
    }
    speech.speak(msg);
  }, [level]);

  // -------------------------------------------------------------------------
  // Efectos
  // -------------------------------------------------------------------------
  const addParticles = (x: number, y: number, color: string, count = 12, gravity = 400) => {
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
        life: 0.35 + Math.random() * 0.45,
        gravity,
      });
    }
  };

  const addFloatingText = (x: number, y: number, text: string, color: string) => {
    floatingTextsRef.current.push({
      id: Date.now() + Math.random(),
      x,
      y,
      text,
      color,
      alpha: 1,
      vy: -55,
    });
  };

  // -------------------------------------------------------------------------
  // Aparición de tuberías
  // -------------------------------------------------------------------------
  const spawnPipe = useCallback(() => {
    const half = cfg.gap / 2;
    const minY = half + 70;
    const maxY = GROUND_Y - half - 70;
    const gapY = minY + Math.random() * Math.max(0, maxY - minY);
    pipesRef.current.push({
      id: Date.now() + Math.random(),
      x: V_WIDTH + PIPE_W,
      gapY,
      passed: false,
    });
  }, [cfg]);

  // -------------------------------------------------------------------------
  // Aleteo
  // -------------------------------------------------------------------------
  const doFlap = useCallback(() => {
    if (gameState !== 'playing') return;
    const p = playerRef.current;

    if (!startedRef.current) {
      startedRef.current = true;
      addFloatingText(PLAYER_X + 40, p.y - 40, '¡Vuela!', '#7dd3fc');
    }

    p.vy = cfg.flap;
    sound.playTone(560, 'triangle', 0.09);
    addParticles(PLAYER_X - 22, p.y + 10, 'rgba(255, 255, 255, 0.85)', 5, 160);
  }, [gameState, cfg.flap]);

  // -------------------------------------------------------------------------
  // Inicio de partida
  // -------------------------------------------------------------------------
  const handleStartGame = () => {
    sound.playClick();
    setScore(0);
    setPipes(0);
    setLives(cfg.lives);
    setStars(0);

    pipesRef.current = [];
    particlesRef.current = [];
    floatingTextsRef.current = [];
    shakeRef.current = 0;
    groundOffsetRef.current = 0;
    startedRef.current = false;

    playerRef.current = { y: V_HEIGHT * 0.42, vy: 0, invulnUntil: 0 };
    lastTimeRef.current = performance.now();
    setGameState('playing');
  };

  // -------------------------------------------------------------------------
  // Fin de partida
  // -------------------------------------------------------------------------
  const finishGame = useCallback(
    (currentPipes: number, currentLives: number) => {
      const finalScore = currentPipes * 100;
      const ratio = currentPipes / cfg.target;
      let earnedStars = 0;
      if (ratio >= 1) earnedStars = currentLives === cfg.lives ? 3 : 2;
      else if (ratio >= 0.6) earnedStars = 2;
      else if (ratio >= 0.3) earnedStars = 1;

      setScore(finalScore);
      setStars(earnedStars);
      setGameState('gameover');
      storage.recordGameCompletion('abuelo-volador', finalScore, earnedStars);
      if (onGameCompleted) onGameCompleted(finalScore, earnedStars);
      if (earnedStars >= 2) sound.playVictory();
      else sound.playSuccess();
    },
    [cfg.target, cfg.lives, onGameCompleted]
  );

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

    let localScore = score;
    let localPipes = pipes;
    let localLives = lives;
    let readyBob = 0;

    const gameLoop = (timestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.033);
      lastTimeRef.current = timestamp;

      const p = playerRef.current;
      const started = startedRef.current;
      let invulnerable = timestamp < p.invulnUntil;

      // --------------------------- FÍSICA DEL ABUELO ---------------------------
      if (!started) {
        // Antes del primer aleteo flota tranquilamente, sin caer
        readyBob += dt;
        p.y = V_HEIGHT * 0.42 + Math.sin(readyBob * 2.2) * 10;
        p.vy = 0;
      } else {
        p.vy += cfg.gravity * dt;
        if (p.vy > cfg.terminalFall) p.vy = cfg.terminalFall;
        p.y += p.vy * dt;

        if (p.y - PLAYER_R < CEIL_Y + 2) {
          p.y = CEIL_Y + PLAYER_R + 2;
          p.vy = Math.max(p.vy, 0);
        }
      }

      const playerRect: Rect = {
        x: PLAYER_X - PLAYER_R + cfg.forgiveness,
        y: p.y - PLAYER_R + cfg.forgiveness,
        w: (PLAYER_R - cfg.forgiveness) * 2,
        h: (PLAYER_R - cfg.forgiveness) * 2,
      };

      // ------------------------- APARICIÓN DE TUBERÍAS -------------------------
      if (started) {
        if (pipesRef.current.length === 0) {
          spawnPipe();
        } else {
          const last = pipesRef.current[pipesRef.current.length - 1];
          if (last.x < V_WIDTH - cfg.spacing) spawnPipe();
        }
      }

      // --------------------------- MOVER TUBERÍAS -----------------------------
      const remaining: Pipe[] = [];
      let hit = false;
      const speed = started ? cfg.pipeSpeed : 0;

      for (const pipe of pipesRef.current) {
        pipe.x -= speed * dt;

        if (!invulnerable) {
          const topRect: Rect = {
            x: pipe.x,
            y: 0,
            w: PIPE_W,
            h: Math.max(0, pipe.gapY - cfg.gap / 2),
          };
          const bottomRect: Rect = {
            x: pipe.x,
            y: pipe.gapY + cfg.gap / 2,
            w: PIPE_W,
            h: Math.max(0, GROUND_Y - (pipe.gapY + cfg.gap / 2)),
          };
          if (circleHitsRect(PLAYER_X, p.y, PLAYER_R, topRect) ||
              circleHitsRect(PLAYER_X, p.y, PLAYER_R, bottomRect)) {
            hit = true;
          }
        }

        if (!pipe.passed && pipe.x + PIPE_W < PLAYER_X - PLAYER_R) {
          pipe.passed = true;
          localPipes += 1;
          localScore += 100;
          setPipes(localPipes);
          setScore(localScore);
          sound.playTone(600 + Math.min(localPipes, 12) * 35, 'sine', 0.1);
          addFloatingText(PLAYER_X + 60, p.y - 30, '+100', '#fbbf24');
          addParticles(PLAYER_X + 34, p.y, '#fde047', 6, 220);
        }

        if (pipe.x > -PIPE_W - 40) remaining.push(pipe);
      }

      // ------------------------------ CHOQUES --------------------------------
      if (hit) {
        sound.playError();
        sound.playTone(120, 'sawtooth', 0.28);
        addParticles(PLAYER_X + PLAYER_R, p.y, '#22c55e', 24, 480);
        addParticles(PLAYER_X + PLAYER_R, p.y, '#f8fafc', 12, 420);
        shakeRef.current = 1;
        localLives = Math.max(0, localLives - 1);
        setLives(localLives);

        if (localLives > 0) {
          addFloatingText(PLAYER_X + 70, p.y - 34, '-1 vida', '#f87171');
          // Respiro: se limpian las tuberías y el abuelo se recoloca
          pipesRef.current = [];
          p.y = V_HEIGHT * 0.42;
          p.vy = 0;
          p.invulnUntil = timestamp + HIT_INVULN_MS;
          invulnerable = true;
        }
      }

      // ------------------------------- SUELO ---------------------------------
      if (!hit && started && p.y + PLAYER_R >= GROUND_Y) {
        sound.playError();
        addParticles(PLAYER_X, GROUND_Y, '#a3e635', 18, 260);
        shakeRef.current = 1.2;
        localLives = Math.max(0, localLives - 1);
        setLives(localLives);
        if (localLives > 0) {
          addFloatingText(PLAYER_X + 70, GROUND_Y - 60, '-1 vida', '#f87171');
          pipesRef.current = [];
          p.y = V_HEIGHT * 0.42;
          p.vy = 0;
          p.invulnUntil = timestamp + HIT_INVULN_MS;
        } else {
          p.y = GROUND_Y - PLAYER_R;
          p.vy = 0;
        }
      }

      if (!hit || localLives > 0) {
        pipesRef.current = remaining;
      }

      // ------------------------- DESPLAZAMIENTO DEL SUELO ---------------------
      groundOffsetRef.current = (groundOffsetRef.current + speed * dt) % 60;

      // ------------------------------ PARTÍCULAS ------------------------------
      const remainingParticles: Particle[] = [];
      for (const part of particlesRef.current) {
        part.vy += part.gravity * dt;
        part.x += part.vx * dt;
        part.y += part.vy * dt;
        part.alpha -= dt / part.life;
        if (part.alpha > 0) remainingParticles.push(part);
      }
      particlesRef.current = remainingParticles;

      const remainingTexts: FloatingText[] = [];
      for (const ft of floatingTextsRef.current) {
        ft.y += ft.vy * dt;
        ft.alpha -= dt * 1.1;
        if (ft.alpha > 0) remainingTexts.push(ft);
      }
      floatingTextsRef.current = remainingTexts;

      // =======================================================================
      // RENDER
      // =======================================================================
      ctx.clearRect(0, 0, V_WIDTH, V_HEIGHT);
      ctx.save();

      if (shakeRef.current > 0) {
        const s = shakeRef.current * 8;
        ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
        shakeRef.current = Math.max(0, shakeRef.current - dt * 3);
      }

      // ---- Cielo ----
      const sky = ctx.createLinearGradient(0, 0, 0, V_HEIGHT);
      sky.addColorStop(0, '#0369a1');
      sky.addColorStop(0.45, '#38bdf8');
      sky.addColorStop(0.8, '#bae6fd');
      sky.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = sky;
      ctx.fillRect(-20, -20, V_WIDTH + 40, V_HEIGHT + 40);

      // Sol
      ctx.save();
      ctx.shadowColor = 'rgba(254, 240, 138, 0.7)';
      ctx.shadowBlur = 40;
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(760, 92, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Colinas lejanas
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.quadraticCurveTo(150, 300, 320, GROUND_Y);
      ctx.quadraticCurveTo(430, 330, 570, GROUND_Y);
      ctx.quadraticCurveTo(720, 290, V_WIDTH, GROUND_Y);
      ctx.lineTo(V_WIDTH, V_HEIGHT);
      ctx.lineTo(0, V_HEIGHT);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.quadraticCurveTo(220, 370, 440, GROUND_Y);
      ctx.quadraticCurveTo(660, 390, V_WIDTH, GROUND_Y);
      ctx.lineTo(V_WIDTH, V_HEIGHT);
      ctx.lineTo(0, V_HEIGHT);
      ctx.closePath();
      ctx.fill();

      // ---- Nubes (se desplazan hacia la izquierda) ----
      for (const c of cloudsRef.current) {
        c.x -= (c.speed + speed * 0.25) * dt;
        if (c.x + c.w < -40) {
          c.x = V_WIDTH + c.w;
          c.y = 40 + Math.random() * (GROUND_Y - 170);
        }
        ctx.globalAlpha = c.alpha;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.w * 0.5, c.h * 0.5, 0, 0, Math.PI * 2);
        ctx.ellipse(c.x - c.w * 0.26, c.y + c.h * 0.12, c.w * 0.3, c.h * 0.36, 0, 0, Math.PI * 2);
        ctx.ellipse(c.x + c.w * 0.28, c.y + c.h * 0.1, c.w * 0.32, c.h * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // ---- Tuberías ----
      for (const pipe of pipesRef.current) {
        drawPipe(ctx, pipe.x, pipe.gapY, cfg.gap);
      }

      // ---- Suelo ----
      const groundGrad = ctx.createLinearGradient(0, GROUND_Y, 0, V_HEIGHT);
      groundGrad.addColorStop(0, '#65a30d');
      groundGrad.addColorStop(1, '#1a2e05');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, GROUND_Y, V_WIDTH, V_HEIGHT - GROUND_Y);
      ctx.strokeStyle = 'rgba(163, 230, 53, 0.7)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(V_WIDTH, GROUND_Y);
      ctx.stroke();

      ctx.fillStyle = 'rgba(132, 204, 22, 0.55)';
      for (let x = -60; x < V_WIDTH + 60; x += 60) {
        const gx = x - groundOffsetRef.current;
        ctx.beginPath();
        ctx.moveTo(gx, GROUND_Y + 8);
        ctx.lineTo(gx + 30, GROUND_Y + 8);
        ctx.lineTo(gx + 15, GROUND_Y + 26);
        ctx.closePath();
        ctx.fill();
      }

      // ---- El abuelo volador ----
      const angle = started ? Math.max(-0.42, Math.min(0.95, p.vy / 620)) : -0.06;
      ctx.save();
      if (invulnerable) {
        ctx.globalAlpha = 0.45 + Math.abs(Math.sin(timestamp * 0.02)) * 0.45;
      }
      // Estela de viento
      ctx.globalAlpha *= 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const oy = -8 + i * 9;
        const len = 34 + Math.sin(timestamp * 0.01 + i) * 12;
        ctx.beginPath();
        ctx.moveTo(PLAYER_X - 46, p.y + oy);
        ctx.lineTo(PLAYER_X - 46 - len, p.y + oy);
        ctx.stroke();
      }
      ctx.globalAlpha = invulnerable ? 0.45 + Math.abs(Math.sin(timestamp * 0.02)) * 0.45 : 1;
      drawFlyingGrandpa(ctx, PLAYER_X, p.y, angle, timestamp);
      ctx.restore();

      // ---- Partículas ----
      for (const part of particlesRef.current) {
        ctx.globalAlpha = Math.max(0, part.alpha);
        ctx.fillStyle = part.color;
        ctx.beginPath();
        ctx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // ---- Textos flotantes ----
      for (const ft of floatingTextsRef.current) {
        ctx.globalAlpha = Math.max(0, ft.alpha);
        ctx.fillStyle = ft.color;
        ctx.font = 'black 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
        ctx.shadowBlur = 5;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = 1;

      // ---- Instrucción inicial ----
      if (!started) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.beginPath();
        ctx.roundRect(V_WIDTH / 2 - 260, 120, 520, 74, 18);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'black 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Toca la pantalla para aletear', V_WIDTH / 2, 152);
        ctx.font = 'bold 17px sans-serif';
        ctx.fillStyle = '#bae6fd';
        ctx.fillText('y pasar por el hueco de las tuberías', V_WIDTH / 2, 180);
      }

      ctx.restore();

      if (localLives <= 0 && (hit || (started && p.y + PLAYER_R >= GROUND_Y))) {
        finishGame(localPipes, 0);
      } else {
        animFrameRef.current = requestAnimationFrame(gameLoop);
      }
    };

    animFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState, level, cfg, spawnPipe, finishGame]);

  // -------------------------------------------------------------------------
  // Entradas: teclado
  // -------------------------------------------------------------------------
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        doFlap();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [doFlap]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    doFlap();
  };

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
              <Bird className="w-6 h-6 text-sky-400" />
              <span>El Abuelo Volador</span>
            </h1>
            <span className="text-xs font-bold text-amber-400">
              Coordinación y Reflejos Arcade
            </span>
          </div>
        </div>

        {gameState === 'playing' && (
          <div className="flex items-center gap-4 bg-slate-850 px-4 py-2 rounded-xl border border-slate-750">
            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Puntos</span>
              <span className="text-xl font-black text-amber-400 font-mono">{score}</span>
            </div>

            <div className="w-px h-8 bg-slate-700" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Tuberías</span>
              <span className="text-xl font-black text-emerald-400 font-mono">
                {pipes}/{cfg.target}
              </span>
            </div>

            <div className="w-px h-8 bg-slate-700" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Vidas</span>
              <div className="flex items-center gap-0.5">
                {Array.from({ length: cfg.lives }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`w-4 h-4 ${i < lives ? 'fill-rose-500 text-rose-500' : 'text-slate-600'}`}
                  />
                ))}
              </div>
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
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-sky-400/20 text-sky-400 shadow-lg mb-2 border border-sky-400/30">
              <Bird className="w-8 h-8" />
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white">¡A volar con el abuelo!</h2>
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
                  🟢 Nivel 1 · Fácil
                </span>
                <h3 className="text-lg font-black text-white">Vuelo Muy Tranquilo</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Todo va despacio y los huecos son <strong>enormes</strong>. Además tienes{' '}
                  <strong>3 vidas</strong>: si chocas, no se acaba la partida.
                </p>
              </div>
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Objetivo: 10 tuberías · 3 vidas</span>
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
                  🔵 Nivel 2 · Medio
                </span>
                <h3 className="text-lg font-black text-white">A Buen Ritmo</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  El abuelo vuela algo más rápido y los huecos se estrechan. Tienes{' '}
                  <strong>2 vidas</strong>.
                </p>
              </div>
              <div className="text-xs text-blue-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Objetivo: 15 tuberías · 2 vidas</span>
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
                  🔴 Nivel 3 · Experto
                </span>
                <h3 className="text-lg font-black text-white">Como el Clásico</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  La experiencia del juego original, pero un poco más fácil. Con{' '}
                  <strong>una sola vida</strong>: un choque y se acaba.
                </p>
              </div>
              <div className="text-xs text-rose-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <AlertTriangle className="w-4 h-4" />
                <span>Objetivo: 20 tuberías · 1 vida</span>
              </div>
            </button>
          </div>

          {/* Botón de inicio */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <button
              onClick={handleStartGame}
              className="w-full sm:w-auto px-10 py-4 bg-gradient-to-r from-sky-400 via-sky-300 to-sky-400 hover:from-sky-300 hover:to-sky-400 text-slate-950 font-black rounded-2xl text-lg shadow-xl hover:shadow-sky-400/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
            >
              <Play className="w-6 h-6 fill-slate-950" />
              <span>COMENZAR PARTIDA ({cfg.target} tuberías)</span>
            </button>
          </div>
        </div>
      )}

      {/* VISTA 2: ARENA DE JUEGO */}
      {gameState === 'playing' && (
        <div className="space-y-4">
          <div className="relative rounded-3xl overflow-hidden border-2 border-slate-700 shadow-2xl bg-slate-950 flex justify-center">
            <canvas
              ref={canvasRef}
              width={V_WIDTH}
              height={V_HEIGHT}
              onPointerDown={handlePointerDown}
              className="w-full max-w-[900px] h-auto aspect-[900/560] touch-none cursor-pointer"
            />
          </div>

          {/* Instrucción de juego (fuera del lienzo para no tapar la arena) */}
          <p className="flex items-center justify-center gap-1.5 text-center text-xs sm:text-sm font-bold text-sky-300/90 px-2">
            <Wind className="w-4 h-4 shrink-0" />
            <span>Toca para aletear · Espacio o Flecha ↑</span>
          </p>

          {/* Botón grande de aleteo (accesibilidad táctil) */}
          <button
            onClick={doFlap}
            className="w-full max-w-[900px] mx-auto py-6 bg-gradient-to-r from-sky-400 to-sky-300 hover:from-sky-300 hover:to-sky-200 text-slate-950 font-black rounded-2xl text-xl shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
          >
            <ArrowUp className="w-7 h-7" />
            <span>ALETEAR</span>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs text-slate-400 px-2">
            <span>Táctil: toca la pantalla o el botón ALETEAR</span>
            <span>Teclado: Espacio · Flecha ↑ · W</span>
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
                lastTimeRef.current = performance.now();
                setGameState('playing');
              }}
              className="w-full py-3.5 bg-sky-400 hover:bg-sky-300 text-slate-950 font-black rounded-xl text-base cursor-pointer"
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
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-sky-400/20 text-sky-400 mb-2 border border-sky-400/40">
            <Trophy className="w-8 h-8" />
          </div>

          <div>
            <h2 className="text-3xl font-black text-white">
              {pipes >= cfg.target ? '¡Ronda Superada!' : '¡Ronda Finalizada!'}
            </h2>
            <p className="text-slate-300 text-sm mt-1">
              {pipes >= cfg.target
                ? 'El abuelo ha cruzado todas las tuberías. ¡Magnífico vuelo!'
                : 'Buen intento. Cada vez durarás más en el aire.'}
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
              <span className="text-xs text-slate-400 uppercase font-bold block">Tuberías</span>
              <span className="text-2xl font-black text-emerald-400">
                {pipes}/{cfg.target}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">Vidas</span>
              <span className="text-2xl font-black text-rose-400">{lives}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <button
              onClick={handleStartGame}
              className="w-full px-5 py-4 bg-sky-400 hover:bg-sky-300 text-slate-950 font-black rounded-xl text-base shadow-lg transition active:scale-98 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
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
              Cambiar Nivel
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
              <span>Cómo se juega a El Abuelo Volador</span>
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
              • <strong>Aletear:</strong> toca la pantalla, pulsa el botón ALETEAR o la barra
              espaciadora. Cada aleteo da un impulso hacia arriba.
            </li>
            <li>
              • <strong>Objetivo:</strong> pasar por los huecos de las tuberías verdes. Cada hueco
              superado suma +100 puntos.
            </li>
            <li>
              • <strong>Choques:</strong> si tocas una tubería o el suelo pierdes una vida. En los
              niveles 1 y 2 la partida continúa con una pequeña tregua; en el nivel 3 solo tienes una
              vida.
            </li>
            <li>
              • <strong>Nivel 1:</strong> todo muy lento y huecos enormes (3 vidas).{' '}
              <strong>Nivel 2:</strong> ritmo medio (2 vidas). <strong>Nivel 3:</strong> como el
              clásico, algo más fácil (1 vida).
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};
