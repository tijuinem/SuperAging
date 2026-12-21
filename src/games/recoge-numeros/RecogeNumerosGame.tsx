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
  CheckCircle2,
  Calculator,
  XCircle,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

interface FallingNumber {
  id: number;
  value: number;
  x: number;
  y: number;
  vx: number;
  speed: number;
  size: number;
  color: string;
  glowColor: string;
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

interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  vy: number;
}

export const RecogeNumerosGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  longDescription,
  onBackToMenu,
  onGameCompleted,
}) => {
  // Game state
  const [level, setLevel] = useState<1 | 2 | 3>(1);
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'paused' | 'checkpoint' | 'gameover'>('setup');

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'playing',
    keepAwake: gameState === 'playing',
    onHidden: () => setGameState('paused'),
  });
  const [score, setScore] = useState<number>(0);
  const [totalCaught, setTotalCaught] = useState<number>(0);
  const [missedCount, setMissedCount] = useState<number>(0);
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [stars, setStars] = useState<number>(0);

  // Checkpoint math question state
  const [batchNumbers, setBatchNumbers] = useState<number[]>([]);
  const [checkpointQuestion, setCheckpointQuestion] = useState<{
    numbers: number[];
    correctSum: number;
    options: number[];
    selectedAnswer: number | null;
    isCorrect: boolean | null;
  } | null>(null);

  // Canvas & Engine refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const isDraggingBasketRef = useRef<boolean>(false);
  const dragOffsetXRef = useRef<number>(0);

  // Virtual Canvas Dimensions
  const V_WIDTH = 600;
  const V_HEIGHT = 700;

  // Basket configuration (same wooden basket as Recoge Objetos)
  const basketWidth = level === 1 ? 130 : level === 2 ? 115 : 100;
  const basketHeight = 44;
  const basketY = V_HEIGHT - 65;
  const basketXRef = useRef<number>(V_WIDTH / 2);

  // Checkpoint targets
  // Level 1: checks every 5 numbers (total round = 15 numbers)
  // Level 2: checks at 15 numbers (total round = 15 numbers)
  // Level 3: checks at 15 numbers (total round = 15 numbers, with drifting numbers)
  const checkpointInterval = level === 1 ? 5 : 15;
  const totalNumbersForRound = level === 1 ? 15 : 15;

  const currentBatchNumbersRef = useRef<number[]>([]);
  const totalCaughtRef = useRef<number>(0);
  const itemsSpawnedCountRef = useRef<number>(0);

  // Active items and effects
  const itemsRef = useRef<FallingNumber[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const lastSpawnTimeRef = useRef<number>(0);
  const nextSpawnDelayRef = useRef<number>(2000);

  // Keyboard navigation
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });

  // Number badge palette
  const NUMBER_COLORS: Record<number, { bg: string; glow: string }> = {
    0: { bg: '#64748b', glow: 'rgba(100, 116, 139, 0.4)' },
    1: { bg: '#38bdf8', glow: 'rgba(56, 189, 248, 0.4)' },
    2: { bg: '#34d399', glow: 'rgba(52, 211, 153, 0.4)' },
    3: { bg: '#fbbf24', glow: 'rgba(251, 191, 36, 0.4)' },
    4: { bg: '#f97316', glow: 'rgba(249, 115, 22, 0.4)' },
    5: { bg: '#f43f5e', glow: 'rgba(244, 63, 94, 0.4)' },
    6: { bg: '#a855f7', glow: 'rgba(168, 85, 247, 0.4)' },
    7: { bg: '#ec4899', glow: 'rgba(236, 72, 153, 0.4)' },
    8: { bg: '#10b981', glow: 'rgba(16, 185, 129, 0.4)' },
    9: { bg: '#eab308', glow: 'rgba(234, 179, 8, 0.4)' },
  };

  // Voice narration helper
  const speakInstruction = useCallback(() => {
    let msg = '';
    if (level === 1) {
      msg = 'Nivel Fácil: Recoge los números con la cesta. Cada cinco números el juego se detendrá para preguntarte cuánto es la suma.';
    } else if (level === 2) {
      msg = 'Nivel Medio: Recoge números. Al llegar a quince números te preguntaremos la suma total.';
    } else {
      msg = 'Nivel Experto: Los números se mueven hacia los lados y rebotan en las paredes. Recoge quince números y calcula la suma.';
    }
    speech.speak(msg);
  }, [level]);

  // Particles
  const addParticles = (x: number, y: number, color: string, count = 12) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 110;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: 3 + Math.random() * 4,
        alpha: 1,
        life: 0.4 + Math.random() * 0.4,
      });
    }
  };

  // Floating text
  const addFloatingText = (x: number, y: number, text: string, color: string) => {
    floatingTextsRef.current.push({
      id: Date.now() + Math.random(),
      x,
      y,
      text,
      color,
      alpha: 1,
      vy: -50,
    });
  };

  // Spawn falling numbers
  const spawnNumber = useCallback(() => {
    if (itemsSpawnedCountRef.current >= totalNumbersForRound + 5) return;

    // Pick a number between 0 and 9
    // Favor manageable single digits (1 to 9)
    const val = Math.floor(Math.random() * 10);
    const palette = NUMBER_COLORS[val];

    // Speeds:
    // Level 1: very slow (95 - 115 px/s)
    // Level 2: gentle (145 - 175 px/s)
    // Level 3: brisk (190 - 230 px/s)
    let speed = 105;
    if (level === 1) speed = 95 + Math.random() * 20;
    else if (level === 2) speed = 145 + Math.random() * 30;
    else speed = 190 + Math.random() * 40;

    // Trajectory:
    // Level 1 & 2: straight down (vx = 0)
    // Level 3: can go sideways and bounce off walls
    let vx = 0;
    if (level === 3) {
      vx = (Math.random() < 0.5 ? -1 : 1) * (50 + Math.random() * 60);
    }

    const padding = 50;
    const itemX = padding + Math.random() * (V_WIDTH - padding * 2);

    const newNumber: FallingNumber = {
      id: Date.now() + Math.random(),
      value: val,
      x: itemX,
      y: -30,
      vx,
      speed,
      size: 24,
      color: palette.bg,
      glowColor: palette.glow,
    };

    itemsRef.current.push(newNumber);
    itemsSpawnedCountRef.current += 1;

    // In Level 2 & 3, occasionally spawn a second number
    if ((level === 2 || level === 3) && itemsSpawnedCountRef.current < totalNumbersForRound + 5 && Math.random() < 0.35) {
      const secondVal = Math.floor(Math.random() * 10);
      const secondPalette = NUMBER_COLORS[secondVal];
      const secondX = itemX > V_WIDTH / 2
        ? padding + Math.random() * (V_WIDTH / 2 - padding)
        : V_WIDTH / 2 + Math.random() * (V_WIDTH / 2 - padding);

      const secondVx = level === 3
        ? (Math.random() < 0.5 ? -1 : 1) * (50 + Math.random() * 50)
        : 0;

      const secondItem: FallingNumber = {
        id: Date.now() + Math.random() + 1,
        value: secondVal,
        x: secondX,
        y: -75 - Math.random() * 30,
        vx: secondVx,
        speed: speed * (0.92 + Math.random() * 0.16),
        size: 24,
        color: secondPalette.bg,
        glowColor: secondPalette.glow,
      };

      itemsRef.current.push(secondItem);
      itemsSpawnedCountRef.current += 1;
    }
  }, [level, totalNumbersForRound]);

  // Trigger Math Checkpoint Question
  const triggerCheckpoint = useCallback(() => {
    const numbersToSum = [...currentBatchNumbersRef.current];
    const correctSum = numbersToSum.reduce((acc, curr) => acc + curr, 0);

    // Generate 3 multiple choice options
    const optionsSet = new Set<number>();
    optionsSet.add(correctSum);

    // Offsets for distractors (e.g. +3, -2, +4, -3)
    const offsets = [2, -2, 3, -3, 4, -4, 5, -5];
    for (const offset of offsets) {
      const candidate = correctSum + offset;
      if (candidate >= 0 && candidate !== correctSum) {
        optionsSet.add(candidate);
        if (optionsSet.size >= 3) break;
      }
    }

    // Fallbacks if set size is still < 3
    let fallback = correctSum + 1;
    while (optionsSet.size < 3) {
      if (!optionsSet.has(fallback)) optionsSet.add(fallback);
      fallback++;
    }

    // Shuffle options
    const options = Array.from(optionsSet).sort(() => Math.random() - 0.5);

    setCheckpointQuestion({
      numbers: numbersToSum,
      correctSum,
      options,
      selectedAnswer: null,
      isCorrect: null,
    });

    setGameState('checkpoint');
    sound.playTone(440, 'triangle', 0.2);
    speech.speak(`Has recogido ${numbersToSum.length} números. ¿Cuánto es la suma?`);
  }, []);

  // Handle user's answer in the checkpoint question
  const handleSelectAnswer = (chosenSum: number) => {
    if (!checkpointQuestion || checkpointQuestion.selectedAnswer !== null) return;

    const isCorrect = chosenSum === checkpointQuestion.correctSum;

    setCheckpointQuestion(prev => prev ? {
      ...prev,
      selectedAnswer: chosenSum,
      isCorrect,
    } : null);

    if (isCorrect) {
      sound.playSuccess();
      setScore(prev => prev + 300);
      addFloatingText(V_WIDTH / 2, basketY - 80, '+300 ¡Suma Correcta!', '#34d399');
      speech.speak(`¡Excelente! La suma es ${chosenSum}.`);
    } else {
      sound.playError();
      speech.speak(`La suma correcta era ${checkpointQuestion.correctSum}.`);
    }
  };

  // Resume game after checkpoint
  const handleContinueAfterCheckpoint = () => {
    sound.playClick();
    currentBatchNumbersRef.current = [];
    setBatchNumbers([]);
    setCheckpointQuestion(null);

    // If total caught has reached target round total, finish the game!
    if (totalCaughtRef.current >= totalNumbersForRound) {
      setGameState('gameover');
      const earnedStars = score >= 1200 ? 3 : score >= 600 ? 2 : 1;
      setStars(earnedStars);
      storage.recordGameCompletion('recoge-numeros', score, earnedStars);
      if (onGameCompleted) {
        onGameCompleted(score, earnedStars);
      }
      sound.playVictory();
    } else {
      lastTimeRef.current = performance.now();
      lastSpawnTimeRef.current = performance.now();
      setGameState('playing');
    }
  };

  // Start Game
  const handleStartGame = () => {
    sound.playClick();
    setScore(0);
    setTotalCaught(0);
    setMissedCount(0);
    setStars(0);
    setBatchNumbers([]);
    setCheckpointQuestion(null);
    currentBatchNumbersRef.current = [];
    totalCaughtRef.current = 0;
    itemsSpawnedCountRef.current = 0;
    itemsRef.current = [];
    particlesRef.current = [];
    floatingTextsRef.current = [];
    basketXRef.current = V_WIDTH / 2;
    lastTimeRef.current = performance.now();
    lastSpawnTimeRef.current = performance.now();
    nextSpawnDelayRef.current = level === 1 ? 2200 : level === 2 ? 1600 : 1300;
    setGameState('playing');
  };

  // Main Animation Loop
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
    let localCaught = totalCaught;
    let localMissed = missedCount;

    const gameLoop = (timestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.1);
      lastTimeRef.current = timestamp;

      // Keyboard basket motion
      const moveSpeed = level === 1 ? 380 : 440;
      if (keysRef.current.left) {
        basketXRef.current = Math.max(basketWidth / 2 + 10, basketXRef.current - moveSpeed * dt);
      }
      if (keysRef.current.right) {
        basketXRef.current = Math.min(V_WIDTH - basketWidth / 2 - 10, basketXRef.current + moveSpeed * dt);
      }

      // Spawning
      if (timestamp - lastSpawnTimeRef.current >= nextSpawnDelayRef.current) {
        spawnNumber();
        lastSpawnTimeRef.current = timestamp;
        nextSpawnDelayRef.current = level === 1
          ? 2000 + Math.random() * 700
          : level === 2
          ? 1400 + Math.random() * 600
          : 1200 + Math.random() * 500;
      }

      // Update falling numbers
      const currentItems = [...itemsRef.current];
      const remainingItems: FallingNumber[] = [];

      for (const item of currentItems) {
        item.y += item.speed * dt;
        item.x += item.vx * dt;

        // In level 3: bounce off left and right walls
        if (level === 3) {
          if (item.x - item.size <= 20) {
            item.x = 20 + item.size;
            item.vx = Math.abs(item.vx);
          } else if (item.x + item.size >= V_WIDTH - 20) {
            item.x = V_WIDTH - 20 - item.size;
            item.vx = -Math.abs(item.vx);
          }
        }

        // Check basket collection
        const basketLeft = basketXRef.current - basketWidth / 2;
        const basketRight = basketXRef.current + basketWidth / 2;
        const basketTop = basketY - 12;
        const basketBottom = basketY + basketHeight;

        const isInsideBasket =
          item.x >= basketLeft - 8 &&
          item.x <= basketRight + 8 &&
          item.y >= basketTop &&
          item.y <= basketBottom;

        if (isInsideBasket) {
          sound.playTone(400 + item.value * 40, 'triangle', 0.12);
          addParticles(item.x, item.y, item.color, 14);
          addFloatingText(item.x, basketTop - 20, `+${item.value}`, item.color);

          localScore += 50;
          localCaught += 1;
          totalCaughtRef.current = localCaught;
          setScore(localScore);
          setTotalCaught(localCaught);

          // Add to current batch
          currentBatchNumbersRef.current.push(item.value);
          setBatchNumbers([...currentBatchNumbersRef.current]);

          // Check if batch reached checkpoint target!
          if (currentBatchNumbersRef.current.length >= checkpointInterval) {
            triggerCheckpoint();
            return; // Pause loop immediately
          }
          continue;
        }

        // Hitting floor
        if (item.y >= V_HEIGHT - 30) {
          sound.playTone(200, 'sawtooth', 0.08);
          addParticles(item.x, V_HEIGHT - 35, 'rgba(148, 163, 184, 0.7)', 6);
          addFloatingText(item.x, V_HEIGHT - 55, '-20 Caído', '#f87171');
          localScore = Math.max(0, localScore - 20);
          localMissed += 1;
          setScore(localScore);
          setMissedCount(localMissed);
          continue;
        }

        remainingItems.push(item);
      }
      itemsRef.current = remainingItems;

      // Update particles
      const remainingParticles: Particle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha -= dt / p.life;
        if (p.alpha > 0) remainingParticles.push(p);
      }
      particlesRef.current = remainingParticles;

      // Update floating texts
      const remainingTexts: FloatingText[] = [];
      for (const ft of floatingTextsRef.current) {
        ft.y += ft.vy * dt;
        ft.alpha -= dt * 1.2;
        if (ft.alpha > 0) remainingTexts.push(ft);
      }
      floatingTextsRef.current = remainingTexts;

      // ==========================================
      // RENDER CANVAS SCENE
      // ==========================================
      ctx.clearRect(0, 0, V_WIDTH, V_HEIGHT);

      // Background ambient gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, V_HEIGHT);
      bgGrad.addColorStop(0, '#090d16');
      bgGrad.addColorStop(0.5, '#1e1b4b');
      bgGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, V_WIDTH, V_HEIGHT);

      // Floor line
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(15, V_HEIGHT - 30);
      ctx.lineTo(V_WIDTH - 15, V_HEIGHT - 30);
      ctx.stroke();

      // Draw Falling Numbers
      for (const item of itemsRef.current) {
        ctx.save();
        ctx.translate(item.x, item.y);

        // Glow badge
        ctx.shadowColor = item.glowColor;
        ctx.shadowBlur = 14;

        // Circular number badge
        ctx.fillStyle = item.color;
        ctx.beginPath();
        ctx.arc(0, 0, item.size, 0, Math.PI * 2);
        ctx.fill();

        // Inner white ring border
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Number text
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 24px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.value.toString(), 0, 1);

        ctx.restore();
      }

      // Draw Basket (Identical wooden basket as in Recoge Objetos)
      const bx = basketXRef.current;
      const by = basketY;

      ctx.save();
      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(bx, by + basketHeight + 6, basketWidth * 0.52, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Basket Body Gradient
      const bGrad = ctx.createLinearGradient(bx, by, bx, by + basketHeight);
      bGrad.addColorStop(0, '#d97706');
      bGrad.addColorStop(0.5, '#b45309');
      bGrad.addColorStop(1, '#78350f');
      ctx.fillStyle = bGrad;

      // Rounded trapezoid body
      ctx.beginPath();
      ctx.moveTo(bx - basketWidth / 2, by);
      ctx.lineTo(bx + basketWidth / 2, by);
      ctx.lineTo(bx + basketWidth * 0.4, by + basketHeight);
      ctx.lineTo(bx - basketWidth * 0.4, by + basketHeight);
      ctx.closePath();
      ctx.fill();

      // Top rim
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(bx - basketWidth / 2 - 4, by - 4, basketWidth + 8, 10, 5);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.stroke();

      // Vertical woven slats
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.6)';
      ctx.lineWidth = 2;
      for (let i = -basketWidth * 0.35; i <= basketWidth * 0.35; i += 18) {
        ctx.beginPath();
        ctx.moveTo(bx + i, by + 6);
        ctx.lineTo(bx + i * 0.85, by + basketHeight - 4);
        ctx.stroke();
      }

      // Horizontal woven rings
      ctx.beginPath();
      ctx.moveTo(bx - basketWidth * 0.46, by + basketHeight * 0.45);
      ctx.lineTo(bx + basketWidth * 0.46, by + basketHeight * 0.45);
      ctx.stroke();

      // Handle arch
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.7)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(bx, by + 4, basketWidth * 0.36, Math.PI, 0, false);
      ctx.stroke();

      ctx.restore();

      // Draw Particles
      for (const p of particlesRef.current) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw Floating Texts
      for (const ft of floatingTextsRef.current) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.alpha);
        ctx.fillStyle = ft.color;
        ctx.font = 'black 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      animFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState, level, spawnNumber, triggerCheckpoint, checkpointInterval, basketWidth, basketY, score, totalCaught, missedCount]);

  // Pointer drag controls
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = V_WIDTH / rect.width;
    const clientX = (e.clientX - rect.left) * scaleX;

    isDraggingBasketRef.current = true;
    dragOffsetXRef.current = clientX - basketXRef.current;

    const clamped = Math.max(basketWidth / 2 + 10, Math.min(V_WIDTH - basketWidth / 2 - 10, clientX));
    basketXRef.current = clamped;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingBasketRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = V_WIDTH / rect.width;
    const clientX = (e.clientX - rect.left) * scaleX;

    const targetX = clientX - dragOffsetXRef.current;
    const clamped = Math.max(basketWidth / 2 + 10, Math.min(V_WIDTH - basketWidth / 2 - 10, targetX));
    basketXRef.current = clamped;
  };

  const handlePointerUp = () => {
    isDraggingBasketRef.current = false;
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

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
              <Calculator className="w-6 h-6 text-amber-400" />
              <span>Recoge Números</span>
            </h1>
            <span className="text-xs font-bold text-amber-400">
              Cálculo Mental y Coordinación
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
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Recogidos</span>
              <span className="text-xl font-black text-emerald-400 font-mono">
                {batchNumbers.length}/{checkpointInterval}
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

      {/* VIEW 1: SETUP SCREEN */}
      {gameState === 'setup' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 shadow-lg mb-2 border border-amber-400/30">
              <Calculator className="w-8 h-8" />
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white">
              Recoge Números y Calcula la Suma
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {longDescription}
            </p>
          </div>

          {/* Level Cards Selector */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {/* Level 1: Fácil */}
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
                <h3 className="text-lg font-black text-white">Suma cada 5 números</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Los números caen rectos y muy despacio. Al recoger 5 números, el juego se pausa y eliges la suma entre 3 opciones.
                </p>
              </div>
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Caída recta y ritmo relajado</span>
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
                <h3 className="text-lg font-black text-white">Suma a los 15 números</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Los números caen rectos a velocidad moderada. Al alcanzar 15 números recogidos, te preguntará la suma total.
                </p>
              </div>
              <div className="text-xs text-blue-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Memoria de trabajo y suma acumulada</span>
              </div>
            </button>

            {/* Level 3: Experto con Rebote */}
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
                  🟣 Nivel 3 · Con Rebote
                </span>
                <h3 className="text-lg font-black text-white">Rebotes laterales + Suma</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Los números se desplazan hacia los lados y rebotan por la pantalla. Al recoger 15 números te preguntará la suma.
                </p>
              </div>
              <div className="text-xs text-purple-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <Sparkles className="w-4 h-4" />
                <span>Trayectorias dinámicas</span>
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
        <div className="space-y-4">
          {/* Numbers Collected In Current Batch Bar */}
          <div className="bg-slate-800/80 p-3 sm:p-4 rounded-2xl border border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0 text-xs font-bold text-slate-300">
              <Calculator className="w-4 h-4 text-amber-400" />
              <span>Números en esta tanda ({batchNumbers.length}/{checkpointInterval}):</span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto py-1">
              {batchNumbers.length === 0 ? (
                <span className="text-xs text-slate-500 italic">Atrapa números con la cesta...</span>
              ) : (
                batchNumbers.map((num, i) => (
                  <span
                    key={i}
                    className="w-7 h-7 rounded-full bg-slate-900 border border-slate-600 text-white font-black text-xs flex items-center justify-center shadow-sm"
                  >
                    {num}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="relative rounded-3xl overflow-hidden border-2 border-slate-700 shadow-2xl bg-slate-950 flex justify-center">
            <canvas
              ref={canvasRef}
              width={V_WIDTH}
              height={V_HEIGHT}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full max-w-[600px] h-auto aspect-[600/700] touch-none cursor-ew-resize"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-1 text-center text-xs text-slate-400 px-2">
            <span>Arrastra la cesta con el dedo o ratón</span>
            <span>Teclado: Flechas ← / → o teclas A / D</span>
          </div>
        </div>
      )}

      {/* VIEW 3: CHECKPOINT MATH QUESTION (PAUSED TO ASK FOR SUM) */}
      {gameState === 'checkpoint' && checkpointQuestion && (
        <div className="bg-slate-800/95 border-2 border-amber-400/80 rounded-3xl p-6 sm:p-10 text-center space-y-6 max-w-xl mx-auto shadow-2xl animate-in zoom-in-95">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-400/20 text-amber-400 border border-amber-400/40 shadow-lg">
            <Calculator className="w-7 h-7" />
          </div>

          <div>
            <span className="px-3 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/40 rounded-full text-xs font-black uppercase tracking-wider">
              ¡Momento de Sumar!
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-white mt-2">
              ¿Cuánto suman los {checkpointQuestion.numbers.length} números que has recogido?
            </h2>
          </div>

          {/* Show the numbers collected */}
          <div className="p-4 bg-slate-900/90 rounded-2xl border border-slate-700 space-y-2">
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block">
              Tus números recogidos:
            </span>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {checkpointQuestion.numbers.map((n, i) => (
                <div
                  key={i}
                  className="w-8 h-8 rounded-full bg-slate-800 border-2 border-amber-400/60 text-amber-300 font-black text-sm flex items-center justify-center shadow"
                >
                  {n}
                </div>
              ))}
            </div>
          </div>

          {/* 3 Multiple Choice Options */}
          <div className="space-y-3">
            <p className="text-xs text-slate-300 font-medium">
              Pulsa en la opción que consideras correcta:
            </p>
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              {checkpointQuestion.options.map(option => {
                const isSelected = checkpointQuestion.selectedAnswer === option;
                const isThisTheCorrectOne = option === checkpointQuestion.correctSum;
                const hasAnswered = checkpointQuestion.selectedAnswer !== null;

                let btnStyle = 'bg-slate-850 hover:bg-slate-750 border-slate-700 text-white';
                if (hasAnswered) {
                  if (isThisTheCorrectOne) {
                    btnStyle = 'bg-emerald-600 border-emerald-400 text-white ring-4 ring-emerald-500/40 scale-105';
                  } else if (isSelected) {
                    btnStyle = 'bg-rose-600 border-rose-400 text-white';
                  } else {
                    btnStyle = 'bg-slate-850 opacity-40 border-slate-800 text-slate-500';
                  }
                }

                return (
                  <button
                    key={option}
                    disabled={hasAnswered}
                    onClick={() => handleSelectAnswer(option)}
                    className={`py-5 px-4 rounded-2xl border-2 font-black text-2xl sm:text-3xl shadow-lg transition-all cursor-pointer ${btnStyle}`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Feedback & Continue */}
          {checkpointQuestion.selectedAnswer !== null && (
            <div className="space-y-4 pt-2 animate-in fade-in">
              <div
                className={`p-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 ${
                  checkpointQuestion.isCorrect
                    ? 'bg-emerald-950/60 border border-emerald-500 text-emerald-300'
                    : 'bg-rose-950/60 border border-rose-500 text-rose-300'
                }`}
              >
                {checkpointQuestion.isCorrect ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <span>¡Correcto! Has sumado exactamente {checkpointQuestion.correctSum}. (+300 pts)</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-rose-400" />
                    <span>La suma correcta de los números era {checkpointQuestion.correctSum}.</span>
                  </>
                )}
              </div>

              <button
                onClick={handleContinueAfterCheckpoint}
                className="w-full py-4 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-xl text-base shadow-xl cursor-pointer"
              >
                Continuar Partida 👉
              </button>
            </div>
          )}
        </div>
      )}

      {/* VIEW 4: PAUSED */}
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

      {/* VIEW 5: GAME OVER / VICTORY SUMMARY */}
      {gameState === 'gameover' && (
        <div className="bg-slate-800/95 border border-slate-700 rounded-3xl p-8 sm:p-10 text-center space-y-6 max-w-lg mx-auto shadow-2xl animate-in zoom-in-95">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 mb-2 border border-amber-400/40">
            <Trophy className="w-8 h-8" />
          </div>

          <div>
            <h2 className="text-3xl font-black text-white">¡Sesión Completada!</h2>
            <p className="text-slate-300 text-sm mt-1">
              Excelente entrenamiento de agilidad visual y cálculo mental
            </p>
          </div>

          {/* Star Rating */}
          <div className="flex items-center justify-center gap-2 text-3xl">
            {Array.from({ length: 3 }).map((_, i) => (
              <span
                key={i}
                className={i < stars ? 'text-amber-400 scale-110' : 'text-slate-600'}
              >
                ★
              </span>
            ))}
          </div>

          {/* Summary metrics */}
          <div className="grid grid-cols-2 gap-3 p-4 bg-slate-850 rounded-2xl border border-slate-750 text-center">
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">Puntuación Final</span>
              <span className="text-2xl font-black text-amber-400">{score}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">Total Recogidos</span>
              <span className="text-2xl font-black text-emerald-400">{totalCaught}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <button
              onClick={handleStartGame}
              className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-base shadow-lg transition active:scale-98 cursor-pointer flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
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

      {/* Help Modal */}
      {showHelp && (
        <div className="bg-slate-850 border border-slate-750 rounded-2xl p-5 space-y-3 text-slate-200 text-sm">
          <div className="flex items-center justify-between border-b border-slate-750 pb-2">
            <h4 className="font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Instrucciones de Recoge Números</span>
            </h4>
            <button
              onClick={() => setShowHelp(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cerrar
            </button>
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-slate-300">
            <li>• <strong>Recoge con la cesta:</strong> Desliza tu dedo o ratón a los lados para atrapar los dígitos del 0 al 9.</li>
            <li>• <strong>Pregunta de Suma:</strong> En Nivel 1 te preguntará la suma cada 5 números; en Niveles 2 y 3 al llegar a 15 números.</li>
            <li>• <strong>Sin teclear:</strong> Solo debes pulsar una de las 3 opciones de respuesta que aparecen en pantalla.</li>
            <li>• <strong>Rebotes en Nivel 3:</strong> Los números se mueven hacia los lados y rebotan en las paredes para poner a prueba tu destreza.</li>
          </ul>
        </div>
      )}
    </div>
  );
};
