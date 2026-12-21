import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  RotateCcw,
  Trophy,
  ArrowLeft,
  Sparkles,
  Pause,
  HelpCircle,
  ShieldCheck,
  Volume2,
  Heart,
  AlertTriangle,
  Flame,
  Bird,
  ArrowUp,
  CheckCircle2,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

type Level = 1 | 2 | 3;

interface FireBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  rotation: number;
  spin: number;
  passed: boolean;
  trailTimer: number;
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

interface Star {
  x: number;
  y: number;
  r: number;
  a: number;
  twinkle: number;
}

interface PlayerState {
  feetY: number;
  vy: number;
  onGround: boolean;
  jumps: number;
  slowFall: boolean;
  invulnUntil: number;
}

interface LevelConfig {
  ballSpeed: number;
  spawnMin: number;
  spawnMax: number;
  twoSides: boolean;
  crow: boolean;
  target: number;
  crowMin: number;
  crowMax: number;
}

// ---------------------------------------------------------------------------
// Espacio virtual de juego (900 x 520). El lienzo escala de forma responsiva.
// ---------------------------------------------------------------------------
const V_WIDTH = 900;
const V_HEIGHT = 520;
const GROUND_Y = 452; // superficie del suelo
const PLAYER_X = V_WIDTH / 2;
const PLAYER_W = 34;
const PLAYER_H = 56;
const BALL_R = 26;
const CROW_R = 26;
const CROW_Y = 232;
const GRAVITY = 1900;
const SLOW_GRAVITY = 800; // caída más lenta tras el salto doble
const JUMP1_V = -650;
const JUMP2_V = -570;
const HIT_INVULN_MS = 1300;

const LEVEL_CONFIGS: Record<Level, LevelConfig> = {
  1: { ballSpeed: 215, spawnMin: 1.75, spawnMax: 2.45, twoSides: false, crow: false, target: 15, crowMin: 99, crowMax: 99 },
  2: { ballSpeed: 290, spawnMin: 1.30, spawnMax: 1.85, twoSides: true, crow: false, target: 22, crowMin: 99, crowMax: 99 },
  3: { ballSpeed: 355, spawnMin: 1.00, spawnMax: 1.45, twoSides: true, crow: true, target: 30, crowMin: 6.0, crowMax: 8.5 },
};

// ---------------------------------------------------------------------------
// Colisiones auxiliares
// ---------------------------------------------------------------------------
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

export const SaltaFuegoGame: React.FC<BaseGameProps> = ({
  longDescription,
  onBackToMenu,
  onGameCompleted,
}) => {
  // Estado de juego
  const [level, setLevel] = useState<Level>(1);
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');
  const [score, setScore] = useState<number>(0);
  const [lives, setLives] = useState<number>(3);
  const [dodged, setDodged] = useState<number>(0);
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [stars, setStars] = useState<number>(0);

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

  const ballsRef = useRef<FireBall[]>([]);
  const crowRef = useRef<Crow | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const shakeRef = useRef<number>(0);

  const nextBallTimeRef = useRef<number>(0);
  const nextCrowTimeRef = useRef<number>(0);
  const spawnFromRightRef = useRef<boolean>(true);

  const playerRef = useRef<PlayerState>({
    feetY: GROUND_Y,
    vy: 0,
    onGround: true,
    jumps: 0,
    slowFall: false,
    invulnUntil: 0,
  });

  // Estrellas de fondo (generadas una sola vez)
  const starsRef = useRef<Star[]>(
    Array.from({ length: 70 }).map(() => ({
      x: Math.random() * V_WIDTH,
      y: Math.random() * (GROUND_Y - 120),
      r: 0.6 + Math.random() * 1.6,
      a: 0.25 + Math.random() * 0.6,
      twinkle: Math.random() * Math.PI * 2,
    }))
  );

  // -------------------------------------------------------------------------
  // Narración por voz
  // -------------------------------------------------------------------------
  const speakInstruction = useCallback(() => {
    let msg = '';
    if (level === 1) {
      msg = 'Nivel Fácil: las bolas de fuego ruedan por el suelo desde un solo lado de la pantalla. Pulsa para saltar y esquívalas.';
    } else if (level === 2) {
      msg = 'Nivel Medio: las bolas de fuego aparecen por los dos lados. Mantente atento a izquierda y derecha.';
    } else {
      msg = 'Nivel Experto: las bolas aparecen por los dos lados y además un cuervo cruza el cielo a gran altura. Si haces el salto doble cuando pasa el cuervo, chocarás con él.';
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
  // Aparición de bolas de fuego y cuervos
  // -------------------------------------------------------------------------
  const spawnBall = useCallback(() => {
    const fromRight = !cfg.twoSides ? true : spawnFromRightRef.current;
    spawnFromRightRef.current = !spawnFromRightRef.current;

    const speed = cfg.ballSpeed * (0.92 + Math.random() * 0.16);
    const vx = fromRight ? -speed : speed;

    ballsRef.current.push({
      id: Date.now() + Math.random(),
      x: fromRight ? V_WIDTH + BALL_R : -BALL_R,
      y: GROUND_Y - BALL_R + 4,
      vx,
      rotation: Math.random() * Math.PI * 2,
      spin: (vx > 0 ? 1 : -1) * (speed / BALL_R),
      passed: false,
      trailTimer: 0,
    });
  }, [cfg]);

  const spawnCrow = useCallback(() => {
    const fromRight = Math.random() < 0.5;
    crowRef.current = {
      id: Date.now(),
      x: fromRight ? V_WIDTH + 40 : -40,
      y: CROW_Y,
      vx: fromRight ? -(320 + Math.random() * 60) : 320 + Math.random() * 60,
      wingPhase: Math.random() * Math.PI * 2,
    };
  }, []);

  // -------------------------------------------------------------------------
  // Salto (simple y doble)
  // -------------------------------------------------------------------------
  const doJump = useCallback(() => {
    if (gameState !== 'playing') return;
    const p = playerRef.current;

    if (p.onGround || p.jumps === 0) {
      // Primer salto
      p.vy = JUMP1_V;
      p.jumps = 1;
      p.onGround = false;
      p.slowFall = false;
      sound.playTone(520, 'sine', 0.1);
      addParticles(PLAYER_X, p.feetY, 'rgba(148, 163, 184, 0.8)', 8, 200);
    } else if (p.jumps === 1) {
      // Salto doble: sube más alto pero la caída es más lenta
      p.vy = JUMP2_V;
      p.jumps = 2;
      p.slowFall = true;
      sound.playTone(700, 'triangle', 0.12);
      addParticles(PLAYER_X, p.feetY - 28, '#93c5fd', 12, 120);
      addFloatingText(PLAYER_X, p.feetY - 70, '¡Salto doble!', '#93c5fd');
    }
  }, [gameState]);

  // -------------------------------------------------------------------------
  // Inicio de partida
  // -------------------------------------------------------------------------
  const handleStartGame = () => {
    sound.playClick();
    setScore(0);
    setLives(3);
    setDodged(0);
    setStars(0);

    ballsRef.current = [];
    crowRef.current = null;
    particlesRef.current = [];
    floatingTextsRef.current = [];
    shakeRef.current = 0;
    spawnFromRightRef.current = true;

    const now = performance.now();
    playerRef.current = {
      feetY: GROUND_Y,
      vy: 0,
      onGround: true,
      jumps: 0,
      slowFall: false,
      invulnUntil: 0,
    };

    lastTimeRef.current = now;
    nextBallTimeRef.current = now + 1100;
    nextCrowTimeRef.current = now + 3000;
    setGameState('playing');
  };

  // -------------------------------------------------------------------------
  // Fin de ronda
  // -------------------------------------------------------------------------
  const checkEndConditions = useCallback(
    (currentDodged: number, currentLives: number) => {
      const outOfLives = currentLives <= 0;
      const completed = currentDodged >= cfg.target;

      if (outOfLives || completed) {
        setGameState('gameover');
        const ratio = currentDodged / cfg.target;
        let earnedStars = 0;
        if (ratio >= 1) earnedStars = currentLives >= 3 ? 3 : 2;
        else if (ratio >= 0.5) earnedStars = 1;

        setStars(earnedStars);
        storage.recordGameCompletion('salta-fuego', currentDodged * 100, earnedStars);
        if (onGameCompleted) onGameCompleted(currentDodged * 100, earnedStars);
        if (earnedStars >= 2) sound.playVictory();
        else sound.playSuccess();
      }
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

    let localScore = score;
    let localLives = lives;
    let localDodged = dodged;

    const gameLoop = (timestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.033);
      lastTimeRef.current = timestamp;

      // ------------------------- FÍSICA DEL JUGADOR -------------------------
      const p = playerRef.current;
      const gravity = p.slowFall && p.vy > 0 ? SLOW_GRAVITY : GRAVITY;
      p.vy += gravity * dt;
      p.feetY += p.vy * dt;

      if (p.feetY >= GROUND_Y) {
        if (!p.onGround) {
          addParticles(PLAYER_X, GROUND_Y, 'rgba(148, 163, 184, 0.7)', 6, 200);
        }
        p.feetY = GROUND_Y;
        p.vy = 0;
        p.onGround = true;
        p.jumps = 0;
        p.slowFall = false;
      } else {
        p.onGround = false;
      }

      const playerRect: Rect = {
        x: PLAYER_X - PLAYER_W / 2 + 4,
        y: p.feetY - 50,
        w: PLAYER_W - 8,
        h: 50,
      };
      let invulnerable = timestamp < p.invulnUntil;

      // --------------------------- APARICIONES ------------------------------
      if (timestamp >= nextBallTimeRef.current) {
        spawnBall();
        nextBallTimeRef.current = timestamp + (cfg.spawnMin + Math.random() * (cfg.spawnMax - cfg.spawnMin)) * 1000;
      }

      if (cfg.crow && timestamp >= nextCrowTimeRef.current && !crowRef.current) {
        spawnCrow();
        nextCrowTimeRef.current = timestamp + (cfg.crowMin + Math.random() * (cfg.crowMax - cfg.crowMin)) * 1000;
      }

      // ------------------------- ACTUALIZAR BOLAS ---------------------------
      const remainingBalls: FireBall[] = [];
      let ballHit = false;
      for (const ball of ballsRef.current) {
        ball.x += ball.vx * dt;
        ball.rotation += ball.spin * dt;
        ball.trailTimer += dt;

        // Rastro de brasas
        if (ball.trailTimer > 0.05) {
          ball.trailTimer = 0;
          particlesRef.current.push({
            x: ball.x - Math.sign(ball.vx) * BALL_R * 0.6,
            y: ball.y + (Math.random() - 0.5) * BALL_R,
            vx: -ball.vx * 0.08 + (Math.random() - 0.5) * 30,
            vy: -30 - Math.random() * 40,
            color: Math.random() < 0.5 ? '#fb923c' : '#fde047',
            size: 1.5 + Math.random() * 2.5,
            alpha: 0.9,
            life: 0.3 + Math.random() * 0.3,
            gravity: -60,
          });
        }

        // Colisión con el jugador
        if (!invulnerable && circleHitsRect(ball.x, ball.y, BALL_R - 5, playerRect)) {
          sound.playError();
          sound.playTone(110, 'sawtooth', 0.25);
          addParticles(ball.x, ball.y, '#f97316', 28, 500);
          addParticles(ball.x, ball.y, '#ef4444', 18, 500);
          addFloatingText(PLAYER_X, p.feetY - PLAYER_H - 16, '-1 vida', '#ef4444');
          localLives = Math.max(0, localLives - 1);
          setLives(localLives);
          shakeRef.current = 1;
          // Reinicio defensivo: el jugador vuelve al suelo y se limpian las bolas
          p.feetY = GROUND_Y;
          p.vy = 0;
          p.onGround = true;
          p.jumps = 0;
          p.slowFall = false;
          p.invulnUntil = timestamp + HIT_INVULN_MS;
          invulnerable = true;
          ballHit = true;
          crowRef.current = null;
          break;
        }

        // Contabilizar esquiva
        if (!ball.passed && Math.abs(ball.x - PLAYER_X) < 26 && Math.sign(ball.x - PLAYER_X) === Math.sign(ball.vx)) {
          ball.passed = true;
          localDodged += 1;
          localScore += 100;
          setDodged(localDodged);
          setScore(localScore);
          sound.playTone(660, 'sine', 0.08);
          addFloatingText(ball.x, ball.y - 30, '+100', '#fbbf24');
          addParticles(ball.x, ball.y - 10, '#fbbf24', 6, 250);
        }

        if (ball.x < -BALL_R * 2 || ball.x > V_WIDTH + BALL_R * 2) continue;
        remainingBalls.push(ball);
      }
      // Tras un golpe se limpian todas las bolas para dar un respiro al jugador
      ballsRef.current = ballHit ? [] : remainingBalls;

      // -------------------------- ACTUALIZAR CUERVO -------------------------
      const crow = crowRef.current;
      if (crow) {
        crow.x += crow.vx * dt;
        crow.wingPhase += dt * 11;

        if (!invulnerable && circleHitsRect(crow.x, crow.y, CROW_R - 3, playerRect)) {
          sound.playError();
          sound.playTone(140, 'square', 0.25);
          addParticles(crow.x, crow.y, '#e5e7eb', 22, 400);
          addFloatingText(PLAYER_X, p.feetY - PLAYER_H - 16, '¡Cuervo! -1 vida', '#ef4444');
          localLives = Math.max(0, localLives - 1);
          setLives(localLives);
          shakeRef.current = 1;
          p.feetY = GROUND_Y;
          p.vy = 0;
          p.onGround = true;
          p.jumps = 0;
          p.slowFall = false;
          p.invulnUntil = timestamp + HIT_INVULN_MS;
          invulnerable = true;
          ballsRef.current = [];
          crowRef.current = null;
        } else if (crow.x < -80 || crow.x > V_WIDTH + 80) {
          crowRef.current = null;
        }
      }
      const activeCrow = crowRef.current;

      // --------------------------- PARTÍCULAS -------------------------------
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

      // Sacudida de pantalla al recibir un golpe
      if (shakeRef.current > 0) {
        const s = shakeRef.current * 8;
        ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
        shakeRef.current = Math.max(0, shakeRef.current - dt * 3);
      }

      // ---- Fondo: cielo nocturno ----
      const sky = ctx.createLinearGradient(0, 0, 0, V_HEIGHT);
      sky.addColorStop(0, '#0b1220');
      sky.addColorStop(0.55, '#1e1b4b');
      sky.addColorStop(1, '#0f172a');
      ctx.fillStyle = sky;
      ctx.fillRect(-20, -20, V_WIDTH + 40, V_HEIGHT + 40);

      // Estrellas
      for (const st of starsRef.current) {
        const tw = 0.6 + 0.4 * Math.sin(timestamp * 0.001 + st.twinkle);
        ctx.globalAlpha = st.a * tw;
        ctx.fillStyle = '#e0e7ff';
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Luna
      ctx.save();
      ctx.shadowColor = 'rgba(226, 232, 240, 0.6)';
      ctx.shadowBlur = 30;
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(760, 90, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(203, 213, 225, 0.5)';
      ctx.beginPath();
      ctx.arc(772, 82, 6, 0, Math.PI * 2);
      ctx.arc(750, 100, 4, 0, Math.PI * 2);
      ctx.arc(766, 104, 3, 0, Math.PI * 2);
      ctx.fill();

      // Colinas lejanas
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.quadraticCurveTo(150, 320, 320, GROUND_Y);
      ctx.quadraticCurveTo(420, 350, 560, GROUND_Y);
      ctx.quadraticCurveTo(700, 300, V_WIDTH, GROUND_Y);
      ctx.lineTo(V_WIDTH, V_HEIGHT);
      ctx.lineTo(0, V_HEIGHT);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#172033';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.quadraticCurveTo(200, 360, 420, GROUND_Y);
      ctx.quadraticCurveTo(640, 380, V_WIDTH, GROUND_Y);
      ctx.lineTo(V_WIDTH, V_HEIGHT);
      ctx.lineTo(0, V_HEIGHT);
      ctx.closePath();
      ctx.fill();

      // ---- Suelo ----
      const groundGrad = ctx.createLinearGradient(0, GROUND_Y, 0, V_HEIGHT);
      groundGrad.addColorStop(0, '#334155');
      groundGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, GROUND_Y, V_WIDTH, V_HEIGHT - GROUND_Y);

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(V_WIDTH, GROUND_Y);
      ctx.stroke();

      // Marcas del suelo
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.5)';
      ctx.lineWidth = 2;
      for (let x = 0; x < V_WIDTH; x += 60) {
        ctx.beginPath();
        ctx.moveTo(x, GROUND_Y + 12);
        ctx.lineTo(x + 26, GROUND_Y + 12);
        ctx.stroke();
      }

      // ---- Sombra del jugador ----
      const shadowScale = Math.max(0.35, 1 - (GROUND_Y - p.feetY) / 260);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.beginPath();
      ctx.ellipse(PLAYER_X, GROUND_Y + 4, 22 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // ---- Bolas de fuego ----
      for (const ball of ballsRef.current) {
        // Resplandor sobre el suelo
        const floorGlow = ctx.createRadialGradient(ball.x, GROUND_Y, 4, ball.x, GROUND_Y, 90);
        floorGlow.addColorStop(0, 'rgba(251, 146, 60, 0.45)');
        floorGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = floorGlow;
        ctx.beginPath();
        ctx.arc(ball.x, GROUND_Y, 90, Math.PI, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(ball.x, ball.y);

        // Halo exterior
        const halo = ctx.createRadialGradient(0, 0, BALL_R * 0.4, 0, 0, BALL_R * 2.3);
        halo.addColorStop(0, 'rgba(255, 150, 40, 0.5)');
        halo.addColorStop(1, 'rgba(255, 80, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, BALL_R * 2.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(ball.rotation);

        // Lenguas de fuego giratorias
        for (let i = 0; i < 7; i++) {
          ctx.save();
          ctx.rotate((i / 7) * Math.PI * 2);
          const flick = 0.85 + Math.sin(timestamp * 0.02 + i * 1.7) * 0.18;
          const flame = ctx.createLinearGradient(0, -BALL_R * 0.7, 0, -BALL_R * 2.0 * flick);
          flame.addColorStop(0, '#fde047');
          flame.addColorStop(0.5, '#fb923c');
          flame.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = flame;
          ctx.beginPath();
          ctx.moveTo(-BALL_R * 0.34, -BALL_R * 0.5);
          ctx.quadraticCurveTo(0, -BALL_R * 2.0 * flick, BALL_R * 0.34, -BALL_R * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Núcleo incandescente
        const core = ctx.createRadialGradient(-BALL_R * 0.28, -BALL_R * 0.28, 2, 0, 0, BALL_R);
        core.addColorStop(0, '#fffbeb');
        core.addColorStop(0.35, '#fde047');
        core.addColorStop(0.7, '#f97316');
        core.addColorStop(1, '#b91c1c');
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 224, 130, 0.85)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.restore();
      }

      // ---- Cuervo ----
      if (activeCrow) {
        ctx.save();
        ctx.translate(activeCrow.x, activeCrow.y);
        ctx.scale(activeCrow.vx > 0 ? 1 : -1, 1);

        const flap = Math.sin(activeCrow.wingPhase);

        // Ala trasera
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.quadraticCurveTo(-16, -14 - flap * 20, -36, -6 - flap * 22);
        ctx.quadraticCurveTo(-16, 2, 0, 8);
        ctx.closePath();
        ctx.fill();

        // Cola
        ctx.fillStyle = '#111827';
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
      }

      // ---- Jugador (muñeco) ----
      ctx.save();
      if (invulnerable) {
        ctx.globalAlpha = 0.45 + Math.abs(Math.sin(timestamp * 0.02)) * 0.45;
      }
      ctx.translate(PLAYER_X, p.feetY);
      const stretch = p.onGround ? 1 : 1 + Math.max(-0.1, Math.min(0.12, -p.vy / 5200));
      ctx.scale(1 / stretch, stretch);
      ctx.translate(0, -PLAYER_H);

      // Piernas
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.roundRect(-11, -14, 9, 15, 4);
      ctx.roundRect(2, -14, 9, 15, 4);
      ctx.fill();

      // Zapatos
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-13, -3, 13, 6, 3);
      ctx.roundRect(0, -3, 13, 6, 3);
      ctx.fill();

      // Brazos
      ctx.fillStyle = '#f6c9a8';
      const armSwing = p.onGround ? 0 : Math.max(-0.5, Math.min(0.5, p.vy / 1400));
      ctx.save();
      ctx.translate(-14, -34 + armSwing * 6);
      ctx.rotate(armSwing);
      ctx.beginPath();
      ctx.roundRect(-4, 0, 8, 18, 4);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(14, -34 - armSwing * 6);
      ctx.rotate(-armSwing);
      ctx.beginPath();
      ctx.roundRect(-4, 0, 8, 18, 4);
      ctx.fill();
      ctx.restore();

      // Cuerpo
      const bodyGrad = ctx.createLinearGradient(0, -42, 0, -12);
      bodyGrad.addColorStop(0, '#38bdf8');
      bodyGrad.addColorStop(1, '#0284c7');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(-15, -42, 30, 30, 10);
      ctx.fill();

      // Cinturón
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(-15, -20, 30, 5, 2);
      ctx.fill();

      // Cabeza
      ctx.fillStyle = '#f6c9a8';
      ctx.beginPath();
      ctx.arc(0, -50, 12, 0, Math.PI * 2);
      ctx.fill();

      // Pelo
      ctx.fillStyle = '#4b2e1e';
      ctx.beginPath();
      ctx.arc(0, -53, 12, Math.PI * 1.05, Math.PI * 1.95);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-6, -56, 5, 0, Math.PI * 2);
      ctx.arc(2, -58, 5, 0, Math.PI * 2);
      ctx.fill();

      // Ojos
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-4.5, -50, 1.9, 0, Math.PI * 2);
      ctx.arc(4.5, -50, 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Sonrisa
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -46, 5, 0.15 * Math.PI, 0.85 * Math.PI);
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
        ctx.font = 'black 17px sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 5;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = 1;

      // ---- Aviso de peligro (cuervo en pantalla) ----
      if (activeCrow) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
        ctx.font = 'black 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('¡CUIDADO CON EL CUERVO!', V_WIDTH / 2, 34);
      }

      ctx.restore();

      checkEndConditions(localDodged, localLives);

      animFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState, level, cfg, spawnBall, spawnCrow, checkEndConditions]);

  // -------------------------------------------------------------------------
  // Entradas: teclado
  // -------------------------------------------------------------------------
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        doJump();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [doJump]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    doJump();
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
              <Flame className="w-6 h-6 text-amber-400" />
              <span>Salta el Fuego</span>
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
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Esquivadas</span>
              <span className="text-xl font-black text-emerald-400 font-mono">
                {dodged}/{cfg.target}
              </span>
            </div>

            <div className="w-px h-8 bg-slate-700" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Vidas</span>
              <div className="flex items-center gap-0.5">
                {Array.from({ length: 3 }).map((_, i) => (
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
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 shadow-lg mb-2 border border-amber-400/30">
              <Flame className="w-8 h-8" />
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white">
              Salta las Bolas de Fuego
            </h2>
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
                <h3 className="text-lg font-black text-white">Un Solo Lado</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Las bolas ruedan despacio y aparecen <strong>solo por un lado</strong> de la pantalla.
                  Tienes mucho tiempo para preparar el salto.
                </p>
              </div>
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Ideal para calentar y relajarse</span>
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
                  Las bolas aparecen rodando <strong>por la izquierda y por la derecha</strong>, un poco más rápidas.
                  Mantente atento a ambos lados.
                </p>
              </div>
              <div className="text-xs text-blue-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Atención visual continua</span>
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
                <h3 className="text-lg font-black text-white">Bolas y Cuervo</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Bolas por los dos lados y, además, un <strong>cuervo</strong> cruza el cielo a gran altura.
                  Si haces el <strong>salto doble</strong> justo cuando pasa, chocarás con él.
                </p>
              </div>
              <div className="text-xs text-rose-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <AlertTriangle className="w-4 h-4" />
                <span>Control inhibitorio y reflejos</span>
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
              <span>COMENZAR PARTIDA ({cfg.target} bolas)</span>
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
              className="w-full max-w-[900px] h-auto aspect-[900/520] touch-none cursor-pointer"
            />
          </div>

          {/* Instrucción de juego (fuera del lienzo para no tapar la arena) */}
          <p className="flex items-center justify-center gap-1.5 text-center text-xs sm:text-sm font-bold px-2">
            {level === 3 ? (
              <>
                <Bird className="w-4 h-4 shrink-0 text-rose-400" />
                <span className="text-rose-400">¡No hagas salto doble si pasa el cuervo!</span>
              </>
            ) : (
              <span className="text-amber-300/90">
                Pulsa o toca para saltar · Pulsa otra vez en el aire = salto doble
              </span>
            )}
          </p>

          {/* Botón grande de salto (accesibilidad táctil) */}
          <button
            onClick={doJump}
            className="w-full py-6 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-200 text-slate-950 font-black rounded-2xl text-xl shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
          >
            <ArrowUp className="w-7 h-7" />
            <span>SALTAR</span>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs text-slate-400 px-2">
            <span>Táctil: toca la pantalla o el botón SALTAR</span>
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
              {dodged >= cfg.target ? '¡Ronda Superada!' : '¡Ronda Finalizada!'}
            </h2>
            <p className="text-slate-300 text-sm mt-1">
              Excelente sesión de reflejos, saltos y coordinación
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
              <span className="text-2xl font-black text-amber-400">{dodged * 100}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">Esquivadas</span>
              <span className="text-2xl font-black text-emerald-400">
                {dodged}/{cfg.target}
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
              <span>Cómo se juega a Salta el Fuego</span>
            </h4>
            <button
              onClick={() => setShowHelp(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cerrar
            </button>
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-slate-300">
            <li>• <strong>Saltar:</strong> Pulsa o toca la pantalla (o la barra espaciadora) para saltar las bolas de fuego.</li>
            <li>• <strong>Salto doble:</strong> Vuelve a pulsar mientras estás en el aire. Subes mucho más alto, pero caes más despacio, así que puedes quedarte demasiado tiempo en el aire.</li>
            <li>• <strong>Bolas de fuego:</strong> Ruedan por el suelo. Cada bola esquivada suma +100 puntos. Tienes 3 vidas.</li>
            <li>• <strong>Nivel 1:</strong> las bolas vienen solo por un lado. <strong>Nivel 2:</strong> vienen por los dos lados. <strong>Nivel 3:</strong> además aparece un cuervo a gran altura: no hagas el salto doble cuando pase.</li>
          </ul>
        </div>
      )}
    </div>
  );
};
