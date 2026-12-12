import React, { useRef, useEffect, useCallback } from 'react';

interface CanvasViewportProps {
  width?: number; // logical width (e.g. 800)
  height?: number; // logical height (e.g. 600)
  className?: string;
  onDraw?: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
  onCanvasReady?: (canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) => void;
  children?: React.ReactNode;
}

/**
 * High-DPI responsive canvas wrapper.
 * Ensures crisp rendering without pixel blur on Retina, 4K, and Windows High-DPI screens.
 */
export const CanvasViewport: React.FC<CanvasViewportProps> = ({
  width = 800,
  height = 600,
  className = '',
  onDraw,
  onCanvasReady,
  children,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const setupDPI = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    canvas.style.aspectRatio = `${width} / ${height}`;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
      if (onCanvasReady) {
        onCanvasReady(canvas, ctx);
      }
    }
  }, [width, height, onCanvasReady]);

  useEffect(() => {
    setupDPI();
    window.addEventListener('resize', setupDPI);
    return () => window.removeEventListener('resize', setupDPI);
  }, [setupDPI]);

  useEffect(() => {
    if (!onDraw) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    onDraw(ctx, width, height);
  }, [onDraw, width, height]);

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl bg-slate-950 border-2 border-slate-800 shadow-2xl ${className}`}>
      <canvas
        ref={canvasRef}
        className="block w-full touch-none select-none"
      />
      {children}
    </div>
  );
};
