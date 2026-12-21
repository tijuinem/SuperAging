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
  Rocket,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  Crosshair,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

type Level = 1 | 2 | 3;

interface Alien {
  id: number;
  row: number; // -1 => nave líder
  col: number;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  state: 'formation' | 'diving' | 'returning';
  fireTimer: number;
  alive: boolean;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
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

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  speed: number;
}

interface LevelConfig {
  cols: number;
  rows: number; // filas de la formación estándar
  leaders: number; // naves líder sobre la formación
  swayAmp: number;
  swaySpeed: number;
  diveMin: number;
  diveMax: number;
  diveAccel: number;
  alienBulletSpeed: number;
  playerBulletSpeed: number;
  waves: number;
}

// ---------------------------------------------------------------------------
// Espacio virtual de juego VERTICAL (480 x 720). El lienzo escala de forma
// responsiva. Disparos fijos de toda la vida: la formación se balancea y, de
// vez en cuando, los invasores se sueltan y bajan en picado.
// ---------------------------------------------------------------------------
const V_WIDTH = 480;
const V_HEIGHT = 720;
const PLAYER_Y = V_HEIGHT - 58;
const PLAYER_SPEED = 430;
const PLAYER_HIT_W = 44;
const PLAYER_HIT_H = 38;
const START_LIVES = 3;
const MAX_PLAYER_BULLETS = 2;
const FIRE_COOLDOWN = 0.26;
const INVULN_TIME = 1.8;

const ALIEN_W = 34;
const ALIEN_H = 30;
const ALIEN_COL_GAP = 22;
const ALIEN_ROW_GAP = 20;
const FORMATION_TOP = 138;
const LEADER_Y = 88;
const ALIEN_HIT_R = 17;

const ROW_STYLES = [
  { body: '#f472b6', dark: '#be185d' },
  { body: '#38bdf8', dark: '#0369a1' },
  { body: '#fbbf24', dark: '#b45309' },
  { body: '#4ade80', dark: '#15803d' },
];
const LEADER_STYLE = { body: '#c084fc', dark: '#7e22ce' };

const LEADER_POINTS = 60;
const ROW_POINTS = [30, 20, 20, 10];
const WAVE_BONUS = 150;

const LEVEL_CONFIGS: Record<Level, LevelConfig> = {
  // Fase 1: formación pequeña, balanceo lento y picados muy espaciados.
  1: {
    cols: 6,
    rows: 3,
    leaders: 1,
    swayAmp: 26,
    swaySpeed: 0.7,
    diveMin: 4.6,
    diveMax: 7.2,
    diveAccel: 250,
    alienBulletSpeed: 190,
    playerBulletSpeed: 620,
    waves: 2,
  },
  // Fase 2: más invasores, dos naves líder y picados más frecuentes.
  2: {
    cols: 7,
    rows: 3,
    leaders: 2,
    swayAmp: 36,
    swaySpeed: 0.9,
    diveMin: 3.2,
    diveMax: 5.2,
    diveAccel: 300,
    alienBulletSpeed: 220,
    playerBulletSpeed: 620,
    waves: 2,
  },
  // Fase 3: la formación grande, tres oleadas y picados constantes.
  3: {
    cols: 8,
    rows: 4,
    leaders: 2,
    swayAmp: 46,
    swaySpeed: 1.1,
    diveMin: 2.2,
    diveMax: 3.8,
    diveAccel: 350,
    alienBulletSpeed: 250,
    playerBulletSpeed: 620,
    waves: 3,
  },
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// ---------------------------------------------------------------------------
// El abuelo pilota la nave: cabeza conocida del resto de juegos asomando de la
// cabina, sobre un casco con brillo y llama de motor.
// ---------------------------------------------------------------------------
function drawGrandpaShip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  blink: boolean
) {
  ctx.save();
  ctx.translate(x, y);

  if (!blink) {
    // Llama del motor
    const flame = 8 + Math.abs(Math.sin(time * 18)) * 8;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.beginPath();
    ctx.moveTo(-9, 16);
    ctx.lineTo(0, 16 + flame);
    ctx.lineTo(9, 16);
    ctx.closePath();
    ctx.fill();

    // Alas
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(-28, 14);
    ctx.lineTo(-8, -2);
    ctx.lineTo(8, -2);
    ctx.lineTo(28, 14);
    ctx.closePath();
    ctx.fill();

    // Casco con brillo
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(15, 16);
    ctx.lineTo(-15, 16);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Cabeza del abuelo
  ctx.fillStyle = '#f6c9a8';
  ctx.beginPath();
  ctx.arc(0, -14, 11, 0, Math.PI * 2);
  ctx.fill();

  // Pelo
  ctx.fillStyle = '#4b2e1e';
  ctx.beginPath();
  ctx.arc(0, -17, 11, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();

  // Ojos
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-4, -14, 1.8, 0, Math.PI * 2);
  ctx.arc(4, -14, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Sonrisa
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -10.5, 4.6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Invasores originales (sin copiar ningún sprite comercial).
// ---------------------------------------------------------------------------
function drawAlienShape(
  ctx: CanvasRenderingContext2D,
  shape: number,
  x: number,
  y: number,
  flap: number,
  style: { body: string; dark: string }
) {
  const w = ALIEN_W;
  const h = ALIEN_H;

  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = style.body;
  ctx.shadowBlur = 10;

  // Alas laterales (aletean)
  ctx.fillStyle = style.dark;
  ctx.beginPath();
  ctx.ellipse(-w * 0.5, flap * 4, w * 0.22, h * 0.3, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.5, -flap * 4, w * 0.22, h * 0.3, 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Cuerpo
  ctx.fillStyle = style.body;
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.42, h * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Antenas
  if (shape === 0 || shape === 4) {
    ctx.strokeStyle = style.body;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-w * 0.2, -h * 0.36);
    ctx.lineTo(-w * 0.34, -h * 0.66);
    ctx.moveTo(w * 0.2, -h * 0.36);
    ctx.lineTo(w * 0.34, -h * 0.66);
    ctx.stroke();
  }

  // Corona de la nave líder
  if (shape === 4) {
    ctx.fillStyle = style.dark;
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, -h * 0.4);
    ctx.lineTo(-w * 0.24, -h * 0.68);
    ctx.lineTo(-w * 0.12, -h * 0.44);
    ctx.lineTo(0, -h * 0.76);
    ctx.lineTo(w * 0.12, -h * 0.44);
    ctx.lineTo(w * 0.24, -h * 0.68);
    ctx.lineTo(w * 0.3, -h * 0.4);
    ctx.closePath();
    ctx.fill();
  }

  // Patas de los invasores de abajo
  if (shape === 3) {
    ctx.strokeStyle = style.dark;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.2, h * 0.32);
    ctx.lineTo(-w * 0.3, h * 0.5);
    ctx.moveTo(w * 0.2, h * 0.32);
    ctx.lineTo(w * 0.3, h * 0.5);
    ctx.stroke();
  }

  // Ojos
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-w * 0.16, -h * 0.06, w * 0.12, 0, Math.PI * 2);
  ctx.arc(w * 0.16, -h * 0.06, w * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b1526';
  ctx.beginPath();
  ctx.arc(-w * 0.16, -h * 0.06, w * 0.05, 0, Math.PI * 2);
  ctx.arc(w * 0.16, -h * 0.06, w * 0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export const EscuadronEstelarGame: React.FC<BaseGameProps> = ({ onBackToMenu, onGameCompleted, longDescription }) => {
  const [level, setLevel] = useState<Level>(1);
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(START_LIVES);
  const [waveIndex, setWaveIndex] = useState(0);
  const [aliensLeft, setAliensLeft] = useState(0);
  const [stars, setStars] = useState(0);
  const [won, setWon] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'playing',
    keepAwake: gameState === 'playing',
    onHidden: () => setGameState('paused'),
  });

  const cfg = LEVEL_CONFIGS[level];
  const totalWaves = cfg.waves;

  // Refs del motor
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);
  const timeRef = useRef(0);

  const playerXRef = useRef(V_WIDTH / 2);
  const aliensRef = useRef<Alien[]>([]);
  const bulletsRef = useRef<Bullet[]>([]);
  const enemyBulletsRef = useRef<Bullet[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const floatTextsRef = useRef<FloatText[]>([]);
  const starsRef = useRef<Star[]>([]);
  const keysRef = useRef({ left: false, right: false, fire: false });
  const fireCooldownRef = useRef(0);
  const invulnRef = useRef(0);
  const scoreRef = useRef(0);
  const livesRef = useRef(START_LIVES);
  const waveIndexRef = useRef(0);
  const destroyedRef = useRef(0);
  const endedRef = useRef(false);
  const serveTimerRef = useRef(0);
  const clearTimerRef = useRef(0);
  const diveTimerRef = useRef(0);
  const alienIdRef = useRef(0);
  const flashRef = useRef({ text: '', timer: 0, color: '#ffffff' });

  const addParticles = (x: number, y: number, color: string, count = 12) => {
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
        life: 0.3 + Math.random() * 0.45,
      });
    }
  };

  const addFloatText = (x: number, y: number, text: string, color: string) => {
    floatTextsRef.current.push({ x, y, text, color, alpha: 1 });
  };

  // -------------------------------------------------------------------------
  // Formación de invasores
  // -------------------------------------------------------------------------
  const buildFormation = useCallback(
    (wave: number) => {
      const aliens: Alien[] = [];
      const totalW = cfg.cols * ALIEN_W + (cfg.cols - 1) * ALIEN_COL_GAP;
      const startX = (V_WIDTH - totalW) / 2 + ALIEN_W / 2;
      const speedBonus = 1 + wave * 0.15;

      for (let c = 0; c < cfg.cols; c++) {
        const baseX = startX + c * (ALIEN_W + ALIEN_COL_GAP);
        for (let r = 0; r < cfg.rows; r++) {
          aliens.push({
            id: alienIdRef.current++,
            row: r,
            col: c,
            baseX,
            baseY: FORMATION_TOP + r * (ALIEN_H + ALIEN_ROW_GAP),
            x: baseX,
            y: FORMATION_TOP + r * (ALIEN_H + ALIEN_ROW_GAP),
            vx: 0,
            vy: 0,
            phase: Math.random() * Math.PI * 2,
            state: 'formation',
            fireTimer: 0,
            alive: true,
          });
        }
      }

      // Naves líder, centradas por encima de la formación
      const leaderGap = 78;
      for (let i = 0; i < cfg.leaders; i++) {
        const offset = (i - (cfg.leaders - 1) / 2) * leaderGap;
        aliens.push({
          id: alienIdRef.current++,
          row: -1,
          col: 0,
          baseX: V_WIDTH / 2 + offset,
          baseY: LEADER_Y,
          x: V_WIDTH / 2 + offset,
          y: LEADER_Y,
          vx: 0,
          vy: 0,
          phase: Math.random() * Math.PI * 2,
          state: 'formation',
          fireTimer: 0,
          alive: true,
        });
      }

      aliensRef.current = aliens;
      setAliensLeft(aliens.length);
      void speedBonus;
    },
    [cfg]
  );

  const countAliens = useCallback(() => {
    let alive = 0;
    for (const a of aliensRef.current) if (a.alive) alive++;
    return alive;
  }, []);

  // -------------------------------------------------------------------------
  // Fin de partida
  // -------------------------------------------------------------------------
  const finishGame = useCallback(
    (playerWon: boolean) => {
      if (endedRef.current) return;
      endedRef.current = true;

      let earnedStars = 0;
      if (playerWon) earnedStars = livesRef.current >= 3 ? 3 : livesRef.current >= 2 ? 2 : 1;
      else earnedStars = destroyedRef.current >= 10 ? 1 : 0;

      setStars(earnedStars);
      setWon(playerWon);
      setGameState('gameover');
      storage.recordGameCompletion('escuadron-estelar', scoreRef.current, earnedStars);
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
        'Fase fácil: el abuelo pilota una nave abajo. Muévela con el ratón, el dedo o las flechas y dispara con la barra espaciadora o el botón rojo. Arriba hay una formación de invasores que se balancea. De vez en cuando uno se suelta y baja en picado: esquívalo o dispárale.';
    } else if (level === 2) {
      msg =
        'Fase media: hay más invasores, dos naves líder moradas y los picados son mucho más frecuentes. Los invasores que bajan en picado también disparan. Mantente en movimiento y no dejes de disparar.';
    } else {
      msg =
        'Fase difícil: la formación más grande, tres oleadas y picados constantes. Las balas enemigas son más rápidas. Necesitarás reflejos y mucha atención para sobrevivir.';
    }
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
    waveIndexRef.current = 0;
    setWaveIndex(0);
    destroyedRef.current = 0;
    endedRef.current = false;
    particlesRef.current = [];
    floatTextsRef.current = [];
    bulletsRef.current = [];
    enemyBulletsRef.current = [];
    keysRef.current = { left: false, right: false, fire: false };
    flashRef.current = { text: '', timer: 0, color: '#ffffff' };
    playerXRef.current = V_WIDTH / 2;
    invulnRef.current = 0;
    clearTimerRef.current = 0;
    diveTimerRef.current = cfg.diveMin * 0.8;
    serveTimerRef.current = 1.6;
    timeRef.current = 0;
    lastTimeRef.current = 0;
    buildFormation(0);
    flashRef.current = { text: 'OLEADA 1', timer: 1.4, color: '#fbbf24' };
    setStars(0);
    setWon(false);
    setGameState('playing');
  };

  // -------------------------------------------------------------------------
  // Entrada de puntero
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

  const movePlayerTo = (x: number) => {
    playerXRef.current = clamp(x, 30, V_WIDTH - 30);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'playing') return;
    const p = toVirtual(e.clientX, e.clientY);
    if (p) movePlayerTo(p.x);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'playing') return;
    const p = toVirtual(e.clientX, e.clientY);
    if (p) movePlayerTo(p.x);
    keysRef.current.fire = true;
  };

  const handlePointerUp = () => {
    keysRef.current.fire = false;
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
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        keysRef.current.fire = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
      if (e.code === 'Space' || e.key === ' ') keysRef.current.fire = false;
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

    // Campo de estrellas de fondo
    if (starsRef.current.length === 0) {
      for (let i = 0; i < 60; i++) {
        starsRef.current.push({
          x: Math.random() * V_WIDTH,
          y: Math.random() * V_HEIGHT,
          r: 0.6 + Math.random() * 1.6,
          speed: 12 + Math.random() * 34,
        });
      }
    }

    const shoot = () => {
      if (bulletsRef.current.length >= MAX_PLAYER_BULLETS) return;
      bulletsRef.current.push({
        x: playerXRef.current,
        y: PLAYER_Y - 22,
        vx: 0,
        vy: -cfg.playerBulletSpeed,
      });
      fireCooldownRef.current = FIRE_COOLDOWN;
      sound.playTone(880, 'square', 0.05);
    };

    const loseLife = () => {
      livesRef.current -= 1;
      setLives(livesRef.current);
      sound.playError();
      addParticles(playerXRef.current, PLAYER_Y, '#38bdf8', 22);
      bulletsRef.current = [];
      enemyBulletsRef.current = [];
      if (livesRef.current <= 0) {
        finishGame(false);
      } else {
        playerXRef.current = V_WIDTH / 2;
        invulnRef.current = INVULN_TIME;
        serveTimerRef.current = 1.2;
        flashRef.current = { text: '¡NAVE DESTRUIDA!', timer: 1.3, color: '#fb7185' };
      }
    };

    const startWave = (idx: number) => {
      waveIndexRef.current = idx;
      setWaveIndex(idx);
      buildFormation(idx);
      bulletsRef.current = [];
      enemyBulletsRef.current = [];
      playerXRef.current = V_WIDTH / 2;
      invulnRef.current = INVULN_TIME;
      diveTimerRef.current = cfg.diveMin * 0.8;
      serveTimerRef.current = 1.5;
      flashRef.current = { text: `OLEADA ${idx + 1}`, timer: 1.4, color: '#fbbf24' };
    };

    const startDive = (alien: Alien, speedMul: number) => {
      alien.state = 'diving';
      alien.vx = (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 70);
      alien.vy = 70 * speedMul;
      alien.fireTimer = 0.6 + Math.random() * 0.9;
      sound.playTone(220, 'triangle', 0.12);
    };

    const gameLoop = (timestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.033);
      lastTimeRef.current = timestamp;
      timeRef.current += dt;
      const time = timeRef.current;

      const running = serveTimerRef.current <= 0 && clearTimerRef.current <= 0;
      const speedMul = 1 + waveIndexRef.current * 0.15;

      if (flashRef.current.timer > 0) flashRef.current.timer = Math.max(0, flashRef.current.timer - dt);
      if (invulnRef.current > 0) invulnRef.current = Math.max(0, invulnRef.current - dt);

      // ---------------- Movimiento del jugador ----------------
      const dir = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
      if (dir !== 0) {
        playerXRef.current = clamp(
          playerXRef.current + dir * PLAYER_SPEED * dt,
          30,
          V_WIDTH - 30
        );
      }

      // ---------------- Disparo ----------------
      fireCooldownRef.current = Math.max(0, fireCooldownRef.current - dt);
      if (running && keysRef.current.fire && fireCooldownRef.current <= 0) shoot();

      // ---------------- Temporizadores de estado ----------------
      if (serveTimerRef.current > 0) {
        serveTimerRef.current -= dt;
      } else if (clearTimerRef.current > 0) {
        clearTimerRef.current -= dt;
        if (clearTimerRef.current <= 0) startWave(waveIndexRef.current + 1);
      }

      if (running) {
        // ---------------- Balanceo de la formación ----------------
        const sway = Math.sin(time * cfg.swaySpeed) * cfg.swayAmp;
        const flap = Math.sin(time * 5 + 1);

        // ---------------- Invasores ----------------
        for (const alien of aliensRef.current) {
          if (!alien.alive) continue;

          if (alien.state === 'formation') {
            alien.x = alien.baseX + sway;
            alien.y = alien.baseY;
          } else if (alien.state === 'returning') {
            const tx = alien.baseX + sway;
            const ty = alien.baseY;
            const dx = tx - alien.x;
            const dy = ty - alien.y;
            const dist = Math.hypot(dx, dy) || 1;
            const step = 200 * dt;
            if (dist <= step + 4) {
              alien.x = tx;
              alien.y = ty;
              alien.state = 'formation';
            } else {
              alien.x += (dx / dist) * step;
              alien.y += (dy / dist) * step;
            }
          } else {
            // Picado: acelera hacia abajo y corrige el rumbo hacia el jugador
            alien.vy += cfg.diveAccel * speedMul * dt;
            alien.vy = Math.min(alien.vy, 620);
            const steer = clamp((playerXRef.current - alien.x) * 1.4, -170, 170);
            alien.vx += steer * dt * 2.2;
            alien.vx += Math.sin(time * 4 + alien.phase) * 110 * dt;
            alien.vx = clamp(alien.vx, -190, 190);
            alien.x += alien.vx * dt;
            alien.y += alien.vy * dt;

            // Dispara al bajar
            alien.fireTimer -= dt;
            if (alien.fireTimer <= 0 && alien.y < V_HEIGHT - 130 && alien.y > 60) {
              const dx = playerXRef.current - alien.x;
              const dy = PLAYER_Y - alien.y;
              const d = Math.hypot(dx, dy) || 1;
              enemyBulletsRef.current.push({
                x: alien.x,
                y: alien.y + 10,
                vx: (dx / d) * cfg.alienBulletSpeed,
                vy: (dy / d) * cfg.alienBulletSpeed,
              });
              alien.fireTimer = 1.1 + Math.random() * 0.9;
              sound.playTone(300, 'sawtooth', 0.06);
            }

            // Colisión con el jugador
            if (
              invulnRef.current <= 0 &&
              Math.abs(alien.x - playerXRef.current) < PLAYER_HIT_W / 2 + 12 &&
              Math.abs(alien.y - PLAYER_Y) < PLAYER_HIT_H / 2 + 12
            ) {
              alien.alive = false;
              addParticles(alien.x, alien.y, ROW_STYLES[alien.row < 0 ? 0 : alien.row % ROW_STYLES.length].body, 18);
              loseLife();
            }

            // Sale por abajo: vuelve a entrar por arriba
            if (alien.y > V_HEIGHT + 30) {
              alien.state = 'returning';
              alien.y = -30;
              alien.x = alien.baseX + sway;
              alien.vx = 0;
              alien.vy = 0;
            }
          }
        }

        // ---------------- Programador de picados ----------------
        diveTimerRef.current -= dt;
        if (diveTimerRef.current <= 0) {
          const candidates = aliensRef.current.filter(a => a.alive && a.state === 'formation');
          if (candidates.length > 0) {
            const leaders = candidates.filter(a => a.row < 0);
            const pool = leaders.length > 0 && Math.random() < 0.45 ? leaders : candidates;
            startDive(pool[Math.floor(Math.random() * pool.length)], speedMul);
          }
          diveTimerRef.current =
            (cfg.diveMin + Math.random() * (cfg.diveMax - cfg.diveMin)) / Math.min(speedMul, 1.6);
        }

        // ---------------- Balas del jugador ----------------
        const keptBullets: Bullet[] = [];
        for (const b of bulletsRef.current) {
          b.y += b.vy * dt;
          if (b.y < -20) continue;

          let hit = false;
          for (const alien of aliensRef.current) {
            if (!alien.alive) continue;
            if (Math.hypot(b.x - alien.x, b.y - alien.y) > ALIEN_HIT_R) continue;

            alien.alive = false;
            hit = true;
            destroyedRef.current += 1;
            const style = alien.row < 0 ? LEADER_STYLE : ROW_STYLES[alien.row % ROW_STYLES.length];
            const points = alien.row < 0 ? LEADER_POINTS : ROW_POINTS[alien.row % ROW_POINTS.length];
            scoreRef.current += points;
            setScore(scoreRef.current);
            addParticles(alien.x, alien.y, style.body, 14);
            addFloatText(alien.x, alien.y, `+${points}`, style.body);
            if (alien.row < 0) sound.playBonus();
            else sound.playCorrect();
            break;
          }
          if (!hit) keptBullets.push(b);
        }
        bulletsRef.current = keptBullets;

        // ---------------- Balas enemigas ----------------
        const keptEnemy: Bullet[] = [];
        for (const b of enemyBulletsRef.current) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.y > V_HEIGHT + 20 || b.x < -20 || b.x > V_WIDTH + 20) continue;

          if (
            invulnRef.current <= 0 &&
            Math.abs(b.x - playerXRef.current) < PLAYER_HIT_W / 2 &&
            Math.abs(b.y - PLAYER_Y) < PLAYER_HIT_H / 2
          ) {
            addParticles(b.x, b.y, '#fb7185', 10);
            loseLife();
            continue;
          }
          keptEnemy.push(b);
        }
        enemyBulletsRef.current = keptEnemy;

        // ---------------- Oleada superada ----------------
        const alive = countAliens();
        if (alive !== aliensLeft) setAliensLeft(alive);

        if (alive === 0 && clearTimerRef.current <= 0) {
          scoreRef.current += WAVE_BONUS;
          setScore(scoreRef.current);
          const next = waveIndexRef.current + 1;
          if (next >= cfg.waves) {
            finishGame(true);
          } else {
            sound.playBonus();
            flashRef.current = { text: '¡OLEADA SUPERADA!', timer: 1.5, color: '#4ade80' };
            clearTimerRef.current = 1.5;
          }
        }
      }

      // ---------------- Estrellas, partículas y avisos ----------------
      for (const s of starsRef.current) {
        s.y += s.speed * dt;
        if (s.y > V_HEIGHT) {
          s.y = -2;
          s.x = Math.random() * V_WIDTH;
        }
      }

      particlesRef.current = particlesRef.current.filter(p => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        p.alpha = Math.max(0, p.life * 2);
        return p.life > 0;
      });

      floatTextsRef.current = floatTextsRef.current.filter(f => {
        f.y -= 34 * dt;
        f.alpha -= dt * 1.1;
        return f.alpha > 0;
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

      // Estrellas
      for (const s of starsRef.current) {
        ctx.globalAlpha = 0.25 + (s.speed - 12) / 60;
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Invasores
      const flap = Math.sin(time * 5 + 1);
      for (const alien of aliensRef.current) {
        if (!alien.alive) continue;
        const style = alien.row < 0 ? LEADER_STYLE : ROW_STYLES[alien.row % ROW_STYLES.length];
        const shape = alien.row < 0 ? 4 : alien.row % 4;
        drawAlienShape(ctx, shape, alien.x, alien.y, flap, style);
      }

      // Balas enemigas
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#fb7185';
      for (const b of enemyBulletsRef.current) {
        ctx.beginPath();
        ctx.roundRect(b.x - 3, b.y - 9, 6, 18, 3);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // Balas del jugador
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#fbbf24';
      for (const b of bulletsRef.current) {
        ctx.beginPath();
        ctx.roundRect(b.x - 2.5, b.y - 12, 5, 18, 2.5);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // Nave del abuelo
      if (gameState === 'playing') {
        const blink = invulnRef.current > 0 && Math.floor(time * 12) % 2 === 0;
        drawGrandpaShip(ctx, playerXRef.current, PLAYER_Y, time, blink);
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

      // Puntos flotantes
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const f of floatTextsRef.current) {
        ctx.globalAlpha = Math.max(0, f.alpha);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;

      // Avisos
      if (flashRef.current.timer > 0 && flashRef.current.text) {
        ctx.globalAlpha = Math.min(1, flashRef.current.timer * 1.6);
        ctx.fillStyle = flashRef.current.color;
        ctx.font = 'bold 30px sans-serif';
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
  }, [
    gameState,
    cfg,
    finishGame,
    buildFormation,
    countAliens,
    aliensLeft,
  ]);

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
              <Rocket className="w-6 h-6 text-amber-400" />
              <span>Escuadrón Estelar</span>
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
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Oleada</span>
              <span className="text-xl font-black text-sky-400 font-mono">
                {Math.min(waveIndex + 1, totalWaves)}/{totalWaves}
              </span>
            </div>

            <div className="w-px h-8 bg-slate-700" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Invasores</span>
              <span className="text-xl font-black text-emerald-400 font-mono">{aliensLeft}</span>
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
              <Rocket className="w-8 h-8" />
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white">Escuadrón Estelar</h2>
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
                <h3 className="text-lg font-black text-white">Primer contacto</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Formación pequeña que se balancea despacio y <strong>una sola nave líder</strong>. Los
                  picados son muy espaciados. {LEVEL_CONFIGS[1].waves} oleadas para terminar.
                </p>
              </div>
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Ritmo tranquilo y puntería básica</span>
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
                <h3 className="text-lg font-black text-white">Ataques en picado</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Más invasores y <strong>dos naves líder</strong> moradas que valen el doble de puntos. Los
                  picados son frecuentes y las naves que bajan <strong>también disparan</strong>.
                </p>
              </div>
              <div className="text-xs text-blue-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Atención dividida y anticipación</span>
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
                <h3 className="text-lg font-black text-white">La gran invasión</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  La formación más grande, <strong>{LEVEL_CONFIGS[3].waves} oleadas</strong> y picados casi
                  continuos. Las balas enemigas vuelan más rápido. ¡Aguanta el máximo tiempo posible!
                </p>
              </div>
              <div className="text-xs text-rose-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <AlertTriangle className="w-4 h-4" />
                <span>Reflejos y control inhibitorio</span>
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
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-full max-w-[420px] h-auto aspect-[480/720] touch-none cursor-pointer"
            />

          </div>

          <div className="flex justify-center px-2">
            <div className="bg-slate-900/80 border border-slate-700/80 px-3 py-1.5 rounded-full text-xs text-slate-300 text-center">
              <span>Muévete con el ratón, el dedo o las flechas ← → y dispara</span>
            </div>
          </div>

          {/* Controles grandes (accesibilidad táctil) */}
          <div className="grid grid-cols-3 gap-3 max-w-[420px] mx-auto">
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
              className="py-5 bg-gradient-to-r from-slate-700 to-slate-600 hover:from-slate-600 hover:to-slate-500 text-white font-black rounded-2xl text-sm shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1 touch-none"
            >
              <ChevronLeft className="w-6 h-6" />
              <span>IZQ.</span>
            </button>
            <button
              onPointerDown={() => {
                keysRef.current.fire = true;
              }}
              onPointerUp={() => {
                keysRef.current.fire = false;
              }}
              onPointerLeave={() => {
                keysRef.current.fire = false;
              }}
              className="py-5 bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white font-black rounded-2xl text-sm shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1 touch-none"
            >
              <Crosshair className="w-6 h-6" />
              <span>DISPARAR</span>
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
              className="py-5 bg-gradient-to-r from-slate-700 to-slate-600 hover:from-slate-600 hover:to-slate-500 text-white font-black rounded-2xl text-sm shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-1 touch-none"
            >
              <span>DER.</span>
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-1 text-center text-xs text-slate-400 px-2 max-w-[420px] mx-auto">
            <span>Táctil: arrastra el dedo para mover y pulsa DISPARAR</span>
            <span>Teclado: Flechas ← → · A · D · Espacio</span>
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
              {won ? '¡Escuadrón Derrotado!' : '¡Fin de la Partida!'}
            </h2>
            <p className="text-slate-300 text-sm mt-1">
              {won
                ? 'Has despejado todas las oleadas. Gran trabajo de reflejos y atención'
                : 'Han caído tus tres naves. ¡Vuelve a intentarlo, cada vez irás mejor!'}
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
              <span className="text-xs text-slate-400 uppercase font-bold block">Oleada</span>
              <span className="text-2xl font-black text-sky-400">
                {Math.min(waveIndex + 1, totalWaves)}/{totalWaves}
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
              <span>Cómo se juega a Escuadrón Estelar</span>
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
              • <strong>Mover la nave:</strong> arrastra el ratón o el dedo por la pantalla, o usa las
              flechas <strong>←</strong> y <strong>→</strong> (también A y D).
            </li>
            <li>
              • <strong>Disparar:</strong> pulsa el botón rojo <strong>DISPARAR</strong> o la barra
              espaciadora. Puedes mantenerlo pulsado para disparar seguido.
            </li>
            <li>
              • <strong>Objetivo:</strong> elimina toda la formación de invasores para superar la oleada.
              Tienes 3 naves.
            </li>
            <li>
              • <strong>Naves líder (moradas):</strong> valen <strong>más puntos</strong> que el resto.
            </li>
            <li>
              • <strong>Picados:</strong> de vez en cuando un invasor se suelta de la formación y baja en
              picado hacia ti <strong>disparando</strong>. Esquívalo o destrúyelo antes de que te alcance.
            </li>
            <li>
              • <strong>Puntos:</strong> cuanto más arriba está el invasor en la formación, más vale.
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};
