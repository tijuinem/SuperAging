import React, { useEffect, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { sound } from '../services/sound';

/**
 * Pantalla completa para la zona de juego.
 *
 * - Va sobre un contenedor que incluye el lienzo Y los controles del juego
 *   (ALETEAR, FRENAR CARRIL, etc.); poner solo el <canvas> dejaría fuera los
 *   botones táctiles y el juego sería injugable en móvil.
 * - Usa la API estándar con prefijo webkit (iPadOS/Safari antiguos).
 * - En escritorio y Electron también funciona; si el navegador no lo permite
 *   (iframe sin allowfullscreen, etc.) el botón no aparece y no se altera nada.
 * - La pausa al ocultar la pestaña y el Wake Lock siguen funcionando igual:
 *   el fullscreen no cambia `visibilityState`.
 */

type FsDocument = {
  fullscreenElement?: Element | null;
  webkitFullscreenElement?: Element | null;
  exitFullscreen?: () => Promise<void>;
  webkitExitFullscreen?: () => Promise<void> | void;
  fullscreenEnabled?: boolean;
};

type FsTarget = {
  requestFullscreen?: (options?: FullscreenOptions) => Promise<void>;
  webkitRequestFullscreen?: () => Promise<void> | void;
};

function fsDoc(): FsDocument {
  return document as unknown as FsDocument;
}

function fsElement(): Element | null {
  const d = fsDoc();
  return d.fullscreenElement ?? d.webkitFullscreenElement ?? null;
}

function fullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const d = fsDoc();
  const el = document.createElement('div') as unknown as FsTarget;
  return Boolean(d.fullscreenEnabled || typeof el.webkitRequestFullscreen === 'function');
}

interface FullscreenButtonProps {
  /** Texto accesible (traducido) y tooltip. */
  label: string;
  exitLabel: string;
  visible?: boolean;
  className?: string;
}

export const FullscreenButton: React.FC<FullscreenButtonProps> = ({
  label,
  exitLabel,
  visible = true,
  className = '',
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [supported] = useState(fullscreenSupported);

  useEffect(() => {
    const sync = () => setIsFullscreen(Boolean(fsElement()));
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    sync();
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  if (!visible || !supported) return null;

  const toggle = async () => {
    sound.playClick();
    const d = fsDoc();

    if (fsElement()) {
      try {
        await (d.exitFullscreen?.() ?? d.webkitExitFullscreen?.());
      } catch {
        /* No crítico */
      }
      return;
    }

    // El contenedor [data-fs-root] envuelve lienzo + controles del juego.
    const node = document.querySelector('[data-fs-root]');

    // En móvil en vertical, la zona de juego no cabe a lo alto: si es vertical y
    // el dispositivo es táctil, se intenta girar la pantalla (solo Android/PWA)
    // para que el lienzo use el ancho completo.
    try {
      const screenO = screen.orientation as ScreenOrientation & {
        lock?: (o: 'portrait' | 'landscape') => Promise<void>;
      };
      const isPortrait = window.innerHeight > window.innerWidth;
      const isTouch = window.matchMedia('(pointer: coarse)').matches;
      if (isPortrait && isTouch && typeof screenO?.lock === 'function') {
        await screenO.lock('landscape').catch(() => {});
      }
    } catch {
      /* iOS no soporta orientation.lock: degradación limpia */
    }

    const target = (node ?? document.documentElement) as unknown as FsTarget;

    try {
      if (typeof target.requestFullscreen === 'function') {
        await target.requestFullscreen({ navigationUI: 'hide' });
      } else if (typeof target.webkitRequestFullscreen === 'function') {
        await target.webkitRequestFullscreen();
      }
    } catch {
      /* API bloqueada (iframe, permisos): se ignora */
    }
  };

  const title = isFullscreen ? exitLabel : label;

  return (
    <button
      type="button"
      onClick={toggle}
      title={title}
      aria-label={title}
      className={`w-12 h-12 flex items-center justify-center rounded-xl bg-slate-800/90 hover:bg-slate-700 active:bg-slate-600 text-slate-200 border border-slate-600 transition-colors cursor-pointer ${className}`}
    >
      {isFullscreen ? (
        <Minimize2 className="w-5 h-5 text-amber-300" />
      ) : (
        <Maximize2 className="w-5 h-5 text-amber-300" />
      )}
      {/* Texto en escritorio: en móvil se queda solo el icono para ahorrar sitio */}
      <span className="sr-only">{title}</span>
    </button>
  );
};
