import { useEffect, useRef, useState, useCallback } from 'react';

export interface GameLoopOptions {
  fpsLimit?: number; // Optional cap (e.g. 60)
  autoStart?: boolean;
}

export interface GameLoopState {
  isRunning: boolean;
  fps: number;
  pause: () => void;
  resume: () => void;
  toggle: () => void;
}

/**
 * High-performance 2D game loop hook.
 * Handles variable delta-time, tab throttling clamping, and FPS tracking.
 */
export function useGameLoop(
  callback: (dt: number, totalTime: number) => void,
  options: GameLoopOptions = {}
): GameLoopState {
  const { autoStart = true } = options;
  const [isRunning, setIsRunning] = useState<boolean>(autoStart);
  const [fps, setFps] = useState<number>(60);

  const reqIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const totalTimeRef = useRef<number>(0);
  const frameCountRef = useRef<number>(0);
  const lastFpsUpdateRef = useRef<number>(0);
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  const loop = useCallback((currentTime: number) => {
    if (!lastTimeRef.current) {
      lastTimeRef.current = currentTime;
      lastFpsUpdateRef.current = currentTime;
    }

    // Delta time in seconds, clamped to 0.1s to avoid physics tunneling when window is defocused
    let dt = (currentTime - lastTimeRef.current) / 1000;
    if (dt > 0.1) dt = 0.1;
    lastTimeRef.current = currentTime;
    totalTimeRef.current += dt;

    // Calculate FPS every 500ms
    frameCountRef.current++;
    if (currentTime - lastFpsUpdateRef.current >= 500) {
      const calculatedFps = Math.round(
        (frameCountRef.current * 1000) / (currentTime - lastFpsUpdateRef.current)
      );
      setFps(calculatedFps);
      frameCountRef.current = 0;
      lastFpsUpdateRef.current = currentTime;
    }

    callbackRef.current(dt, totalTimeRef.current);

    reqIdRef.current = requestAnimationFrame(loop);
  }, []);

  const pause = useCallback(() => {
    setIsRunning(false);
    if (reqIdRef.current) {
      cancelAnimationFrame(reqIdRef.current);
      reqIdRef.current = null;
    }
  }, []);

  const resume = useCallback(() => {
    setIsRunning(true);
    lastTimeRef.current = 0;
  }, []);

  const toggle = useCallback(() => {
    if (isRunning) pause();
    else resume();
  }, [isRunning, pause, resume]);

  useEffect(() => {
    if (isRunning) {
      reqIdRef.current = requestAnimationFrame(loop);
    }
    return () => {
      if (reqIdRef.current) {
        cancelAnimationFrame(reqIdRef.current);
      }
    };
  }, [isRunning, loop]);

  return { isRunning, fps, pause, resume, toggle };
}
