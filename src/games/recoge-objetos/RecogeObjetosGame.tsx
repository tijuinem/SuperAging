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
  CheckCircle2,
  ShoppingBasket,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

type ShapeType = 'circle' | 'square' | 'triangle' | 'bomb';

interface FallingItem {
  id: number;
  x: number;
  y: number;
  vx: number;
  speed: number;
  type: ShapeType;
  size: number;
  rotation: number;
  rotationSpeed: number;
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

export const RecogeObjetosGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  // Game state
  const [level, setLevel] = useState<1 | 2 | 3>(1);
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'paused' | 'gameover'>('setup');

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'playing',
    keepAwake: gameState === 'playing',
    onHidden: () => setGameState('paused'),
  });
  const [score, setScore] = useState<number>(0);
  const [lives, setLives] = useState<number>(3);
  const [caughtCount, setCaughtCount] = useState<number>(0);
  const [missedCount, setMissedCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [stars, setStars] = useState<number>(0);

  // Canvas & Engine refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const isDraggingBasketRef = useRef<boolean>(false);
  const dragOffsetXRef = useRef<number>(0);

  // Virtual Coordinate Space (600 width x 700 height)
  const V_WIDTH = 600;
  const V_HEIGHT = 700;

  // Basket properties
  const basketWidth = level === 1 ? 130 : level === 2 ? 115 : 100;
  const basketHeight = 44;
  const basketY = V_HEIGHT - 65;
  const basketXRef = useRef<number>(V_WIDTH / 2);

  // Target item count for a round
  const targetItemsTotal = level === 1 ? 20 : level === 2 ? 28 : 35;
  const itemsSpawnedCountRef = useRef<number>(0);

  // Active items and effects
  const itemsRef = useRef<FallingItem[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const lastSpawnTimeRef = useRef<number>(0);
  const nextSpawnDelayRef = useRef<number>(2000);

  // Keyboard state
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });

  // Voice narration helper
  const speakInstruction = useCallback(() => {
    let msg = '';
    if (level === 1) {
      msg = 'Nivel Fácil: Los objetos caen muy despacio. Arrastra la cesta hacia los lados para atraparlos antes de que toquen el suelo.';
    } else if (level === 2) {
      msg = 'Nivel Medio: Caen un poco más rápido y pueden descender dos a la vez. No dejes que toquen el suelo para no perder puntos.';
    } else {
      msg = 'Nivel Experto: Cuidado con las bombas negras. No debes cogerlas con la cesta; apártate y deja que caigan al suelo y exploten.';
    }
    speech.speak(msg);
  }, [level]);

  // Spawn a new falling item
  const spawnItem = useCallback(() => {
    if (itemsSpawnedCountRef.current >= targetItemsTotal) return;

    // Pick shape type based on level
    let type: ShapeType = 'circle';
    const rand = Math.random();

    if (level === 3 && rand < 0.28) {
      type = 'bomb';
    } else {
      const shapeRoll = Math.random();
      if (shapeRoll < 0.33) type = 'circle';
      else if (shapeRoll < 0.66) type = 'square';
      else type = 'triangle';
    }

    // Speed tuning:
    // Level 1: very very slow (95 - 120 px/sec)
    // Level 2: gentle & playable (150 - 180 px/sec)
    // Level 3: brisk (210 - 250 px/sec)
    let speed = 105;
    if (level === 1) speed = 95 + Math.random() * 25;
    else if (level === 2) speed = 150 + Math.random() * 30;
    else speed = 210 + Math.random() * 40;

    // Colors matching platform symmetry
    let color = '#fbbf24'; // Amber circle
    let glowColor = 'rgba(251, 191, 36, 0.4)';
    if (type === 'square') {
      color = '#38bdf8'; // Sky blue square
      glowColor = 'rgba(56, 189, 248, 0.4)';
    } else if (type === 'triangle') {
      color = '#f43f5e'; // Rose red triangle
      glowColor = 'rgba(244, 63, 94, 0.4)';
    } else if (type === 'bomb') {
      color = '#1e293b'; // Charcoal bomb
      glowColor = 'rgba(239, 68, 68, 0.7)';
    }

    const padding = 50;
    const itemX = padding + Math.random() * (V_WIDTH - padding * 2);

    // Lateral velocity: Level 1 straight down, Level 2 and 3 drift and bounce
    let vx = 0;
    if (level === 2) {
      vx = (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 45);
    } else if (level === 3) {
      vx = (Math.random() < 0.5 ? -1 : 1) * (65 + Math.random() * 65);
    }

    const newItem: FallingItem = {
      id: Date.now() + Math.random(),
      x: itemX,
      y: -30,
      vx,
      speed,
      type,
      size: type === 'bomb' ? 24 : 22,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 1.5,
      color,
      glowColor,
    };

    itemsRef.current.push(newItem);
    itemsSpawnedCountRef.current += 1;

    // In level 2 and 3, allow spawning a second item slightly separated
    if ((level === 2 || level === 3) && itemsSpawnedCountRef.current < targetItemsTotal && Math.random() < 0.45) {
      let secondType: ShapeType = 'circle';
      if (level === 3 && Math.random() < 0.25) {
        secondType = 'bomb';
      } else {
        const roll = Math.random();
        secondType = roll < 0.33 ? 'circle' : roll < 0.66 ? 'square' : 'triangle';
      }
      let secondColor = '#fbbf24';
      if (secondType === 'square') secondColor = '#38bdf8';
      else if (secondType === 'triangle') secondColor = '#f43f5e';
      else if (secondType === 'bomb') secondColor = '#1e293b';

      const secondX = itemX > V_WIDTH / 2
        ? padding + Math.random() * (V_WIDTH / 2 - padding)
        : V_WIDTH / 2 + Math.random() * (V_WIDTH / 2 - padding);

      const secondVx = (Math.random() < 0.5 ? -1 : 1) * (level === 2 ? 40 + Math.random() * 40 : 60 + Math.random() * 60);

      const secondItem: FallingItem = {
        id: Date.now() + Math.random() + 1,
        x: secondX,
        y: -70 - Math.random() * 40,
        vx: secondVx,
        speed: speed * (0.92 + Math.random() * 0.16),
        type: secondType,
        size: secondType === 'bomb' ? 24 : 22,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 1.5,
        color: secondColor,
        glowColor: secondType === 'bomb' ? 'rgba(239, 68, 68, 0.7)' : 'rgba(251, 191, 36, 0.4)',
      };

      itemsRef.current.push(secondItem);
      itemsSpawnedCountRef.current += 1;
    }
  }, [level, targetItemsTotal]);

  // Create explosion / catch particles
  const addParticles = (x: number, y: number, color: string, count = 12) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 120;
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

  // Add floating floating score text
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

  // Start game
  const handleStartGame = () => {
    sound.playClick();
    setScore(0);
    setLives(3);
    setCaughtCount(0);
    setMissedCount(0);
    setStreak(0);
    setStars(0);
    itemsRef.current = [];
    particlesRef.current = [];
    floatingTextsRef.current = [];
    itemsSpawnedCountRef.current = 0;
    basketXRef.current = V_WIDTH / 2;
    lastTimeRef.current = performance.now();
    lastSpawnTimeRef.current = performance.now();
    nextSpawnDelayRef.current = level === 1 ? 2200 : level === 2 ? 1700 : 1300;
    setGameState('playing');
  };

  // Check Game Over or Victory
  const checkEndConditions = useCallback((currentScore: number, currentLives: number) => {
    const isOutOfLives = level === 3 && currentLives <= 0;
    const allSpawnedAndCleared =
      itemsSpawnedCountRef.current >= targetItemsTotal && itemsRef.current.length === 0;

    if (isOutOfLives || allSpawnedAndCleared) {
      setGameState('gameover');
      const earnedStars = currentScore >= 1600 ? 3 : currentScore >= 800 ? 2 : 1;
      setStars(earnedStars);
      storage.recordGameCompletion('recoge-objetos', currentScore, earnedStars);
      if (onGameCompleted) {
        onGameCompleted(currentScore, earnedStars);
      }
      if (earnedStars >= 2) sound.playVictory();
      else sound.playSuccess();
    }
  }, [level, targetItemsTotal, onGameCompleted]);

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
    let localLives = lives;
    let localCaught = caughtCount;
    let localMissed = missedCount;

    const gameLoop = (timestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.1);
      lastTimeRef.current = timestamp;

      // Handle keyboard basket movement
      const moveSpeed = level === 1 ? 380 : 440;
      if (keysRef.current.left) {
        basketXRef.current = Math.max(basketWidth / 2 + 10, basketXRef.current - moveSpeed * dt);
      }
      if (keysRef.current.right) {
        basketXRef.current = Math.min(V_WIDTH - basketWidth / 2 - 10, basketXRef.current + moveSpeed * dt);
      }

      // Spawn items
      if (timestamp - lastSpawnTimeRef.current >= nextSpawnDelayRef.current) {
        spawnItem();
        lastSpawnTimeRef.current = timestamp;
        nextSpawnDelayRef.current = level === 1
          ? 2000 + Math.random() * 800
          : level === 2
          ? 1500 + Math.random() * 700
          : 1200 + Math.random() * 600;
      }

      // Update falling items
      const currentItems = [...itemsRef.current];
      const remainingItems: FallingItem[] = [];

      for (const item of currentItems) {
        item.y += item.speed * dt;
        item.x += item.vx * dt;
        item.rotation += item.rotationSpeed * dt;

        // Bounce off left and right walls from Level 2
        if (item.x - item.size <= 20) {
          item.x = 20 + item.size;
          item.vx = Math.abs(item.vx);
        } else if (item.x + item.size >= V_WIDTH - 20) {
          item.x = V_WIDTH - 20 - item.size;
          item.vx = -Math.abs(item.vx);
        }

        // Check basket collision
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
          // BOMB caught = PENALTY! (User must NOT catch bombs)
          if (item.type === 'bomb') {
            sound.playError();
            sound.playTone(110, 'sawtooth', 0.3);
            addParticles(item.x, item.y, '#ef4444', 24);
            addParticles(item.x, item.y, '#f97316', 16);
            addFloatingText(item.x, basketTop - 20, '-150 💥 ¡Bomba!', '#ef4444');
            localScore = Math.max(0, localScore - 150);
            localLives = Math.max(0, localLives - 1);
            setScore(localScore);
            setLives(localLives);
            setStreak(0);
          } else {
            // Normal object caught = REWARD!
            sound.playTone(520, 'triangle', 0.12);
            addParticles(item.x, item.y, item.color, 14);
            addFloatingText(item.x, basketTop - 20, '+100', '#fbbf24');
            localScore += 100;
            localCaught += 1;
            setScore(localScore);
            setCaughtCount(localCaught);
            setStreak(prev => prev + 1);
          }
          continue; // Item collected
        }

        // Check hitting the ground
        if (item.y >= V_HEIGHT - 30) {
          if (item.type === 'bomb') {
            // Bomb hitting the ground safely = BONUS! (User successfully let it pass)
            sound.playTone(320, 'sine', 0.15);
            addParticles(item.x, V_HEIGHT - 35, '#f97316', 16);
            addFloatingText(item.x, V_HEIGHT - 55, '+50 ¡Bomba esquivada!', '#34d399');
            localScore += 50;
            setScore(localScore);
          } else {
            // Good object touching the ground = PENALTY
            sound.playTone(220, 'sawtooth', 0.1);
            addParticles(item.x, V_HEIGHT - 35, 'rgba(148, 163, 184, 0.7)', 8);
            addFloatingText(item.x, V_HEIGHT - 55, '-30 Caído', '#f87171');
            localScore = Math.max(0, localScore - 30);
            localMissed += 1;
            setScore(localScore);
            setMissedCount(localMissed);
            setStreak(0);
          }
          continue; // Item cleared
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
      bgGrad.addColorStop(0, '#0f172a');
      bgGrad.addColorStop(0.6, '#1e1b4b');
      bgGrad.addColorStop(1, '#090d16');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, V_WIDTH, V_HEIGHT);

      // Soft decorative floor line
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(15, V_HEIGHT - 30);
      ctx.lineTo(V_WIDTH - 15, V_HEIGHT - 30);
      ctx.stroke();

      // Floor danger zone indicator (in level 3)
      if (level === 3) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.08)';
        ctx.fillRect(0, V_HEIGHT - 35, V_WIDTH, 35);
      }

      // Draw Falling Items
      for (const item of itemsRef.current) {
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate(item.rotation);

        // Glow
        ctx.shadowColor = item.glowColor;
        ctx.shadowBlur = 12;

        if (item.type === 'circle') {
          ctx.fillStyle = item.color;
          ctx.beginPath();
          ctx.arc(0, 0, item.size, 0, Math.PI * 2);
          ctx.fill();
          // Inner gloss
          ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.beginPath();
          ctx.arc(-item.size * 0.3, -item.size * 0.3, item.size * 0.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (item.type === 'square') {
          ctx.fillStyle = item.color;
          const s = item.size * 1.8;
          ctx.beginPath();
          ctx.roundRect(-s / 2, -s / 2, s, s, 6);
          ctx.fill();
          // Inner gloss
          ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
          ctx.beginPath();
          ctx.roundRect(-s / 2 + 3, -s / 2 + 3, s - 6, (s - 6) / 2, 4);
          ctx.fill();
        } else if (item.type === 'triangle') {
          ctx.fillStyle = item.color;
          const r = item.size * 1.25;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(r * 0.866, r * 0.5);
          ctx.lineTo(-r * 0.866, r * 0.5);
          ctx.closePath();
          ctx.fill();
          // Gloss
          ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.7);
          ctx.lineTo(r * 0.4, r * 0.2);
          ctx.lineTo(-r * 0.4, r * 0.2);
          ctx.closePath();
          ctx.fill();
        } else if (item.type === 'bomb') {
          // Dangerous Bomb
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(0, 0, item.size, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 3;
          ctx.stroke();

          // Sparking fuse
          ctx.strokeStyle = '#ea580c';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, -item.size);
          ctx.quadraticCurveTo(8, -item.size - 8, 12, -item.size - 12);
          ctx.stroke();

          // Fuse sparkle
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(12, -item.size - 12, 4 + Math.sin(timestamp * 0.02) * 2, 0, Math.PI * 2);
          ctx.fill();

          // Skull / Exclamation icon
          ctx.fillStyle = '#ef4444';
          ctx.font = 'bold 16px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('💣', 0, 1);
        }

        ctx.restore();
      }

      // Draw Basket (Cesta)
      const bx = basketXRef.current;
      const by = basketY;

      // Basket ground shadow
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(bx, by + basketHeight + 6, basketWidth * 0.52, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Basket Body (Woven wooden basket)
      const bGrad = ctx.createLinearGradient(bx, by, bx, by + basketHeight);
      bGrad.addColorStop(0, '#d97706'); // Warm amber wood top
      bGrad.addColorStop(0.5, '#b45309');
      bGrad.addColorStop(1, '#78350f'); // Dark wood bottom
      ctx.fillStyle = bGrad;

      // Rounded trapezoid basket shape
      ctx.beginPath();
      ctx.moveTo(bx - basketWidth / 2, by);
      ctx.lineTo(bx + basketWidth / 2, by);
      ctx.lineTo(bx + basketWidth * 0.4, by + basketHeight);
      ctx.lineTo(bx - basketWidth * 0.4, by + basketHeight);
      ctx.closePath();
      ctx.fill();

      // Top rim of basket
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(bx - basketWidth / 2 - 4, by - 4, basketWidth + 8, 10, 5);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.stroke();

      // Woven pattern lines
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

      // Basket Handle arch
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
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 4;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      // Check game over
      checkEndConditions(localScore, localLives);

      animFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState, level, spawnItem, checkEndConditions, basketWidth, basketY]);

  // Touch and Mouse Drag Handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = V_WIDTH / rect.width;
    const clientX = (e.clientX - rect.left) * scaleX;

    isDraggingBasketRef.current = true;
    dragOffsetXRef.current = clientX - basketXRef.current;

    // Direct tap jumps basket smoothly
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
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysRef.current.left = true;
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysRef.current.right = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysRef.current.left = false;
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysRef.current.right = false;
      }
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
              <ShoppingBasket className="w-6 h-6 text-amber-400" />
              <span>Recoge Objetos</span>
            </h1>
            <span className="text-xs font-bold text-amber-400">
              Habilidad y Coordinación Visomotriz
            </span>
          </div>
        </div>

        {/* Live HUD (when playing) */}
        {gameState === 'playing' && (
          <div className="flex items-center gap-4 bg-slate-850 px-4 py-2 rounded-xl border border-slate-750">
            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Puntos</span>
              <span className="text-xl font-black text-amber-400 font-mono">{score}</span>
            </div>

            <div className="w-px h-8 bg-slate-700" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Atrapados</span>
              <span className="text-xl font-black text-emerald-400 font-mono">
                {caughtCount}/{targetItemsTotal}
              </span>
            </div>

            {level === 3 && (
              <>
                <div className="w-px h-8 bg-slate-700" />
                <div className="text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Vidas</span>
                  <div className="flex items-center gap-0.5 text-rose-500 font-black text-sm">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <Heart
                        key={i}
                        className={`w-4 h-4 ${i < lives ? 'fill-rose-500 text-rose-500' : 'text-slate-600'}`}
                      />
                    ))}
                  </div>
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

      {/* VIEW 1: SETUP SCREEN */}
      {gameState === 'setup' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 shadow-lg mb-2 border border-amber-400/30">
              <Sparkles className="w-8 h-8" />
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white">
              Recoge lo que cae con la Cesta
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {longDescription ||
                'Mueve la cesta horizontalmente arrastrándola con el dedo, ratón o flechas del teclado. Atrapa las formas antes de que toquen el suelo para acumular puntos.'}
            </p>
          </div>

          {/* Level Selector */}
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
                <h3 className="text-lg font-black text-white">Caída Muy Despacio</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Los círculos, cuadrados y triángulos caen muy lentos, de uno en uno. Da mucho tiempo de posicionar la cesta y esperar tranquilos su llegada.
                </p>
              </div>
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Ideal para calentar y relajarse</span>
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
                <h3 className="text-lg font-black text-white">Dos Objetos Moderados</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Caen un poco más rápido y pueden descender hasta dos objetos a la vez, manteniendo un ritmo perfectamente jugable y sin estrés.
                </p>
              </div>
              <div className="text-xs text-blue-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Atención visual continua</span>
              </div>
            </button>

            {/* Level 3: Experto con Bombas */}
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
                  🔴 Nivel 3 · Con Bombas
                </span>
                <h3 className="text-lg font-black text-white">¡No Atrapes la Bomba!</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Caen dos objetos un poco más rápido y aparecen <strong>bombas negras</strong>. Debes apartar la cesta y dejar que las bombas toquen el suelo y exploten solas.
                </p>
              </div>
              <div className="text-xs text-rose-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <AlertTriangle className="w-4 h-4" />
                <span>Control inhibitorio y reflejos</span>
              </div>
            </button>
          </div>

          {/* Action Button */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <button
              onClick={handleStartGame}
              className="w-full sm:w-auto px-10 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-lg shadow-xl hover:shadow-amber-400/20 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
            >
              <Play className="w-6 h-6 fill-slate-950" />
              <span>COMENZAR PARTIDA ({targetItemsTotal} objetos)</span>
            </button>
          </div>
        </div>
      )}

      {/* VIEW 2: PLAYING ARENA */}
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
              className="w-full max-w-[600px] h-auto aspect-[600/700] touch-none cursor-ew-resize"
            />
          </div>

          {/* Instrucción de juego (fuera del lienzo para no tapar la arena) */}
          <p className="flex items-center justify-center gap-1.5 text-center text-xs sm:text-sm font-bold px-2">
            {level === 3 ? (
              <>
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span className="text-rose-400">¡Aparta la cesta de las bombas 💣!</span>
              </>
            ) : (
              <span className="text-emerald-300/90">Arrastra la cesta para recoger las formas</span>
            )}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs text-slate-400 px-2">
            <span>Control táctil: Pulsa y arrastra sobre la cesta</span>
            <span>Teclado: Flechas ← / → o teclas A / D</span>
          </div>
        </div>
      )}

      {/* VIEW 3: PAUSED */}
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

      {/* VIEW 4: GAME OVER / VICTORY SUMMARY */}
      {gameState === 'gameover' && (
        <div className="bg-slate-800/95 border border-slate-700 rounded-3xl p-8 sm:p-10 text-center space-y-6 max-w-lg mx-auto shadow-2xl animate-in zoom-in-95">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 mb-2 border border-amber-400/40">
            <Trophy className="w-8 h-8" />
          </div>

          <div>
            <h2 className="text-3xl font-black text-white">¡Ronda Finalizada!</h2>
            <p className="text-slate-300 text-sm mt-1">
              Excelente sesión de coordinación visomotriz y reflejos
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

          {/* Metrics summary */}
          <div className="grid grid-cols-3 gap-3 p-4 bg-slate-850 rounded-2xl border border-slate-750 text-center">
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">Puntuación</span>
              <span className="text-2xl font-black text-amber-400">{score}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">Atrapados</span>
              <span className="text-2xl font-black text-emerald-400">{caughtCount}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold block">No recogidos</span>
              <span className="text-2xl font-black text-slate-400">{missedCount}</span>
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

      {/* Help Modal */}
      {showHelp && (
        <div className="bg-slate-850 border border-slate-750 rounded-2xl p-5 space-y-3 text-slate-200 text-sm">
          <div className="flex items-center justify-between border-b border-slate-750 pb-2">
            <h4 className="font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Cómo se juega a Recoge Objetos</span>
            </h4>
            <button
              onClick={() => setShowHelp(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cerrar
            </button>
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-slate-300">
            <li>• <strong>Arrastra la cesta:</strong> Desliza tu dedo o ratón a los lados para mover la cesta.</li>
            <li>• <strong>Objetos geométricos:</strong> Círculos, cuadrados y triángulos suman +100 puntos al atraparlos.</li>
            <li>• <strong>No dejes caer objetos:</strong> Si tocan el suelo sin recogerlos perderás 30 puntos.</li>
            <li>• <strong>Nivel 3 con Bombas:</strong> ¡Peligro! No toques las bombas con la cesta; apártate y deja que caigan al suelo para ganar 50 puntos de evasión.</li>
          </ul>
        </div>
      )}
    </div>
  );
};
