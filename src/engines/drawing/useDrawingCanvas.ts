import { useRef, useState, useCallback, useEffect } from 'react';

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export interface Stroke {
  points: Point[];
  color: string;
  width: number;
  isEraser?: boolean;
}

export interface DrawingOptions {
  strokeColor?: string;
  strokeWidth?: number;
  backgroundColor?: string;
}

/**
 * Freehand Drawing Hook with quadratic curve smoothing and undo/redo history.
 * Built for chalkboard, handwriting, calligraphy, and drawing mini-games.
 */
export function useDrawingCanvas(options: DrawingOptions = {}) {
  const {
    strokeColor = '#f59e0b', // Default warm amber
    strokeWidth = 6,
    backgroundColor = '#0f172a',
  } = options;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const currentStrokeRef = useRef<Stroke | null>(null);
  const historyRef = useRef<Stroke[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [currentColor, setCurrentColor] = useState(strokeColor);
  const [currentWidth, setCurrentWidth] = useState(strokeWidth);
  const [isEraser, setIsEraser] = useState(false);

  // Redraw all strokes cleanly
  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    historyRef.current.forEach(stroke => {
      if (stroke.points.length < 2) return;

      ctx.beginPath();
      ctx.strokeStyle = stroke.isEraser ? backgroundColor : stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);

      for (let i = 1; i < stroke.points.length - 1; i++) {
        const xc = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
        const yc = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
        ctx.quadraticCurveTo(stroke.points[i].x, stroke.points[i].y, xc, yc);
      }

      const lastPoint = stroke.points[stroke.points.length - 1];
      ctx.lineTo(lastPoint.x, lastPoint.y);
      ctx.stroke();
    });

    ctx.restore();
  }, [backgroundColor]);

  const startDrawing = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    isDrawingRef.current = true;
    canvas.setPointerCapture(e.pointerId);

    const newStroke: Stroke = {
      points: [{ x, y }],
      color: currentColor,
      width: isEraser ? currentWidth * 2.5 : currentWidth,
      isEraser,
    };

    currentStrokeRef.current = newStroke;
    historyRef.current.push(newStroke);
    setCanUndo(true);
  }, [currentColor, currentWidth, isEraser]);

  const draw = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !currentStrokeRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    currentStrokeRef.current.points.push({ x, y });
    redraw();
  }, [redraw]);

  const stopDrawing = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    currentStrokeRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
  }, []);

  const undo = useCallback(() => {
    if (historyRef.current.length > 0) {
      historyRef.current.pop();
      setCanUndo(historyRef.current.length > 0);
      redraw();
    }
  }, [redraw]);

  const clear = useCallback(() => {
    historyRef.current = [];
    setCanUndo(false);
    redraw();
  }, [redraw]);

  const getImageDataUrl = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return '';
    return canvas.toDataURL('image/png');
  }, []);

  // Initial draw
  useEffect(() => {
    redraw();
  }, [redraw]);

  return {
    canvasRef,
    handlers: {
      onPointerDown: startDrawing,
      onPointerMove: draw,
      onPointerUp: stopDrawing,
      onPointerCancel: stopDrawing,
    },
    tools: {
      currentColor,
      setCurrentColor,
      currentWidth,
      setCurrentWidth,
      isEraser,
      setIsEraser,
      undo,
      clear,
      canUndo,
      getImageDataUrl,
      redraw,
    },
  };
}
