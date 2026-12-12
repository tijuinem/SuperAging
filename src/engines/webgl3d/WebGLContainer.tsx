import React, { useRef, useEffect, useState, useCallback } from 'react';
import { AlertCircle } from 'lucide-react';

interface WebGLContainerProps {
  className?: string;
  onContextReady?: (gl: WebGLRenderingContext | WebGL2RenderingContext, canvas: HTMLCanvasElement) => () => void; // returns cleanup function
  children?: React.ReactNode;
}

/**
 * Checks WebGL / WebGL2 hardware support on the client machine.
 */
export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Robust WebGL / 3D Canvas Host.
 * Handles WebGL context creation, high-DPI resolution, context loss recovery, and memory cleanup.
 */
export const WebGLContainer: React.FC<WebGLContainerProps> = ({
  className = '',
  onContextReady,
  children,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isSupported, setIsSupported] = useState<boolean>(true);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const cleanupFnRef = useRef<(() => void) | null>(null);

  const initWebGL = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!isWebGLAvailable()) {
      setIsSupported(false);
      return;
    }

    const gl =
      canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl', { alpha: false, antialias: true });

    if (!gl) {
      setIsSupported(false);
      return;
    }

    // Set pixel ratio
    const dpr = Math.min(window.devicePixelRatio || 1, 2); // Cap at 2 to preserve GPU on older machines
    const rect = canvas.getBoundingClientRect();
    canvas.width = (rect.width || 800) * dpr;
    canvas.height = (rect.height || 600) * dpr;

    if (onContextReady) {
      if (cleanupFnRef.current) cleanupFnRef.current();
      cleanupFnRef.current = onContextReady(gl as WebGLRenderingContext, canvas);
    }
  }, [onContextReady]);

  useEffect(() => {
    initWebGL();

    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };

    const handleContextRestored = () => {
      setContextLost(false);
      initWebGL();
    };

    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    return () => {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      if (cleanupFnRef.current) {
        cleanupFnRef.current();
        cleanupFnRef.current = null;
      }
    };
  }, [initWebGL]);

  if (!isSupported) {
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-slate-900 rounded-3xl border border-slate-800 text-center space-y-3">
        <AlertCircle className="w-10 h-10 text-amber-400" />
        <h3 className="text-xl font-bold text-white">Aceleración 3D no disponible</h3>
        <p className="text-sm text-slate-300 max-w-md">
          Tu navegador o tarjeta gráfica no tiene aceleración WebGL activada. Los juegos en 2D y clásicos siguen estando totalmente disponibles.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full min-h-[400px] overflow-hidden rounded-3xl bg-slate-950 border-2 border-slate-800 shadow-2xl ${className}`}
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block touch-none select-none"
      />
      {contextLost && (
        <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center text-amber-300 font-bold p-4 text-center">
          Restaurando motor 3D...
        </div>
      )}
      {children}
    </div>
  );
};
