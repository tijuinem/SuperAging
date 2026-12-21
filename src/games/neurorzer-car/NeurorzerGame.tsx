import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, RotateCcw, Trophy, ArrowLeft, Heart, Sparkles, Pause, Shield, CheckCircle2 } from 'lucide-react';
import { BaseGameProps, DifficultyLevel } from '../../types';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';
import { translations } from '../../i18n/translations';

interface TrafficCar {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  color: string;
  hasBeenDodged: boolean;
}

interface YellowDot {
  x: number;
  y: number;
  radius: number;
  expiresAt: number;
  maxDuration: number;
  pulsePhase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  size: number;
}

const CAR_COLORS = [
  '#2563eb', // Azul eléctrico
  '#06b6d4', // Cian
  '#a855f7', // Púrpura
  '#f97316', // Naranja
  '#10b981', // Esmeralda
  '#e11d48', // Carmesí
];

export const NeurorzerGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  const t = translations[lang] || translations.es;
  const gameTrans = t.games['neurorzer-car'] || {
    title: 'NeuroRazer I',
    shortDescription: 'Esquiva los coches y pulsa los puntos amarillos.',
    benefit: 'Atención dividida y reflejos',
  };

  // Game UI State
  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'GAMEOVER'>('SETUP');

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => setGameState('PAUSED'),
  });
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [score, setScore] = useState<number>(0);
  const [dodgedCount, setDodgedCount] = useState<number>(0);
  const [yellowDotsTapped, setYellowDotsTapped] = useState<number>(0);
  const [lives, setLives] = useState<number>(3);
  const [stars, setStars] = useState<number>(0);

  // Canvas and references
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reqIdRef = useRef<number | null>(null);

  // Logical game coordinate dimensions
  const WIDTH = 500;
  const HEIGHT = 660;
  const ROAD_WIDTH = 340;

  // Mutable Game Physics Refs (avoids React re-render lag at 60 FPS)
  const gameRefs = useRef({
    player: {
      x: WIDTH / 2 - 20,
      y: HEIGHT - 120,
      width: 40,
      height: 68,
      speedX: 0,
      speedY: 0,
      invulnerableUntil: 0,
    },
    keys: {
      up: false,
      down: false,
      left: false,
      right: false,
    },
    traffic: [] as TrafficCar[],
    nextTrafficId: 1,
    yellowDot: null as YellowDot | null,
    nextYellowDotSpawn: 0,
    particles: [] as Particle[],
    roadScrollY: 0,
    roadTime: 0,
    lastTime: 0,
    score: 0,
    dodged: 0,
    dotsTapped: 0,
    lives: 3,
    maxLives: 3,
    difficulty: 'easy' as DifficultyLevel,
    isPointerDown: false,
    pointerTarget: null as { x: number; y: number } | null,
    screenShake: 0,
    offTrackTime: 0,
  });

  // Difficulty parameters mapping
  const getDifficultyParams = useCallback((diff: DifficultyLevel) => {
    switch (diff) {
      case 'hard':
        return {
          roadSpeed: 360,
          trafficBaseSpeed: 190,
          maxTraffic: 3,
          spawnInterval: 1.4,
          dotDuration: 4.0, // Menos tiempo en avanzado
          lives: 3,
        };
      case 'medium':
        return {
          roadSpeed: 270,
          trafficBaseSpeed: 140,
          maxTraffic: 2,
          spawnInterval: 2.1,
          dotDuration: 6.5,
          lives: 3,
        };
      case 'easy':
      default:
        return {
          roadSpeed: 190,
          trafficBaseSpeed: 95,
          maxTraffic: 2,
          spawnInterval: 2.9,
          dotDuration: 10.0, // Más tiempo en fácil
          lives: 4,
        };
    }
  }, []);

  // Keyboard Event Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const k = gameRefs.current.keys;
      let handled = false;
      if (['ArrowUp', 'w', 'W'].includes(e.key)) { k.up = true; handled = true; }
      if (['ArrowDown', 's', 'S'].includes(e.key)) { k.down = true; handled = true; }
      if (['ArrowLeft', 'a', 'A'].includes(e.key)) { k.left = true; handled = true; }
      if (['ArrowRight', 'd', 'D'].includes(e.key)) { k.right = true; handled = true; }

      if (handled) {
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const k = gameRefs.current.keys;
      if (['ArrowUp', 'w', 'W'].includes(e.key)) k.up = false;
      if (['ArrowDown', 's', 'S'].includes(e.key)) k.down = false;
      if (['ArrowLeft', 'a', 'A'].includes(e.key)) k.left = false;
      if (['ArrowRight', 'd', 'D'].includes(e.key)) k.right = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Spawn Traffic Car in one of the 3 lanes
  const spawnTraffic = useCallback((now: number) => {
    const params = getDifficultyParams(gameRefs.current.difficulty);
    const g = gameRefs.current;
    if (g.traffic.length >= params.maxTraffic) return;

    // 3 lane center positions
    const laneWidth = (ROAD_WIDTH - 20) / 3;
    const roadLeft = (WIDTH - ROAD_WIDTH) / 2;
    const laneIndex = Math.floor(Math.random() * 3);
    const carX = roadLeft + 10 + laneIndex * laneWidth + (laneWidth - 38) / 2;

    // Check if another car is too close vertically in that lane
    const isOverlapping = g.traffic.some(c => Math.abs(c.x - carX) < 30 && c.y < 80);
    if (isOverlapping) return;

    const carSpeed = params.trafficBaseSpeed + (Math.random() * 40 - 20);
    const color = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];

    g.traffic.push({
      id: g.nextTrafficId++,
      x: carX,
      y: -80,
      width: 38,
      height: 64,
      speed: carSpeed,
      color,
      hasBeenDodged: false,
    });
  }, [getDifficultyParams]);

  // Spawn Yellow Dot Bonus
  const spawnYellowDot = useCallback((now: number) => {
    const g = gameRefs.current;
    if (g.yellowDot) return; // Only one active dot at a time
    const params = getDifficultyParams(g.difficulty);

    const roadLeft = (WIDTH - ROAD_WIDTH) / 2 + 30;
    const roadRight = (WIDTH + ROAD_WIDTH) / 2 - 30;

    const dotX = roadLeft + Math.random() * (roadRight - roadLeft);
    const dotY = 120 + Math.random() * (HEIGHT - 260);

    g.yellowDot = {
      x: dotX,
      y: dotY,
      radius: 20,
      expiresAt: now + params.dotDuration * 1000,
      maxDuration: params.dotDuration * 1000,
      pulsePhase: 0,
    };
  }, [getDifficultyParams]);

  // Click / Tap on Canvas (handles hitting the Yellow Dot or touching to steer)
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || gameState !== 'PLAYING') return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    const scaleY = HEIGHT / rect.height;

    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;

    const g = gameRefs.current;

    // 1. Check if user clicked the Yellow Dot (large generous hitbox for seniors)
    if (g.yellowDot) {
      const dist = Math.hypot(clickX - g.yellowDot.x, clickY - g.yellowDot.y);
      // Generous hit radius of 42px for easy tapping
      if (dist <= 42) {
        sound.playSuccess();
        // Spawn sparkle particles
        for (let i = 0; i < 18; i++) {
          const angle = (Math.PI * 2 * i) / 18;
          const speed = 60 + Math.random() * 90;
          g.particles.push({
            x: g.yellowDot.x,
            y: g.yellowDot.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: '#fbbf24',
            alpha: 1,
            size: 4 + Math.random() * 4,
          });
        }
        g.dotsTapped += 1;
        g.score += 25; // Bonus points
        g.yellowDot = null;
        g.nextYellowDotSpawn = performance.now() + 4000 + Math.random() * 3000;

        setYellowDotsTapped(g.dotsTapped);
        setScore(g.score);
        return;
      }
    }

    // 2. Otherwise set steering target for touch/mouse users
    g.isPointerDown = true;
    g.pointerTarget = { x: clickX, y: clickY };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gameRefs.current;
    if (!g.isPointerDown || gameState !== 'PLAYING') return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    const scaleY = HEIGHT / rect.height;

    g.pointerTarget = {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleCanvasPointerUp = () => {
    const g = gameRefs.current;
    g.isPointerDown = false;
    g.pointerTarget = null;
  };

  // Main 60 FPS Game Loop
  const gameLoop = useCallback((currentTime: number) => {
    const g = gameRefs.current;
    if (g.lastTime === 0) g.lastTime = currentTime;

    let dt = (currentTime - g.lastTime) / 1000;
    if (dt > 0.1) dt = 0.1; // clamp delta
    g.lastTime = currentTime;

    const params = getDifficultyParams(g.difficulty);

    // 1. Road scrolling and subtle swaying
    g.roadScrollY = (g.roadScrollY + params.roadSpeed * dt) % 80;
    g.roadTime += dt;
    const lateralSway = Math.sin(g.roadTime * 0.7) * 16; // Monaco GP lateral road movement sensation

    // 2. Player movement
    const moveSpeedX = 260;
    const moveSpeedY = 220;
    let targetVx = 0;
    let targetVy = 0;

    if (g.keys.left) targetVx -= moveSpeedX;
    if (g.keys.right) targetVx += moveSpeedX;
    if (g.keys.up) targetVy -= moveSpeedY;
    if (g.keys.down) targetVy += moveSpeedY;

    // Touch/pointer steering assist
    if (g.isPointerDown && g.pointerTarget) {
      const dx = g.pointerTarget.x - (g.player.x + g.player.width / 2);
      const dy = g.pointerTarget.y - (g.player.y + g.player.height / 2);
      if (Math.abs(dx) > 10) targetVx = Math.sign(dx) * moveSpeedX * 0.9;
      if (Math.abs(dy) > 10) targetVy = Math.sign(dy) * moveSpeedY * 0.9;
    }

    g.player.x += targetVx * dt;
    g.player.y += targetVy * dt;

    // Road boundaries (accounting for lateral sway)
    const roadLeft = (WIDTH - ROAD_WIDTH) / 2 + lateralSway + 14;
    const roadRight = (WIDTH + ROAD_WIDTH) / 2 + lateralSway - 14 - g.player.width;
    const kerbLeft = roadLeft - 14;
    const kerbRight = roadRight + 14;

    if (g.difficulty === 'hard') {
      // In hard mode: player can go beyond the kerbs onto the grass, which penalizes them!
      g.player.x = Math.max(12, Math.min(WIDTH - 12 - g.player.width, g.player.x));

      const isOffTrack = g.player.x < kerbLeft || (g.player.x + g.player.width) > (kerbRight + g.player.width);

      if (isOffTrack) {
        g.offTrackTime += dt;
        // Grass friction drag
        targetVx *= 0.65;
        // Grass debris particles
        if (Math.random() < 0.4) {
          g.particles.push({
            x: g.player.x + Math.random() * g.player.width,
            y: g.player.y + g.player.height,
            vx: (Math.random() - 0.5) * 40,
            vy: 40 + Math.random() * 40,
            color: '#166534',
            alpha: 0.8,
            size: 3 + Math.random() * 3,
          });
        }

        // Penalize after 1.2s off-track
        if (g.offTrackTime > 1.2 && currentTime > g.player.invulnerableUntil) {
          sound.playError();
          g.lives -= 1;
          g.screenShake = 12;
          g.offTrackTime = 0;
          g.player.invulnerableUntil = currentTime + 1600;
          setLives(g.lives);
          if (g.lives <= 0) {
            handleGameOver();
            return;
          }
        }
      } else {
        g.offTrackTime = Math.max(0, g.offTrackTime - dt * 2);
      }
    } else {
      // In easy and medium modes: player stays safely within the track
      g.player.x = Math.max(roadLeft, Math.min(roadRight, g.player.x));
      g.offTrackTime = 0;
    }

    g.player.y = Math.max(160, Math.min(HEIGHT - g.player.height - 20, g.player.y));

    // 3. Traffic spawning and movement
    if (currentTime >= g.nextYellowDotSpawn) {
      spawnYellowDot(currentTime);
      g.nextYellowDotSpawn = currentTime + 7000 + Math.random() * 4000;
    }

    if (Math.random() < dt * (1 / params.spawnInterval)) {
      spawnTraffic(currentTime);
    }

    // Update traffic
    for (let i = g.traffic.length - 1; i >= 0; i--) {
      const car = g.traffic[i];
      car.y += (car.speed + params.roadSpeed * 0.35) * dt;

      // Check if dodged
      if (!car.hasBeenDodged && car.y > g.player.y + g.player.height) {
        car.hasBeenDodged = true;
        g.dodged += 1;
        g.score += 10;
        sound.playClick();
        setDodgedCount(g.dodged);
        setScore(g.score);
      }

      // Check collision with player
      const isInvulnerable = currentTime < g.player.invulnerableUntil;
      if (!isInvulnerable) {
        // AABB collision with a safe margin for senior tolerance
        const margin = 5;
        const playerBox = {
          left: g.player.x + margin,
          right: g.player.x + g.player.width - margin,
          top: g.player.y + margin,
          bottom: g.player.y + g.player.height - margin,
        };
        const carBox = {
          left: car.x + margin,
          right: car.x + car.width - margin,
          top: car.y + margin,
          bottom: car.y + car.height - margin,
        };

        if (
          playerBox.left < carBox.right &&
          playerBox.right > carBox.left &&
          playerBox.top < carBox.bottom &&
          playerBox.bottom > carBox.top
        ) {
          // Crash event!
          sound.playError();
          g.player.invulnerableUntil = currentTime + 1600; // 1.6s invulnerability
          g.lives -= 1;
          g.screenShake = 12;
          setLives(g.lives);

          // Push traffic car ahead
          car.y -= 70;

          // Check GameOver
          if (g.lives <= 0) {
            handleGameOver();
            return;
          }
        }
      }

      // Remove car when off bottom of screen
      if (car.y > HEIGHT + 80) {
        g.traffic.splice(i, 1);
      }
    }

    // 4. Update Yellow Dot
    if (g.yellowDot) {
      g.yellowDot.pulsePhase += dt * 5;
      if (currentTime >= g.yellowDot.expiresAt) {
        g.yellowDot = null; // Expired
        g.nextYellowDotSpawn = currentTime + 3000 + Math.random() * 3000;
      }
    }

    // 5. Update Particles
    for (let i = g.particles.length - 1; i >= 0; i--) {
      const p = g.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha -= dt * 1.5;
      if (p.alpha <= 0) {
        g.particles.splice(i, 1);
      }
    }

    // Decay screen shake
    if (g.screenShake > 0) {
      g.screenShake = Math.max(0, g.screenShake - dt * 25);
    }

    // 6. RENDER EVERYTHING ON CANVAS
    renderCanvas(lateralSway, currentTime);

    reqIdRef.current = requestAnimationFrame(gameLoop);
  }, [getDifficultyParams, spawnTraffic, spawnYellowDot]);

  // Canvas Drawing Routine
  const renderCanvas = (lateralSway: number, currentTime: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const g = gameRefs.current;

    ctx.save();

    // Apply screen shake if collision happened
    if (g.screenShake > 0) {
      const shakeX = (Math.random() - 0.5) * g.screenShake;
      const shakeY = (Math.random() - 0.5) * g.screenShake;
      ctx.translate(shakeX, shakeY);
    }

    // 1. Draw Green Grass (两侧绿地)
    ctx.fillStyle = '#14532d'; // Deep lush green
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle grass texture lines
    ctx.strokeStyle = '#166534';
    ctx.lineWidth = 1.5;
    for (let y = (g.roadScrollY % 40); y < HEIGHT; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(80, y);
      ctx.moveTo(WIDTH - 80, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }

    // 2. Draw Asphalt Road (沥青公路)
    const roadLeft = (WIDTH - ROAD_WIDTH) / 2 + lateralSway;
    const roadRight = roadLeft + ROAD_WIDTH;

    ctx.fillStyle = '#1e293b'; // Slate dark asphalt
    ctx.fillRect(roadLeft, 0, ROAD_WIDTH, HEIGHT);

    // 3. Draw Red & White Striped Kerbs (pianos clásicos de Mónaco GP)
    const kerbWidth = 14;
    const kerbSegmentH = 32;
    const kerbOffset = g.roadScrollY % (kerbSegmentH * 2);

    for (let y = -kerbSegmentH * 2; y < HEIGHT + kerbSegmentH; y += kerbSegmentH) {
      const isRed = Math.floor((y + kerbOffset) / kerbSegmentH) % 2 === 0;
      const color = isRed ? '#ef4444' : '#f8fafc';

      ctx.fillStyle = color;
      // Left kerb
      ctx.fillRect(roadLeft - kerbWidth, y + kerbOffset, kerbWidth, kerbSegmentH);
      // Right kerb
      ctx.fillRect(roadRight, y + kerbOffset, kerbWidth, kerbSegmentH);
    }

    // Outer kerb border lines
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.strokeRect(roadLeft - kerbWidth, 0, kerbWidth, HEIGHT);
    ctx.strokeRect(roadRight, 0, kerbWidth, HEIGHT);

    // 4. Draw Lane Dividers (dashed white lines flowing down)
    const laneWidth = ROAD_WIDTH / 3;
    ctx.fillStyle = '#f8fafc';
    const dashLength = 36;
    const dashGap = 28;
    const totalDash = dashLength + dashGap;
    const dashOffset = g.roadScrollY % totalDash;

    for (let l = 1; l <= 2; l++) {
      const laneX = roadLeft + l * laneWidth;
      for (let y = -totalDash; y < HEIGHT + totalDash; y += totalDash) {
        ctx.fillRect(laneX - 2.5, y + dashOffset, 5, dashLength);
      }
    }

    // 5. Draw Traffic Cars
    g.traffic.forEach(car => {
      drawCar(ctx, car.x, car.y, car.width, car.height, car.color, false);
    });

    // 6. Draw Player Car
    const isInvulnerable = currentTime < g.player.invulnerableUntil;
    const shouldBlink = isInvulnerable && Math.floor(currentTime / 120) % 2 === 0;

    if (!shouldBlink) {
      drawCar(ctx, g.player.x, g.player.y, g.player.width, g.player.height, '#ef4444', true);
    }

    // Invulnerability shield aura
    if (isInvulnerable) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        g.player.x + g.player.width / 2,
        g.player.y + g.player.height / 2,
        g.player.height * 0.65,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    // 7. Draw Yellow Dot Bonus (Neurona Dorada Multitarea)
    if (g.yellowDot) {
      const dot = g.yellowDot;
      const pulse = Math.sin(dot.pulsePhase) * 4;

      // Outer golden glow
      ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.radius + 14 + pulse, 0, Math.PI * 2);
      ctx.fill();

      // Middle ring
      ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.radius + 6 + pulse * 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Core shiny dot
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
      ctx.fill();

      // White sparkle core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();

      // "¡TOCAR!" indicator ring
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Outer Countdown Timer Ring (visual remaining time)
      const timeLeftRatio = Math.max(0, (dot.expiresAt - currentTime) / dot.maxDuration);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * timeLeftRatio, false);
      ctx.stroke();

      // Pulsing label for seniors
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⭐', dot.x, dot.y);
    }

    // 8. Off-track warning banner for Avanzado mode
    if (g.difficulty === 'hard' && g.offTrackTime > 0.15) {
      ctx.fillStyle = 'rgba(225, 29, 72, 0.9)';
      ctx.beginPath();
      ctx.roundRect(WIDTH / 2 - 130, 20, 260, 36, 10);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚠️ ¡FUERA DE PISTA! PENALIZACIÓN', WIDTH / 2, 38);
    }

    // 8. Draw Sparkle Particles
    g.particles.forEach(p => {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1.0;

    ctx.restore();
  };

  // Detailed Retro Formula Car Rendering
  const drawCar = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    primaryColor: string,
    isPlayer: boolean
  ) => {
    ctx.save();
    ctx.translate(x, y);

    // Car Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(3, 4, w, h);

    // Wheels (4 black tires with silver hubs)
    ctx.fillStyle = '#0f172a';
    // Front wheels
    ctx.fillRect(-3, 8, 6, 16);
    ctx.fillRect(w - 3, 8, 6, 16);
    // Rear wheels
    ctx.fillRect(-4, h - 22, 7, 18);
    ctx.fillRect(w - 3, h - 22, 7, 18);

    // Wheel rims
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-1, 12, 3, 8);
    ctx.fillRect(w - 2, 12, 3, 8);
    ctx.fillRect(-2, h - 18, 3, 10);
    ctx.fillRect(w - 1, h - 18, 3, 10);

    // Main Chassis Body
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.roundRect(4, 4, w - 8, h - 8, 6);
    ctx.fill();

    // Front Wing (Alerón delantero)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(2, isPlayer ? 2 : h - 6, w - 4, 5);

    // Rear Wing (Alerón trasero)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, isPlayer ? h - 7 : 1, w, 6);

    // Central Racing Stripe
    ctx.fillStyle = isPlayer ? '#f8fafc' : '#fbbf24';
    ctx.fillRect(w / 2 - 2.5, 6, 5, h - 12);

    // Cockpit & Windshield
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 7, h / 2 - 10, 14, 20, 4);
    ctx.fill();

    // Driver Helmet
    ctx.fillStyle = isPlayer ? '#fbbf24' : '#f8fafc';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 - 1, 5, 0, Math.PI * 2);
    ctx.fill();

    // Headlights (Faros luminosos)
    if (isPlayer) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(6, 0, 6, 3);
      ctx.fillRect(w - 12, 0, 6, 3);

      // Light beams
      const grad = ctx.createLinearGradient(0, 0, 0, -40);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
      grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(-10, -45);
      ctx.lineTo(w + 10, -45);
      ctx.lineTo(w - 4, 0);
      ctx.fill();
    } else {
      // Tail lights for oncoming traffic
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(6, h - 3, 6, 3);
      ctx.fillRect(w - 12, h - 3, 6, 3);
    }

    ctx.restore();
  };

  // Start / Restart Game Session
  const startGame = (chosenDiff: DifficultyLevel) => {
    sound.playClick();
    const params = getDifficultyParams(chosenDiff);
    const g = gameRefs.current;

    g.player = {
      x: WIDTH / 2 - 20,
      y: HEIGHT - 120,
      width: 40,
      height: 68,
      speedX: 0,
      speedY: 0,
      invulnerableUntil: performance.now() + 1000,
    };
    g.traffic = [];
    g.yellowDot = null;
    g.particles = [];
    g.nextTrafficId = 1;
    g.nextYellowDotSpawn = performance.now() + 3500;
    g.roadScrollY = 0;
    g.roadTime = 0;
    g.lastTime = 0;
    g.score = 0;
    g.dodged = 0;
    g.dotsTapped = 0;
    g.lives = params.lives;
    g.maxLives = params.lives;
    g.difficulty = chosenDiff;
    g.isPointerDown = false;
    g.pointerTarget = null;
    g.screenShake = 0;

    setDifficulty(chosenDiff);
    setScore(0);
    setDodgedCount(0);
    setYellowDotsTapped(0);
    setLives(params.lives);
    setGameState('PLAYING');
  };

  // Game Loop Lifecycle Hook
  useEffect(() => {
    // Al reanudar tras una pausa, el timestamp anterior puede ser muy antiguo:
    // se reinicia el reloj del bucle para evitar un primer frame con salto enorme.
    if (gameState === 'PLAYING') {
      gameRefs.current.lastTime = 0;
      reqIdRef.current = requestAnimationFrame(gameLoop);
    }
    return () => {
      if (reqIdRef.current) {
        cancelAnimationFrame(reqIdRef.current);
        reqIdRef.current = null;
      }
    };
  }, [gameState, gameLoop]);

  // Pause / Resume
  const togglePause = () => {
    sound.playClick();
    if (gameState === 'PLAYING') {
      if (reqIdRef.current) cancelAnimationFrame(reqIdRef.current);
      setGameState('PAUSED');
    } else if (gameState === 'PAUSED') {
      setGameState('PLAYING');
    }
  };

  // Game Over Handler
  const handleGameOver = () => {
    const g = gameRefs.current;
    if (reqIdRef.current) {
      cancelAnimationFrame(reqIdRef.current);
      reqIdRef.current = null;
    }

    sound.playVictory();

    // Award 1 to 3 stars based on score
    let earnedStars = 1;
    if (g.score >= 180 || (g.dodged >= 15 && g.dotsTapped >= 2)) earnedStars = 3;
    else if (g.score >= 90 || g.dodged >= 8) earnedStars = 2;

    setStars(earnedStars);
    setGameState('GAMEOVER');

    // Save record to storage
    storage.recordGameCompletion('neurorzer-car', g.score, earnedStars);

    if (onGameCompleted) {
      onGameCompleted(g.score, earnedStars);
    }
  };

  // Virtual Steering Buttons (Senior Accessibility)
  const setVirtualKey = (key: 'up' | 'down' | 'left' | 'right', isPressed: boolean) => {
    gameRefs.current.keys[key] = isPressed;
  };

  return (
    <div className="space-y-6 mx-auto pb-12 select-none">
      {/* Top Header Bar */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            onClick={() => {
              sound.playClick();
              onBackToMenu();
            }}
            className="p-2.5 rounded-xl bg-slate-700/70 hover:bg-slate-600 text-slate-200 transition-colors cursor-pointer flex items-center gap-2 text-sm font-bold shrink-0"
            aria-label={t.common.backToMenu}
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline">{t.common.backToMenu}</span>
          </button>

          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
              <span className="shrink-0">🏁</span>
              <span className="truncate">NeuroRazer I</span>
            </h1>
            <span className="text-[11px] sm:text-xs font-bold text-amber-400 block truncate">
              Arcade & Multitarea
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {gameState === 'PLAYING' && (
            <button
              onClick={togglePause}
              aria-label="Pausar juego"
              className="p-2.5 rounded-xl bg-slate-700/80 hover:bg-slate-600 text-amber-300 font-bold cursor-pointer flex items-center gap-2 text-sm"
            >
              <Pause className="w-5 h-5" />
              <span className="hidden sm:inline">Pausa</span>
            </button>
          )}
        </div>
      </div>

      {/* VIEW: SETUP (Pantalla de Inicio) */}
      {gameState === 'SETUP' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 shadow-lg mb-2 border border-amber-400/30">
              <span className="text-3xl">🏁</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white">
              ¡Bienvenido a la Pista!
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {longDescription}
            </p>
          </div>

          {/* Difficulty Selector */}
          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 text-center">
              Elige tu nivel de ritmo:
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              <button
                onClick={() => {
                  sound.playClick();
                  setDifficulty('easy');
                }}
                className={`p-3.5 rounded-2xl border-2 font-extrabold transition cursor-pointer text-sm ${
                  difficulty === 'easy'
                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300 shadow-md scale-102'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-750'
                }`}
              >
                <div className="text-base font-black">Fácil</div>
                <div className="text-xs font-normal text-slate-400 mt-0.5">Tráfico suave · Ideal</div>
              </button>

              <button
                onClick={() => {
                  sound.playClick();
                  setDifficulty('medium');
                }}
                className={`p-3.5 rounded-2xl border-2 font-extrabold transition cursor-pointer text-sm ${
                  difficulty === 'medium'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300 shadow-md scale-102'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-750'
                }`}
              >
                <div className="text-base font-black">Medio</div>
                <div className="text-xs font-normal text-slate-400 mt-0.5">Ritmo estándar</div>
              </button>

              <button
                onClick={() => {
                  sound.playClick();
                  setDifficulty('hard');
                }}
                className={`p-3.5 rounded-2xl border-2 font-extrabold transition cursor-pointer text-sm ${
                  difficulty === 'hard'
                    ? 'border-rose-400 bg-rose-500/15 text-rose-300 shadow-md scale-102'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-750'
                }`}
              >
                <div className="text-base font-black">Avanzado</div>
                <div className="text-xs font-normal text-slate-400 mt-0.5">Mayor velocidad</div>
              </button>
            </div>
          </div>

          {/* Quick instructions badges */}
          <div className="grid grid-cols-2 gap-3 max-w-3xl mx-auto text-left text-xs bg-slate-900/80 p-4 rounded-2xl border border-slate-700/80">
            <div className="flex items-start gap-2">
              <span className="text-base">🚗</span>
              <span className="text-slate-300">
                <strong>Mueve el coche:</strong> Flechas, teclado o botones táctiles en pantalla.
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-base">⭐</span>
              <span className="text-slate-300">
                <strong>Puntos amarillos:</strong> Haz clic sobre ellos con el ratón o el dedo.
              </span>
            </div>
          </div>

          {/* Start Button */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <button
              onClick={() => startGame(difficulty)}
              className="w-full sm:w-auto px-10 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-lg shadow-xl active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
            >
              <Play className="w-6 h-6 fill-slate-950" />
              <span>EMPEZAR A CONDUCIR</span>
            </button>
          </div>
        </div>
      )}

      {/* VIEW: PLAYING & PAUSED (Lienzo interactivo) */}
      {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
        <div className="w-full flex flex-col items-center space-y-3">
          {/* HUD Status Bar */}
          <div className="w-full flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 bg-slate-950 px-4 py-2.5 rounded-2xl border border-slate-800 shadow-md text-sm">
            {/* Lives */}
            <div className="flex items-center gap-1.5" title="Vidas restantes">
              <span className="text-xs font-bold text-slate-400 uppercase mr-1">Vidas:</span>
              {Array.from({ length: 4 }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-5 h-5 transition-all ${
                    i < lives
                      ? 'text-rose-500 fill-rose-500 scale-100'
                      : 'text-slate-700 fill-slate-800/40 scale-90'
                  }`}
                />
              ))}
            </div>

            {/* Score & Dodged */}
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="text-center">
                <div className="text-[10px] text-slate-400 font-bold uppercase">Esquivados</div>
                <div className="text-base font-black text-emerald-400 leading-none">{dodgedCount}</div>
              </div>
              <div className="text-center">
                <div className="text-[10px] text-slate-400 font-bold uppercase">Puntos ⭐</div>
                <div className="text-base font-black text-amber-400 leading-none">{yellowDotsTapped}</div>
              </div>
              <div className="text-center pl-2 border-l border-slate-800">
                <div className="text-[10px] text-slate-400 font-bold uppercase">Total</div>
                <div className="text-lg font-black text-white leading-none">{score}</div>
              </div>
            </div>
          </div>

          {/* Interactive Racing Canvas Container */}
          <div className="relative w-full max-w-[500px] overflow-hidden rounded-3xl border-2 border-slate-700 shadow-2xl bg-slate-950">
            <canvas
              ref={canvasRef}
              width={WIDTH}
              height={HEIGHT}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              style={{ width: '100%', height: 'auto', aspectRatio: `${WIDTH} / ${HEIGHT}` }}
              className="block w-full touch-none select-none cursor-crosshair"
            />

            {/* Pause Overlay */}
            {gameState === 'PAUSED' && (
              <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 space-y-4 text-center">
                <Pause className="w-12 h-12 text-amber-400 animate-pulse" />
                <h3 className="text-2xl font-black text-white">Juego en Pausa</h3>
                <p className="text-sm text-slate-300 max-w-xs">
                  Tómate tu tiempo. Respira hondo y continúa cuando estés listo.
                </p>
                <div className="flex flex-col gap-2 w-full max-w-xs pt-2">
                  <button
                    onClick={togglePause}
                    className="w-full py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl cursor-pointer"
                  >
                    CONTINUAR
                  </button>
                  <button
                    onClick={() => startGame(difficulty)}
                    className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-700 cursor-pointer text-sm"
                  >
                    Reiniciar Carrera
                  </button>
                  <button
                    onClick={onBackToMenu}
                    className="w-full py-2 bg-transparent text-slate-400 hover:text-white font-semibold cursor-pointer text-xs"
                  >
                    Volver a la Biblioteca
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Senior Accessibility: Large Ergonomic Touch Controls Bar */}
          <div className="w-full max-w-[500px] bg-slate-900/90 border border-slate-800 rounded-2xl p-3 flex items-center justify-between gap-2 shadow-lg">
            <div className="text-xs text-slate-400 font-medium hidden sm:block">
              Controles táctiles / teclado:
            </div>

            {/* D-Pad Buttons */}
            <div className="flex items-center justify-center gap-2 mx-auto sm:mx-0">
              <button
                onPointerDown={() => setVirtualKey('left', true)}
                onPointerUp={() => setVirtualKey('left', false)}
                onPointerCancel={() => setVirtualKey('left', false)}
                aria-label="Izquierda"
                className="w-13 h-12 rounded-xl bg-slate-800 active:bg-amber-400 active:text-slate-950 border border-slate-700 text-xl font-bold flex items-center justify-center transition select-none cursor-pointer shadow"
              >
                ⬅️
              </button>

              <div className="flex flex-col gap-1.5">
                <button
                  onPointerDown={() => setVirtualKey('up', true)}
                  onPointerUp={() => setVirtualKey('up', false)}
                  onPointerCancel={() => setVirtualKey('up', false)}
                  aria-label="Acelerar hacia arriba"
                  className="w-13 h-10 rounded-xl bg-slate-800 active:bg-amber-400 active:text-slate-950 border border-slate-700 text-lg font-bold flex items-center justify-center transition select-none cursor-pointer shadow"
                >
                  ⬆️
                </button>
                <button
                  onPointerDown={() => setVirtualKey('down', true)}
                  onPointerUp={() => setVirtualKey('down', false)}
                  onPointerCancel={() => setVirtualKey('down', false)}
                  aria-label="Frenar / Hacia abajo"
                  className="w-13 h-10 rounded-xl bg-slate-800 active:bg-amber-400 active:text-slate-950 border border-slate-700 text-lg font-bold flex items-center justify-center transition select-none cursor-pointer shadow"
                >
                  ⬇️
                </button>
              </div>

              <button
                onPointerDown={() => setVirtualKey('right', true)}
                onPointerUp={() => setVirtualKey('right', false)}
                onPointerCancel={() => setVirtualKey('right', false)}
                aria-label="Derecha"
                className="w-13 h-12 rounded-xl bg-slate-800 active:bg-amber-400 active:text-slate-950 border border-slate-700 text-xl font-bold flex items-center justify-center transition select-none cursor-pointer shadow"
              >
                ➡️
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW: GAMEOVER & VICTORY (Resumen de Partida) */}
      {gameState === 'GAMEOVER' && (
        <div className="w-full bg-slate-850 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl text-center animate-in zoom-in-95 duration-200">
          <div className="inline-flex p-4 rounded-3xl bg-amber-500/20 text-amber-400 border border-amber-400/40 shadow-inner">
            <Trophy className="w-14 h-14" />
          </div>

          <div className="space-y-1">
            <h3 className="text-2xl sm:text-3xl font-black text-white">
              ¡Gran Carrera!
            </h3>
            <p className="text-sm text-slate-300">
              Excelente sesión de reflejos y atención multitarea.
            </p>
          </div>

          {/* Stars Awarded */}
          <div className="flex items-center justify-center gap-2">
            {[1, 2, 3].map(starNum => (
              <span
                key={starNum}
                className={`text-3xl transition-transform ${
                  starNum <= stars ? 'scale-110 drop-shadow-md text-amber-400' : 'opacity-30 grayscale'
                }`}
              >
                ★
              </span>
            ))}
          </div>

          {/* Detailed Score Breakdown */}
          <div className="grid grid-cols-3 gap-3 max-w-sm mx-auto bg-slate-900 p-4 rounded-2xl border border-slate-800">
            <div>
              <div className="text-xs text-slate-400 uppercase font-semibold">Coches</div>
              <div className="text-2xl font-black text-emerald-400">{dodgedCount}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400 uppercase font-semibold">Puntos ⭐</div>
              <div className="text-2xl font-black text-amber-400">{yellowDotsTapped}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400 uppercase font-semibold">Total</div>
              <div className="text-2xl font-black text-white">{score}</div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-sm mx-auto pt-2">
            <button
              onClick={() => startGame(difficulty)}
              className="w-full sm:w-auto px-6 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl shadow-lg transition cursor-pointer text-base flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
              <span>Jugar Otra Vez</span>
            </button>

            <button
              onClick={onBackToMenu}
              className="w-full sm:w-auto px-6 py-3.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-700 transition cursor-pointer text-base"
            >
              Volver al Menú
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
