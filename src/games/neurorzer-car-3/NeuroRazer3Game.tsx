import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, RotateCcw, Trophy, ArrowLeft, Heart, Sparkles, Pause, Shield, Mountain } from 'lucide-react';
import { BaseGameProps, DifficultyLevel } from '../../types';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';
import { translations } from '../../i18n/translations';

// 3D Pseudo-Engine Types & Geometry
interface RoadSegment {
  index: number;
  y: number; // Elevation in world space (hills, crests, valleys)
  curve: number; // Horizontal curvature delta
  slope: number; // Segment incline gradient
  color: {
    grass: string;
    rumble: string;
    road: string;
    lane?: string;
  };
}

interface ProjectedPoint {
  screenX: number;
  screenY: number;
  screenW: number;
  scale: number;
}

interface TrafficCar3D {
  id: number;
  z: number; // World Z position along track
  laneX: number; // -0.65 (left lane), 0.0 (center lane), +0.65 (right lane)
  speed: number;
  color: string;
  hasBeenOvertaken?: boolean;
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

interface FloatingText {
  id: number;
  text: string;
  x: number;
  y: number;
  alpha: number;
  color: string;
}

const CAR_COLORS = [
  '#2563eb', // Azul eléctrico
  '#06b6d4', // Cian brillante
  '#a855f7', // Púrpura neón
  '#f97316', // Naranja fuego
  '#10b981', // Verde esmeralda
  '#eab308', // Amarillo competición
];

const TOTAL_SEGMENTS = 1200;
const SEGMENT_LENGTH = 200;
const TRACK_LENGTH = TOTAL_SEGMENTS * SEGMENT_LENGTH;
const ROAD_WIDTH = 2000;
const DRAW_DISTANCE = 140; // Extended draw distance so hills and far cars are panoramic
const CAMERA_HEIGHT = 850;
const CAMERA_DEPTH = 0.84;
const CAMERA_Z_OFFSET = 300; // Camera stays smoothly behind player car

// Standard size of the player's car
const PLAYER_CAR_WIDTH = 96;
const PLAYER_CAR_HEIGHT = 54;

export const NeuroRazer3Game: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  const t = translations[lang] || translations.es;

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
  const [lives, setLives] = useState<number>(4);
  const [stars, setStars] = useState<number>(0);
  const [gradeText, setGradeText] = useState<string>('▶ LLANO');
  const [gradeType, setGradeType] = useState<'flat' | 'up' | 'down'>('flat');

  // Canvas and loop references
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reqIdRef = useRef<number | null>(null);

  // Logical Canvas Dimensions
  const WIDTH = 500;
  const HEIGHT = 660;

  // Mutable Game Physics Refs
  const gameRefs = useRef({
    position: 0, // Player position along track
    speed: 0,
    maxSpeed: 8000,
    playerX: 0, // Lateral position: -1.0 (left) to +1.0 (right)
    playerVx: 0, // Lateral velocity for smooth analog handling
    playerAngle: 0,
    cameraPitch: 0, // Dynamic horizon pitch responding to hills and slopes
    currentSlope: 0, // Real-time slope at player vehicle
    invulnerableUntil: 0,
    offTrackTime: 0,
    keys: {
      up: false,
      down: false,
      left: false,
      right: false,
    },
    traffic: [] as TrafficCar3D[],
    nextTrafficId: 1,
    yellowDot: null as YellowDot | null,
    nextYellowDotSpawn: 0,
    particles: [] as Particle[],
    floatingTexts: [] as FloatingText[],
    nextFloatingId: 1,
    lastTime: 0,
    score: 0,
    dodged: 0,
    dotsTapped: 0,
    lives: 4,
    maxLives: 4,
    difficulty: 'easy' as DifficultyLevel,
    isPointerDown: false,
    pointerTargetX: 0,
    screenShake: 0,
    roadSegments: [] as RoadSegment[],
    lastHudGradeUpdate: 0,
  });

  // Smooth Cosine Ease Interpolation Helper
  const easeInOut = (t: number) => (1 - Math.cos(t * Math.PI)) / 2;

  // Pre-generate Continuous Curved & Elevated 3D Road with 100% Seamless Looping
  useEffect(() => {
    const rawY: number[] = new Array(TOTAL_SEGMENTS).fill(0);
    const rawCurve: number[] = new Array(TOTAL_SEGMENTS).fill(0);

    // 1. Curvature Profile: Smooth ease in/out sections
    for (let i = 0; i < TOTAL_SEGMENTS; i++) {
      if (i >= 50 && i < 200) {
        // Sweeping right turn on the big hill climb
        const p = (i - 50) / 150;
        rawCurve[i] = Math.sin(p * Math.PI) * 2.2;
      } else if (i >= 380 && i < 540) {
        // Winding left turn along the valley pass
        const p = (i - 380) / 160;
        rawCurve[i] = -Math.sin(p * Math.PI) * 2.2;
      } else if (i >= 680 && i < 900) {
        // S-curve chicane over the twin humps
        const p = (i - 680) / 220;
        rawCurve[i] = Math.sin(p * Math.PI * 2) * 1.8;
      }
    }

    // 2. Continuous Topographical Elevation Profile (Distinct Exciting Hills & Valleys)
    // Sector 1: Start Straight (0..20) -> Brief warm-up flat stretch (y = 0)
    for (let i = 0; i < 20; i++) {
      rawY[i] = 0;
    }

    // Sector 2: The Great Hill Climb / Gran Subida (20..200) -> Ascends to +2400 units!
    // Starts right after second 1, so player immediately feels the climb!
    for (let i = 20; i < 200; i++) {
      const p = (i - 20) / 180;
      rawY[i] = easeInOut(p) * 2400;
    }

    // Sector 3: The High Summit Crest / Cresta de la Colina (200..250) -> Plateau rolling at +2400
    for (let i = 200; i < 250; i++) {
      const p = (i - 200) / 50;
      rawY[i] = 2400 + Math.sin(p * Math.PI) * 60;
    }

    // Sector 4: The Rollercoaster Downhill Plunge / Bajada Vertiginosa (250..380)
    // Plunges thrillingly from +2400 down to -600 (a massive 3000 unit drop!)
    for (let i = 250; i < 380; i++) {
      const p = (i - 250) / 130;
      rawY[i] = 2400 - easeInOut(p) * 3000;
    }

    // Sector 5: The Low Valley / El Valle (380..520) -> Low valley road (-600 to -200)
    for (let i = 380; i < 520; i++) {
      const p = (i - 380) / 140;
      rawY[i] = -600 + easeInOut(p) * 400;
    }

    // Sector 6: Los Montes Gemelos - Hump 1 (520..660) -> Climbs to +1600, dips to +400
    for (let i = 520; i < 660; i++) {
      const p = (i - 520) / 140;
      if (p < 0.6) {
        const subP = p / 0.6;
        rawY[i] = -200 + easeInOut(subP) * 1800;
      } else {
        const subP = (p - 0.6) / 0.4;
        rawY[i] = 1600 - easeInOut(subP) * 1200;
      }
    }

    // Sector 7: Los Montes Gemelos - Hump 2 (660..800) -> Climbs to +1800, crests down to 0
    for (let i = 660; i < 800; i++) {
      const p = (i - 660) / 140;
      if (p < 0.5) {
        const subP = p / 0.5;
        rawY[i] = 400 + easeInOut(subP) * 1400;
      } else {
        const subP = (p - 0.5) / 0.5;
        rawY[i] = 1800 - easeInOut(subP) * 1800;
      }
    }

    // Sector 8: Canyon Descent (800..980) -> Gentle downhill drift (0 to -650)
    for (let i = 800; i < 980; i++) {
      const p = (i - 800) / 180;
      rawY[i] = -easeInOut(p) * 650;
    }

    // Sector 9: Home Straight & Seamless Loop Climax (980..1200)
    // Smoothly returns from -650 back to 0 with zero derivative at wrap boundary
    for (let i = 980; i < TOTAL_SEGMENTS; i++) {
      const p = (i - 980) / 220;
      rawY[i] = -650 + easeInOut(p) * 650;
    }

    // Assemble final RoadSegment objects with calculated slopes and alternating colors
    const segments: RoadSegment[] = [];
    for (let i = 0; i < TOTAL_SEGMENTS; i++) {
      const nextIdx = (i + 1) % TOTAL_SEGMENTS;
      const slope = (rawY[nextIdx] - rawY[i]) / SEGMENT_LENGTH;
      const isAlternate = Math.floor(i / 3) % 2 === 0;

      segments.push({
        index: i,
        y: rawY[i],
        curve: rawCurve[i],
        slope,
        color: {
          grass: isAlternate ? '#14532d' : '#15803d',
          rumble: isAlternate ? '#ef4444' : '#f8fafc',
          road: isAlternate ? '#1e293b' : '#0f172a',
          lane: isAlternate ? '#f8fafc' : undefined,
        },
      });
    }

    gameRefs.current.roadSegments = segments;
  }, []);

  // Difficulty Parameters: Easy mode is leisurely and calm with ample reaction time
  const getDifficultyParams = useCallback((diff: DifficultyLevel) => {
    switch (diff) {
      case 'hard':
        return {
          maxSpeed: 8000,
          closingSpeed: 2100, // Approaching rate gives ~2.5s reaction
          maxTraffic: 4,
          spawnInterval: 2.2,
          dotDuration: 5.0,
          lives: 3,
        };
      case 'medium':
        return {
          maxSpeed: 6400,
          closingSpeed: 1400, // Approaching rate gives ~4.5s reaction
          maxTraffic: 3,
          spawnInterval: 3.2,
          dotDuration: 8.0,
          lives: 4,
        };
      case 'easy':
      default:
        return {
          maxSpeed: 4400, // Relaxed player cruising pace
          closingSpeed: 820, // Leisurely closing speed: cars take ~12+ seconds to approach from distant horizon
          maxTraffic: 3,
          spawnInterval: 5.5,
          dotDuration: 12.0, // Generous time to tap yellow dots
          lives: 4,
        };
    }
  }, []);

  // Spawn oncoming traffic in distant horizon
  const spawnTraffic = useCallback((currentTime: number) => {
    const g = gameRefs.current;
    const params = getDifficultyParams(g.difficulty);

    if (g.traffic.length >= params.maxTraffic) return;

    // Pick 1 of 3 distinct lanes: Left (-0.65), Center (0.0), Right (+0.65)
    const lanes = [-0.65, 0.0, 0.65];
    const laneX = lanes[Math.floor(Math.random() * lanes.length)];

    // Spawn far at the horizon (14,500 to 18,000 units ahead)
    const spawnZ = g.position + 14500 + Math.random() * 3500;

    // Verify distance from existing traffic
    const tooClose = g.traffic.some(c => Math.abs(c.z - spawnZ) < 3200);
    if (tooClose) return;

    const randomColor = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];

    g.traffic.push({
      id: g.nextTrafficId++,
      z: spawnZ,
      laneX,
      speed: params.closingSpeed,
      color: randomColor,
      hasBeenOvertaken: false,
    });
  }, [getDifficultyParams]);

  // Spawn Yellow Dot Bonus
  const spawnYellowDot = useCallback((currentTime: number) => {
    const g = gameRefs.current;
    const params = getDifficultyParams(g.difficulty);

    const marginX = 70;
    const marginY = 80;
    const dotX = marginX + Math.random() * (WIDTH - marginX * 2);
    const dotY = marginY + Math.random() * (HEIGHT * 0.55);

    g.yellowDot = {
      x: dotX,
      y: dotY,
      radius: 20,
      expiresAt: currentTime + params.dotDuration * 1000,
      maxDuration: params.dotDuration * 1000,
      pulsePhase: 0,
    };
  }, [getDifficultyParams, WIDTH, HEIGHT]);

  // Keyboard Event Handlers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const g = gameRefs.current;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        g.keys.up = true;
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        g.keys.down = true;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        g.keys.left = true;
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        g.keys.right = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const g = gameRefs.current;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        g.keys.up = false;
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        g.keys.down = false;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        g.keys.left = false;
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        g.keys.right = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Handle Pointer / Click for Yellow Dot & Steering
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'PLAYING') return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) * (WIDTH / rect.width);
    const clickY = (e.clientY - rect.top) * (HEIGHT / rect.height);
    const g = gameRefs.current;

    // 1. Check if clicking on Yellow Dot Bonus
    if (g.yellowDot) {
      const dot = g.yellowDot;
      const dist = Math.hypot(clickX - dot.x, clickY - dot.y);
      const hitRadius = dot.radius + 24;

      if (dist <= hitRadius) {
        sound.playSuccess();
        g.dotsTapped += 1;
        g.score += 50;

        // Particle explosion effect
        for (let i = 0; i < 16; i++) {
          const angle = (i / 16) * Math.PI * 2;
          const speed = 70 + Math.random() * 80;
          g.particles.push({
            x: dot.x,
            y: dot.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: '#fbbf24',
            alpha: 1.0,
            size: 4 + Math.random() * 4,
          });
        }

        // Floating score popup
        g.floatingTexts.push({
          id: g.nextFloatingId++,
          text: '+50 ⭐',
          x: dot.x,
          y: dot.y - 15,
          alpha: 1.0,
          color: '#fbbf24',
        });

        // Destroy dot immediately
        g.yellowDot = null;
        setYellowDotsTapped(g.dotsTapped);
        setScore(g.score);
        return;
      }
    }

    // 2. Touch steering target if clicking elsewhere on canvas
    g.isPointerDown = true;
    g.pointerTargetX = (clickX / WIDTH) * 2 - 1;
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gameRefs.current;
    if (!g.isPointerDown || gameState !== 'PLAYING') return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) * (WIDTH / rect.width);
    g.pointerTargetX = (clickX / WIDTH) * 2 - 1;
  };

  const handleCanvasPointerUp = () => {
    gameRefs.current.isPointerDown = false;
  };

  // Main 60 FPS Game Loop
  const gameLoop = useCallback((currentTime: number) => {
    const g = gameRefs.current;
    if (g.lastTime === 0) g.lastTime = currentTime;

    let dt = (currentTime - g.lastTime) / 1000;
    if (dt > 0.1) dt = 0.1;
    g.lastTime = currentTime;

    const params = getDifficultyParams(g.difficulty);

    // Track position and current segment
    const currentSegmentIndex = Math.floor(g.position / SEGMENT_LENGTH) % TOTAL_SEGMENTS;
    const currentPercent = (g.position % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const currentSegment = g.roadSegments[currentSegmentIndex] || g.roadSegments[0];
    const nextSegment = g.roadSegments[(currentSegmentIndex + 1) % TOTAL_SEGMENTS] || currentSegment;

    // Smooth continuous interpolated slope at player vehicle position
    const segSlopeA = currentSegment ? currentSegment.slope : 0;
    const segSlopeB = nextSegment ? nextSegment.slope : segSlopeA;
    const currentSlope = segSlopeA + (segSlopeB - segSlopeA) * currentPercent;
    g.currentSlope = currentSlope;

    // 1. Forward Speed & Cruising with Hill Physics (Gravity pull on slopes)
    const accel = 5000;
    const decel = 6000;

    if (g.keys.up) {
      g.speed = Math.min(params.maxSpeed * 1.1, g.speed + accel * dt);
    } else if (g.keys.down) {
      g.speed = Math.max(1400, g.speed - decel * dt);
    } else {
      const targetCruise = params.maxSpeed * 0.82;
      if (g.speed < targetCruise) g.speed = Math.min(targetCruise, g.speed + accel * 0.5 * dt);
      else g.speed = Math.max(targetCruise, g.speed - decel * 0.4 * dt);
    }

    // Hill Gravity Effect: Going downhill naturally accelerates car (+), uphill slightly resists (-)
    const gravityAccel = -currentSlope * 2600;
    g.speed = Math.max(1200, Math.min(params.maxSpeed * 1.15, g.speed + gravityAccel * dt));

    // Smooth Camera Pitch Response (classic pseudo-3D hill effect)
    // Positive slope (uphill) -> camera tilts up, shifting horizon down
    // Negative slope (downhill) -> camera tilts down, shifting horizon up
    const targetPitch = currentSlope * 650;
    g.cameraPitch += (targetPitch - g.cameraPitch) * Math.min(1.0, dt * 5.0);

    // Advance player position along track
    g.position += g.speed * dt;
    while (g.position >= TRACK_LENGTH) g.position -= TRACK_LENGTH;

    // 2. Smooth, Controllable Lateral Steering Physics (Zero sudden jitter)
    const steerSpeed = 2.4;
    let steerInput = 0;

    if (g.keys.left) steerInput -= 1;
    if (g.keys.right) steerInput += 1;

    if (g.isPointerDown) {
      const diffX = g.pointerTargetX - g.playerX;
      if (Math.abs(diffX) > 0.05) steerInput = Math.sign(diffX);
    }

    // Proportional lateral acceleration & dampening
    if (steerInput !== 0) {
      g.playerVx += steerInput * steerSpeed * 6.0 * dt;
    } else {
      g.playerVx *= Math.pow(0.001, dt);
    }
    g.playerVx = Math.max(-steerSpeed, Math.min(steerSpeed, g.playerVx));

    // Centrifugal curve resistance
    const curveForce = (currentSegment.curve || 0) * (g.speed / params.maxSpeed) * 0.75;
    g.playerX += (g.playerVx - curveForce) * dt;

    // Visual chassis bank angle
    const targetAngle = (g.playerVx / steerSpeed) * 0.12;
    g.playerAngle += (targetAngle - g.playerAngle) * Math.min(1.0, dt * 10);

    // 3. Off-Road Check (Only penalize in Hard mode as requested)
    if (g.difficulty === 'hard') {
      const isOffTrack = Math.abs(g.playerX) > 1.05;
      if (isOffTrack) {
        g.offTrackTime += dt;
        g.speed = Math.max(1800, g.speed - 6000 * dt);

        if (Math.random() < 0.4) {
          const carScreenX = WIDTH / 2 + g.playerX * (WIDTH * 0.35);
          g.particles.push({
            x: carScreenX + (Math.random() - 0.5) * 35,
            y: HEIGHT - 60,
            vx: (Math.random() - 0.5) * 45,
            vy: -25 - Math.random() * 35,
            color: '#15803d',
            alpha: 0.8,
            size: 3 + Math.random() * 3,
          });
        }

        if (g.offTrackTime > 1.2 && currentTime > g.invulnerableUntil) {
          sound.playError();
          g.lives -= 1;
          g.screenShake = 12;
          g.offTrackTime = 0;
          g.invulnerableUntil = currentTime + 1600;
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
      g.playerX = Math.max(-1.0, Math.min(1.0, g.playerX));
      g.offTrackTime = 0;
    }

    // 4. Yellow Dot Spawning
    if (currentTime >= g.nextYellowDotSpawn) {
      spawnYellowDot(currentTime);
      g.nextYellowDotSpawn = currentTime + 7000 + Math.random() * 4000;
    }

    // 5. Oncoming Traffic Spawning & Movement
    if (Math.random() < dt * (1 / params.spawnInterval)) {
      spawnTraffic(currentTime);
    }

    for (let i = g.traffic.length - 1; i >= 0; i--) {
      const car = g.traffic[i];

      // Oncoming car approaches player along track
      car.z -= car.speed * dt;

      // Overtaken / Dodged successfully!
      if (!car.hasBeenOvertaken && car.z <= g.position + 50) {
        car.hasBeenOvertaken = true;
        g.dodged += 1;
        g.score += 10;
        sound.playClick();

        // Floating score popup
        g.floatingTexts.push({
          id: g.nextFloatingId++,
          text: '+10',
          x: WIDTH / 2 + car.laneX * (WIDTH * 0.35),
          y: HEIGHT - 130,
          alpha: 1.0,
          color: '#34d399',
        });

        setDodgedCount(g.dodged);
        setScore(g.score);
      }

      // Collision Detection with Player
      const distZ = Math.abs(car.z - g.position);
      if (distZ < 140 && !car.hasBeenOvertaken && currentTime > g.invulnerableUntil) {
        const laneDiff = Math.abs(g.playerX - car.laneX);

        if (laneDiff < 0.48) {
          // Collision impact!
          sound.playError();
          g.lives -= 1;
          g.screenShake = 16;
          g.invulnerableUntil = currentTime + 2200;
          g.speed = Math.max(1200, g.speed * 0.4);

          // Crash sparks
          const crashX = WIDTH / 2 + g.playerX * (WIDTH * 0.35);
          for (let p = 0; p < 20; p++) {
            const angle = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 90;
            g.particles.push({
              x: crashX,
              y: HEIGHT - 76,
              vx: Math.cos(angle) * spd,
              vy: Math.sin(angle) * spd,
              color: '#ef4444',
              alpha: 1.0,
              size: 4 + Math.random() * 4,
            });
          }

          setLives(g.lives);

          if (g.lives <= 0) {
            handleGameOver();
            return;
          }
        }
      }

      // Remove car once it has completely driven past screen
      if (car.z < g.position - 1200) {
        g.traffic.splice(i, 1);
      }
    }

    // 6. Yellow Dot Expiration
    if (g.yellowDot) {
      g.yellowDot.pulsePhase += dt * 4;
      if (currentTime > g.yellowDot.expiresAt) {
        g.yellowDot = null;
      }
    }

    // 7. Update Particles
    for (let i = g.particles.length - 1; i >= 0; i--) {
      const p = g.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha -= dt * 1.5;
      if (p.alpha <= 0) g.particles.splice(i, 1);
    }

    // 8. Update Floating Texts
    for (let i = g.floatingTexts.length - 1; i >= 0; i--) {
      const ft = g.floatingTexts[i];
      ft.y -= 35 * dt;
      ft.alpha -= dt * 1.2;
      if (ft.alpha <= 0) g.floatingTexts.splice(i, 1);
    }

    // 9. Update Screen Shake
    if (g.screenShake > 0) {
      g.screenShake = Math.max(0, g.screenShake - dt * 30);
    }

    // Update JSX HUD grade indicator periodically (every 180ms)
    if (currentTime - g.lastHudGradeUpdate > 180) {
      g.lastHudGradeUpdate = currentTime;
      const pctGrade = Math.round(currentSlope * 100);
      if (pctGrade >= 2) {
        setGradeText(`▲ SUBIDA +${pctGrade}%`);
        setGradeType('up');
      } else if (pctGrade <= -2) {
        setGradeText(`▼ BAJADA ${pctGrade}%`);
        setGradeType('down');
      } else {
        setGradeText(`▶ LLANO`);
        setGradeType('flat');
      }
    }

    // 10. Render to 3D Canvas
    renderCanvas(currentTime);

    // Schedule next frame
    reqIdRef.current = requestAnimationFrame(gameLoop);
  }, [getDifficultyParams, spawnTraffic, spawnYellowDot]);

  // Pseudo-3D Canvas Rendering Engine with Hills, Slopes and Occlusion
  const renderCanvas = (currentTime: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const g = gameRefs.current;
    if (g.roadSegments.length === 0) return;

    ctx.save();

    // Screen Shake Offset
    if (g.screenShake > 0) {
      const shakeX = (Math.random() - 0.5) * g.screenShake;
      const shakeY = (Math.random() - 0.5) * g.screenShake;
      ctx.translate(shakeX, shakeY);
    }

    // A. Sky & Mountains Horizon with Dynamic Pitch (Moves naturally on hills)
    const baseHorizonY = HEIGHT * 0.44;
    const horizonY = Math.round(baseHorizonY + g.cameraPitch);

    // Sky gradient seamlessly tracking horizonY
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, '#090d16');
    skyGrad.addColorStop(0.55, '#1e1b4b');
    skyGrad.addColorStop(0.85, '#7c2d12');
    skyGrad.addColorStop(1, '#ea580c');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, WIDTH, horizonY);

    // Current player segment for curve parallax
    const baseSegmentIndex = Math.floor(g.position / SEGMENT_LENGTH) % TOTAL_SEGMENTS;
    const percent = (g.position % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const playerSegment = g.roadSegments[baseSegmentIndex] || g.roadSegments[0];
    const nextSegment = g.roadSegments[(baseSegmentIndex + 1) % TOTAL_SEGMENTS] || playerSegment;

    // Parallax mountain peaks with smooth curvature & pitch depth offset
    const curveOffset = (playerSegment.curve || 0) * 14;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(60 + curveOffset * 0.4, horizonY - 48);
    ctx.lineTo(150 + curveOffset * 0.4, horizonY - 20);
    ctx.lineTo(260 + curveOffset * 0.4, horizonY - 68);
    ctx.lineTo(370 + curveOffset * 0.4, horizonY - 26);
    ctx.lineTo(450 + curveOffset * 0.4, horizonY - 45);
    ctx.lineTo(WIDTH, horizonY);
    ctx.closePath();
    ctx.fill();

    // Warm horizon glow line
    ctx.fillStyle = 'rgba(251, 146, 60, 0.4)';
    ctx.fillRect(0, horizonY - 3, WIDTH, 5);

    // Base green ground terrain under horizon
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, horizonY, WIDTH, HEIGHT - horizonY);

    // B. Calculate Projected Points for Visible Segments
    // Continuous camera elevation following road gradient
    const playerCameraY = CAMERA_HEIGHT + (playerSegment.y + (nextSegment.y - playerSegment.y) * percent);

    const projected: ProjectedPoint[] = [];
    let curveX = 0;
    let accumulatedCurve = 0;

    for (let n = 0; n <= DRAW_DISTANCE; n++) {
      const idxA = (baseSegmentIndex + n) % TOTAL_SEGMENTS;
      const idxB = (baseSegmentIndex + n + 1) % TOTAL_SEGMENTS;
      const segA = g.roadSegments[idxA];
      const segB = g.roadSegments[idxB];

      // Continuous C0 & C1 interpolated elevation and curvature
      const segY = segA.y + (segB.y - segA.y) * percent;
      const segCurve = segA.curve + (segB.curve - segA.curve) * percent;

      accumulatedCurve += segCurve;
      curveX += accumulatedCurve * 0.65;

      // Distance from camera (strictly positive, monotonic in Z)
      const transZ = CAMERA_Z_OFFSET + (n - percent) * SEGMENT_LENGTH;
      const scale = CAMERA_DEPTH / Math.max(80, transZ);
      const transX = curveX - (g.playerX * ROAD_WIDTH);
      const transY = segY - playerCameraY;

      // Project onto canvas: vanishing point locked to dynamic horizonY
      const screenX = Math.round(WIDTH / 2 + (scale * transX * WIDTH) / 2);
      const screenY = Math.round(horizonY - (scale * transY * HEIGHT) / 2);
      const screenW = Math.round((scale * ROAD_WIDTH * WIDTH) / 2);

      projected[n] = { screenX, screenY, screenW, scale };
    }

    // Helper: Map traffic cars by segment index for depth-sorted rendering (interleaved with road)
    const carsBySegment = new Map<number, TrafficCar3D[]>();
    for (const car of g.traffic) {
      const relZ = car.z - g.position;
      if (relZ >= 0 && relZ < (DRAW_DISTANCE - 2) * SEGMENT_LENGTH) {
        const segIdx = Math.floor(relZ / SEGMENT_LENGTH);
        if (!carsBySegment.has(segIdx)) {
          carsBySegment.set(segIdx, []);
        }
        carsBySegment.get(segIdx)!.push(car);
      }
    }

    // C. Draw Road Segments BACK-TO-FRONT (Painter's Algorithm for Hills)
    // Segments farther away are drawn first. Closer segments (and closer hill crests) naturally paint over them!
    for (let n = DRAW_DISTANCE - 1; n >= 0; n--) {
      const p1 = projected[n];
      const p2 = projected[n + 1];

      if (!p1 || !p2 || p1.scale <= 0 || p2.scale <= 0) continue;
      // Do not discard segments that climb above the static horizon! Only clip offscreen bounds
      if (p2.screenY > HEIGHT + 400 || p1.screenY < -300) continue;

      const segIndex = (baseSegmentIndex + n) % TOTAL_SEGMENTS;
      const seg = g.roadSegments[segIndex];

      // 1. Full-Width Grass Band between p1 and p2
      // Using min and max covers the exact band whether going uphill or downhill with zero gaps
      const topY = Math.min(p1.screenY, p2.screenY);
      const bottomY = Math.max(p1.screenY, p2.screenY);
      const bandH = Math.max(1, bottomY - topY + 1);

      ctx.fillStyle = seg.color.grass;
      ctx.fillRect(0, topY, WIDTH, bandH);

      // 2. Red & White Rumble Kerbs (Crisp and solid on top of grass)
      const rumbleW1 = Math.max(3, p1.screenW * 0.14);
      const rumbleW2 = Math.max(3, p2.screenW * 0.14);

      ctx.fillStyle = seg.color.rumble;
      // Left kerb
      drawPolygon(ctx, [
        { x: p1.screenX - p1.screenW - rumbleW1, y: p1.screenY },
        { x: p1.screenX - p1.screenW, y: p1.screenY },
        { x: p2.screenX - p2.screenW, y: p2.screenY },
        { x: p2.screenX - p2.screenW - rumbleW2, y: p2.screenY },
      ]);
      // Right kerb
      drawPolygon(ctx, [
        { x: p1.screenX + p1.screenW, y: p1.screenY },
        { x: p1.screenX + p1.screenW + rumbleW1, y: p1.screenY },
        { x: p2.screenX + p2.screenW + rumbleW2, y: p2.screenY },
        { x: p2.screenX + p2.screenW, y: p2.screenY },
      ]);

      // 3. Road Asphalt (Drawn ON TOP of rumble inner edges)
      ctx.fillStyle = seg.color.road;
      drawPolygon(ctx, [
        { x: p1.screenX - p1.screenW, y: p1.screenY },
        { x: p1.screenX + p1.screenW, y: p1.screenY },
        { x: p2.screenX + p2.screenW, y: p2.screenY },
        { x: p2.screenX - p2.screenW, y: p2.screenY },
      ]);

      // 4. White Lane Divider Stripes (Perfect 3-lane division at -W/3 and +W/3)
      if (seg.color.lane) {
        const stripeW1 = Math.max(1.5, p1.screenW * 0.02);
        const stripeW2 = Math.max(1.5, p2.screenW * 0.02);

        ctx.fillStyle = seg.color.lane;

        // Divider 1: separates left lane and center lane
        const d1A = p1.screenX - p1.screenW / 3;
        const d1B = p2.screenX - p2.screenW / 3;
        drawPolygon(ctx, [
          { x: d1A - stripeW1, y: p1.screenY },
          { x: d1A + stripeW1, y: p1.screenY },
          { x: d1B + stripeW2, y: p2.screenY },
          { x: d1B - stripeW2, y: p2.screenY },
        ]);

        // Divider 2: separates center lane and right lane
        const d2A = p1.screenX + p1.screenW / 3;
        const d2B = p2.screenX + p2.screenW / 3;
        drawPolygon(ctx, [
          { x: d2A - stripeW1, y: p1.screenY },
          { x: d2A + stripeW1, y: p1.screenY },
          { x: d2B + stripeW2, y: p2.screenY },
          { x: d2B - stripeW2, y: p2.screenY },
        ]);
      }

      // 5. Interleaved Traffic Cars Rendering:
      // Cars located at segment n are drawn right here!
      // Any closer hill crest (e.g. segment n-5) will naturally draw on top of this car,
      // creating realistic hill-crest occlusion!
      const carsOnThisSeg = carsBySegment.get(n);
      if (carsOnThisSeg && carsOnThisSeg.length > 0) {
        for (const car of carsOnThisSeg) {
          const relZ = car.z - g.position;
          const progress = relZ / SEGMENT_LENGTH;
          const frac = Math.max(0, Math.min(1, progress - n));

          const roadCenterX = p1.screenX + (p2.screenX - p1.screenX) * frac;
          const roadCenterY = p1.screenY + (p2.screenY - p1.screenY) * frac;
          const roadW = p1.screenW + (p2.screenW - p1.screenW) * frac;

          const carScreenX = roadCenterX + car.laneX * (roadW * 0.65);
          const carScreenY = roadCenterY;

          // Proportional optical perspective:
          // Minimum 14px at far horizon, expanding naturally to 96-105px at player bumper
          const carW = Math.round(Math.max(14, Math.min(106, roadW * 0.44)));
          const carH = Math.round(carW * 0.58);

          // Atmospheric emergence fade at distant horizon
          if (relZ > 12000) {
            ctx.globalAlpha = Math.max(0.2, Math.min(1.0, (18000 - relZ) / 6000));
          } else {
            ctx.globalAlpha = 1.0;
          }

          drawOncomingCar3D(ctx, carScreenX, carScreenY, carW, carH, car.color);
          ctx.globalAlpha = 1.0;
        }
      }
    }

    // D. Draw Any Passing Traffic Cars (relZ <= 0, passing by player car)
    const passingCars = g.traffic.filter(car => car.z <= g.position && car.z > g.position - 400);
    for (const car of passingCars) {
      const relZ = car.z - g.position;
      const passRatio = (-relZ) / 350;
      const baseW = projected[0] ? projected[0].screenW : 280;
      const carScreenY = (HEIGHT - 76) + passRatio * 160;
      const carScreenX = (WIDTH / 2) + car.laneX * (baseW * 0.65);
      const carW = Math.round(PLAYER_CAR_WIDTH * (1 + passRatio * 0.1));
      const carH = Math.round(carW * 0.58);
      drawOncomingCar3D(ctx, carScreenX, carScreenY, carW, carH, car.color);
    }

    // E. Draw Player Car with Suspension Dynamics & Lateral Motion
    const isInvulnerable = currentTime < g.invulnerableUntil;
    const shouldBlink = isInvulnerable && Math.floor(currentTime / 120) % 2 === 0;

    // Suspension reacts to hill slopes (rear squats on climb, dips on plunge) and road bobbing
    const suspensionPitch = -g.cameraPitch * 0.08;
    const suspensionBob = Math.sin(g.position * 0.04) * 1.5 * (g.speed / Math.max(1, g.maxSpeed));
    const playerScreenX = WIDTH / 2 + g.playerX * (WIDTH * 0.35);
    const playerScreenY = HEIGHT - 76 + suspensionPitch + suspensionBob;

    if (!shouldBlink) {
      drawPlayerCar3D(ctx, playerScreenX, playerScreenY, g.playerAngle);
    }

    if (isInvulnerable) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(playerScreenX, playerScreenY, 52, 0, Math.PI * 2);
      ctx.stroke();
    }

    // F. Draw Yellow Dot Bonus with Countdown Ring
    if (g.yellowDot) {
      const dot = g.yellowDot;
      const pulse = Math.sin(dot.pulsePhase) * 4;

      ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.radius + 14 + pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.radius + 6 + pulse * 0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Countdown Timer Ring
      const timeLeftRatio = Math.max(0, (dot.expiresAt - currentTime) / dot.maxDuration);
      ctx.strokeStyle = timeLeftRatio > 0.35 ? '#fbbf24' : '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.radius + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * timeLeftRatio);
      ctx.stroke();
    }

    // G. Particle Effects
    for (const p of g.particles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    // H. Floating Text Popups
    for (const ft of g.floatingTexts) {
      ctx.fillStyle = ft.color;
      ctx.globalAlpha = ft.alpha;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 4;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1.0;



    ctx.restore();
  };

  // Helper: Draw 2D Trapezoid / Polygon
  const drawPolygon = (
    ctx: CanvasRenderingContext2D,
    points: { x: number; y: number }[]
  ) => {
    if (points.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.closePath();
    ctx.fill();
  };

  // Helper: Draw Bold Arcade Oncoming Car (Front View with Twin Glowing Headlights)
  const drawOncomingCar3D = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    color: string
  ) => {
    ctx.save();
    ctx.translate(x, y);

    // 1. Soft Underbody Ground Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.42, w * 0.58, Math.max(3, h * 0.22), 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. High-contrast Black Rim Silhouette Outline
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.roundRect(-w * 0.52, -h * 0.52, w * 1.04, h * 1.04, Math.max(3, w * 0.12));
    ctx.fill();

    // 3. Dark Wide Front Tires
    ctx.fillStyle = '#090d16';
    const tireW = Math.max(3, w * 0.2);
    const tireH = Math.max(5, h * 0.55);
    ctx.fillRect(-w * 0.56, -h * 0.15, tireW, tireH);
    ctx.fillRect(w * 0.56 - tireW, -h * 0.15, tireW, tireH);

    // 4. Vibrant Colored Chassis Body
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-w * 0.48, -h * 0.48, w * 0.96, h * 0.96, Math.max(3, w * 0.1));
    ctx.fill();

    // 5. Dark Tinted Windshield & Driver Silhouette
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-w * 0.36, -h * 0.44, w * 0.72, h * 0.42, Math.max(2, w * 0.08));
    ctx.fill();

    // Subtle blue windshield glass reflection
    ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, -h * 0.4);
    ctx.lineTo(-w * 0.05, -h * 0.4);
    ctx.lineTo(-w * 0.18, -h * 0.1);
    ctx.lineTo(-w * 0.32, -h * 0.1);
    ctx.closePath();
    ctx.fill();

    // 6. Black Front Radiator Grille
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-w * 0.28, h * 0.05, w * 0.56, Math.max(2, h * 0.26));

    // 7. Twin High-Intensity Glowing Front Headlights (Crucial for distance visibility!)
    const lightW = Math.max(3, w * 0.2);
    const lightH = Math.max(2.5, h * 0.24);

    // Headlight Halo Flare
    ctx.fillStyle = 'rgba(254, 240, 138, 0.4)';
    ctx.beginPath();
    ctx.arc(-w * 0.34 + lightW / 2, h * 0.12, lightW * 1.4, 0, Math.PI * 2);
    ctx.arc(w * 0.34 - lightW / 2, h * 0.12, lightW * 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Intense Yellow-White Lamp
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-w * 0.44, h * 0.02, lightW, lightH);
    ctx.fillRect(w * 0.44 - lightW, h * 0.02, lightW, lightH);

    // Pure White Bulb Core
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-w * 0.41, h * 0.06, Math.max(1.5, lightW * 0.55), Math.max(1.5, lightH * 0.6));
    ctx.fillRect(w * 0.41 - Math.max(1.5, lightW * 0.55), h * 0.06, Math.max(1.5, lightW * 0.55), Math.max(1.5, lightH * 0.6));

    ctx.restore();
  };

  // Helper: Draw 3D Player Formula Racing Car (Rear View with Rear Wing & Glowing Lights)
  const drawPlayerCar3D = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number
  ) => {
    const w = PLAYER_CAR_WIDTH;
    const h = PLAYER_CAR_HEIGHT;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 8, w * 0.55, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rear wide tires
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-w * 0.52, -h * 0.35, 18, 30);
    ctx.fillRect(w * 0.52 - 18, -h * 0.35, 18, 30);

    // Silver wheel rims
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-w * 0.5, -h * 0.2, 5, 16);
    ctx.fillRect(w * 0.5 - 5, -h * 0.2, 5, 16);

    // Main Red Chassis Body
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(-w * 0.42, -h * 0.75, w * 0.84, h * 0.7, 8);
    ctx.fill();

    // Aerodynamic Rear Wing (Alerón trasero elevado)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-w * 0.46, -h * 0.88, w * 0.92, 8);
    ctx.fillRect(-w * 0.28, -h * 0.82, 6, 8);
    ctx.fillRect(w * 0.28 - 6, -h * 0.82, 6, 8);

    // Cockpit & Helmet
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.roundRect(-w * 0.22, -h * 0.7, w * 0.44, h * 0.34, 4);
    ctx.fill();

    // Driver helmet
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, -h * 0.55, 7, 0, Math.PI * 2);
    ctx.fill();

    // Glowing Neon Tail Lights
    ctx.fillStyle = '#f87171';
    ctx.fillRect(-w * 0.38, -h * 0.32, 22, 8);
    ctx.fillRect(w * 0.38 - 22, -h * 0.32, 22, 8);

    // Twin Chrome Exhaust Pipes with Backfire Sparks
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-8, -h * 0.12, 6, 6);
    ctx.fillRect(2, -h * 0.12, 6, 6);

    // Speed fire glow
    ctx.fillStyle = 'rgba(251, 146, 60, 0.6)';
    ctx.beginPath();
    ctx.arc(-5, -h * 0.08, 3, 0, Math.PI * 2);
    ctx.arc(5, -h * 0.08, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  // Start / Restart Game Session
  const startGame = (chosenDiff: DifficultyLevel) => {
    sound.playClick();
    const params = getDifficultyParams(chosenDiff);
    const g = gameRefs.current;

    g.position = 0;
    g.speed = params.maxSpeed * 0.65;
    g.playerX = 0;
    g.playerVx = 0;
    g.playerAngle = 0;
    g.cameraPitch = 0;
    g.currentSlope = 0;
    g.invulnerableUntil = performance.now() + 1000;
    g.offTrackTime = 0;
    g.traffic = [];
    g.yellowDot = null;
    g.particles = [];
    g.floatingTexts = [];
    g.nextTrafficId = 1;
    g.nextFloatingId = 1;
    g.nextYellowDotSpawn = performance.now() + 3500;
    g.lastTime = 0;
    g.score = 0;
    g.dodged = 0;
    g.dotsTapped = 0;
    g.lives = params.lives;
    g.maxLives = params.lives;
    g.difficulty = chosenDiff;
    g.isPointerDown = false;
    g.screenShake = 0;
    g.lastHudGradeUpdate = 0;

    // Spawn 2 initial oncoming cars: one in mid-distance and one far at the horizon
    g.traffic.push({
      id: g.nextTrafficId++,
      z: 7500, // Mid-distance, already visible
      laneX: -0.65,
      speed: params.closingSpeed,
      color: '#2563eb',
      hasBeenOvertaken: false,
    });

    g.traffic.push({
      id: g.nextTrafficId++,
      z: 15500, // Horizon distance
      laneX: 0.65,
      speed: params.closingSpeed,
      color: '#f97316',
      hasBeenOvertaken: false,
    });

    setScore(0);
    setDodgedCount(0);
    setYellowDotsTapped(0);
    setLives(params.lives);
    setGradeText('▶ LLANO');
    setGradeType('flat');
    setGameState('PLAYING');
  };

  // Animation Frame Hook
  useEffect(() => {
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

    let earnedStars = 1;
    if (g.score >= 180 || (g.dodged >= 15 && g.dotsTapped >= 2)) earnedStars = 3;
    else if (g.score >= 90 || g.dodged >= 8) earnedStars = 2;

    setStars(earnedStars);
    setGameState('GAMEOVER');

    storage.recordGameCompletion('neurorzer-car-3', g.score, earnedStars);

    if (onGameCompleted) {
      onGameCompleted(g.score, earnedStars);
    }
  };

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
              <span className="truncate">NeuroRazer III</span>
            </h1>
            <span className="text-[11px] sm:text-xs font-bold text-amber-400 flex items-center gap-1.5">
              <Mountain className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">Arcade 3D · Subidas, Bajadas & Curvas</span>
            </span>
          </div>
        </div>

        <div className="w-full sm:w-auto flex flex-wrap items-center justify-center sm:justify-end gap-2 sm:gap-3 sm:ml-auto">
          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <>
              {/* Vidas */}
              <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/70 border border-slate-700/60" title="Vidas restantes">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`w-4 h-4 transition-all ${
                      i < lives
                        ? 'text-rose-500 fill-rose-500 scale-100'
                        : 'text-slate-700 fill-slate-800/40 scale-90'
                    }`}
                  />
                ))}
              </div>

              {/* Inclinación / Pendiente */}
              <div
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-black transition-colors ${
                  gradeType === 'up'
                    ? 'bg-amber-950/80 border-amber-500/80 text-amber-300'
                    : gradeType === 'down'
                    ? 'bg-sky-950/80 border-sky-500/80 text-sky-300'
                    : 'bg-slate-900 border-slate-700/80 text-slate-400'
                }`}
              >
                <Mountain className="w-3.5 h-3.5" />
                <span>{gradeText}</span>
              </div>

              {/* Esquivados */}
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/70 border border-slate-700/60">
                <span className="text-[10px] text-slate-400 font-bold uppercase">Esquivados</span>
                <span className="text-sm font-black text-emerald-400 leading-none">{dodgedCount}</span>
              </div>

              {/* Puntos */}
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/70 border border-slate-700/60">
                <span className="text-[10px] text-slate-400 font-bold uppercase">Puntos ⭐</span>
                <span className="text-sm font-black text-amber-400 leading-none">{yellowDotsTapped}</span>
              </div>

              {/* Total */}
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/70 border border-slate-700/60">
                <span className="text-[10px] text-slate-400 font-bold uppercase">Total</span>
                <span className="text-sm font-black text-white leading-none">{score}</span>
              </div>

              {/* Pausa */}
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
            </>
          )}
        </div>
      </div>

      {/* VIEW: SETUP (Pantalla de Inicio limpia sin repetir imagen) */}
      {gameState === 'SETUP' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 shadow-lg mb-2 border border-amber-400/30">
              <Mountain className="w-8 h-8" />
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white">
              ¡Bienvenido a NeuroRazer III!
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
                <div className="text-xs font-normal text-slate-400 mt-0.5">Ritmo pausado · Ideal</div>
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
                <div className="text-xs font-normal text-slate-400 mt-0.5">Ritmo estándar 3D</div>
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
                <div className="text-xs font-normal text-slate-400 mt-0.5">Máxima velocidad</div>
              </button>
            </div>
          </div>

          {/* Quick instructions badges */}
          <div className="grid grid-cols-2 gap-3 max-w-3xl mx-auto text-left text-xs bg-slate-900/80 p-4 rounded-2xl border border-slate-700/80">
            <div className="flex items-start gap-2">
              <span className="text-base">🌄</span>
              <span className="text-slate-300">
                <strong>Subidas y Bajadas:</strong> Coronaciones de crestas con oscilación de cámara y gravedad en descensos.
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-base">⭐</span>
              <span className="text-slate-300">
                <strong>Puntos amarillos:</strong> Pulsa sobre ellos en pantalla antes de que acabe el tiempo.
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
              <span>EMPEZAR A CONDUCIR EN 3D</span>
            </button>
          </div>
        </div>
      )}

      {/* VIEW: PLAYING & PAUSED (Lienzo interactivo en Falso 3D) */}
      {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
        <div className="w-full flex flex-col items-center space-y-3">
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
                className="w-14 h-12 rounded-xl bg-slate-800 active:bg-amber-400 active:text-slate-950 border border-slate-700 text-xl font-bold flex items-center justify-center transition select-none cursor-pointer shadow"
              >
                ⬅️
              </button>

              <div className="flex flex-col gap-1.5">
                <button
                  onPointerDown={() => setVirtualKey('up', true)}
                  onPointerUp={() => setVirtualKey('up', false)}
                  onPointerCancel={() => setVirtualKey('up', false)}
                  aria-label="Acelerar"
                  className="w-14 h-6 rounded-lg bg-slate-800 active:bg-emerald-400 active:text-slate-950 border border-slate-700 text-xs font-bold flex items-center justify-center transition select-none cursor-pointer shadow"
                >
                  ▲
                </button>
                <button
                  onPointerDown={() => setVirtualKey('down', true)}
                  onPointerUp={() => setVirtualKey('down', false)}
                  onPointerCancel={() => setVirtualKey('down', false)}
                  aria-label="Frenar"
                  className="w-14 h-6 rounded-lg bg-slate-800 active:bg-rose-400 active:text-slate-950 border border-slate-700 text-xs font-bold flex items-center justify-center transition select-none cursor-pointer shadow"
                >
                  ▼
                </button>
              </div>

              <button
                onPointerDown={() => setVirtualKey('right', true)}
                onPointerUp={() => setVirtualKey('right', false)}
                onPointerCancel={() => setVirtualKey('right', false)}
                aria-label="Derecha"
                className="w-14 h-12 rounded-xl bg-slate-800 active:bg-amber-400 active:text-slate-950 border border-slate-700 text-xl font-bold flex items-center justify-center transition select-none cursor-pointer shadow"
              >
                ➡️
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW: GAMEOVER */}
      {gameState === 'GAMEOVER' && (
        <div className="w-full bg-slate-850 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl text-center animate-in zoom-in-95">
          <div className="space-y-2">
            <Trophy className="w-16 h-16 mx-auto text-amber-400 drop-shadow-md animate-bounce" />
            <h3 className="text-2xl sm:text-3xl font-black text-white">¡Carrera Finalizada!</h3>
            <p className="text-sm text-slate-300">
              Has recorrido el circuito 3D superando colinas, bajadas y curvas.
            </p>
          </div>

          {/* Stars */}
          <div className="flex justify-center gap-2">
            {[1, 2, 3].map((starIdx) => (
              <span
                key={starIdx}
                className={`text-4xl transition-all duration-300 ${
                  starIdx <= stars ? 'opacity-100 scale-110 drop-shadow-md' : 'opacity-20 grayscale'
                }`}
              >
                ⭐
              </span>
            ))}
          </div>

          {/* Stats Summary Cards */}
          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
            <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800 text-center">
              <div className="text-xs text-slate-400 font-bold uppercase">Puntuación</div>
              <div className="text-2xl font-black text-amber-400">{score}</div>
            </div>
            <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800 text-center">
              <div className="text-xs text-slate-400 font-bold uppercase">Esquivados</div>
              <div className="text-2xl font-black text-emerald-400">{dodgedCount}</div>
            </div>
            <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800 text-center">
              <div className="text-xs text-slate-400 font-bold uppercase">Puntos ⭐</div>
              <div className="text-2xl font-black text-white">{yellowDotsTapped}</div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto pt-2">
            <button
              onClick={() => startGame(difficulty)}
              className="flex-1 py-3.5 bg-gradient-to-r from-amber-500 to-amber-400 hover:brightness-110 active:scale-98 text-slate-950 font-black rounded-xl shadow-lg transition cursor-pointer flex items-center justify-center gap-2 text-base"
            >
              <RotateCcw className="w-5 h-5" />
              <span>Jugar de Nuevo</span>
            </button>
            <button
              onClick={onBackToMenu}
              className="px-6 py-3.5 bg-slate-800 hover:bg-slate-750 text-slate-300 font-bold rounded-xl border border-slate-700 transition cursor-pointer text-sm"
            >
              Biblioteca
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
