import React, { useEffect, useRef } from 'react';
import { RotateCcw, Trash2, Edit3, Eraser } from 'lucide-react';
import { useDrawingCanvas } from './useDrawingCanvas';
import { sound } from '../../services/sound';

interface DrawingBoardProps {
  width?: number;
  height?: number;
  className?: string;
  guidePrompt?: string; // e.g. "Dibuja un círculo" or "Escribe tu nombre"
  onDrawEnd?: (imageDataUrl: string) => void;
  children?: React.ReactNode;
}

const PALETTE = [
  { name: 'Oro', color: '#fbbf24' },
  { name: 'Blanco', color: '#f8fafc' },
  { name: 'Esmeralda', color: '#34d399' },
  { name: 'Cielo', color: '#38bdf8' },
];

export const DrawingBoard: React.FC<DrawingBoardProps> = ({
  width = 720,
  height = 420,
  className = '',
  guidePrompt,
  onDrawEnd,
  children,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { canvasRef, handlers, tools } = useDrawingCanvas({
    strokeWidth: 6,
    backgroundColor: '#090d16',
  });

  // Keep canvas resolution synced to logical container size
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.width = width;
      canvas.height = height;
      tools.redraw();
    }
  }, [width, height, canvasRef, tools]);

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    handlers.onPointerUp(e);
    if (onDrawEnd) {
      onDrawEnd(tools.getImageDataUrl());
    }
  };

  return (
    <div
      ref={containerRef}
      className={`flex flex-col space-y-4 max-w-3xl mx-auto w-full bg-slate-900/90 p-4 sm:p-6 rounded-3xl border border-slate-800 shadow-2xl ${className}`}
    >
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        {/* Tool selector */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              sound.playClick();
              tools.setIsEraser(false);
            }}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              !tools.isEraser
                ? 'bg-amber-400 text-slate-950 shadow-md'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
            }`}
          >
            <Edit3 className="w-4 h-4" />
            <span>Lápiz</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              tools.setIsEraser(true);
            }}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              tools.isEraser
                ? 'bg-amber-400 text-slate-950 shadow-md'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
            }`}
          >
            <Eraser className="w-4 h-4" />
            <span>Borrador</span>
          </button>
        </div>

        {/* Color Palette (disabled in eraser mode) */}
        {!tools.isEraser && (
          <div className="flex items-center gap-2 bg-slate-800/80 p-1.5 rounded-xl border border-slate-700">
            {PALETTE.map(item => (
              <button
                key={item.color}
                onClick={() => {
                  sound.playClick();
                  tools.setCurrentColor(item.color);
                }}
                title={item.name}
                aria-label={item.name}
                style={{ backgroundColor: item.color }}
                className={`w-7 h-7 rounded-lg transition-transform cursor-pointer border ${
                  tools.currentColor === item.color
                    ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-slate-900 border-white'
                    : 'border-transparent opacity-80 hover:opacity-100'
                }`}
              />
            ))}
          </div>
        )}

        {/* Actions (Deshacer, Borrar Todo) */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              sound.playClick();
              tools.undo();
            }}
            disabled={!tools.canUndo}
            title="Deshacer último trazo"
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-sm font-semibold rounded-xl border border-slate-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline">Deshacer</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              tools.clear();
            }}
            title="Borrar toda la pizarra"
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-rose-300 text-sm font-semibold rounded-xl border border-slate-700 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4 text-rose-400" />
            <span className="hidden sm:inline">Limpiar</span>
          </button>
        </div>
      </div>

      {guidePrompt && (
        <div className="text-center py-1">
          <span className="text-base sm:text-lg font-bold text-amber-300 bg-amber-400/10 px-4 py-1 rounded-full border border-amber-400/20">
            {guidePrompt}
          </span>
        </div>
      )}

      {/* Chalkboard Canvas Area */}
      <div className="relative rounded-2xl overflow-hidden border-2 border-slate-700 bg-[#090d16] shadow-inner select-none">
        <canvas
          ref={canvasRef}
          onPointerDown={handlers.onPointerDown}
          onPointerMove={handlers.onPointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlers.onPointerCancel}
          style={{ width: '100%', height: 'auto', aspectRatio: `${width} / ${height}` }}
          className="block w-full touch-none cursor-crosshair"
        />
        {children}
      </div>
    </div>
  );
};
