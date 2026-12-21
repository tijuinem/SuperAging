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
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

type Level = 1 | 2 | 3;
type Side = 'left' | 'right';

interface Balloon {
  id: number;
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  color: string;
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
  paddleH: number;
  cpuSpeed: number;
  cpuError: number;
  swap: boolean;
  balloons: boolean;
  target: number;
}

// ---------------------------------------------------------------------------
// Espacio virtual de juego (900 x 520). El lienzo escala de forma responsiva.
// Cancha horizontal: palas clásicas a izquierda y derecha.
// ---------------------------------------------------------------------------
const V_WIDTH = 900;
const V_HEIGHT = 520;
const PADDLE_W = 16;
const PADDLE_MARGIN = 34;
const LEFT_X = PADDLE_MARGIN;
const RIGHT_X = V_WIDTH - PADDLE_MARGIN - PADDLE_W;
const BALL_R = 11;
const MAX_BALL_SPEED = 760;
const SWAP_SECONDS = 3;
// Tras cada cambio de lado hay un descanso aleatorio antes de volver a contar
const RELAX_MIN = 5;
const RELAX_MAX = 9;
// Pocos globos a la vez para que la partida siga siendo cómoda
const BALLOON_MAX = 1;
const BALLOON_SPAWN_MIN = 6;
const BALLOON_SPAWN_MAX = 10;
const BONUS_FLASH_SECONDS = 1.6;

const BALL_COLORS = ['#ffffff', '#fbbf24', '#38bdf8', '#f472b6', '#4ade80', '#c084fc'];
const BALLOON_COLORS = ['#f472b6', '#38bdf8', '#fbbf24', '#4ade80', '#c084fc', '#fb7185'];

const LEVEL_CONFIGS: Record<Level, LevelConfig> = {
  1: { ballSpeed: 300, paddleH: 124, cpuSpeed: 250, cpuError: 48, swap: false, balloons: false, target: 5 },
  2: { ballSpeed: 395, paddleH: 108, cpuSpeed: 320, cpuError: 40, swap: true, balloons: false, target: 5 },
  3: { ballSpeed: 470, paddleH: 98, cpuSpeed: 380, cpuError: 30, swap: true, balloons: true, target: 6 },
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const TeleTenisGame: React.FC<BaseGameProps> = ({ onBackToMenu, onGameCompleted, longDescription }) => {
  const [level, setLevel] = useState<Level>(1);
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'playing',
    keepAwake: gameState === 'playing',
    onHidden: () => setGameState('paused'),
  });
  const [playerScore, setPlayerScore] = useState(0);
  const [cpuScore, setCpuScore] = useState(0);
  const [playerSide, setPlayerSide] = useState<Side>('left');
  const [countdownDisplay, setCountdownDisplay] = useState(SWAP_SECONDS);
  const [swapPhase, setSwapPhase] = useState<'countdown' | 'relax'>('countdown');
  const [stars, setStars] = useState(0);
  const [won, setWon] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const cfg = LEVEL_CONFIGS[level];

  // Refs del motor
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);

  const leftYRef = useRef(V_HEIGHT / 2);
  const rightYRef = useRef(V_HEIGHT / 2);
  const ballRef = useRef({ x: V_WIDTH / 2, y: V_HEIGHT / 2, vx: 0, vy: 0, speed: 0, color: '#ffffff' });
  const balloonsRef = useRef<Balloon[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const keysRef = useRef({ up: false, down: false });
  const countdownRef = useRef(SWAP_SECONDS);
  const swapFlashRef = useRef(0);
  const swapPhaseRef = useRef<'countdown' | 'relax'>('countdown');
  const relaxTimerRef = useRef(0);
  const bonusFlashRef = useRef(0);
  const serveDelayRef = useRef(1.4);
  const serveDirRef = useRef<number>(1);
  const balloonTimerRef = useRef(3.5);
  const playerSideRef = useRef<Side>('left');
  const cpuErrorRef = useRef(0);
  const scoreRef = useRef({ player: 0, cpu: 0 });

  // -------------------------------------------------------------------------
  // Narración por voz
  // -------------------------------------------------------------------------
  const speakInstruction = useCallback(() => {
    let msg = '';
    if (level === 1) {
      msg = 'Nivel Fácil: mueve tu pala con el ratón, el dedo o las flechas arriba y abajo. Devuelve la pelota y consigue cinco puntos antes que el rival.';
    } else if (level === 2) {
      msg = 'Nivel Medio: aparece un contador de tres a uno. Cuando llegue a cero, cambiarás de lado y pasarás a controlar la pala contraria. Después tendrás unos segundos de descanso antes del siguiente aviso. Atento al cambio.';
    } else {
      msg = 'Nivel Experto: además del cambio de lado con descansos, unos globos cruzan la pista. Si la pelota toca un globo, cambia de color y va más rápido. Y si tu pala pincha un globo, ganas un punto extra.';
    }
    speech.speak(msg);
  }, [level]);
  const addParticles = (x: number, y: number, color: string, count = 12) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 130;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: 2 + Math.random() * 4,
        alpha: 1,
        life: 0.3 + Math.random() * 0.4,
      });
    }
  };

  // -------------------------------------------------------------------------
  // Saque de la pelota (hacia el lado que acaba de perder el punto)
  // -------------------------------------------------------------------------
  const serveBall = useCallback(
    (dir: number) => {
      const ball = ballRef.current;
      ball.x = V_WIDTH / 2;
      ball.y = V_HEIGHT / 2 + (Math.random() * 120 - 60);
      ball.speed = cfg.ballSpeed;
      ball.color = '#ffffff';

      const angle = ((Math.random() * 44 - 22) * Math.PI) / 180;
      ball.vx = Math.cos(angle) * ball.speed * dir;
      ball.vy = Math.sin(angle) * ball.speed;

      cpuErrorRef.current = (Math.random() * 2 - 1) * cfg.cpuError;
      serveDelayRef.current = 0;
    },
    [cfg]
  );

  // -------------------------------------------------------------------------
  // Fin de partida (si alguien alcanza la puntuación objetivo)
  // -------------------------------------------------------------------------
  const finishGameIfNeeded = useCallback(() => {
    const finished =
      scoreRef.current.player >= cfg.target || scoreRef.current.cpu >= cfg.target;
    if (!finished) return false;

    const playerWon = scoreRef.current.player > scoreRef.current.cpu;
    let earnedStars = 0;
    if (playerWon) earnedStars = scoreRef.current.cpu <= 1 ? 3 : 2;
    else earnedStars = scoreRef.current.player >= Math.ceil(cfg.target / 2) ? 1 : 0;

    setStars(earnedStars);
    setWon(playerWon);
    setGameState('gameover');
    storage.recordGameCompletion('tele-tenis', scoreRef.current.player * 100, earnedStars);
    if (onGameCompleted) onGameCompleted(scoreRef.current.player * 100, earnedStars);
    if (playerWon) sound.playVictory();
    else sound.playSuccess();
    return true;
  }, [cfg.target, onGameCompleted]);

  // -------------------------------------------------------------------------
  // Punto: la pelota ha salido por `outSide` (ese lado falló)
  // -------------------------------------------------------------------------
  const awardPoint = useCallback(
    (outSide: Side) => {
      const winnerSide: Side = outSide === 'left' ? 'right' : 'left';
      const playerWins = winnerSide === playerSideRef.current;

      if (playerWins) {
        scoreRef.current.player += 1;
        setPlayerScore(scoreRef.current.player);
        sound.playCorrect();
      } else {
        scoreRef.current.cpu += 1;
        setCpuScore(scoreRef.current.cpu);
        sound.playError();
      }

      addParticles(
        outSide === 'left' ? LEFT_X : RIGHT_X + PADDLE_W,
        ballRef.current.y,
        playerWins ? '#4ade80' : '#fb7185',
        18
      );

      if (finishGameIfNeeded()) return;

      // Saque hacia el lado que falló
      ballRef.current.vx = 0;
      ballRef.current.vy = 0;
      serveDirRef.current = outSide === 'left' ? -1 : 1;
      serveDelayRef.current = 1.2;
    },
    [finishGameIfNeeded]
  );

  // -------------------------------------------------------------------------
  // Punto extra: el jugador pincha un globo con su pala (el globo desaparece)
  // -------------------------------------------------------------------------
  const awardBalloonBonus = useCallback(() => {
    scoreRef.current.player += 1;
    setPlayerScore(scoreRef.current.player);
    bonusFlashRef.current = BONUS_FLASH_SECONDS;
    sound.playCorrect();
    finishGameIfNeeded();
  }, [finishGameIfNeeded]);

  // -------------------------------------------------------------------------
  // Inicio de partida
  // -------------------------------------------------------------------------
  const handleStartGame = () => {
    sound.playClick();
    setPlayerScore(0);
    setCpuScore(0);
    setStars(0);
    setWon(false);
    scoreRef.current = { player: 0, cpu: 0 };

    playerSideRef.current = 'left';
    setPlayerSide('left');

    leftYRef.current = V_HEIGHT / 2;
    rightYRef.current = V_HEIGHT / 2;
    balloonsRef.current = [];
    particlesRef.current = [];
    keysRef.current = { up: false, down: false };
    countdownRef.current = SWAP_SECONDS;
    setCountdownDisplay(SWAP_SECONDS);
    swapPhaseRef.current = 'countdown';
    setSwapPhase('countdown');
    relaxTimerRef.current = 0;
    swapFlashRef.current = 0;
    bonusFlashRef.current = 0;
    balloonTimerRef.current = 4;
    cpuErrorRef.current = 0;

    const ball = ballRef.current;
    ball.x = V_WIDTH / 2;
    ball.y = V_HEIGHT / 2;
    ball.vx = 0;
    ball.vy = 0;
    ball.speed = cfg.ballSpeed;
    ball.color = '#ffffff';

    serveDirRef.current = Math.random() < 0.5 ? -1 : 1;
    serveDelayRef.current = 1.3;
    lastTimeRef.current = 0;
    setGameState('playing');
  };

  // -------------------------------------------------------------------------
  // Entrada de puntero: la pala sigue el dedo / ratón en vertical
  // -------------------------------------------------------------------------
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.height === 0) return;
    const y = ((e.clientY - rect.top) / rect.height) * V_HEIGHT;
    const half = cfg.paddleH / 2;
    const target = clamp(y, half, V_HEIGHT - half);
    if (playerSideRef.current === 'left') leftYRef.current = target;
    else rightYRef.current = target;
  };

  // -------------------------------------------------------------------------
  // Entrada de teclado
  // -------------------------------------------------------------------------
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'w', 'W', 's', 'S'].includes(e.key)) {
        e.preventDefault();
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysRef.current.up = true;
        else keysRef.current.down = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysRef.current.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keysRef.current.down = false;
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

    const paddleH = cfg.paddleH;
    const half = paddleH / 2;
    const keysSpeed = 560;

    const gameLoop = (timestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.033);
      lastTimeRef.current = timestamp;

      const ball = ballRef.current;

      // ---------------- Movimiento del jugador (teclado) ----------------
      const dir = (keysRef.current.down ? 1 : 0) - (keysRef.current.up ? 1 : 0);
      if (dir !== 0) {
        if (playerSideRef.current === 'left') {
          leftYRef.current = clamp(leftYRef.current + dir * keysSpeed * dt, half, V_HEIGHT - half);
        } else {
          rightYRef.current = clamp(rightYRef.current + dir * keysSpeed * dt, half, V_HEIGHT - half);
        }
      }

      // ---------------- Cuenta atrás y cambio de lado ----------------
      // El contador NO es continuo: tras cada cambio hay un descanso aleatorio
      // antes de volver a contar de 3 a 1.
      if (cfg.swap) {
        if (swapPhaseRef.current === 'countdown') {
          countdownRef.current -= dt;
          if (countdownRef.current <= 0) {
            playerSideRef.current = playerSideRef.current === 'left' ? 'right' : 'left';
            setPlayerSide(playerSideRef.current);
            swapFlashRef.current = 1.1;
            sound.playTone(660, 'triangle', 0.16);
            sound.playTone(880, 'triangle', 0.16, 0.12);
            // Pasa a la fase de relax con un tiempo aleatorio
            swapPhaseRef.current = 'relax';
            relaxTimerRef.current = RELAX_MIN + Math.random() * (RELAX_MAX - RELAX_MIN);
            setSwapPhase('relax');
          } else {
            const shown = Math.max(1, Math.ceil(countdownRef.current));
            if (shown !== countdownDisplay) setCountdownDisplay(shown);
          }
        } else {
          relaxTimerRef.current -= dt;
          if (relaxTimerRef.current <= 0) {
            swapPhaseRef.current = 'countdown';
            countdownRef.current = SWAP_SECONDS;
            setCountdownDisplay(SWAP_SECONDS);
            setSwapPhase('countdown');
            sound.playTone(520, 'sine', 0.12);
          }
        }
      }
      if (swapFlashRef.current > 0) swapFlashRef.current = Math.max(0, swapFlashRef.current - dt);
      if (bonusFlashRef.current > 0) bonusFlashRef.current = Math.max(0, bonusFlashRef.current - dt);

      // ---------------- Pala del rival (máquina) ----------------
      const cpuIsLeft = playerSideRef.current === 'right';
      const cpuY = cpuIsLeft ? leftYRef : rightYRef;
      const towardCpu = cpuIsLeft ? ball.vx < 0 : ball.vx > 0;

      let cpuTarget = V_HEIGHT / 2;
      if (towardCpu && serveDelayRef.current <= 0) {
        cpuTarget = clamp(ball.y + cpuErrorRef.current, half, V_HEIGHT - half);
      }
      const diff = cpuTarget - cpuY.current;
      if (Math.abs(diff) > 4) {
        const step = Math.sign(diff) * Math.min(Math.abs(diff), cfg.cpuSpeed * dt);
        cpuY.current = clamp(cpuY.current + step, half, V_HEIGHT - half);
      }

      // ---------------- Saque ----------------
      if (serveDelayRef.current > 0) {
        serveDelayRef.current -= dt;
        if (serveDelayRef.current <= 0) serveBall(serveDirRef.current);
      } else {
        // ---------------- Física de la pelota ----------------
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;

        // Rebotes en techo y suelo
        if (ball.y - BALL_R < 0) {
          ball.y = BALL_R;
          ball.vy = Math.abs(ball.vy);
          sound.playTone(320, 'square', 0.05);
        } else if (ball.y + BALL_R > V_HEIGHT) {
          ball.y = V_HEIGHT - BALL_R;
          ball.vy = -Math.abs(ball.vy);
          sound.playTone(320, 'square', 0.05);
        }

        // Pala izquierda
        const leftY = leftYRef.current;
        if (
          ball.vx < 0 &&
          ball.x - BALL_R <= LEFT_X + PADDLE_W &&
          ball.x + BALL_R >= LEFT_X &&
          ball.y + BALL_R >= leftY - half &&
          ball.y - BALL_R <= leftY + half
        ) {
          ball.x = LEFT_X + PADDLE_W + BALL_R;
          const rel = clamp((ball.y - leftY) / half, -1, 1);
          const angle = rel * (Math.PI / 3);
          const speed = Math.min(MAX_BALL_SPEED, Math.max(ball.speed, cfg.ballSpeed) * 1.03);
          ball.speed = speed;
          ball.vx = Math.cos(angle) * speed;
          ball.vy = Math.sin(angle) * speed;
          cpuErrorRef.current = (Math.random() * 2 - 1) * cfg.cpuError;
          sound.playTone(440, 'square', 0.06);
          addParticles(LEFT_X + PADDLE_W, ball.y, '#fbbf24', 10);
        }

        // Pala derecha
        const rightY = rightYRef.current;
        if (
          ball.vx > 0 &&
          ball.x + BALL_R >= RIGHT_X &&
          ball.x - BALL_R <= RIGHT_X + PADDLE_W &&
          ball.y + BALL_R >= rightY - half &&
          ball.y - BALL_R <= rightY + half
        ) {
          ball.x = RIGHT_X - BALL_R;
          const rel = clamp((ball.y - rightY) / half, -1, 1);
          const angle = rel * (Math.PI / 3);
          const speed = Math.min(MAX_BALL_SPEED, Math.max(ball.speed, cfg.ballSpeed) * 1.03);
          ball.speed = speed;
          ball.vx = -Math.cos(angle) * speed;
          ball.vy = Math.sin(angle) * speed;
          cpuErrorRef.current = (Math.random() * 2 - 1) * cfg.cpuError;
          sound.playTone(440, 'square', 0.06);
          addParticles(RIGHT_X, ball.y, '#fbbf24', 10);
        }

        // Punto para un lado u otro
        if (ball.x + BALL_R < 0) {
          awardPoint('left');
        } else if (ball.x - BALL_R > V_WIDTH) {
          awardPoint('right');
        }
      }

      // ---------------- Globos (nivel 3) ----------------
      if (cfg.balloons) {
        balloonTimerRef.current -= dt;
        if (balloonTimerRef.current <= 0 && balloonsRef.current.length < BALLOON_MAX) {
          balloonTimerRef.current =
            BALLOON_SPAWN_MIN + Math.random() * (BALLOON_SPAWN_MAX - BALLOON_SPAWN_MIN);
          const angle = Math.random() * Math.PI * 2;
          balloonsRef.current.push({
            id: Date.now() + Math.random(),
            x: 150 + Math.random() * (V_WIDTH - 300),
            y: 90 + Math.random() * (V_HEIGHT - 180),
            r: 22,
            vx: Math.cos(angle) * 55,
            vy: Math.sin(angle) * 45,
            color: BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)],
          });
        }

        balloonsRef.current = balloonsRef.current.filter(b => {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x - b.r < 40 || b.x + b.r > V_WIDTH - 40) b.vx *= -1;
          if (b.y - b.r < 40 || b.y + b.r > V_HEIGHT - 40) b.vy *= -1;

          // Choque con la pelota: la pelota cambia de color y acelera
          const hitBall =
            serveDelayRef.current <= 0 &&
            Math.hypot(ball.x - b.x, ball.y - b.y) < b.r + BALL_R;

          // Choque con cualquiera de las dos palas
          const hitLeftPaddle =
            b.x - b.r < LEFT_X + PADDLE_W &&
            b.x + b.r > LEFT_X &&
            Math.abs(b.y - leftYRef.current) < half + b.r;
          const hitRightPaddle =
            b.x - b.r < RIGHT_X + PADDLE_W &&
            b.x + b.r > RIGHT_X &&
            Math.abs(b.y - rightYRef.current) < half + b.r;

          if (hitBall || hitLeftPaddle || hitRightPaddle) {
            addParticles(b.x, b.y, b.color, 22);
            sound.playBonus();
            if (hitBall) {
              const options = BALL_COLORS.filter(c => c !== ball.color);
              ball.color = options[Math.floor(Math.random() * options.length)];
              ball.speed = Math.min(MAX_BALL_SPEED, ball.speed * 1.06);
              const current = Math.hypot(ball.vx, ball.vy) || 1;
              ball.vx = (ball.vx / current) * ball.speed;
              ball.vy = (ball.vy / current) * ball.speed;
            }
            // Si el globo lo pincha la pala que controla el jugador: punto extra
            const playerPopped =
              (playerSideRef.current === 'left' && hitLeftPaddle) ||
              (playerSideRef.current === 'right' && hitRightPaddle);
            if (playerPopped) awardBalloonBonus();
            return false;
          }
          return true;
        });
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

      // Línea central discontinua (estilo clásico)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 16]);
      ctx.beginPath();
      ctx.moveTo(V_WIDTH / 2, 12);
      ctx.lineTo(V_WIDTH / 2, V_HEIGHT - 12);
      ctx.stroke();
      ctx.setLineDash([]);

      // Marcador retro
      ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
      ctx.font = 'bold 84px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(playerScore), V_WIDTH / 2 - 110, 74);
      ctx.fillText(String(cpuScore), V_WIDTH / 2 + 110, 74);

      // Palas
      const drawPaddle = (x: number, y: number, active: boolean, color: string) => {
        if (active) {
          ctx.shadowColor = color;
          ctx.shadowBlur = 24;
        }
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x, y - half, PADDLE_W, paddleH, 8);
        ctx.fill();
        ctx.shadowBlur = 0;
      };

      const playerIsLeft = playerSideRef.current === 'left';
      drawPaddle(LEFT_X, leftYRef.current, playerIsLeft, playerIsLeft ? '#fbbf24' : '#ffffff');
      drawPaddle(RIGHT_X, rightYRef.current, !playerIsLeft, !playerIsLeft ? '#fbbf24' : '#ffffff');

      // Pelota
      ctx.shadowColor = ball.color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = ball.color;
      ctx.beginPath();
      ctx.roundRect(ball.x - BALL_R, ball.y - BALL_R, BALL_R * 2, BALL_R * 2, 4);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Globos
      for (const b of balloonsRef.current) {
        ctx.fillStyle = b.color;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y + b.r);
        ctx.quadraticCurveTo(b.x + 6, b.y + b.r + 12, b.x, b.y + b.r + 22);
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

      // Cuenta atrás del cambio de lado (solo durante la cuenta, no en el relax)
      if (cfg.swap) {
        if (swapPhase === 'countdown') {
          ctx.textAlign = 'center';
          ctx.font = 'bold 74px "Courier New", monospace';
          ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
          ctx.fillText(String(countdownDisplay), V_WIDTH / 2, V_HEIGHT / 2 + 6);

          ctx.font = 'bold 15px sans-serif';
          ctx.fillStyle = 'rgba(226, 232, 240, 0.75)';
          ctx.fillText('CAMBIO DE LADO EN', V_WIDTH / 2, V_HEIGHT / 2 - 62);
        } else {
          ctx.textAlign = 'center';
          ctx.font = 'bold 22px sans-serif';
          ctx.fillStyle = 'rgba(148, 163, 184, 0.8)';
          ctx.fillText('Descanso… el cambio llegará en unos segundos', V_WIDTH / 2, V_HEIGHT / 2 + 6);
        }
      }

      // Aviso de cambio
      if (swapFlashRef.current > 0) {
        ctx.globalAlpha = Math.min(1, swapFlashRef.current);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
        ctx.fillRect(0, 0, V_WIDTH, V_HEIGHT);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 46px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('¡CAMBIO!', V_WIDTH / 2, V_HEIGHT - 58);
        ctx.globalAlpha = 1;
      }

      // Aviso de punto extra por pinchar un globo
      if (bonusFlashRef.current > 0) {
        ctx.globalAlpha = Math.min(1, (bonusFlashRef.current / BONUS_FLASH_SECONDS) * 1.8);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 36px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('+1 ¡BONUS!', V_WIDTH / 2, V_HEIGHT - 104);
        ctx.globalAlpha = 1;
      }

      // Indicador de pala controlada
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(
        playerSideRef.current === 'left' ? 'TÚ ▶' : '◀ TÚ',
        playerSideRef.current === 'left' ? LEFT_X + 44 : RIGHT_X - 44,
        V_HEIGHT - 20
      );

      // Aviso de saque
      if (serveDelayRef.current > 0) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PREPÁRATE...', V_WIDTH / 2, V_HEIGHT - 60);
      }

      ctx.textBaseline = 'alphabetic';
      animFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState, level, cfg, countdownDisplay, playerScore, cpuScore, swapPhase, serveBall, awardPoint, awardBalloonBonus]);

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Top Header Bar */}
      <div className="bg-slate-800/90 p-4 sm:p-6 rounded-2xl shadow-xl border border-slate-700/50 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="order-1 flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
          <button
            onClick={() => {
              sound.playClick();
              speech.stop();
              onBackToMenu();
            }}
            className="flex items-center gap-2 px-3 sm:px-4 py-2.5 bg-slate-700/50 hover:bg-slate-600/50 active:bg-slate-500/50 rounded-xl font-bold text-slate-200 transition-all cursor-pointer group shrink-0"
            aria-label="Volver al menú de juegos"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            <span className="hidden sm:inline">Volver</span>
          </button>

          <div className="h-8 w-px bg-slate-700/50 mx-1 hidden sm:block"></div>

          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight leading-tight flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400 shrink-0" />
              <span className="truncate">Tele Tenis</span>
            </h1>
            <p className="text-[11px] sm:text-sm font-bold text-amber-400/80 uppercase tracking-wide sm:tracking-wider mt-1 break-words">
              Coordinación y Multitarea Arcade
            </p>
          </div>
        </div>

        {/* HUD en juego */}
        {gameState === 'playing' && (
          <div className="order-3 sm:order-2 w-full sm:w-auto flex flex-wrap items-center justify-center gap-3 sm:gap-4 bg-slate-900/60 px-3 sm:px-4 py-2 rounded-xl border border-slate-700/50 shadow-inner">
            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block leading-none mb-1">Tú</span>
              <span className="text-xl font-black text-amber-400 font-mono leading-none">{playerScore}</span>
            </div>

            <div className="w-px h-8 bg-slate-700/50" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block leading-none mb-1">Rival</span>
              <span className="text-xl font-black text-rose-400 font-mono leading-none">{cpuScore}</span>
            </div>

            {cfg.swap && (
              <>
                <div className="w-px h-8 bg-slate-700/50" />
                <div className="text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block leading-none mb-1">Cambio</span>
                  {swapPhase === 'countdown' ? (
                    <span className="text-xl font-black text-sky-400 font-mono leading-none">{countdownDisplay}</span>
                  ) : (
                    <span className="text-xs font-black text-slate-300 font-mono leading-none uppercase">Relax</span>
                  )}
                </div>
              </>
            )}

            <div className="w-px h-8 bg-slate-700/50" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block leading-none mb-1">Controlas</span>
              <span className="text-xs font-black text-emerald-400 leading-none uppercase">
                {playerSide === 'left' ? 'Izquierda' : 'Derecha'}
              </span>
            </div>

            <button
              onClick={() => {
                sound.playClick();
                setGameState('paused');
              }}
              className="ml-2 p-2.5 rounded-xl bg-slate-700/50 hover:bg-slate-600/50 text-amber-300 font-bold cursor-pointer transition-colors"
              title="Pausar"
            >
              <Pause className="w-5 h-5" />
            </button>
          </div>
        )}

        <div className="order-2 sm:order-3 flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              sound.playClick();
              speakInstruction();
            }}
            className="p-3 rounded-xl bg-slate-700/50 hover:bg-slate-600/50 text-amber-400 cursor-pointer transition-colors"
            title="Escuchar instrucciones"
          >
            <Volume2 className="w-5 h-5" />
          </button>
          <button
            onClick={() => {
              sound.playClick();
              setShowHelp(prev => !prev);
            }}
            className="p-3 rounded-xl bg-slate-700/50 hover:bg-slate-600/50 text-slate-300 hover:text-white cursor-pointer transition-colors"
            title="Ayuda del juego"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* VISTA 1: CONFIGURACIÓN */}
      {gameState === 'setup' && (
        <div className="bg-slate-800/60 border border-slate-700/80 rounded-3xl p-8 sm:p-12 space-y-10 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-4">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white shadow-lg mb-2 shadow-amber-500/20">
              <Gamepad2 className="w-10 h-10" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">Tele Tenis</h2>
            <p className="text-slate-300 text-lg sm:text-xl leading-relaxed max-w-2xl mx-auto font-medium">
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
                <h3 className="text-lg font-black text-white">Tenis Clásico</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Lo de siempre: tu pala a la izquierda y la del rival a la derecha. Pelota
                  <strong> lenta</strong>, palas grandes y mucho tiempo para reaccionar.
                </p>
              </div>
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Sin cambios de lado</span>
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
                <h3 className="text-lg font-black text-white">Cambio de Lado</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Aparece un <strong>contador de 3 a 1</strong> como aviso. Cuando llega a cero
                  <strong> dejas de controlar tu pala</strong> y pasas a manejar la del lado contrario.
                  Después hay unos <strong>segundos de descanso</strong> antes de volver a contar. La
                  pelota va un poco más rápida.
                </p>
              </div>
              <div className="text-xs text-blue-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Flexibilidad y atención dividida</span>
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
                <h3 className="text-lg font-black text-white">Globos y Cambios</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Como el nivel 2 pero más rápido, y además cruzando la pista aparecen
                  <strong> globos</strong>. Si la pelota toca uno, <strong>cambia de color</strong> y
                  acelera. Y si tu pala pincha un globo, el globo desaparece y ganas
                  <strong> un punto extra</strong>.
                </p>
              </div>
              <div className="text-xs text-rose-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <AlertTriangle className="w-4 h-4" />
                <span>Máxima multitarea</span>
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
              <span>COMENZAR PARTIDA (a {cfg.target} puntos)</span>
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
              onPointerDown={handlePointerMove}
              className="w-full max-w-[900px] h-auto aspect-[900/520] touch-none cursor-ns-resize"
            />
          </div>

          {/* Instrucción de juego (fuera del lienzo para no tapar la pista) */}
          <p className="text-center text-xs sm:text-sm font-bold text-amber-300/90 px-2">
            {cfg.swap
              ? '¡Atento! El contador te avisa de cuándo cambias de lado.'
              : 'Mueve tu pala con el ratón, el dedo o las flechas ↑ ↓.'}
          </p>

          {/* Controles grandes (accesibilidad táctil) */}
          <div className="grid grid-cols-2 gap-4">
            <button
              onPointerDown={() => {
                keysRef.current.up = true;
              }}
              onPointerUp={() => {
                keysRef.current.up = false;
              }}
              onPointerLeave={() => {
                keysRef.current.up = false;
              }}
              className="py-5 bg-gradient-to-r from-slate-700 to-slate-600 hover:from-slate-600 hover:to-slate-500 text-white font-black rounded-2xl text-lg shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2 touch-none"
            >
              <ChevronUp className="w-7 h-7" />
              <span>SUBIR</span>
            </button>
            <button
              onPointerDown={() => {
                keysRef.current.down = true;
              }}
              onPointerUp={() => {
                keysRef.current.down = false;
              }}
              onPointerLeave={() => {
                keysRef.current.down = false;
              }}
              className="py-5 bg-gradient-to-r from-slate-700 to-slate-600 hover:from-slate-600 hover:to-slate-500 text-white font-black rounded-2xl text-lg shadow-lg active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2 touch-none"
            >
              <ChevronDown className="w-7 h-7" />
              <span>BAJAR</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs text-slate-400 px-2">
            <span>Táctil: arrastra el dedo por la pista o usa SUBIR / BAJAR</span>
            <span>Teclado: Flechas ↑ ↓ · W · S</span>
          </div>
        </div>
      )}

      {/* VISTA 3: PAUSA */}
      {gameState === 'paused' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-10 text-center space-y-8 max-w-xl mx-auto shadow-2xl animate-in zoom-in-95">
          <h3 className="text-3xl font-black text-white tracking-tight">Juego Pausado</h3>
          <p className="text-slate-300 text-lg">
            Tómate tu tiempo. Cuando estés listo pulsa Reanudar.
          </p>
          <div className="flex flex-col gap-4 max-w-sm mx-auto">
            <button
              onClick={() => {
                sound.playClick();
                lastTimeRef.current = 0;
                setGameState('playing');
              }}
              className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-lg shadow-xl transition-all active:scale-95 cursor-pointer"
            >
              Reanudar Partida
            </button>
            <button
              onClick={() => {
                sound.playClick();
                setGameState('setup');
              }}
              className="w-full py-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-base transition-all active:scale-95 cursor-pointer border border-slate-600"
            >
              Salir a la Configuración
            </button>
          </div>
        </div>
      )}

      {/* VISTA 4: RESULTADO */}
      {gameState === 'gameover' && (
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-8 sm:p-12 space-y-10 shadow-2xl text-center">
          <div className="flex flex-col items-center justify-center text-center space-y-8">
            <div className="w-20 h-20 rounded-3xl bg-amber-400/20 text-amber-400 mx-auto flex items-center justify-center shadow-lg border border-amber-400/30">
              <Trophy className="w-10 h-10" />
            </div>

            <div className="space-y-3">
              <h2 className="text-4xl font-black text-white tracking-tight">
                {won ? '¡Partido Ganado!' : '¡Partido Perdido!'}
              </h2>
              <p className="text-slate-300 text-lg max-w-2xl mx-auto">
                Gran trabajo de reflejos, atención dividida y coordinación
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 text-5xl">
              {Array.from({ length: 3 }).map((_, i) => (
                <span key={i} className={i < stars ? 'text-amber-400 scale-110' : 'text-slate-600'}>
                  ★
                </span>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 w-full max-w-2xl bg-slate-900/60 p-5 sm:p-8 rounded-2xl border border-slate-700/50 shadow-inner">
              <div className="flex flex-col items-center">
                <span className="text-slate-400 text-xs font-black uppercase tracking-widest mb-2">Puntuación</span>
                <span className="text-2xl sm:text-3xl font-black text-amber-400">{playerScore * 100}</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-xs text-slate-400 uppercase font-bold tracking-widest mb-2">Tú</span>
                <span className="text-2xl sm:text-3xl font-black text-emerald-400">{playerScore}</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-xs text-slate-400 uppercase font-bold tracking-widest mb-2">Rival</span>
                <span className="text-2xl sm:text-3xl font-black text-rose-400">{cpuScore}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2 w-full max-w-2xl">
              <button
                onClick={handleStartGame}
                className="w-full sm:flex-1 px-6 py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base sm:text-lg shadow-lg transition active:scale-98 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <RotateCcw className="w-5 h-5 shrink-0" />
                <span>Jugar Otra Vez</span>
              </button>

              <button
                onClick={() => {
                  sound.playClick();
                  setGameState('setup');
                }}
                className="w-full sm:flex-1 px-6 py-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-base transition cursor-pointer whitespace-nowrap"
              >
                Cambiar Nivel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de ayuda */}
      {showHelp && (
        <div className="bg-slate-850 border border-slate-750 rounded-2xl p-5 space-y-3 text-slate-200 text-sm">
          <div className="flex items-center justify-between border-b border-slate-750 pb-2">
            <h4 className="font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Cómo se juega a Tele Tenis</span>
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
              • <strong>Mover la pala:</strong> arrastra el ratón o el dedo por la pista, o usa las
              flechas <strong>↑</strong> y <strong>↓</strong> (también W y S).
            </li>
            <li>
              • <strong>Objetivo:</strong> consigue los puntos del nivel antes que el rival. Ganas el
              punto cuando la pelota pasa la pala del rival.
            </li>
            <li>
              • <strong>Nivel 1:</strong> tenis clásico, pelota lenta y siempre controlas la pala de la
              izquierda.
            </li>
            <li>
              • <strong>Nivel 2:</strong> un contador de 3 · 2 · 1 avisa del <strong>cambio</strong>:
              dejas de controlar tu pala y pasas a la del lado contrario. Después hay un
              <strong> descanso aleatorio</strong> antes del siguiente aviso.
            </li>
            <li>
              • <strong>Nivel 3:</strong> como el nivel 2 y más rápido, con <strong>globos</strong> que
              cruzan la pista. Si la pelota toca un globo, cambia de color y acelera. Si tu pala pincha
              un globo, el globo desaparece y ganas <strong>un punto extra</strong>.
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};
