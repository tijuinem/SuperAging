import { useEffect, useRef, useState, useCallback } from 'react';

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  action: boolean; // e.g. Space / Enter / Horn / Brake
}

/**
 * Standard input listener for 2D games (keyboard + virtual on-screen controls).
 */
export function useCanvasInput() {
  const [inputState, setInputState] = useState<InputState>({
    up: false,
    down: false,
    left: false,
    right: false,
    action: false,
  });

  const inputRef = useRef<InputState>({ ...inputState });

  const updateKey = useCallback((key: string, isDown: boolean) => {
    let keyChanged = false;
    const current = { ...inputRef.current };

    switch (key.toLowerCase()) {
      case 'arrowup':
      case 'w':
      case 'keyw':
        if (current.up !== isDown) {
          current.up = isDown;
          keyChanged = true;
        }
        break;
      case 'arrowdown':
      case 's':
      case 'keys':
        if (current.down !== isDown) {
          current.down = isDown;
          keyChanged = true;
        }
        break;
      case 'arrowleft':
      case 'a':
      case 'keya':
        if (current.left !== isDown) {
          current.left = isDown;
          keyChanged = true;
        }
        break;
      case 'arrowright':
      case 'd':
      case 'keyd':
        if (current.right !== isDown) {
          current.right = isDown;
          keyChanged = true;
        }
        break;
      case ' ':
      case 'space':
      case 'enter':
        if (current.action !== isDown) {
          current.action = isDown;
          keyChanged = true;
        }
        break;
    }

    if (keyChanged) {
      inputRef.current = current;
      setInputState(current);
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent browser scroll when using arrow keys or space in games
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      updateKey(e.key, true);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      updateKey(e.key, false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [updateKey]);

  // Virtual button triggers for touchscreens
  const setVirtualInput = useCallback((key: keyof InputState, value: boolean) => {
    inputRef.current = { ...inputRef.current, [key]: value };
    setInputState({ ...inputRef.current });
  }, []);

  return {
    inputs: inputState,
    getInputRef: () => inputRef.current,
    setVirtualInput,
  };
}
