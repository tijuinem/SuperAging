import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, RotateCcw, Trophy, ArrowLeft, Heart, Sparkles, Pause, HelpCircle, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { BaseGameProps, DifficultyLevel } from '../../types';
import { sound } from '../../services/sound';
import { storage } from '../../services/storage';
import { translations } from '../../i18n/translations';
import { useGameTimeouts } from '../../hooks/useGameTimeouts';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

interface FallingObject {
  id: number;
  lane: number; // 0 for single lane, or 0 (left) / 1 (right) for hard mode
  shape: 'circle' | 'square' | 'triangle' | 'hexagon';
  color: string;
  name: string;
  speedMultiplier: number;
  speedPxPerSec: number;
  y: number; // Center Y
  size: number;
  state: 'falling' | 'stopped' | 'passed';
  result?: {
    distancePx: number;
    rating: 'perfect' | 'excellent' | 'good' | 'too_early' | 'overshot';
    points: number;
  };
}

export const TunnelGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  const t = translations[lang] || translations.es;
  const { setSafeTimeout, clearAllTimeouts, cancelPending } = useGameTimeouts();

  // Configuration & States
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'SUMMARY'>('SETUP');
  const [showHelp, setShowHelp] = useState<boolean>(false);

  // Score & Progress
  const [score, setScore] = useState<number>(0);
  const [lives, setLives] = useState<number>(3);
  const [round, setRound] = useState<number>(1);
  const totalRounds = 10;
  const [streak, setStreak] = useState<number>(0);
  const [bestProximity, setBestProximity] = useState<number | null>(null);
  const [stars, setStars] = useState<number>(0);

  // Pausa automática al salir de la app + pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => {
      cancelPending();
      setGameState('PAUSED');
    },
  });

  // Canvas references
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  // Active wave objects
  const activeObjectsRef = useRef<FallingObject[]>([]);
  const tunnelXRayUntilRef = useRef<number>(0); // Timestamp when X-ray reveal ends
  const feedbackMessageRef = useRef<{ text: string; color: string; until: number } | null>(null);
  const isSpawningRef = useRef<boolean>(false);

  // Layout Dimensions (Virtual Canvas: 600 width x 700 height)
  const CANVAS_WIDTH = 600;
  const CANVAS_HEIGHT = 700;
  const FINISH_LINE_Y = 640;
  const FINISH_LINE_HEIGHT = 28;

  // Shapes definition with relative speeds
  const SHAPES: Array<{
    shape: 'circle' | 'square' | 'triangle' | 'hexagon';
    color: string;
    name: string;
    mult: number;
    speedTag: string;
  }> = [
    { shape: 'circle', color: '#06b6d4', name: 'Círculo', mult: 1.45, speedTag: '⚡ Veloz' },
    { shape: 'triangle', color: '#a855f7', name: 'Triángulo', mult: 1.2, speedTag: '▲ Ágil' },
    { shape: 'square', color: '#f59e0b', name: 'Cuadrado', mult: 1.0, speedTag: '■ Medio' },
    { shape: 'hexagon', color: '#10b981', name: 'Hexágono', mult: 0.85, speedTag: '⬡ Pausado' },
  ];

  // Difficulty parameters
  // Easy: No tunnel, very slow speed, forgiving window
  // Medium: Tunnel right before finish line (~200px), moderate speed
  // Hard: Huge tunnel (~340px, half screen), 2 objects simultaneously with different speeds
  const getTunnelConfig = (diff: DifficultyLevel) => {
    if (diff === 'easy') {
      return {
        hasTunnel: false,
        tunnelTopY: 0,
        tunnelBottomY: 0,
        tunnelHeight: 0,
        baseSpeed: 140, // px per sec
        tolerancePx: 80,
      };
    } else if (diff === 'medium') {
      const tunnelHeight = 220;
      return {
        hasTunnel: true,
        tunnelTopY: FINISH_LINE_Y - tunnelHeight,
        tunnelBottomY: FINISH_LINE_Y,
        tunnelHeight,
        baseSpeed: 210, // px per sec
        tolerancePx: 68,
      };
    } else {
      const tunnelHeight = 340; // Nearly half the screen (CANVAS_HEIGHT is 700)
      return {
        hasTunnel: true,
        tunnelTopY: FINISH_LINE_Y - tunnelHeight,
        tunnelBottomY: FINISH_LINE_Y,
        tunnelHeight,
        baseSpeed: 260, // px per sec
        tolerancePx: 58,
      };
    }
  };

  // Start / Restart game
  const startGame = (chosenDiff = difficulty) => {
    clearAllTimeouts();
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    setDifficulty(chosenDiff);
    setScore(0);
    setLives(3);
    setRound(1);
    setStreak(0);
    setBestProximity(null);
    setStars(0);
    activeObjectsRef.current = [];
    feedbackMessageRef.current = null;
    isSpawningRef.current = false;
    tunnelXRayUntilRef.current = 0;

    setGameState('PLAYING');
    sound.playClick();

    // Spawn first round after short delay
    setSafeTimeout(() => {
      spawnWave(1, chosenDiff);
    }, 400);
  };

  // Spawn an object or pair of objects
  const spawnWave = (currentRound: number, diff: DifficultyLevel) => {
    if (currentRound > totalRounds) {
      finishGame();
      return;
    }

    const config = getTunnelConfig(diff);
    isSpawningRef.current = false;
    tunnelXRayUntilRef.current = 0;

    if (diff === 'hard') {
      // In Hard mode: 2 objects in pairs (Lane 0 and Lane 1) with DIFFERENT speeds
      // Pick two distinct shapes with different multipliers
      const shuffled = [...SHAPES].sort(() => Math.random() - 0.5);
      const shape1 = shuffled[0];
      const shape2 = shuffled[1];

      const obj1: FallingObject = {
        id: Date.now() + 1,
        lane: 0,
        shape: shape1.shape,
        color: shape1.color,
        name: shape1.name,
        speedMultiplier: shape1.mult,
        speedPxPerSec: config.baseSpeed * shape1.mult,
        y: -40,
        size: 52,
        state: 'falling',
      };

      const obj2: FallingObject = {
        id: Date.now() + 2,
        lane: 1,
        shape: shape2.shape,
        color: shape2.color,
        name: shape2.name,
        speedMultiplier: shape2.mult,
        speedPxPerSec: config.baseSpeed * shape2.mult,
        y: -40,
        size: 52,
        state: 'falling',
      };

      activeObjectsRef.current = [obj1, obj2];
    } else {
      // Easy / Medium mode: 1 object centered (Lane 0)
      const randomShape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
      // In easy mode, speeds are gentle and consistent
      const speedMult = diff === 'easy' ? (0.8 + (randomShape.mult - 1.0) * 0.4) : randomShape.mult;

      const obj: FallingObject = {
        id: Date.now(),
        lane: 0,
        shape: randomShape.shape,
        color: randomShape.color,
        name: randomShape.name,
        speedMultiplier: speedMult,
        speedPxPerSec: config.baseSpeed * speedMult,
        y: -45,
        size: 56,
        state: 'falling',
      };

      activeObjectsRef.current = [obj];
    }
  };

  // Handle player pressing STOP on a specific lane or general stop
  const handleStop = useCallback((targetLane?: number) => {
    if (gameState !== 'PLAYING') return;

    const objects = activeObjectsRef.current;
    if (objects.length === 0) return;

    // Find the eligible falling object
    let targetObj: FallingObject | undefined;
    if (targetLane !== undefined) {
      targetObj = objects.find(o => o.lane === targetLane && o.state === 'falling');
    } else {
      // If no specific lane provided (e.g. Spacebar or single button)
      // Pick the falling object closest to the finish line
      const falling = objects.filter(o => o.state === 'falling');
      if (falling.length === 0) return;
      targetObj = falling.reduce((prev, curr) => (curr.y > prev.y ? curr : prev));
    }

    if (!targetObj) return;

    // Evaluate proximity to finish line
    const config = getTunnelConfig(difficulty);
    const bottomEdgeY = targetObj.y + targetObj.size / 2;
    const distanceToLine = Math.round(FINISH_LINE_Y - bottomEdgeY);

    targetObj.state = 'stopped';
    // Activate X-ray reveal for 1.2s to show object in tunnel!
    tunnelXRayUntilRef.current = Date.now() + 1300;

    if (distanceToLine < 0) {
      // Overshot / touched the finish line
      targetObj.result = {
        distancePx: distanceToLine,
        rating: 'overshot',
        points: 0,
      };
      sound.playError();
      setStreak(0);
      setLives(prev => {
        const next = Math.max(0, prev - 1);
        if (next === 0) {
          setSafeTimeout(() => handleGameOver(), 800);
        }
        return next;
      });
      feedbackMessageRef.current = {
        text: `¡TE HAS PASADO! Tocó la meta (${Math.abs(distanceToLine)} px de más)`,
        color: '#ef4444',
        until: Date.now() + 1500,
      };
    } else if (distanceToLine <= config.tolerancePx) {
      // Valid precision hit!
      let rating: 'perfect' | 'excellent' | 'good' = 'good';
      let basePoints = 60;

      if (distanceToLine <= 14) {
        rating = 'perfect';
        basePoints = 160;
        sound.playSuccess();
      } else if (distanceToLine <= 34) {
        rating = 'excellent';
        basePoints = 110;
        sound.playCorrect();
      } else {
        rating = 'good';
        basePoints = 70;
        sound.playTone(600, 'sine', 0.15);
      }

      const streakMultiplier = 1 + Math.min(streak * 0.15, 1.5);
      const earned = Math.round(basePoints * streakMultiplier);

      targetObj.result = {
        distancePx: distanceToLine,
        rating,
        points: earned,
      };

      setScore(prev => prev + earned);
      setStreak(prev => prev + 1);

      setBestProximity(prev => (prev === null ? distanceToLine : Math.min(prev, distanceToLine)));

      const ratingLabel =
        rating === 'perfect'
          ? `¡PERFECTO! 🎯 A solo ${distanceToLine} px (+${earned})`
          : rating === 'excellent'
          ? `¡EXCELENTE! ✨ A ${distanceToLine} px (+${earned})`
          : `¡BUEN CÁLCULO! 👍 A ${distanceToLine} px (+${earned})`;

      feedbackMessageRef.current = {
        text: ratingLabel,
        color: rating === 'perfect' ? '#10b981' : rating === 'excellent' ? '#38bdf8' : '#fbbf24',
        until: Date.now() + 1500,
      };
    } else {
      // Clicked too early!
      targetObj.result = {
        distancePx: distanceToLine,
        rating: 'too_early',
        points: 0,
      };
      sound.playError();
      setStreak(0);
      setLives(prev => {
        const next = Math.max(0, prev - 1);
        if (next === 0) {
          setSafeTimeout(() => handleGameOver(), 800);
        }
        return next;
      });
      feedbackMessageRef.current = {
        text: `¡DEMASIADO PRONTO! ⏱️ Faltaban ${distanceToLine} px`,
        color: '#f97316',
        until: Date.now() + 1500,
      };
    }

    // Check if wave is complete (all objects in wave are resolved)
    checkWaveProgress();
  }, [gameState, difficulty, streak]);

  // Check if wave is resolved
  const checkWaveProgress = () => {
    const allResolved = activeObjectsRef.current.every(o => o.state !== 'falling');
    if (allResolved && !isSpawningRef.current) {
      isSpawningRef.current = true;
      setSafeTimeout(() => {
        setRound(prev => {
          const nextRound = prev + 1;
          if (nextRound > totalRounds) {
            finishGame();
          } else {
            spawnWave(nextRound, difficulty);
          }
          return nextRound;
        });
      }, 1400);
    }
  };

  // Handle Game Over
  const handleGameOver = () => {
    setGameState('SUMMARY');
    sound.playError();
    calculateAndSaveStars(score);
  };

  // Finish 10 rounds
  const finishGame = () => {
    setGameState('SUMMARY');
    sound.playVictory();
    calculateAndSaveStars(score);
  };

  const calculateAndSaveStars = (finalScore: number) => {
    let earnedStars = 1;
    if (finalScore >= 900) earnedStars = 3;
    else if (finalScore >= 500) earnedStars = 2;

    setStars(earnedStars);
    storage.recordGameCompletion('el-tunel', finalScore, earnedStars);

    if (onGameCompleted) {
      onGameCompleted(finalScore, earnedStars);
    }
  };

  // Keyboard navigation & controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING') return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleStop();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'Digit1') {
        e.preventDefault();
        if (difficulty === 'hard') {
          handleStop(0);
        } else {
          handleStop();
        }
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Digit2') {
        e.preventDefault();
        if (difficulty === 'hard') {
          handleStop(1);
        } else {
          handleStop();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, handleStop, difficulty]);

  // Animation Loop (requestAnimationFrame)
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    let isMounted = true;
    lastTimeRef.current = performance.now();

    const loop = (currentTime: number) => {
      if (!isMounted) return;

      const dt = Math.min((currentTime - lastTimeRef.current) / 1000, 0.1);
      lastTimeRef.current = currentTime;

      // Update positions of falling objects
      let needsWaveCheck = false;
      activeObjectsRef.current.forEach(obj => {
        if (obj.state === 'falling') {
          obj.y += obj.speedPxPerSec * dt;

          const bottomY = obj.y + obj.size / 2;
          // Check if it overshot the finish line without being clicked!
          if (bottomY >= FINISH_LINE_Y + 12) {
            obj.state = 'passed';
            obj.result = {
              distancePx: Math.round(FINISH_LINE_Y - bottomY),
              rating: 'overshot',
              points: 0,
            };
            sound.playError();
            setStreak(0);
            setLives(prev => {
              const next = Math.max(0, prev - 1);
              if (next === 0) {
                setSafeTimeout(() => handleGameOver(), 700);
              }
              return next;
            });
            feedbackMessageRef.current = {
              text: `¡SE PASÓ DE LA META! ❌ No frenaste a tiempo`,
              color: '#ef4444',
              until: Date.now() + 1500,
            };
            needsWaveCheck = true;
          }
        }
      });

      if (needsWaveCheck) {
        checkWaveProgress();
      }

      // Render onto Canvas
      renderCanvas();

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);

    return () => {
      isMounted = false;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [gameState, difficulty]);

  // Render Canvas Scene
  const renderCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = CANVAS_WIDTH;
    const height = CANVAS_HEIGHT;
    const config = getTunnelConfig(difficulty);
    const now = Date.now();
    const isXRayActive = now < tunnelXRayUntilRef.current;

    // 1. Background Runway
    const bgGradient = ctx.createLinearGradient(0, 0, 0, height);
    bgGradient.addColorStop(0, '#090d16');
    bgGradient.addColorStop(0.6, '#0f172a');
    bgGradient.addColorStop(1, '#020617');
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, width, height);

    // Lateral neon track borders
    ctx.fillStyle = '#334155';
    ctx.fillRect(16, 0, 4, height);
    ctx.fillRect(width - 20, 0, 4, height);

    // Subtle neon track glow
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#06b6d4';
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(20, height);
    ctx.moveTo(width - 20, 0);
    ctx.lineTo(width - 20, height);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Lane dividers
    if (difficulty === 'hard') {
      // 2 Lanes
      ctx.setLineDash([16, 14]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, FINISH_LINE_Y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Lane labels at top
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'center';
      ctx.fillText('CARRIL 1 (Tecla A / 1)', width * 0.28, 26);
      ctx.fillText('CARRIL 2 (Tecla D / 2)', width * 0.72, 26);
    } else {
      // Single centered lane guides
      ctx.setLineDash([8, 12]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width * 0.25, 0);
      ctx.lineTo(width * 0.25, FINISH_LINE_Y);
      ctx.moveTo(width * 0.75, 0);
      ctx.lineTo(width * 0.75, FINISH_LINE_Y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Tolerance / Hit Zone Indicator (Aura before finish line)
    const toleranceZoneTop = FINISH_LINE_Y - config.tolerancePx;
    const zoneGrad = ctx.createLinearGradient(0, toleranceZoneTop, 0, FINISH_LINE_Y);
    zoneGrad.addColorStop(0, 'rgba(16, 185, 129, 0.02)');
    zoneGrad.addColorStop(0.7, 'rgba(16, 185, 129, 0.12)');
    zoneGrad.addColorStop(1, 'rgba(16, 185, 129, 0.25)');
    ctx.fillStyle = zoneGrad;
    ctx.fillRect(24, toleranceZoneTop, width - 48, config.tolerancePx);

    // Precision boundary guideline
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(24, toleranceZoneTop);
    ctx.lineTo(width - 24, toleranceZoneTop);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Render Objects (Under the tunnel if falling and inside tunnel)
    const objects = activeObjectsRef.current;
    objects.forEach(obj => {
      let laneCenterX = width / 2;
      if (difficulty === 'hard') {
        laneCenterX = obj.lane === 0 ? width * 0.28 : width * 0.72;
      }

      // Check if object is inside tunnel
      const isInsideTunnel =
        config.hasTunnel &&
        obj.y + obj.size / 2 >= config.tunnelTopY &&
        obj.y - obj.size / 2 <= config.tunnelBottomY;

      // In medium/hard: if inside tunnel and NOT revealed by X-ray, hide it!
      const isHiddenByTunnel = isInsideTunnel && !isXRayActive && obj.state === 'falling';

      if (!isHiddenByTunnel) {
        ctx.save();
        ctx.translate(laneCenterX, obj.y);

        // Glow effect
        ctx.shadowBlur = obj.state === 'stopped' ? 24 : 14;
        ctx.shadowColor = obj.color;

        // Shape drawing
        ctx.fillStyle = obj.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;

        if (obj.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, obj.size / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Internal shine
          ctx.beginPath();
          ctx.arc(-obj.size * 0.15, -obj.size * 0.15, obj.size * 0.15, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
          ctx.fill();
        } else if (obj.shape === 'square') {
          const half = obj.size / 2;
          ctx.beginPath();
          ctx.roundRect(-half, -half, obj.size, obj.size, 10);
          ctx.fill();
          ctx.stroke();

          // Internal border
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
          ctx.lineWidth = 2;
          ctx.strokeRect(-half + 6, -half + 6, obj.size - 12, obj.size - 12);
        } else if (obj.shape === 'triangle') {
          const r = obj.size / 2;
          ctx.beginPath();
          ctx.moveTo(0, -r * 1.15);
          ctx.lineTo(r, r * 0.85);
          ctx.lineTo(-r, r * 0.85);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (obj.shape === 'hexagon') {
          const r = obj.size / 2;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const angle = (i * Math.PI) / 3;
            const x = r * Math.cos(angle);
            const y = r * Math.sin(angle);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();

        // Speed tag over object when falling and visible
        if (obj.state === 'falling' && !isInsideTunnel) {
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.fillText(obj.name, laneCenterX, obj.y - obj.size / 2 - 10);
        }

        // Result distance badge if stopped
        if (obj.state === 'stopped' && obj.result) {
          const res = obj.result;
          ctx.save();
          ctx.font = 'bold 14px system-ui, sans-serif';
          ctx.textAlign = 'center';

          const badgeText =
            res.distancePx >= 0
              ? `🎯 ${res.distancePx} px (+${res.points})`
              : `❌ ${Math.abs(res.distancePx)} px pasado`;

          const textWidth = ctx.measureText(badgeText).width;
          const badgeY = obj.y + obj.size / 2 + 18;

          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.strokeStyle = res.distancePx >= 0 ? '#10b981' : '#ef4444';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(laneCenterX - textWidth / 2 - 10, badgeY - 14, textWidth + 20, 24, 6);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = res.distancePx >= 0 ? '#34d399' : '#f87171';
          ctx.fillText(badgeText, laneCenterX, badgeY + 3);
          ctx.restore();
        }
      }
    });

    // 4. Render Tunnel
    if (config.hasTunnel) {
      ctx.save();
      const tTop = config.tunnelTopY;
      const tH = config.tunnelHeight;

      // Tunnel exterior metallic casing
      const casingGrad = ctx.createLinearGradient(0, tTop, 0, tTop + tH);
      casingGrad.addColorStop(0, 'rgba(15, 23, 42, 0.96)');
      casingGrad.addColorStop(0.5, 'rgba(3, 7, 18, 0.99)');
      casingGrad.addColorStop(1, 'rgba(15, 23, 42, 0.95)');

      // If X-Ray active: make tunnel transparent with cyber grid!
      if (isXRayActive) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      } else {
        ctx.fillStyle = casingGrad;
      }

      ctx.fillRect(20, tTop, width - 40, tH);

      // Tunnel Neon Portal Entrance at Top
      ctx.shadowBlur = 18;
      ctx.shadowColor = '#38bdf8';
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(16, tTop, width - 32, 10);

      // Cyber hazard stripes at entrance
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#38bdf8';
      for (let x = 24; x < width - 24; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, tTop);
        ctx.lineTo(x + 14, tTop);
        ctx.lineTo(x + 4, tTop + 10);
        ctx.lineTo(x - 10, tTop + 10);
        ctx.closePath();
        ctx.fill();
      }

      // Entrance banner badge
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.fillStyle = '#0369a1';
      ctx.textAlign = 'center';
      const entranceLabel = difficulty === 'hard'
        ? '⚡ GRAN TÚNEL A CIEGAS (CALCULA EN TU MENTE) ⚡'
        : '🕶️ ENTRADA DEL TÚNEL · ZONA A CIEGAS 🕶️';
      ctx.fillText(entranceLabel, width / 2, tTop - 12);

      // Cyber grid lines inside tunnel (aesthetic)
      ctx.strokeStyle = isXRayActive ? 'rgba(56, 189, 248, 0.4)' : 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 1;
      for (let y = tTop + 25; y < tTop + tH; y += 35) {
        ctx.beginPath();
        ctx.moveTo(20, y);
        ctx.lineTo(width - 20, y);
        ctx.stroke();
      }

      // Lateral neon borders for the tunnel
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#0284c7';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(20, tTop, width - 40, tH);

      // X-Ray Indicator badge if active
      if (isXRayActive) {
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillStyle = '#38bdf8';
        ctx.textAlign = 'center';
        ctx.fillText('📡 VISIÓN DE RAYOS X (REVELANDO POSICIÓN)', width / 2, tTop + 30);
      }

      ctx.restore();
    }

    // 5. Checkered Finish Line at the bottom
    ctx.save();
    const checkerSize = 14;
    const numRows = Math.floor(FINISH_LINE_HEIGHT / checkerSize);
    const numCols = Math.ceil((width - 40) / checkerSize);

    for (let row = 0; row < numRows; row++) {
      for (let col = 0; col < numCols; col++) {
        const isBlack = (row + col) % 2 === 0;
        ctx.fillStyle = isBlack ? '#000000' : '#ffffff';
        ctx.fillRect(20 + col * checkerSize, FINISH_LINE_Y + row * checkerSize, checkerSize, checkerSize);
      }
    }

    // Neon Finish Line Border Header
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#f59e0b';
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(16, FINISH_LINE_Y - 4, width - 32, 5);

    // Neon Finish Line Border Footer
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(16, FINISH_LINE_Y + FINISH_LINE_HEIGHT, width - 32, 4);
    ctx.restore();

    // 6. Real-time In-Game Feedback Banner (Top center)
    if (feedbackMessageRef.current && now < feedbackMessageRef.current.until) {
      const fb = feedbackMessageRef.current;
      ctx.save();
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const bannerWidth = ctx.measureText(fb.text).width + 36;
      const bannerY = 60;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
      ctx.strokeStyle = fb.color;
      ctx.lineWidth = 2.5;
      ctx.shadowBlur = 16;
      ctx.shadowColor = fb.color;
      ctx.beginPath();
      ctx.roundRect(width / 2 - bannerWidth / 2, bannerY - 18, bannerWidth, 36, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = fb.color;
      ctx.shadowBlur = 0;
      ctx.fillText(fb.text, width / 2, bannerY + 6);
      ctx.restore();
    }
  };

  // Canvas Click / Tap Handler
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (gameState !== 'PLAYING') return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / rect.width;
    const clickX = (e.clientX - rect.left) * scaleX;

    if (difficulty === 'hard') {
      // Determine which lane was clicked
      if (clickX < CANVAS_WIDTH / 2) {
        handleStop(0); // Left lane
      } else {
        handleStop(1); // Right lane
      }
    } else {
      handleStop();
    }
  };

  return (
    <div className="flex flex-col items-center w-full mx-auto pb-12 text-white font-sans select-none">
      {/* Top Header Bar */}
      <div className="w-full flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-2xl p-3 sm:p-4 shadow-lg mb-6">
        {/* Left: Back & Title */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            onClick={() => {
              clearAllTimeouts();
              sound.playClick();
              onBackToMenu();
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-bold text-sm transition-colors cursor-pointer"
            aria-label={t.common.backToMenu}
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline">{t.common.backToMenu}</span>
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight truncate">
                El Túnel
              </h2>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider ${
                difficulty === 'easy'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  : difficulty === 'medium'
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                  : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
              }`}>
                {difficulty === 'easy' ? 'Fácil' : difficulty === 'medium' ? 'Medio' : 'Difícil'}
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">
              {difficulty === 'easy'
                ? 'Pista abierta · Velocidad pausada · Calcula el frenado'
                : difficulty === 'medium'
                ? 'Túnel a ciegas · Estima la velocidad mentalmente'
                : 'Gran túnel medio circuito · 2 objetos simultáneos'}
            </p>
          </div>
        </div>

        {/* Right: Rules Help, Score, Lives */}
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5 shrink-0 ml-auto">
          <button
            onClick={() => setShowHelp(true)}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-amber-400 rounded-xl transition-colors cursor-pointer"
            title="Cómo jugar"
          >
            <HelpCircle className="w-5 h-5" />
          </button>

          {gameState === 'PLAYING' && (
            <>
              {/* Round */}
              <div className="text-center hidden sm:block">
                <span className="text-xs text-slate-400 uppercase font-semibold">Ronda</span>
                <div className="text-base sm:text-lg font-black text-slate-200">
                  {round} / {totalRounds}
                </div>
              </div>

              {/* Lives */}
              <div className="flex items-center gap-1">
                {[1, 2, 3].map(i => (
                  <Heart
                    key={i}
                    className={`w-6 h-6 transition-transform ${
                      i <= lives ? 'fill-rose-500 text-rose-500 scale-100' : 'fill-slate-800 text-slate-700 scale-90'
                    }`}
                  />
                ))}
              </div>

              {/* Score */}
              <div className="text-right">
                <span className="text-xs text-slate-400 uppercase font-semibold">Puntos</span>
                <div className="text-xl sm:text-2xl font-black text-amber-400 font-mono">
                  {score}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Main Game Screen */}
      <div className="relative w-full max-w-[600px] flex flex-col items-center">
        {/* SETUP: la pantalla de inicio va FUERA del marco 6/7 del lienzo.
            Antes se dibujaba encima (absolute inset-0) de un marco de 455 px de
            alto, pero su contenido mide ~550 px: el botón COMENZAR quedaba fuera
            del marco y no había forma de pulsarlo en móvil. */}
        {gameState === 'SETUP' && (
          <div className="w-full rounded-3xl border-2 border-slate-700 bg-slate-950/90 p-4 sm:p-6 flex flex-col items-center text-center gap-3 sm:gap-6 animate-in fade-in">
              <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl bg-cyan-500/20 border-2 border-cyan-400 flex items-center justify-center shadow-lg shadow-cyan-500/20">
                <Sparkles className="w-7 h-7 sm:w-10 sm:h-10 text-cyan-400" />
              </div>

              <div className="space-y-1 sm:space-y-2 max-w-md">
                <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight">El Túnel</h3>
                <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                  {longDescription}
                </p>
              </div>

              {/* Speed reference legend */}
              <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3 sm:p-4 w-full max-w-sm grid grid-cols-2 gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-left">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-cyan-400 shadow-sm shadow-cyan-400" />
                  <span className="text-slate-200"><strong>Círculo:</strong> Rápido ⚡</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-purple-500 rounded-sm" />
                  <span className="text-slate-200"><strong>Triángulo:</strong> Ágil ▲</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-amber-400 rounded-sm" />
                  <span className="text-slate-200"><strong>Cuadrado:</strong> Medio ■</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-emerald-500 rounded-sm" />
                  <span className="text-slate-200"><strong>Hexágono:</strong> Pausado ⬡</span>
                </div>
              </div>

              {/* Difficulty Selector */}
              <div className="space-y-2 w-full max-w-sm">
                <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">
                  Elige Dificultad
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['easy', 'medium', 'hard'] as DifficultyLevel[]).map(diff => (
                    <button
                      key={diff}
                      onClick={() => setDifficulty(diff)}
                      className={`py-3 px-2 rounded-xl font-black text-sm uppercase transition-all cursor-pointer ${
                        difficulty === diff
                          ? diff === 'easy'
                            ? 'bg-emerald-500 text-slate-950 ring-2 ring-emerald-300'
                            : diff === 'medium'
                            ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-200'
                            : 'bg-rose-500 text-white ring-2 ring-rose-300'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      {diff === 'easy' ? 'Fácil' : diff === 'medium' ? 'Medio' : 'Difícil'}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-400 pt-1">
                  {difficulty === 'easy' && 'Sin túnel · Velocidad lenta · 1 objeto a la vez'}
                  {difficulty === 'medium' && 'Túnel a ciegas antes de la meta · Cálculo mental'}
                  {difficulty === 'hard' && 'Túnel gigante (media pantalla) · 2 objetos a la vez'}
                </p>
              </div>

              {/* Big Start Button */}
              <button
                onClick={() => startGame()}
                className="w-full max-w-sm py-4 px-8 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xl rounded-2xl shadow-xl shadow-amber-400/20 active:scale-98 transition-all flex items-center justify-center gap-3 cursor-pointer"
              >
                <Play className="w-6 h-6 fill-slate-950" />
                <span>COMENZAR PARTIDA</span>
              </button>
            </div>
        )}

        {/* CANVAS + RESULTADO: solo se monta durante la partida.
            El lienzo 6/7 no se muestra en la pantalla de inicio (es lo que la
            convertía en una "card" con los botones recortados). */}
        {(gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'SUMMARY') && (
          <div className="relative w-full aspect-[6/7] rounded-3xl overflow-hidden shadow-2xl border-2 border-slate-700 bg-slate-950">
            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              onClick={handleCanvasClick}
              className="w-full h-full cursor-pointer block"
            />

            {/* SUMMARY SCREEN */}
          {gameState === 'SUMMARY' && (
            <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-md overflow-y-auto flex flex-col items-center p-4 sm:p-6 text-center gap-4 animate-in zoom-in-95">
              <div className="w-20 h-20 rounded-full bg-amber-400/20 border-2 border-amber-400 flex items-center justify-center shadow-lg shadow-amber-400/20">
                <Trophy className="w-10 h-10 text-amber-400" />
              </div>

              <div className="space-y-1">
                <h3 className="text-3xl font-black text-white">¡Partida Completada!</h3>
                <p className="text-slate-300 text-sm">
                  {lives === 0 ? 'Te has quedado sin vidas, ¡buen intento!' : '¡Excelente cálculo y sincronización!'}
                </p>
              </div>

              {/* Star Rating */}
              <div className="flex items-center gap-2 text-3xl">
                {[1, 2, 3].map(s => (
                  <span key={s} className={s <= stars ? 'opacity-100 scale-110' : 'opacity-30 grayscale'}>
                    ⭐
                  </span>
                ))}
              </div>

              {/* Stats Breakdown Box */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 w-full max-w-sm space-y-3 text-left">
                <div className="flex justify-between items-center pb-2 border-b border-slate-800">
                  <span className="text-slate-400 text-sm">Puntuación Final:</span>
                  <span className="text-2xl font-black text-amber-400 font-mono">{score} pts</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-800">
                  <span className="text-slate-400 text-sm">Dificultad:</span>
                  <span className="text-sm font-bold text-slate-200 uppercase">{difficulty}</span>
                </div>
                {bestProximity !== null && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 text-sm">Mejor Frenada:</span>
                    <span className="text-sm font-black text-emerald-400">
                      ¡A solo {bestProximity} px de la meta! 🎯
                    </span>
                  </div>
                )}
              </div>

              {/* Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 w-full max-w-sm">
                <button
                  onClick={() => startGame()}
                  className="flex-1 py-3.5 px-6 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-lg rounded-xl shadow-lg active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-5 h-5" />
                  <span>Jugar Otra Vez</span>
                </button>
                <button
                  onClick={() => {
                    clearAllTimeouts();
                    sound.playClick();
                    onBackToMenu();
                  }}
                  className="py-3.5 px-6 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl transition-all cursor-pointer"
                >
                  Volver al Menú
                </button>
              </div>
            </div>
          )}
        </div>
        )}

        {/* BOTTOM BIG ACCESSIBLE CONTROLS */}
        {gameState === 'PLAYING' && (
          <div className="w-full mt-3">
            {difficulty === 'hard' ? (
              // 2 Lane buttons for Hard Mode
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleStop(0)}
                  className="py-5 px-4 bg-gradient-to-r from-cyan-600 to-cyan-500 hover:from-cyan-500 hover:to-cyan-400 active:scale-98 text-slate-950 font-black text-lg sm:text-xl rounded-2xl shadow-xl shadow-cyan-500/20 transition-all flex flex-col items-center justify-center gap-1 cursor-pointer border-2 border-cyan-300"
                >
                  <span>🛑 FRENAR CARRIL 1</span>
                  <span className="text-xs font-bold text-cyan-950 opacity-90">(Tecla A o 1 · Lado Izquierdo)</span>
                </button>
                <button
                  onClick={() => handleStop(1)}
                  className="py-5 px-4 bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400 active:scale-98 text-white font-black text-lg sm:text-xl rounded-2xl shadow-xl shadow-purple-500/20 transition-all flex flex-col items-center justify-center gap-1 cursor-pointer border-2 border-purple-300"
                >
                  <span>🛑 FRENAR CARRIL 2</span>
                  <span className="text-xs font-bold text-purple-100 opacity-90">(Tecla D o 2 · Lado Derecho)</span>
                </button>
              </div>
            ) : (
              // 1 Big Unified Stop Button for Easy & Medium
              <button
                onClick={() => handleStop()}
                className="w-full py-5 px-6 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:from-amber-300 hover:to-amber-400 active:scale-98 text-slate-950 font-black text-xl sm:text-2xl rounded-2xl shadow-xl shadow-amber-400/25 transition-all flex items-center justify-center gap-3 cursor-pointer border-2 border-amber-200"
              >
                <span className="text-2xl sm:text-3xl">🛑</span>
                <span>¡FRENAR OBJETO AHORA!</span>
                <span className="hidden sm:inline text-xs font-extrabold uppercase px-2.5 py-1 bg-slate-950/20 rounded-lg">
                  (O pulsa ESPACIO / Haz clic)
                </span>
              </button>
            )}
          </div>
        )}

        {/* PARTIDA EN PAUSA: al cambiar de app o bloquear la pantalla.
            Va debajo del lienzo (no encima) para no tapar el juego si se reanuda. */}
        {gameState === 'PAUSED' && (
          <div className="w-full mt-3 rounded-2xl bg-slate-900/95 border-2 border-slate-700 p-5 sm:p-6 flex flex-col items-center text-center gap-3 sm:gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center">
              <Play className="w-7 h-7 text-amber-400 fill-current" />
            </div>
            <div className="space-y-1">
              <h3 className="text-2xl font-black text-white">Partida en pausa</h3>
              <p className="text-slate-300 text-sm">
                Has salido de la aplicación. Pulsa para seguir en la ronda {round}.
              </p>
            </div>
            <button
              onClick={() => {
                sound.playClick();
                setGameState('PLAYING');
              }}
              className="w-full max-w-xs py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-lg rounded-2xl shadow-xl active:scale-98 transition-all cursor-pointer"
            >
              CONTINUAR
            </button>
          </div>
        )}
      </div>

      {/* HOW TO PLAY MODAL */}
      {showHelp && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 sm:p-8 max-w-lg w-full space-y-5 shadow-2xl text-left animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-xl">
                <HelpCircle className="w-6 h-6" />
                <span>Instrucciones de «El Túnel»</span>
              </div>
              <button
                onClick={() => setShowHelp(false)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-full bg-amber-400 text-slate-950 font-black flex items-center justify-center shrink-0">
                  1
                </div>
                <p>
                  <strong>El objetivo:</strong> Los objetos descienden hacia la línea de meta a cuadros al final de la pantalla. Tienes que frenarlos <strong>lo más cerca posible</strong> de la meta, pero <strong>sin llegar a tocarla ni pasarte</strong>.
                </p>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-full bg-cyan-400 text-slate-950 font-black flex items-center justify-center shrink-0">
                  2
                </div>
                <p>
                  <strong>Diferentes velocidades:</strong> Cada forma tiene su ritmo:
                  <br />
                  ⚡ <strong>Círculo:</strong> El más rápido de todos.
                  <br />
                  ▲ <strong>Triángulo:</strong> Ágil y ligero.
                  <br />
                  ■ <strong>Cuadrado:</strong> Velocidad moderada constante.
                  <br />
                  ⬡ <strong>Hexágono:</strong> Más pausado y tranquilo.
                </p>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-full bg-purple-400 text-slate-950 font-black flex items-center justify-center shrink-0">
                  3
                </div>
                <p>
                  <strong>Niveles:</strong>
                  <br />
                  • <strong>Fácil:</strong> Pista visible completa y velocidad tranquila.
                  <br />
                  • <strong>Medio:</strong> Antes de la meta hay un <strong>túnel a ciegas</strong>. Tienes que calcular mentalmente cuándo va a salir.
                  <br />
                  • <strong>Difícil:</strong> El túnel ocupa casi media pantalla y aparecen objetos <strong>de dos en dos</strong> a distintas velocidades.
                </p>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-full bg-emerald-400 text-slate-950 font-black flex items-center justify-center shrink-0">
                  4
                </div>
                <p>
                  <strong>Controles:</strong> Pulsa el botón grande de frenar, haz clic directamente en la pantalla, o pulsa la <strong>barra espaciadora</strong> (o teclas A / D para los 2 carriles en Difícil).
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowHelp(false)}
              className="w-full py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl cursor-pointer"
            >
              ¡Entendido, a jugar!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
