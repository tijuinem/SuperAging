import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  RotateCcw,
  Trophy,
  ArrowLeft,
  Sparkles,
  HelpCircle,
  Volume2,
  Plane,
  Radio,
  CheckCircle2,
  XCircle,
  Bomb,
  ShieldCheck,
  AlertTriangle,
  Award,
} from 'lucide-react';
import { BaseGameProps } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

// ---------------------------------------------------------------------------
// International ICAO Phonetic Alphabet
// ---------------------------------------------------------------------------
const ICAO_CODES = [
  'Alfa',
  'Bravo',
  'Charlie',
  'Delta',
  'Echo',
  'Foxtrot',
  'Golf',
  'Hotel',
  'India',
  'Juliett',
  'Kilo',
  'Lima',
  'Mike',
  'November',
  'Oscar',
  'Papa',
  'Quebec',
  'Romeo',
  'Sierra',
  'Tango',
  'Uniform',
  'Victor',
  'Whiskey',
  'X-ray',
  'Yankee',
  'Zulu',
];

interface Building {
  x: number;
  width: number;
  floors: number;
  maxFloors: number;
  color: string;
  windowPattern: boolean[];
}

interface ActiveBomb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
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

interface Searchlight {
  baseX: number;
  angle: number;
  speed: number;
  width: number;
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

export const BombarderoGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  // Game Setup & Level
  // Mode 1 (Fácil): 2 radio codes, slow plane speed, moderate building heights
  // Mode 2 (Medio): 4 radio codes, medium speed
  // Mode 3 (Difícil): 6 radio codes, higher speed, taller skyline
  const [level, setLevel] = useState<1 | 2 | 3>(1);
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'landing' | 'question' | 'paused' | 'gameover' | 'victory'>('setup');
  const [showHelp, setShowHelp] = useState<boolean>(false);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'playing',
    keepAwake: gameState === 'playing',
    onHidden: () => setGameState('paused'),
  });

  // Stats & Scoring
  const [score, setScore] = useState<number>(0);
  const [floorsDestroyed, setFloorsDestroyed] = useState<number>(0);
  const [bombsDroppedCount, setBombsDroppedCount] = useState<number>(0);
  const [earnedStars, setEarnedStars] = useState<number>(0);

  // Multitasking Radio Codes
  const targetCodesCount = level === 1 ? 2 : level === 2 ? 4 : 6;
  const [spokenCodes, setSpokenCodes] = useState<string[]>([]);
  const [currentRadioBroadcast, setCurrentRadioBroadcast] = useState<string | null>(null);
  const radioTimeoutRef = useRef<number | null>(null);

  // Active bomb reactive state for instant UI responsiveness
  const [hasActiveBomb, setHasActiveBomb] = useState<boolean>(false);

  // Question options for the end of the round
  const [questionOptions, setQuestionOptions] = useState<string[][]>([]);
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(null);
  const [isAnswerCorrect, setIsAnswerCorrect] = useState<boolean | null>(null);

  // Virtual Canvas dimensions
  const V_WIDTH = 720;
  const V_HEIGHT = 480;
  const GROUND_Y = 440;
  const FLOOR_HEIGHT = 20;

  // Canvas Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const screenShakeRef = useRef<{ time: number; intensity: number }>({ time: 0, intensity: 0 });

  // Game Engine State Refs
  const planeRef = useRef<{
    x: number;
    y: number;
    speed: number;
    width: number;
    height: number;
    pass: number;
    hasDroppedBombThisPass: boolean;
    landingProgress: number; // 0 to 1 when landing
  }>({
    x: -50,
    y: 60,
    speed: 130,
    width: 52,
    height: 22,
    pass: 1,
    hasDroppedBombThisPass: false,
    landingProgress: 0,
  });

  const bombRef = useRef<ActiveBomb | null>(null);
  const buildingsRef = useRef<Building[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const searchlightsRef = useRef<Searchlight[]>([]);
  const scheduledBroadcastsRef = useRef<{ pass: number; code: string; triggered: boolean }[]>([]);

  // Sound: Radio transmission beep
  const playRadioChirp = () => {
    sound.playTone(880, 'sine', 0.08, 0);
    sound.playTone(1320, 'sine', 0.12, 0.08);
  };

  // Sound: Explosion with variable acoustic depth depending on destroyed floors
  const playExplosionSound = (damage = 1) => {
    if (damage >= 3) {
      sound.playTone(85, 'sawtooth', 0.35, 0);
      sound.playTone(65, 'square', 0.45, 0.05);
      sound.playTone(110, 'triangle', 0.25, 0.12);
    } else if (damage === 2) {
      sound.playTone(100, 'sawtooth', 0.28, 0);
      sound.playTone(75, 'square', 0.35, 0.04);
    } else {
      sound.playTone(120, 'sawtooth', 0.22, 0);
      sound.playTone(85, 'square', 0.3, 0.04);
    }
  };

  // Instruction voice helper
  const speakInstructions = useCallback(() => {
    let msg = '';
    if (level === 1) {
      msg =
        'Nivel 1: El avión vuela sobre la ciudad perdiendo altura en cada pasada. Pulsa Soltar Bomba para despejar los edificios. Presta mucha atención: el piloto dirá 2 códigos internacionales por radio, y al aterrizar te preguntaremos cuáles fueron.';
    } else if (level === 2) {
      msg =
        'Nivel 2 Medio: Edificios más altos y 4 códigos de radio que el piloto emitirá en distintas pasadas al azar.';
    } else {
      msg =
        'Nivel 3 Difícil: Desafío de memoria y precisión. El piloto comunicará 6 códigos que deberás recordar tras aterrizar.';
    }
    speech.speak(msg);
  }, [level]);

  // Create city buildings
  const createCity = useCallback((currentLevel: 1 | 2 | 3): Building[] => {
    const buildings: Building[] = [];
    const count = 10;
    const padding = 35;
    const gap = 8;
    const totalAvailWidth = V_WIDTH - padding * 2 - gap * (count - 1);
    const bWidth = Math.floor(totalAvailWidth / count);

    const colors = [
      '#334155', // Slate
      '#1e293b', // Deep slate
      '#475569', // Slate light
      '#374151', // Gray
      '#1f2937', // Gray dark
    ];

    for (let i = 0; i < count; i++) {
      const bx = padding + i * (bWidth + gap);
      // Mode 1: 3 to 6 floors
      // Mode 2: 4 to 8 floors
      // Mode 3: 5 to 11 floors
      const minF = currentLevel === 1 ? 3 : currentLevel === 2 ? 4 : 5;
      const maxF = currentLevel === 1 ? 6 : currentLevel === 2 ? 8 : 11;
      const floors = minF + Math.floor(Math.random() * (maxF - minF + 1));

      // Generate random window pattern for realism
      const windowPattern: boolean[] = [];
      for (let f = 0; f < 12; f++) {
        windowPattern.push(Math.random() > 0.3);
      }

      buildings.push({
        x: bx,
        width: bWidth,
        floors,
        maxFloors: floors,
        color: colors[i % colors.length],
        windowPattern,
      });
    }

    return buildings;
  }, []);

  // Initialize Searchlights in background
  const initSearchlights = () => {
    searchlightsRef.current = [
      { baseX: 140, angle: -0.4, speed: 0.35, width: 60 },
      { baseX: 360, angle: 0.2, speed: -0.45, width: 75 },
      { baseX: 580, angle: -0.2, speed: 0.4, width: 65 },
    ];
  };

  // Setup Radio Code Schedule for the flight
  const setupRadioSchedule = useCallback((neededCodesCount: number) => {
    // Pick unique random codes
    const shuffled = [...ICAO_CODES].sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, neededCodesCount);
    setSpokenCodes(selected);

    // Schedule them on random non-consecutive passes (e.g. step by 2 or 3)
    // To ensure they are spaced out and never consecutive:
    const startOffset = Math.random() > 0.5 ? 1 : 2;
    const chosenPasses: number[] = [];
    for (let i = 0; i < neededCodesCount; i++) {
      // Step by 2 passes so they never happen back to back
      chosenPasses.push(startOffset + i * 2);
    }

    scheduledBroadcastsRef.current = selected.map((code, idx) => ({
      pass: chosenPasses[idx] || (idx + 1) * 2,
      code,
      triggered: false,
    }));
  }, []);

  // Add Explosion Particles
  const addExplosionParticles = (x: number, y: number, color = '#fbbf24', count = 16) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 30 + Math.random() * 110;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 20,
        color: Math.random() > 0.4 ? color : '#f97316',
        size: 3 + Math.random() * 4,
        alpha: 1,
        life: 0.5 + Math.random() * 0.4,
      });
    }
  };

  // Add Floating text feedback
  const addFloatingText = (x: number, y: number, text: string, color: string) => {
    floatingTextsRef.current.push({
      id: Date.now() + Math.random(),
      x,
      y,
      text,
      color,
      alpha: 1,
      vy: -40,
    });
  };

  // Start / Reset Game
  const handleStartGame = () => {
    sound.playClick();
    if (radioTimeoutRef.current) clearTimeout(radioTimeoutRef.current);
    setCurrentRadioBroadcast(null);
    setSelectedOptionIndex(null);
    setIsAnswerCorrect(null);
    setHasActiveBomb(false);
    screenShakeRef.current = { time: 0, intensity: 0 };

    const bldgs = createCity(level);
    buildingsRef.current = bldgs;
    particlesRef.current = [];
    floatingTextsRef.current = [];
    initSearchlights();

    // Plane flight calibration
    // Level 1: 135 px/s (comfortable)
    // Level 2: 175 px/s
    // Level 3: 215 px/s
    const speed = level === 1 ? 135 : level === 2 ? 175 : 215;

    planeRef.current = {
      x: -60,
      y: 60,
      speed,
      width: 52,
      height: 22,
      pass: 1,
      hasDroppedBombThisPass: false,
      landingProgress: 0,
    };

    bombRef.current = null;
    setScore(0);
    setFloorsDestroyed(0);
    setBombsDroppedCount(0);
    setEarnedStars(0);

    setupRadioSchedule(targetCodesCount);
    setGameState('playing');
    lastTimeRef.current = performance.now();
    speakInstructions();

    // If pass 1 has a radio transmission, broadcast it
    setTimeout(() => {
      const initialBroadcast = scheduledBroadcastsRef.current.find(
        b => b.pass === 1 && !b.triggered
      );
      if (initialBroadcast) {
        initialBroadcast.triggered = true;
        playRadioChirp();
        setCurrentRadioBroadcast(initialBroadcast.code);
        speech.speak(initialBroadcast.code);
        radioTimeoutRef.current = window.setTimeout(() => {
          setCurrentRadioBroadcast(null);
        }, 3500);
      }
    }, 1200);
  };

  // Drop Bomb Action: 1 bomb in flight at a time; can drop another as soon as it hits a building or the ground
  const handleDropBomb = useCallback(() => {
    if (gameState !== 'playing') return;
    const plane = planeRef.current;

    // Only 1 bomb can be actively falling through the air at any given moment.
    // However, the instant that bomb touches down on the ground or hits any building,
    // you can immediately drop another bomb, even during the very same pass!
    if (bombRef.current !== null) {
      sound.playTone(200, 'sawtooth', 0.08);
      return;
    }

    // Drop bomb from plane bottom
    sound.playTone(550, 'sine', 0.1, 0);
    setBombsDroppedCount(prev => prev + 1);
    setHasActiveBomb(true);

    bombRef.current = {
      x: plane.x + plane.width / 2,
      y: plane.y + plane.height,
      vx: plane.speed * 0.35,
      vy: 60,
      active: true,
    };
  }, [gameState]);

  // Keyboard navigation: Spacebar, Enter, ArrowDown
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ' || e.code === 'Enter' || e.key === 'ArrowDown') {
        e.preventDefault();
        handleDropBomb();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleDropBomb]);

  // Main Animation & Physics Loop
  useEffect(() => {
    if (gameState !== 'playing' && gameState !== 'landing') {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let localScore = score;
    let localFloors = floorsDestroyed;

    const gameLoop = (timestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.08);
      lastTimeRef.current = timestamp;

      const plane = planeRef.current;
      const bomb = bombRef.current;
      const buildings = buildingsRef.current;

      // -------------------------------------------------------------
      // 1. UPDATE SEARCHLIGHTS IN BACKGROUND
      // -------------------------------------------------------------
      for (const sl of searchlightsRef.current) {
        sl.angle += sl.speed * dt;
        if (sl.angle > 0.55 || sl.angle < -0.55) {
          sl.speed = -sl.speed;
        }
      }

      // -------------------------------------------------------------
      // 2. CHECK SAFE LANDING CONDITION (All buildings destroyed)
      // -------------------------------------------------------------
      const allBuildingsCleared = buildings.every(b => b.floors <= 0);

      if (allBuildingsCleared && gameState === 'playing') {
        // Ensure all scheduled radio codes have been emitted so player has the full list to answer
        const pendingBroadcasts = scheduledBroadcastsRef.current.filter(b => !b.triggered);
        if (pendingBroadcasts.length > 0) {
          for (const pb of pendingBroadcasts) {
            pb.triggered = true;
          }
          const remainingCodesStr = pendingBroadcasts.map(b => b.code).join(', ');
          setCurrentRadioBroadcast(pendingBroadcasts[pendingBroadcasts.length - 1].code);
          speech.speak(`Reporte final de aproximación: ${remainingCodesStr}`);
        }
        // Trigger smooth landing phase!
        setGameState('landing');
      }

      // -------------------------------------------------------------
      // 3. UPDATE AIRPLANE
      // -------------------------------------------------------------
      if (gameState === 'playing') {
        plane.x += plane.speed * dt;

        // Check if plane completed pass (flew off right side)
        if (plane.x > V_WIDTH + 30) {
          plane.x = -plane.width - 20;
          plane.y += FLOOR_HEIGHT; // Descend 1 floor step per pass!
          plane.pass += 1;
          plane.hasDroppedBombThisPass = false;

          // Check if any scheduled radio broadcast triggers on this pass
          const broadcastToTrigger = scheduledBroadcastsRef.current.find(
            b => b.pass === plane.pass && !b.triggered
          );

          if (broadcastToTrigger) {
            broadcastToTrigger.triggered = true;
            playRadioChirp();
            setCurrentRadioBroadcast(broadcastToTrigger.code);
            speech.speak(broadcastToTrigger.code);

            if (radioTimeoutRef.current) clearTimeout(radioTimeoutRef.current);
            radioTimeoutRef.current = window.setTimeout(() => {
              setCurrentRadioBroadcast(null);
            }, 3500);
          }
        }

        // Airplane Collision with Buildings
        const planeNoseX = plane.x + plane.width;
        const planeBottomY = plane.y + plane.height;

        for (const b of buildings) {
          if (b.floors > 0) {
            const bTopY = GROUND_Y - b.floors * FLOOR_HEIGHT;
            const bLeft = b.x;
            const bRight = b.x + b.width;

            // Check bounding box intersection
            if (planeNoseX >= bLeft && plane.x <= bRight && planeBottomY >= bTopY) {
              // CRASH!
              playExplosionSound(3);
              addExplosionParticles(plane.x + plane.width / 2, plane.y + plane.height / 2, '#ef4444', 35);
              screenShakeRef.current = { time: 0.35, intensity: 8 };
              setGameState('gameover');
              return;
            }
          }
        }
      } else if (gameState === 'landing') {
        // Smooth Landing Sequence: plane descends smoothly to ground level and glides to a stop
        plane.x += (plane.speed * 0.7) * dt;
        const targetLandingY = GROUND_Y - plane.height + 2;

        if (plane.y < targetLandingY) {
          plane.y += 45 * dt;
        } else {
          plane.y = targetLandingY;
        }

        // Once plane reaches middle of runway
        if (plane.x >= V_WIDTH * 0.45 && plane.y >= targetLandingY - 4) {
          // Finished Landing! Proceed to Multitasking Question Checkpoint!
          sound.playSuccess();
          prepareQuestionCheckpoint(spokenCodes);
          setGameState('question');
          return;
        }
      }

      // -------------------------------------------------------------
      // 4. UPDATE ACTIVE BOMB & RANDOM DESTRUCTION
      // -------------------------------------------------------------
      if (bomb && bomb.active) {
        bomb.x += bomb.vx * dt;
        bomb.vy += 190 * dt; // Gravity acceleration
        bomb.y += bomb.vy * dt;

        // Check collision with buildings
        let hitBuilding = false;
        for (const b of buildings) {
          if (b.floors > 0) {
            const bTopY = GROUND_Y - b.floors * FLOOR_HEIGHT;
            if (bomb.x >= b.x && bomb.x <= b.x + b.width && bomb.y >= bTopY) {
              hitBuilding = true;

              // CANTIDAD DE DESTRUCCIÓN ALEATORIA:
              // Desde el daño justo (1 planta) hasta derribar varias plantas de golpe
              const roll = Math.random();
              let damageRoll = 1;

              if (b.floors >= 4) {
                // Edificios altos: 1 a 4 plantas de daño
                if (roll < 0.40) {
                  damageRoll = 1; // 40%: Daño justo (1 planta)
                } else if (roll < 0.72) {
                  damageRoll = 2; // 32%: 2 plantas
                } else if (roll < 0.90) {
                  damageRoll = 3; // 18%: 3 plantas
                } else {
                  damageRoll = 4; // 10%: ¡Derrumbe masivo de 4 plantas!
                }
              } else if (b.floors === 3) {
                if (roll < 0.45) {
                  damageRoll = 1; // 45%: Daño justo
                } else if (roll < 0.80) {
                  damageRoll = 2; // 35%: 2 plantas
                } else {
                  damageRoll = 3; // 20%: 3 plantas
                }
              } else if (b.floors === 2) {
                if (roll < 0.50) {
                  damageRoll = 1; // 50%: 1 planta
                } else {
                  damageRoll = 2; // 50%: 2 plantas
                }
              } else {
                damageRoll = 1; // 1 planta disponible
              }

              const destroyedFloors = Math.min(b.floors, damageRoll);
              b.floors = Math.max(0, b.floors - destroyedFloors);

              localFloors += destroyedFloors;
              const pointsGained = destroyedFloors * 60 + (destroyedFloors > 1 ? (destroyedFloors - 1) * 40 : 0);
              localScore += pointsGained;

              setFloorsDestroyed(localFloors);
              setScore(localScore);

              // Sonido proporcional al daño
              playExplosionSound(destroyedFloors);

              // Explosión y escombros visuales
              addExplosionParticles(
                bomb.x,
                bTopY,
                destroyedFloors >= 3 ? '#ef4444' : '#fbbf24',
                16 + destroyedFloors * 8
              );

              // Sacudida de pantalla con impactos múltiples
              if (destroyedFloors >= 2) {
                screenShakeRef.current = { time: 0.18, intensity: Math.min(7, destroyedFloors * 2.2) };
              }

              // Feedback textual flotante
              let textBadge = `-${destroyedFloors} Piso`;
              let badgeColor = '#fde047';
              if (destroyedFloors === 2) {
                textBadge = `-2 Pisos! 💥 (+${pointsGained})`;
                badgeColor = '#fb923c';
              } else if (destroyedFloors === 3) {
                textBadge = `-3 Pisos! 🔥 (+${pointsGained})`;
                badgeColor = '#f87171';
              } else if (destroyedFloors >= 4) {
                textBadge = `-4 PISOS!! ⚡ (+${pointsGained})`;
                badgeColor = '#ec4899';
              } else {
                textBadge = `-1 Piso (+${pointsGained})`;
              }
              addFloatingText(bomb.x, bTopY - 10, textBadge, badgeColor);

              break;
            }
          }
        }

        // Check hitting the ground or building impact
        // REGLA: Si la bomba toca el suelo o toca un edificio, SI puede tirar otra bomba de inmediato
        if (hitBuilding || bomb.y >= GROUND_Y) {
          if (!hitBuilding && bomb.y >= GROUND_Y) {
            // Hit empty ground
            sound.playTone(180, 'sawtooth', 0.12);
            addExplosionParticles(bomb.x, GROUND_Y, '#94a3b8', 12);
            addFloatingText(bomb.x, GROUND_Y - 15, 'Suelo', '#94a3b8');
          }
          bombRef.current = null; // Libera inmediatamente la ranura de bomba
          setHasActiveBomb(false); // Reactiva el botón para el usuario al instante
        }
      }

      // -------------------------------------------------------------
      // 5. UPDATE PARTICLES & FLOATING TEXTS
      // -------------------------------------------------------------
      const remainingParticles: Particle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 60 * dt; // Slight gravity
        p.alpha -= dt / p.life;
        if (p.alpha > 0) remainingParticles.push(p);
      }
      particlesRef.current = remainingParticles;

      const remainingTexts: FloatingText[] = [];
      for (const ft of floatingTextsRef.current) {
        ft.y += ft.vy * dt;
        ft.alpha -= dt * 0.85;
        if (ft.alpha > 0) remainingTexts.push(ft);
      }
      floatingTextsRef.current = remainingTexts;

      // -------------------------------------------------------------
      // 6. RENDER CANVAS
      // -------------------------------------------------------------
      ctx.clearRect(0, 0, V_WIDTH, V_HEIGHT);
      ctx.save();

      // Screen Shake translation
      if (screenShakeRef.current.time > 0) {
        screenShakeRef.current.time -= dt;
        const sInt = screenShakeRef.current.intensity;
        const offsetX = (Math.random() - 0.5) * sInt;
        const offsetY = (Math.random() - 0.5) * sInt;
        ctx.translate(offsetX, offsetY);
      }

      // Night Sky Gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      skyGrad.addColorStop(0, '#060a12');
      skyGrad.addColorStop(0.5, '#0f172a');
      skyGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, V_WIDTH, V_HEIGHT);

      // Distant Stars
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      for (let s = 0; s < 40; s++) {
        const sx = ((s * 73) % V_WIDTH);
        const sy = ((s * 37) % 220);
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }

      // Moon
      ctx.save();
      ctx.fillStyle = '#fef08a';
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.arc(V_WIDTH - 80, 50, 18, 0, Math.PI * 2);
      ctx.fill();
      // Moon crescent shadow
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(V_WIDTH - 86, 46, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Searchlight beams in background
      for (const sl of searchlightsRef.current) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sl.baseX, GROUND_Y);
        const targetBeamX = sl.baseX + Math.tan(sl.angle) * GROUND_Y;
        ctx.lineTo(targetBeamX - sl.width, 0);
        ctx.lineTo(targetBeamX + sl.width, 0);
        ctx.closePath();

        const beamGrad = ctx.createLinearGradient(sl.baseX, GROUND_Y, targetBeamX, 0);
        beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.25)');
        beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0.02)');
        ctx.fillStyle = beamGrad;
        ctx.fill();
        ctx.restore();
      }

      // Ground / Runway Strip
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, GROUND_Y, V_WIDTH, V_HEIGHT - GROUND_Y);

      // Runway runway markings (dashed white stripes)
      ctx.fillStyle = '#f8fafc';
      for (let r = 20; r < V_WIDTH - 20; r += 50) {
        ctx.fillRect(r, GROUND_Y + 14, 28, 4);
      }
      // Green runway edge lights
      for (let r = 15; r < V_WIDTH; r += 70) {
        ctx.fillStyle = '#10b981';
        ctx.fillRect(r, GROUND_Y - 2, 5, 3);
      }

      // Draw Buildings
      for (const b of buildings) {
        if (b.floors <= 0) continue;

        const bHeight = b.floors * FLOOR_HEIGHT;
        const bTopY = GROUND_Y - bHeight;

        // Building Body
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, bTopY, b.width, bHeight);

        // Building edge highlights
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x, bTopY, b.width, bHeight);

        // Draw Windows on each floor
        for (let f = 0; f < b.floors; f++) {
          const floorY = bTopY + f * FLOOR_HEIGHT;
          // Floor horizontal mortar line
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
          ctx.beginPath();
          ctx.moveTo(b.x, floorY);
          ctx.lineTo(b.x + b.width, floorY);
          ctx.stroke();

          // 2 or 3 illuminated windows per floor
          const isLit = b.windowPattern[f % b.windowPattern.length];
          const winWidth = 6;
          const winHeight = 8;
          const wY = floorY + 6;

          // Window 1
          ctx.fillStyle = isLit ? '#fde047' : '#1e293b';
          ctx.fillRect(b.x + 8, wY, winWidth, winHeight);

          // Window 2
          ctx.fillStyle = isLit && f % 2 === 0 ? '#fde047' : '#334155';
          ctx.fillRect(b.x + b.width / 2 - 3, wY, winWidth, winHeight);

          // Window 3
          ctx.fillStyle = isLit ? '#fef08a' : '#1e293b';
          ctx.fillRect(b.x + b.width - 14, wY, winWidth, winHeight);
        }

        // Roof antenna / chimney
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(b.x + b.width / 2 - 1, bTopY - 6, 2, 6);
      }

      // Draw Bomb
      const activeBomb = bombRef.current;
      if (activeBomb && activeBomb.active) {
        ctx.save();
        ctx.translate(activeBomb.x, activeBomb.y);
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;

        // Bomb body (capsule)
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Bomb fins
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-6, -8, 12, 3);
        ctx.restore();
      }

      // Draw Airplane
      ctx.save();
      ctx.translate(plane.x, plane.y);

      // Airplane fuselage (sleek vintage dark cyan & amber)
      ctx.fillStyle = '#0284c7'; // Sky dark
      ctx.beginPath();
      ctx.ellipse(plane.width * 0.45, plane.height * 0.5, plane.width * 0.45, plane.height * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Wing
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(plane.width * 0.3, plane.height * 0.55, plane.width * 0.32, 4);

      // Cockpit bubble
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.arc(plane.width * 0.42, plane.height * 0.35, 6, Math.PI, 0, false);
      ctx.fill();

      // Tail fin
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(2, plane.height * 0.5);
      ctx.lineTo(8, 2);
      ctx.lineTo(14, plane.height * 0.5);
      ctx.closePath();
      ctx.fill();

      // Propeller (rotating animation)
      const propAngle = (timestamp / 20) % (Math.PI * 2);
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(plane.width + 1, plane.height * 0.5 - Math.sin(propAngle) * 9);
      ctx.lineTo(plane.width + 1, plane.height * 0.5 + Math.sin(propAngle) * 9);
      ctx.stroke();

      // Navigation Lights (Red left / Green right)
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(plane.width * 0.3, plane.height * 0.6, 2, 0, Math.PI * 2);
      ctx.fill();

      // Landing Gear (if landing phase)
      if (gameState === 'landing') {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        // Front wheel
        ctx.beginPath();
        ctx.moveTo(plane.width * 0.6, plane.height * 0.75);
        ctx.lineTo(plane.width * 0.6, plane.height + 4);
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(plane.width * 0.6, plane.height + 5, 3, 0, Math.PI * 2);
        ctx.fill();
      }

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

      // Draw Floating Texts for dynamic damage & points
      for (const ft of floatingTextsRef.current) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.alpha);
        ctx.fillStyle = ft.color;
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 6;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      // Restore screen shake
      ctx.restore();

      animFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [gameState, score, floorsDestroyed, spokenCodes]);

  // Generate 3 Multiple-Choice Options for the Pilot Codes Question
  const prepareQuestionCheckpoint = (correctCodes: string[]) => {
    // Generate 2 distractors with other random ICAO codes of the same length
    const otherCodesPool = ICAO_CODES.filter(c => !correctCodes.includes(c));

    const generateDistractor = (): string[] => {
      const copy = [...otherCodesPool].sort(() => Math.random() - 0.5);
      return copy.slice(0, correctCodes.length);
    };

    const distractor1 = generateDistractor();
    let distractor2 = generateDistractor();
    while (JSON.stringify(distractor2) === JSON.stringify(distractor1)) {
      distractor2 = generateDistractor();
    }

    const options = [correctCodes, distractor1, distractor2].sort(() => Math.random() - 0.5);
    setQuestionOptions(options);

    speech.speak(
      `¡Aterrizaje perfecto! Ahora dime: ¿qué códigos internacionales transmitió el piloto durante el vuelo?`
    );
  };

  // User selects an option in the Question Screen
  const handleSelectAnswer = (optionIdx: number) => {
    if (selectedOptionIndex !== null) return; // Prevent double click

    setSelectedOptionIndex(optionIdx);
    const chosenCodes = questionOptions[optionIdx];
    const isCorrect = JSON.stringify(chosenCodes) === JSON.stringify(spokenCodes);
    setIsAnswerCorrect(isCorrect);

    if (isCorrect) {
      sound.playSuccess();
      const bonus = 500;
      setScore(prev => prev + bonus);
      speech.speak('¡Excelente! Has recordado los códigos a la perfección.');
    } else {
      sound.playError();
      speech.speak(`Casi. Los códigos correctos eran: ${spokenCodes.join(', ')}.`);
    }

    // After 2.5 seconds, transition to victory screen
    setTimeout(() => {
      const starsEarned = isCorrect ? 3 : 2;
      setEarnedStars(starsEarned);
      setGameState('victory');
      storage.recordGameCompletion('el-bombardero', score + (isCorrect ? 500 : 0), starsEarned);
      if (onGameCompleted) {
        onGameCompleted(score + (isCorrect ? 500 : 0), starsEarned);
      }
    }, 2500);
  };

  // Status helper for bomb button: 1 bomb in flight at a time
  // Instant reactivity: turns enabled as soon as the bomb hits a building or touches the ground
  const isBombActive = hasActiveBomb || bombRef.current !== null;
  const canDropBomb = gameState === 'playing' && !isBombActive;

  return (
    <div className="space-y-6 mx-auto pb-12">
      {/* Top Header Bar */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              sound.playClick();
              if (radioTimeoutRef.current) clearTimeout(radioTimeoutRef.current);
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
              <Plane className="w-6 h-6 text-amber-400" />
              <span>El Bombardero</span>
            </h1>
            <span className="text-xs font-bold text-amber-400">
              Coordinación y Memoria Multitarea
            </span>
          </div>
        </div>

        {/* Live HUD (when playing or landing) */}
        {(gameState === 'playing' || gameState === 'landing') && (
          <div className="flex items-center gap-4 bg-slate-850 px-4 py-2 rounded-xl border border-slate-750">
            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Puntos</span>
              <span className="text-xl font-black text-amber-400 font-mono">{score}</span>
            </div>

            <div className="w-px h-8 bg-slate-700" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Demolidos</span>
              <span className="text-xl font-black text-emerald-400 font-mono">{floorsDestroyed}</span>
            </div>

            <div className="w-px h-8 bg-slate-700" />

            <div className="text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Códigos</span>
              <span className="text-xl font-black text-sky-400 font-mono">{targetCodesCount}</span>
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          {gameState === 'playing' && (
            <button
              onClick={() => {
                sound.playClick();
                handleStartGame();
              }}
              className="p-2.5 rounded-xl bg-slate-700/80 hover:bg-slate-600 text-slate-300 hover:text-white cursor-pointer"
              title="Reiniciar partida"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          )}

          <button
            onClick={() => {
              sound.playClick();
              speakInstructions();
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

      {/* Help Banner if requested */}
      {showHelp && (
        <div className="bg-slate-800/95 border-2 border-amber-400/70 rounded-2xl p-5 sm:p-6 space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-black text-white flex items-center gap-2">
              <Plane className="w-5 h-5 text-amber-400" />
              <span>Cómo Jugar a El Bombardero (Multitarea)</span>
            </h3>
            <button
              onClick={() => setShowHelp(false)}
              className="text-slate-400 hover:text-white text-sm font-bold px-2 py-1 bg-slate-700 rounded-lg cursor-pointer"
            >
              Entendido ✕
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm text-slate-300">
            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-700 space-y-1">
              <span className="font-bold text-amber-400 block">1. Bombas y Demolición Aleatoria</span>
              <p className="text-xs text-slate-400">
                1 bomba en vuelo a la vez. En cuanto impacte en un edificio o toque el suelo, ¡puedes soltar otra de inmediato en la misma pasada! Además, la demolición es aleatoria: desde 1 planta hasta derrumbar varias plantas de golpe.
              </p>
            </div>
            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-700 space-y-1">
              <span className="font-bold text-sky-400 block">2. Memoria del Piloto</span>
              <p className="text-xs text-slate-400">
                El piloto transmitirá códigos internacionales (Alfa, Zulu...) en pasadas al azar. ¡Memorízalos bien!
              </p>
            </div>
            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-700 space-y-1">
              <span className="font-bold text-emerald-400 block">3. Aterrizaje y Pregunta</span>
              <p className="text-xs text-slate-400">
                Al despejar todos los edificios el avión aterrizará y deberás elegir los códigos que dijo el piloto entre 3 opciones.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 1: SETUP SCREEN */}
      {gameState === 'setup' && (
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-10 space-y-8 shadow-xl">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/20 text-amber-400 shadow-lg mb-2 border border-amber-400/30">
              <Plane className="w-8 h-8" />
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white">
              El Bombardero Clásico + Multitarea
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {longDescription ||
                'El arcade clásico adaptado para ejercitar la anticipación temporal y la memoria de trabajo verbal. Despeja la pista y retén los códigos de radio que emite el piloto.'}
            </p>
          </div>

          {/* Difficulty Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {/* Mode 1: Fácil */}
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
                <h3 className="text-lg font-black text-white">2 Códigos del Piloto</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Vuelo a ritmo pausado. El piloto emitirá <strong>2 códigos</strong> por radio en pasadas separadas al azar.
                </p>
              </div>
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <CheckCircle2 className="w-4 h-4" />
                <span>Edificios bajos y tiempo amplio</span>
              </div>
            </button>

            {/* Mode 2: Medio */}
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
                <h3 className="text-lg font-black text-white">4 Códigos del Piloto</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Edificios de mayor altura y velocidad moderada. El piloto emitirá <strong>4 códigos</strong> a recordar.
                </p>
              </div>
              <div className="text-xs text-blue-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <ShieldCheck className="w-4 h-4" />
                <span>Atención dividida y memoria</span>
              </div>
            </button>

            {/* Mode 3: Difícil */}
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
                  🟣 Nivel 3 · Experto
                </span>
                <h3 className="text-lg font-black text-white">6 Códigos del Piloto</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Edificios altos y <strong>6 códigos internacionales</strong> que pondrán a prueba tu retención ejecutiva.
                </p>
              </div>
              <div className="text-xs text-purple-400 font-bold flex items-center gap-1.5 pt-2 border-t border-slate-750">
                <Sparkles className="w-4 h-4" />
                <span>Máximo reto cognitivo</span>
              </div>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <button
              onClick={handleStartGame}
              className="w-full sm:w-auto px-10 py-4 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-lg shadow-xl active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-3"
            >
              <Play className="w-6 h-6 fill-slate-950" />
              <span>DESPEGAR Y JUGAR</span>
            </button>
          </div>
        </div>
      )}

      {/* VIEW 2: PLAYING ARENA */}
      {(gameState === 'playing' || gameState === 'landing') && (
        <div className="space-y-4">
          {/* Active Radio Transmission Floating Bubble */}
          <div className="h-12 flex items-center justify-center">
            {currentRadioBroadcast ? (
              <div className="px-5 py-2 rounded-2xl bg-sky-500/90 text-white font-black text-base shadow-2xl border-2 border-sky-300 flex items-center gap-3 animate-bounce">
                <Radio className="w-5 h-5 text-amber-300 animate-pulse" />
                <span>📻 Transmisión del Piloto: <strong>« {currentRadioBroadcast.toUpperCase()} »</strong></span>
              </div>
            ) : (
              <div className="text-xs text-slate-400 font-semibold flex items-center gap-2">
                <Radio className="w-4 h-4 text-slate-500" />
                <span>Radio atenta... Escucha cuando hable el piloto</span>
              </div>
            )}
          </div>

          {/* Canvas Arcade Screen */}
          <div
            onClick={handleDropBomb}
            className="relative rounded-3xl overflow-hidden border-2 border-slate-700 shadow-2xl bg-slate-950 flex justify-center cursor-pointer select-none"
          >
            <canvas
              ref={canvasRef}
              width={V_WIDTH}
              height={V_HEIGHT}
              className="w-full max-w-[720px] h-auto aspect-[3/2] touch-none"
            />

          </div>

          {gameState === 'landing' && (
            <div className="flex justify-center">
              <div className="px-6 py-2 rounded-full bg-emerald-500/90 text-slate-950 font-black text-sm uppercase tracking-wider shadow-xl animate-pulse text-center">
                ¡Pista despejada! Aterrizando el avión...
              </div>
            </div>
          )}

          {/* Big Accessible Bomb Drop Button */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-850 p-4 rounded-2xl border border-slate-700">
            <div className="text-xs text-slate-300 space-y-1">
              <span className="font-bold text-white block">Regla del juego:</span>
              <span>
                1 bomba en el aire a la vez. En cuanto impacte en un edificio o toque el suelo, ¡puedes tirar otra de inmediato en la misma pasada! Además, la demolición es aleatoria (¡puede derribar varias plantas a la vez!).
              </span>
            </div>

            <button
              onClick={handleDropBomb}
              disabled={!canDropBomb}
              className={`w-full sm:w-auto px-8 py-4 rounded-2xl font-black text-base sm:text-lg shadow-xl transition-all flex items-center justify-center gap-3 cursor-pointer ${
                canDropBomb
                  ? 'bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-white active:scale-95 ring-4 ring-rose-500/30'
                  : 'bg-slate-800 text-slate-500 border border-slate-750 opacity-60 cursor-not-allowed'
              }`}
            >
              <Bomb className="w-6 h-6" />
              <span>
                {isBombActive
                  ? 'Bomba en el aire...'
                  : 'SOLTAR BOMBA'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* VIEW 3: MULTITASKING QUESTION CHECKPOINT (End of Flight) */}
      {gameState === 'question' && (
        <div className="bg-slate-850 border-2 border-sky-400/80 rounded-3xl p-6 sm:p-10 text-center space-y-6 max-w-xl mx-auto shadow-2xl animate-in zoom-in-95">
          <div className="w-16 h-16 rounded-2xl bg-sky-500/20 text-sky-400 border border-sky-400/40 shadow-lg mx-auto flex items-center justify-center">
            <Radio className="w-8 h-8" />
          </div>

          <div>
            <span className="px-3.5 py-1 bg-sky-500/20 text-sky-300 border border-sky-500/40 rounded-full text-xs font-black uppercase tracking-wider">
              ¡Aterrizaje Exitoso! Pregunta de Memoria
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-white mt-2">
              ¿Qué códigos transmitió el piloto por radio?
            </h2>
            <p className="text-slate-300 text-sm mt-1">
              Selecciona la combinación exacta que emitió el piloto durante las distintas pasadas:
            </p>
          </div>

          {/* 3 Clickable Options */}
          <div className="space-y-3 pt-2">
            {questionOptions.map((option, idx) => {
              const isSelected = selectedOptionIndex === idx;
              const isCorrectAnswer = JSON.stringify(option) === JSON.stringify(spokenCodes);
              const hasAnswered = selectedOptionIndex !== null;

              let btnStyle = 'bg-slate-800 hover:bg-slate-750 border-slate-700 text-white';
              if (hasAnswered) {
                if (isCorrectAnswer) {
                  btnStyle = 'bg-emerald-600 border-emerald-400 text-white ring-4 ring-emerald-500/40 scale-102';
                } else if (isSelected) {
                  btnStyle = 'bg-rose-600 border-rose-400 text-white';
                } else {
                  btnStyle = 'bg-slate-850 opacity-40 border-slate-800 text-slate-500';
                }
              }

              return (
                <button
                  key={idx}
                  disabled={hasAnswered}
                  onClick={() => handleSelectAnswer(idx)}
                  className={`w-full p-4 sm:p-5 rounded-2xl border-2 font-bold text-base sm:text-lg shadow-lg transition-all cursor-pointer flex items-center justify-between gap-3 ${btnStyle}`}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs px-2.5 py-1 rounded-full bg-slate-950/40 font-mono text-slate-300">
                      Opción {idx + 1}
                    </span>
                    <span className="text-lg sm:text-xl font-black tracking-wide">
                      {option.join(' — ')}
                    </span>
                  </div>

                  {hasAnswered && isCorrectAnswer && (
                    <CheckCircle2 className="w-6 h-6 text-emerald-200" />
                  )}
                  {hasAnswered && isSelected && !isCorrectAnswer && (
                    <XCircle className="w-6 h-6 text-rose-200" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Feedback */}
          {selectedOptionIndex !== null && (
            <div
              className={`p-3.5 rounded-xl text-sm font-bold animate-in fade-in ${
                isAnswerCorrect
                  ? 'bg-emerald-950/60 border border-emerald-500 text-emerald-300'
                  : 'bg-rose-950/60 border border-rose-500 text-rose-300'
              }`}
            >
              {isAnswerCorrect
                ? '¡Correcto! +500 puntos por tu excelente memoria auditiva.'
                : `Los códigos que transmitió el piloto eran: ${spokenCodes.join(' — ')}.`}
            </div>
          )}
        </div>
      )}

      {/* VIEW 4: GAME OVER (CRASH) */}
      {gameState === 'gameover' && (
        <div className="bg-slate-850 border-2 border-rose-500/80 rounded-3xl p-6 sm:p-10 text-center space-y-6 max-w-xl mx-auto shadow-2xl animate-in zoom-in-95">
          <div className="w-20 h-20 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/40 shadow-lg mx-auto flex items-center justify-center">
            <AlertTriangle className="w-10 h-10" />
          </div>

          <div>
            <span className="px-3.5 py-1 bg-rose-500/20 text-rose-300 border border-rose-500/40 rounded-full text-xs font-black uppercase tracking-wider">
              ¡Colisión!
            </span>
            <h2 className="text-3xl font-black text-white mt-2">
              El avión chocó contra un edificio
            </h2>
            <p className="text-slate-300 text-sm mt-1">
              Recuerda demoler los edificios más altos en las primeras pasadas para que el avión no choque al descender.
            </p>
          </div>

          <div className="p-4 bg-slate-900 rounded-2xl border border-slate-750 flex items-center justify-around">
            <div>
              <span className="text-xs text-slate-400 block font-semibold">Puntos</span>
              <span className="text-2xl font-black text-amber-400">{score}</span>
            </div>
            <div className="w-px h-8 bg-slate-800" />
            <div>
              <span className="text-xs text-slate-400 block font-semibold">Pisos demolidos</span>
              <span className="text-2xl font-black text-emerald-400">{floorsDestroyed}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              onClick={handleStartGame}
              className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-xl text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Intentar de nuevo</span>
            </button>
            <button
              onClick={() => setGameState('setup')}
              className="w-full sm:w-auto px-5 py-3.5 bg-slate-700 hover:bg-slate-650 text-white font-bold rounded-xl text-sm cursor-pointer"
            >
              Cambiar nivel
            </button>
          </div>
        </div>
      )}

      {/* VIEW 5: VICTORY SUMMARY */}
      {gameState === 'victory' && (
        <div className="bg-slate-850 border-2 border-emerald-500/80 rounded-3xl p-6 sm:p-10 text-center space-y-6 max-w-xl mx-auto shadow-2xl animate-in zoom-in-95">
          <div className="w-20 h-20 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-lg mx-auto flex items-center justify-center">
            <Trophy className="w-10 h-10" />
          </div>

          <div>
            <span className="px-3.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full text-xs font-black uppercase tracking-wider">
              ¡Misión Completada!
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-white mt-2">
              ¡Pista Despejada y Misión Exitosa!
            </h2>
            <p className="text-slate-300 text-sm mt-1">
              Excelente control de vuelo y agudeza auditiva multitarea.
            </p>
          </div>

          {/* Star Rating */}
          <div className="flex items-center justify-center gap-2 py-1">
            {[1, 2, 3].map(s => (
              <span
                key={s}
                className={`text-3xl sm:text-4xl transition-transform ${
                  s <= earnedStars
                    ? 'scale-110 drop-shadow-[0_0_12px_rgba(251,191,36,0.7)]'
                    : 'opacity-25 grayscale'
                }`}
              >
                ⭐
              </span>
            ))}
          </div>

          {/* Stats summary */}
          <div className="grid grid-cols-3 gap-3 p-4 bg-slate-900 rounded-2xl border border-slate-750">
            <div>
              <span className="text-xs text-slate-400 block font-semibold">Puntuación</span>
              <span className="text-xl font-black text-amber-400">{score}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block font-semibold">Demolidos</span>
              <span className="text-xl font-black text-emerald-400">{floorsDestroyed}</span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block font-semibold">Bombas</span>
              <span className="text-xl font-black text-sky-400">{bombsDroppedCount}</span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              onClick={handleStartGame}
              className="w-full sm:w-auto px-6 py-3.5 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-xl text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Jugar de nuevo</span>
            </button>
            <button
              onClick={() => setGameState('setup')}
              className="w-full sm:w-auto px-5 py-3.5 bg-slate-700 hover:bg-slate-650 text-white font-bold rounded-xl text-sm cursor-pointer"
            >
              Cambiar nivel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
