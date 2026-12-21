import { useEffect, useRef } from 'react';

/**
 * Pausa automática al ocultar la pestaña/app + bloqueo del apagado de pantalla.
 *
 * En móvil (Android e iOS) cambiar de aplicación o bloquear el teléfono congela
 * setTimeout / requestAnimationFrame o los deja correr con un salto enorme.
 * Al volver, la partida aparece a mitad, el cronómetro se ha ido o una secuencia
 * de sonidos ya ha pasado. Para evitarlo:
 *
 *  - `onHidden`: se llama la primera vez que la página deja de ser visible
 *    mientras `active` es true. El juego decide cómo pausar (estado, timers...).
 *  - Wake Lock: mientras `keepAwake` es true se solicita Screen Wake Lock para
 *    que la pantalla no se apague sola a mitad de una partida. El permiso se
 *    pierde al ocultar la página, así que se vuelve a pedir al regresar.
 *
 * Es una mejora progresiva: en Electron, escritorio o navegadores sin soporte
 * el efecto es nulo y no altera el comportamiento existente.
 */
export function usePageVisibilityGuard(options: {
  active: boolean;
  onHidden?: () => void;
  keepAwake?: boolean;
}) {
  const { active, onHidden, keepAwake = true } = options;
  const onHiddenRef = useRef(onHidden);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    onHiddenRef.current = onHidden;
  }, [onHidden]);

  // 1) Pausa al ocultar la pestaña (cambio de app, bloqueo, minimizar)
  useEffect(() => {
    if (!active) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        onHiddenRef.current?.();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [active]);

  // 2) Mantener la pantalla encendida durante la partida
  useEffect(() => {
    if (!active || !keepAwake) return;
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;

    let cancelled = false;

    const requestLock = async () => {
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) {
          lock.release().catch(() => {});
          return;
        }
        wakeLockRef.current = lock;
      } catch {
        // Permiso denegado, batería baja o pestaña no visible: no es crítico.
      }
    };

    const handleVisibilityChange = () => {
      // El navegador libera el bloqueo al ocultar la página; se recupera al volver.
      if (document.visibilityState === 'visible') requestLock();
    };

    requestLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [active, keepAwake]);
}
