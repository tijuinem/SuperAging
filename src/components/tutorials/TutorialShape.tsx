import React from 'react';

export type ShapeType = 'circle' | 'square' | 'triangle' | 'hexagon';

export interface ShapeConfig {
  type: ShapeType;
  color: string;
  glowColor: string;
  name: string;
}

export const TUTORIAL_SHAPES: Record<ShapeType, ShapeConfig> = {
  circle: {
    type: 'circle',
    color: '#06b6d4', // Cyan neon
    glowColor: 'rgba(6, 182, 212, 0.4)',
    name: 'Círculo Cian',
  },
  square: {
    type: 'square',
    color: '#f59e0b', // Amber gold
    glowColor: 'rgba(245, 158, 11, 0.4)',
    name: 'Cuadrado Dorado',
  },
  triangle: {
    type: 'triangle',
    color: '#a855f7', // Violet
    glowColor: 'rgba(168, 85, 247, 0.4)',
    name: 'Triángulo Violeta',
  },
  hexagon: {
    type: 'hexagon',
    color: '#10b981', // Emerald
    glowColor: 'rgba(16, 185, 129, 0.4)',
    name: 'Hexágono Esmeralda',
  },
};

interface TutorialShapeProps {
  type: ShapeType;
  size?: number;
  className?: string;
  onClick?: (e: React.MouseEvent | React.TouchEvent) => void;
  onPointerDown?: (e: React.PointerEvent) => void;
  style?: React.CSSProperties;
}

export const TutorialShape: React.FC<TutorialShapeProps> = ({
  type,
  size = 64,
  className = '',
  onClick,
  onPointerDown,
  style = {},
}) => {
  const shape = TUTORIAL_SHAPES[type];

  return (
    <div
      onClick={onClick}
      onPointerDown={onPointerDown}
      role="button"
      tabIndex={0}
      style={{
        width: size,
        height: size,
        touchAction: 'manipulation',
        ...style,
      }}
      className={`inline-flex items-center justify-center cursor-pointer select-none transition-transform hover:scale-105 active:scale-95 ${className}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 60 60"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-lg filter pointer-events-none"
      >
        {type === 'circle' && (
          <>
            <circle
              cx="30"
              cy="30"
              r="24"
              fill={shape.color}
              stroke="#ffffff"
              strokeWidth="2.5"
            />
            <circle cx="23" cy="23" r="6" fill="#ffffff" fillOpacity="0.4" />
          </>
        )}

        {type === 'square' && (
          <>
            <rect
              x="8"
              y="8"
              width="44"
              height="44"
              rx="9"
              fill={shape.color}
              stroke="#ffffff"
              strokeWidth="2.5"
            />
            <rect
              x="14"
              y="14"
              width="10"
              height="10"
              rx="3"
              fill="#ffffff"
              fillOpacity="0.35"
            />
          </>
        )}

        {type === 'triangle' && (
          <>
            <polygon
              points="30,8 53,50 7,50"
              fill={shape.color}
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="30" cy="28" r="5" fill="#ffffff" fillOpacity="0.35" />
          </>
        )}

        {type === 'hexagon' && (
          <>
            <polygon
              points="30,7 51,19 51,43 30,55 9,43 9,19"
              fill={shape.color}
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="30" cy="30" r="6" fill="#ffffff" fillOpacity="0.35" />
          </>
        )}
      </svg>
    </div>
  );
};
