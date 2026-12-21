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
  ChevronLeft,
  ChevronRight,
  Wind,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

type Level = 1 | 2 | 3;

interface Balloon {
  id: number;
  x0: number; // posición base horizontal dentro del carril
  y: number;
  r: number;
  base: string;
  light: string;
  dark: boolean; // globo negro: empuja hacia abajo
  phase: number;
  wobble: number;
  speed: number;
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

interface Streak {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

interface PlayerState {
  x: number;
  feetY: number;
  vy: number;
  vx: number;
  floatUntil: number; // tiempo hasta el que el globo "sujeta" al jugador
}

interface LevelConfig {
  fallSpeed: number; // velocidad terminal de caída
  fallAccel: number;
  lift: number; // impulso hacia arriba al agarrar un globo
  floatMs: number; // duración del "planeo" tras agarrar
  balloonSpeed: number; // velocidad de subida de los globos
  spawnMin: number;
  spawnMax: number;
  bothSidesChance: number;
  wobble: number;
  catchBonus: number;
  darkChance: number;
  moveSpeed: number;
  target: number;
}

// ---------------------------------------------------------------------------
// Espacio virtual de juego (formato retrato). El lienzo escala de forma responsiva.
// ---------------------------------------------------------------------------
const V_WIDTH = 560;
const V_HEIGHT = 760;
const GROUND_Y = V_HEIGHT - 46;
const TOP_LIMIT = 70;
const PLAYER_R = 20;
const PLAYER_H = 48;
const LANE_LEFT = V_WIDTH * 0.17;
const LANE_RIGHT = V_WIDTH * 0.83;
const BALLOON_R = 22;

const BALLOON_COLORS = [
  { base: '#ef4444', light: '#fca5a5' },
  { base: '#3b82f6', light: '#bfdbfe' },
  { base: '#f59e0b', light: '#fde68a' },
  { base: '#22c55e', light: '#bbf7d0' },
  { base: '#a855f7', light: '#e9d5ff' },
  { base: '#ec4899', light: '#fbcfe8' },
];
const DARK_BALLOON = { base: '#1f2937', light: '#64748b' };

const LEVEL_CONFIGS: Record<Level, LevelConfig> = {
  // Nivel 1: un globo por vez, alternando lados, todo muy lento y generoso.
  1: {
    fallSpeed: 36,
    fallAccel: 110,
    lift: 210,
    floatMs: 1400,
    balloonSpeed: 100,
    spawnMin: 2.1,
    spawnMax: 2.9,
    bothSidesChance: 0,
    wobble: 0,
    catchBonus: 14,
    darkChance: 0,
    moveSpeed: 330,
    target: 15,
  },
  // Nivel 2: a veces dos globos a la vez, derivan lateralmente y hay que cruzar la pantalla.
  2: {
    fallSpeed: 48,
    fallAccel: 120,
    lift: 205,
    floatMs: 1250,
    balloonSpeed: 132,
    spawnMin: 1.5,
    spawnMax: 2.2,
    bothSidesChance: 0.28,
    wobble: 12,
    catchBonus: 2,
    darkChance: 0,
    moveSpeed: 350,
    target: 22,
  },
  // Nivel 3: globos rápidos y frecuentes + globos negros que empujan hacia abajo.
  3: {
    fallSpeed: 60,
    fallAccel: 130,
    lift: 200,
    floatMs: 1100,
    balloonSpeed: 165,
    spawnMin: 1.0,
    spawnMax: 1.6,
    bothSidesChance: 0.45,
    wobble: 22,
    catchBonus: -6,
    darkChance: 0.28,
    moveSpeed: 370,
    target: 30,
  },
};

export const GloboAscensoGame: React.FC<BaseGameProps> = ({
  longDescription,
  onBackToMenu,
  onGameCompleted,
}) => {
  const [level, setLevel] = useState<Level>(1);
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'playing',
    keepAwake: gameState === 'playing',
    onHidden: () => setGameState('paused'),
  });
  const [score, setScore] = useState<number>(0);
  const [caught, setCaught] = useState<number>(0);
  const [mistakes, setMistakes] = useState<number>(0);
  const [stars, setStars] = useState<number>(0);
  const [won, setWon] = useState<boolean>(false);
  const [showHelp, setShowHelp] = useState<boolean>(false);

  const cfg = LEVEL_CONFIGS[level];

  // Refs del motor
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const finishedRef = useRef<boolean>(false);

  const balloonsRef = useRef<Balloon[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const shakeRef = useRef<number>(0);
  const nextSpawnRef = useRef<number>(0);
  const lastSideRef = useRef<'left' | 'right'>('right');

  const playerRef = useRef<PlayerState>({
    x: V_WIDTH / 2,
    feetY: 110,
    vy: 0,
    vx: 0,
    floatUntil: 0,
  });

  const inputRef = useRef<{ left: boolean; right: boolean; pointerX: number | null }>({
    left: false,
    right: false,
    pointerX: null,
  });

  // Fondo con parallax: nubes lejanas, medias y cercanas
  const cloudsRef = useRef<Cloud[]>(
    (() => {
      const clouds: Cloud[] = [];
      const make = (count: number, speed: number, alpha: number, scale: number) => {
        for (let i = 0; i < count; i++) {
          clouds.push({
            x: Math.random() * V_WIDTH,
            y: Math.random() * V_HEIGHT,
            w: (90 + Math.random() * 90) * scale,
            h: (26 + Math.random() * 16) * scale,
            alpha,
            speed,
          });
        }
      };
      make(5, 26, 0.35, 1.5); // lejanas
      make(5, 62, 0.5, 1.05); // medias
      make(4, 118, 0.62, 0.72); // cercanas
      return clouds;
    })()
  );

  // Rayas de velocidad: refuerzan la sensación de caída
  const streaksRef = useRef<Streak[]>(
    Array.from({ length: 46 }).map(() => ({
      x: Math.random() * V_WIDTH,
      y: Math.random() * V_HEIGHT,
      len: 18 + Math.random() * 46,
      speed: 420 + Math.random() * 520,
      alpha: 0.05 + Math.random() * 0.11,
    }))
  );

  // -------------------------------------------------------------------------
  // Narración por voz
  // -------------------------------------------------------------------------
  const speakInstruction = useCallback(() => {
    let msg = '';
    if (level === 1) {
      msg = 'Nivel Fácil: vas cayendo despacio. Muévete a los lados para agarrar los globos que suben. Cada globo te hace subir un poco. Si llegas al suelo, se acaba la partida.';
    } else if (level === 2) {
      msg = 'Nivel Medio: a veces aparecen dos globos a la vez, uno a cada lado. Los globos se mueven de lado a lado y caes más rápido. Elige bien cuál agarrar.';
    } else {
      msg = 'Nivel Experto: los globos van más rápidos y además aparecen globos negros. No toques los globos negros: te empujan hacia el suelo.';
    }
    speech.speak(msg);
  }, [level]);

  // -------------------------------------------------------------------------
  // Efectos
  // -------------------------------------------------------------------------
  const addParticles = (x: number, y: number, color: string, count = 14, gravity = 320) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 150;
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
      vy: -58,
    });
  };

  // -------------------------------------------------------------------------
  // Aparición de globos en los laterales
  // -------------------------------------------------------------------------
  const spawnBalloons = useCallback(() => {
    const both = Math.random() < cfg.bothSidesChance;
    const count = both ? 2 : 1;
    const now = Date.now();

    const createBalloon = (side: 'left' | 'right', index: number): Balloon => {
      const laneX = side === 'left' ? LANE_LEFT : LANE_RIGHT;
      const jitter = (Math.random() - 0.5) * (V_WIDTH * 0.1);
      const isDark = Math.random() < cfg.darkChance;
      const palette = isDark
        ? DARK_BALLOON
        : BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)];
      return {
        id: now + Math.random() + index,
        x0: Math.min(V_WIDTH - 60, Math.max(60, laneX + jitter)),
        y: V_HEIGHT + 50,
        r: BALLOON_R * (isDark ? 1.05 : 1),
        base: palette.base,
        light: palette.light,
        dark: isDark,
        phase: Math.random() * Math.PI * 2,
        wobble: cfg.wobble,
        speed: cfg.balloonSpeed * (0.92 + Math.random() * 0.16),
      };
    };

    if (count === 2) {
      balloonsRef.current.push(createBalloon('left', 0), createBalloon('right', 1));
    } else {
      // Se alterna el lado para que la partida sea equilibrada
      const side: 'left' | 'right' = lastSideRef.current === 'left' ? 'right' : 'left';
      lastSideRef.current = side;
      balloonsRef.current.push(createBalloon(side, 0));
    }
  }, [cfg]);

  // -------------------------------------------------------------------------
  // Inicio de partida
  // -------------------------------------------------------------------------
  const handleStartGame = () => {
    sound.playClick();
    setScore(0);
    setCaught(0);
    setMistakes(0);
    setStars(0);
    setWon(false);

    balloonsRef.current = [];
    particlesRef.current = [];
    floatingTextsRef.current = [];
    shakeRef.current = 0;
    finishedRef.current = false;
    lastSideRef.current = 'right';

    const now = performance.now();
    playerRef.current = {
      x: V_WIDTH / 2,
      feetY: 110,
      vy: 0,
      vx: 0,
      floatUntil: 0,
    };
    inputRef.current = { left: false, right: false, pointerX: null };

    lastTimeRef.current = now;
    nextSpawnRef.current = now + 900;
    setGameState('playing');
  };

  // -------------------------------------------------------------------------
  // Fin de partida
  // -------------------------------------------------------------------------
  const finishGame = useCallback(
    (currentCaught: number, reachedGoal: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      const finalScore = currentCaught * 100;
      const ratio = currentCaught / cfg.target;
      let earnedStars = 0;
      if (reachedGoal || ratio >= 1) earnedStars = 3;
      else if (ratio >= 0.6) earnedStars = 2;
      else if (ratio >= 0.3) earnedStars = 1;

      setScore(finalScore);
      setStars(earnedStars);
      setWon(reachedGoal);
      setGameState('gameover');
      storage.recordGameCompletion('globo-ascenso', finalScore, earnedStars);
      if (onGameCompleted) onGameCompleted(finalScore, earnedStars);
      if (earnedStars >= 2) sound.playVictory();
      else sound.playSuccess();
    },
    [cfg.target, onGameCompleted]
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

    let localCaught = caught;
    let localMistakes = mistakes;

    const gameLoop = (timestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.033);
      lastTimeRef.current = timestamp;

      const p = playerRef.current;
      const input = inputRef.current;

      // --------------------------- MOVIMIENTO HORIZONTAL -------------------------
      let targetVx = 0;
      if (input.pointerX !== null) {
        // Arrastrar: el jugador se mueve hacia el dedo / ratón
        const dx = input.pointerX - p.x;
        if (Math.abs(dx) > 5) {
          targetVx = Math.sign(dx) * Math.min(cfg.moveSpeed, Math.abs(dx) * 7);
        }
      } else {
        if (input.left) targetVx -= cfg.moveSpeed;
        if (input.right) targetVx += cfg.moveSpeed;
      }
      p.vx += (targetVx - p.vx) * Math.min(1, dt * 13);
      p.x += p.vx * dt;
      p.x = Math.max(PLAYER_R + 10, Math.min(V_WIDTH - PLAYER_R - 10, p.x));

      // ------------------------------ CAÍDA / ASCENSO ----------------------------
      const floating = timestamp < p.floatUntil;
      const terminalSpeed = floating ? cfg.fallSpeed * 0.4 : cfg.fallSpeed;
      p.vy += cfg.fallAccel * dt;
      if (p.vy > terminalSpeed) p.vy = terminalSpeed;
      p.feetY += p.vy * dt;

      if (p.feetY < TOP_LIMIT) {
        p.feetY = TOP_LIMIT;
        p.vy = Math.max(0, p.vy);
      }

      const playerRectCenterY = p.feetY - PLAYER_H / 2;

      // ------------------------------- APARICIONES -------------------------------
      if (timestamp >= nextSpawnRef.current) {
        spawnBalloons();
        nextSpawnRef.current =
          timestamp + (cfg.spawnMin + Math.random() * (cfg.spawnMax - cfg.spawnMin)) * 1000;
      }

      // ------------------------------- GLOBOS ------------------------------------
      const remaining: Balloon[] = [];
      let hitGround = false;

      for (const b of balloonsRef.current) {
        b.y -= b.speed * dt;
        b.phase += dt * 1.6;
        const bx = b.x0 + Math.sin(b.phase) * b.wobble;

        const dx = bx - p.x;
        const dy = b.y - playerRectCenterY;
        const threshold = PLAYER_R + b.r + cfg.catchBonus;

        if (dx * dx + dy * dy < threshold * threshold) {
          if (b.dark) {
            // Globo negro: empuja hacia el suelo
            p.vy = Math.max(p.vy, cfg.fallSpeed * 0.6) + 165;
            p.floatUntil = 0;
            localMistakes += 1;
            setMistakes(localMistakes);
            shakeRef.current = 1;
            sound.playError();
            sound.playTone(120, 'sawtooth', 0.25);
            addParticles(bx, b.y, '#334155', 22, 520);
            addParticles(bx, b.y, '#7c3aed', 12, 420);
            addFloatingText(bx, b.y, '¡Globo negro!', '#f87171');
          } else {
            // Globo normal: sube un poco y planea unos instantes
            p.vy = -cfg.lift;
            p.floatUntil = timestamp + cfg.floatMs;
            localCaught += 1;
            setCaught(localCaught);
            setScore(localCaught * 100);
            sound.playTone(520 + Math.min(localCaught, 10) * 45, 'sine', 0.12);
            addParticles(bx, b.y, b.base, 18, 300);
            addParticles(bx, b.y, b.light, 10, 220);
            addFloatingText(bx, b.y - 10, '+100', '#fbbf24');
          }
          continue;
        }

        if (b.y > -b.r * 3) remaining.push(b);
      }
      balloonsRef.current = remaining;

      // ------------------------------ SUELO --------------------------------------
      if (p.feetY >= GROUND_Y) {
        p.feetY = GROUND_Y;
        p.vy = 0;
        hitGround = true;
        addParticles(p.x, GROUND_Y, '#a3e635', 20, 260);
        addParticles(p.x, GROUND_Y, '#64748b', 12, 300);
        sound.playError();
        sound.playTone(90, 'sawtooth', 0.5);
        shakeRef.current = 1.4;
      }

      const reachedGoal = localCaught >= cfg.target;

      // ------------------------------ PARTÍCULAS ---------------------------------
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
        shakeRef.current = Math.max(0, shakeRef.current - dt * 3.2);
      }

      // ---- Cielo ----
      const sky = ctx.createLinearGradient(0, 0, 0, V_HEIGHT);
      sky.addColorStop(0, '#0c4a6e');
      sky.addColorStop(0.4, '#0ea5e9');
      sky.addColorStop(0.78, '#7dd3fc');
      sky.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = sky;
      ctx.fillRect(-20, -20, V_WIDTH + 40, V_HEIGHT + 40);

      // Sol
      ctx.save();
      ctx.shadowColor = 'rgba(254, 240, 138, 0.75)';
      ctx.shadowBlur = 42;
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(V_WIDTH - 96, 96, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // ---- Nubes con parallax (bajan => sensación de descenso) ----
      for (const c of cloudsRef.current) {
        c.y += (c.speed + p.vy * 0.12) * dt;
        if (c.y - c.h > V_HEIGHT + 40) {
          c.y = -c.h - 40;
          c.x = Math.random() * V_WIDTH;
        }
        ctx.globalAlpha = c.alpha;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.w * 0.5, c.h * 0.5, 0, 0, Math.PI * 2);
        ctx.ellipse(c.x - c.w * 0.26, c.y + c.h * 0.1, c.w * 0.3, c.h * 0.36, 0, 0, Math.PI * 2);
        ctx.ellipse(c.x + c.w * 0.28, c.y + c.h * 0.08, c.w * 0.32, c.h * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // ---- Rayas de velocidad ----
      const speedBoost = 1 + Math.min(1.4, Math.max(0, p.vy) / cfg.fallSpeed * 0.6);
      for (const st of streaksRef.current) {
        st.y += st.speed * speedBoost * dt;
        if (st.y - st.len > V_HEIGHT) {
          st.y = -st.len;
          st.x = Math.random() * V_WIDTH;
        }
        ctx.globalAlpha = st.alpha * speedBoost;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x, st.y - st.len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // ---- Medidor de altitud ----
      const altMin = TOP_LIMIT;
      const altRatio = 1 - (p.feetY - altMin) / (GROUND_Y - altMin);
      const barX = 16;
      const barTop = 120;
      const barBottom = GROUND_Y - 60;
      const barW = 14;
      ctx.globalAlpha = 0.85;
      const barGrad = ctx.createLinearGradient(0, barTop, 0, barBottom);
      barGrad.addColorStop(0, '#22c55e');
      barGrad.addColorStop(0.55, '#facc15');
      barGrad.addColorStop(1, '#ef4444');
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.beginPath();
      ctx.roundRect(barX, barTop, barW, barBottom - barTop, 7);
      ctx.fill();
      ctx.fillStyle = barGrad;
      ctx.beginPath();
      ctx.roundRect(barX + 2, barTop + 2, barW - 4, (barBottom - barTop - 4) * Math.max(0, Math.min(1, altRatio)), 5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(barX + barW / 2, barBottom - (barBottom - barTop) * Math.max(0, Math.min(1, altRatio)), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // ---- Suelo ----
      const groundGrad = ctx.createLinearGradient(0, GROUND_Y, 0, V_HEIGHT);
      groundGrad.addColorStop(0, '#4d7c0f');
      groundGrad.addColorStop(1, '#1a2e05');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, GROUND_Y, V_WIDTH, V_HEIGHT - GROUND_Y);

      const lowDanger = altRatio < 0.22;
      ctx.strokeStyle = lowDanger
        ? `rgba(248, 113, 113, ${0.6 + Math.abs(Math.sin(timestamp * 0.008)) * 0.4})`
        : 'rgba(163, 230, 53, 0.6)';
      ctx.lineWidth = lowDanger ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(V_WIDTH, GROUND_Y);
      ctx.stroke();

      // Matas de hierba
      ctx.fillStyle = 'rgba(132, 204, 22, 0.55)';
      for (let x = 6; x < V_WIDTH; x += 26) {
        const h = 7 + ((x * 7919) % 11);
        ctx.beginPath();
        ctx.moveTo(x, GROUND_Y);
        ctx.lineTo(x + 4, GROUND_Y - h);
        ctx.lineTo(x + 8, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      }

      // ---- Globos ----
      for (const b of balloonsRef.current) {
        const bx = b.x0 + Math.sin(b.phase) * b.wobble;
        const sway = Math.sin(timestamp * 0.002 + b.phase) * 7;
        const rx = b.r;
        const ry = b.r * 1.22;

        // Resplandor
        ctx.globalAlpha = b.dark ? 0.3 : 0.28;
        ctx.fillStyle = b.base;
        ctx.beginPath();
        ctx.arc(bx, b.y, b.r * 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Cuerda
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(bx, b.y + ry);
        ctx.quadraticCurveTo(bx + sway, b.y + ry + 16, bx + sway * 1.6, b.y + ry + 34);
        ctx.stroke();

        // Nudo
        ctx.fillStyle = b.base;
        ctx.beginPath();
        ctx.moveTo(bx - 5, b.y + ry - 2);
        ctx.lineTo(bx + 5, b.y + ry - 2);
        ctx.lineTo(bx, b.y + ry + 8);
        ctx.closePath();
        ctx.fill();

        // Cuerpo del globo
        const grad = ctx.createRadialGradient(bx - rx * 0.35, b.y - ry * 0.4, 2, bx, b.y, ry);
        grad.addColorStop(0, b.light);
        grad.addColorStop(0.55, b.base);
        grad.addColorStop(1, b.dark ? '#020617' : b.base);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(bx, b.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Brillo
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(bx - rx * 0.32, b.y - ry * 0.38, rx * 0.24, ry * 0.16, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        if (b.dark) {
          // Aro de aviso y signo de peligro
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.95)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(bx, b.y, rx + 5, ry + 5, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#fecaca';
          ctx.font = 'black 22px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', bx, b.y + 1);
          ctx.textBaseline = 'alphabetic';
        }
      }

      // ---- Jugador ----
      ctx.save();
      ctx.translate(p.x, p.feetY);
      const tilt = Math.max(-0.22, Math.min(0.22, p.vx / 1800));
      ctx.rotate(tilt);
      if (floating) {
        ctx.globalAlpha = 0.92;
      }

      // Piernas
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.roundRect(-11, -16, 9, 16, 4);
      ctx.roundRect(2, -16, 9, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-13, -5, 13, 6, 3);
      ctx.roundRect(0, -5, 13, 6, 3);
      ctx.fill();

      // Brazos levantados (agarrando globos)
      ctx.fillStyle = '#f6c9a8';
      ctx.save();
      ctx.translate(-15, -34);
      ctx.rotate(-0.55 + Math.sin(timestamp * 0.006) * 0.09);
      ctx.beginPath();
      ctx.roundRect(-4, -18, 8, 22, 4);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(15, -34);
      ctx.rotate(0.55 - Math.sin(timestamp * 0.006) * 0.09);
      ctx.beginPath();
      ctx.roundRect(-4, -18, 8, 22, 4);
      ctx.fill();
      ctx.restore();

      // Cuerpo
      const bodyGrad = ctx.createLinearGradient(0, -44, 0, -12);
      bodyGrad.addColorStop(0, '#38bdf8');
      bodyGrad.addColorStop(1, '#0284c7');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(-15, -44, 30, 30, 10);
      ctx.fill();

      // Pañuelo ondeando
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-14, -42);
      ctx.quadraticCurveTo(-30, -50 + Math.sin(timestamp * 0.01) * 5, -40, -38 + Math.sin(timestamp * 0.012) * 7);
      ctx.quadraticCurveTo(-28, -38, -14, -34);
      ctx.closePath();
      ctx.fill();

      // Cabeza
      ctx.fillStyle = '#f6c9a8';
      ctx.beginPath();
      ctx.arc(0, -52, 12, 0, Math.PI * 2);
      ctx.fill();

      // Pelo
      ctx.fillStyle = '#4b2e1e';
      ctx.beginPath();
      ctx.arc(0, -55, 12, Math.PI * 1.02, Math.PI * 1.98);
      ctx.fill();

      // Ojos
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-4.4, -52, 1.9, 0, Math.PI * 2);
      ctx.arc(4.4, -52, 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Sonrisa
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -48, 5, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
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

      // ---- Avisos ----
      if (lowDanger && !hitGround) {
        ctx.fillStyle = 'rgba(248, 113, 113, 0.95)';
        ctx.font = 'black 17px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('¡AGARRA UN GLOBO!', V_WIDTH / 2, GROUND_Y - 26);
      }
      if (level === 3 && !hitGround) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Evita los globos negros', V_WIDTH / 2, 26);
      }

      ctx.restore();

      if (hitGround) {
        finishGame(localCaught, false);
      } else if (reachedGoal) {
        finishGame(localCaught, true);
      } else {
        animFrameRef.current = requestAnimationFrame(gameLoop);
      }
    };

    animFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState, level, cfg, spawnBalloons, finishGame]);

  // -------------------------------------------------------------------------
  // Entradas: teclado
  // -------------------------------------------------------------------------
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        inputRef.current.left = true;
        inputRef.current.pointerX = null;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        inputRef.current.right = true;
        inputRef.current.pointerX = null;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') inputRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') inputRef.current.right = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // -------------------------------------------------------------------------
  // Entradas: puntero sobre el lienzo
  // -------------------------------------------------------------------------
  const toVirtualX = (clientX: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return null;
    return ((clientX - rect.left) / rect.width) * V_WIDTH;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (gameState !== 'playing') return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* captura opcional */
    }
    const vx = toVirtualX(e.clientX);
    if (vx !== null) inputRef.current.pointerX = vx;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (inputRef.current.pointerX === null) return;
    const vx = toVirtualX(e.clientX);
    if (vx !== null) inputRef.current.pointerX = vx;
  };

  const handlePointerUp = () => {
    inputRef.current.pointerX = null;
  };

  const pressDirection = (dir: 'left' | 'right', pressed: boolean) => {
    inputRef.current.pointerX = null;
    inputRef.current[dir] = pressed;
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
              <Wind className="w-6 h-6 text-sky-400" />
              <span>Ascenso con Globos</span>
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
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Globos</span>
              <span className="text-xl font-black text-sky-400 font-mono">
                {caught}/{cfg.target}
              </span>
            </div>

            {level === 3 && (
              <>
                <div className="w-px h-8 bg-slate-700" />
                <div className="text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Negros</span>
                  <span className="text-xl font-black text-rose-400 font-mono">{mistakes}</span>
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
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-sky-400/20 text-sky-400 shadow-lg mb-2 border border-sky-400/30">
              <TrendingUp className="w-8 h-8" />
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white">¡No caigas al suelo!</h2>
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
                <h3 className="text-lg font-black text-white">Sin Prisas</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Un globo por vez, alternando izquierda y derecha. Caída lenta, globos grandes y una
                  zona de agarre muy generosa.
                </p>
              </div>
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Objetivo: 15 globos</span>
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
                <h3 className="text-lg font-black text-white">Los Dos Lados</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  A veces aparecen <strong>dos globos a la vez</strong>, uno a cada lado, y se mueven de
                  lado a lado. Caerás algo más rápido: tendrás que elegir bien.
                </p>
              </div>
              <div className="text-xs text-blue-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Objetivo: 22 globos</span>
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
                <h3 className="text-lg font-black text-white">Cuidado con los Negros</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Globos más rápidos, frecuentes y con bamboleo. Además aparecen{' '}
                  <strong>globos negros</strong> con un aro rojo: si los tocas, te <strong>empujan hacia
                  el suelo</strong>.
                </p>
              </div>
              <div className="text-xs text-rose-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <AlertTriangle className="w-4 h-4" />
                <span>Objetivo: 30 globos</span>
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
              <span>COMENZAR PARTIDA ({cfg.target} globos)</span>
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
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-full max-w-[560px] h-auto aspect-[560/760] touch-none cursor-pointer"
            />

          </div>

          <div className="flex justify-center px-2">
            <div className="bg-slate-900/80 border border-slate-700/80 px-3 py-1.5 rounded-full text-xs text-slate-300 text-center">
              {level === 3 ? (
                <span className="text-rose-300 font-bold">¡Esquiva los globos negros!</span>
              ) : (
                <span>Muévete a los lados para agarrar los globos</span>
              )}
            </div>
          </div>

          {/* Botones grandes de movimiento (accesibilidad táctil) */}
          <div className="flex items-stretch justify-center gap-4 max-w-[560px] mx-auto">
            <button
              onPointerDown={e => {
                e.preventDefault();
                pressDirection('left', true);
              }}
              onPointerUp={() => pressDirection('left', false)}
              onPointerLeave={() => pressDirection('left', false)}
              onPointerCancel={() => pressDirection('left', false)}
              className="flex-1 py-6 bg-slate-700 hover:bg-slate-600 active:bg-slate-500 text-white font-black rounded-2xl text-xl shadow-lg transition touch-none cursor-pointer flex items-center justify-center gap-2"
            >
              <ChevronLeft className="w-8 h-8" />
              <span>IZQUIERDA</span>
            </button>
            <button
              onPointerDown={e => {
                e.preventDefault();
                pressDirection('right', true);
              }}
              onPointerUp={() => pressDirection('right', false)}
              onPointerLeave={() => pressDirection('right', false)}
              onPointerCancel={() => pressDirection('right', false)}
              className="flex-1 py-6 bg-slate-700 hover:bg-slate-600 active:bg-slate-500 text-white font-black rounded-2xl text-xl shadow-lg transition touch-none cursor-pointer flex items-center justify-center gap-2"
            >
              <span>DERECHA</span>
              <ChevronRight className="w-8 h-8" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-1 text-center text-xs text-slate-400 px-2 max-w-[560px] mx-auto">
            <span>Táctil: arrastra el dedo o usa los botones</span>
            <span>Teclado: ← → · A D</span>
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
                nextSpawnRef.current = performance.now() + 700;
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
            {won ? <Trophy className="w-8 h-8" /> : <Wind className="w-8 h-8" />}
          </div>

          <div>
            <h2 className="text-3xl font-black text-white">
              {won ? '¡Reto Superado!' : '¡Has tocado el suelo!'}
            </h2>
            <p className="text-slate-300 text-sm mt-1">
              {won
                ? 'Has aguantado en el aire todo lo necesario. ¡Excelente control!'
                : 'Sigue agarrando globos para no perder altura. ¡La próxima vez llegas más lejos!'}
            </p>
          </div>

          <div className="flex items-center justify-center gap-2 text-3xl">
            {Array.from({ length: 3 }).map((_, i) => (
              <span key={i} className={i < stars ? 'text-amber-400 scale-110' : 'text-slate-600'}>
                ★
              </span>
            ))}
          </div>

          <div
            className={`grid ${
              level === 3 ? 'grid-cols-3' : 'grid-cols-2'
            } gap-3 p-4 bg-slate-850 rounded-2xl border border-slate-750 text-center`}
          >
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">Puntuación</span>
              <span className="text-2xl font-black text-amber-400">{score}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">Globos</span>
              <span className="text-2xl font-black text-sky-400">
                {caught}/{cfg.target}
              </span>
            </div>
            {level === 3 && (
              <div>
                <span className="text-xs text-slate-400 uppercase font-bold block">Negros</span>
                <span className="text-2xl font-black text-rose-400">{mistakes}</span>
              </div>
            )}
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
              <span>Cómo se juega a Ascenso con Globos</span>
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
              • <strong>Objetivo:</strong> cae agarrando globos. Cada globo te sube un poco y te
              mantiene en el aire unos instantes. Si llegas al suelo, la partida termina.
            </li>
            <li>
              • <strong>Moverse:</strong> arrastra el dedo o el ratón sobre la pantalla, usa los
              botones IZQUIERDA / DERECHA, o las flechas ← → (también A y D).
            </li>
            <li>
              • <strong>Los globos salen a los lados</strong>, lejos del centro: tendrás que cruzar de
              un lado a otro para atraparlos.
            </li>
            <li>
              • <strong>Nivel 1:</strong> un globo por vez y caída lenta. <strong>Nivel 2:</strong> a
              veces dos globos a la vez. <strong>Nivel 3:</strong> más rápidos y con{' '}
              <strong>globos negros</strong> que te empujan hacia abajo: ¡no los toques!
            </li>
            <li>
              • <strong>Puntos:</strong> +100 por cada globo de color. Los negros no dan puntos.
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};
