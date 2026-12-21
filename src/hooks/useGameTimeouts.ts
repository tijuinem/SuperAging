import { useRef, useEffect, useCallback } from 'react';

/**
 * Hook to manage timeouts safely in mini-games.
 * Automatically tracks and cancels all active timers when the component unmounts,
 * preventing dangling callbacks, ghost round advancement, or audio playback
 * after the user navigates back to the catalog menu.
 *
 * `cancelPending()` cancela los timers pendientes sin invalidar el hook: los
 * juegos lo usan al pausar (cambio de app/bloqueo de pantalla) para que una
 * ronda no avance a mitad de la pausa. Un "epoch" interno evita que callbacks
 * que ya estaban en cola vuelvan a dispararse tras cancelar.
 */
export function useGameTimeouts() {
  const timeoutsRef = useRef<Set<number>>(new Set());
  const epochRef = useRef(0);

  const setSafeTimeout = useCallback((callback: () => void, delayMs: number): number => {
    const epoch = epochRef.current;
    const id = window.setTimeout(() => {
      timeoutsRef.current.delete(id);
      if (epoch !== epochRef.current) return;
      callback();
    }, delayMs);
    timeoutsRef.current.add(id);
    return id;
  }, []);

  const clearSafeTimeout = useCallback((id: number | null | undefined) => {
    if (id !== null && id !== undefined) {
      window.clearTimeout(id);
      timeoutsRef.current.delete(id);
    }
  }, []);

  const clearAllTimeouts = useCallback(() => {
    timeoutsRef.current.forEach(id => window.clearTimeout(id));
    timeoutsRef.current.clear();
  }, []);

  const cancelPending = useCallback(() => {
    epochRef.current += 1;
    timeoutsRef.current.forEach(id => window.clearTimeout(id));
    timeoutsRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach(id => window.clearTimeout(id));
      timeoutsRef.current.clear();
    };
  }, []);

  return { setSafeTimeout, clearSafeTimeout, clearAllTimeouts, cancelPending };
}
