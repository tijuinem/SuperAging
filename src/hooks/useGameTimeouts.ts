import { useRef, useEffect, useCallback } from 'react';

/**
 * Hook to manage timeouts safely in mini-games.
 * Automatically tracks and cancels all active timers when the component unmounts,
 * preventing dangling callbacks, ghost round advancement, or audio playback
 * after the user navigates back to the catalog menu.
 */
export function useGameTimeouts() {
  const timeoutsRef = useRef<Set<number>>(new Set());

  const setSafeTimeout = useCallback((callback: () => void, delayMs: number): number => {
    const id = window.setTimeout(() => {
      timeoutsRef.current.delete(id);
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

  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach(id => window.clearTimeout(id));
      timeoutsRef.current.clear();
    };
  }, []);

  return { setSafeTimeout, clearSafeTimeout, clearAllTimeouts };
}
