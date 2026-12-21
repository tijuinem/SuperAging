import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  RotateCcw,
  Trophy,
  ArrowLeft,
  HelpCircle,
  Volume2,
  RefreshCw,
  Star,
} from 'lucide-react';
import { BaseGameProps, DifficultyLevel } from '../../types';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { storage } from '../../services/storage';
import { usePageVisibilityGuard } from '../../hooks/usePageVisibilityGuard';

// 5 Containers: Amarillo, Azul, Verde, Marrón, Gris
export type BinType = 'yellow' | 'blue' | 'green' | 'brown' | 'grey';

export interface TrashItemDef {
  id: string;
  name: { es: string; en: string; fr: string };
  bin: BinType;
  icon: string;
  isStar?: boolean;
  starColor?: string;
}

// Exactly 10 Distinct Regular Items (Fácil / Medio / Experto)
export const TRASH_ITEMS: TrashItemDef[] = [
  // 1. Amarillo: Envases, latas y briks
  {
    id: 'plastic-bottle',
    name: { es: 'Botella de plástico', en: 'Plastic bottle', fr: 'Bouteille plastique' },
    bin: 'yellow',
    icon: '🧴',
  },
  {
    id: 'soda-can',
    name: { es: 'Lata de refresco', en: 'Drink can', fr: 'Canette en métal' },
    bin: 'yellow',
    icon: '🥫',
  },
  {
    id: 'milk-brik',
    name: { es: 'Brik de leche', en: 'Milk carton', fr: 'Brique de lait' },
    bin: 'yellow',
    icon: '🧃',
  },

  // 2. Azul: Papel y cartón limpios
  {
    id: 'newspaper',
    name: { es: 'Periódico / Papel', en: 'Newspaper / Paper', fr: 'Journal / Papier' },
    bin: 'blue',
    icon: '📰',
  },
  {
    id: 'cardboard-box',
    name: { es: 'Caja de cartón', en: 'Cardboard box', fr: 'Boîte en carton' },
    bin: 'blue',
    icon: '📦',
  },

  // 3. Verde: Vidrio y tarros
  {
    id: 'glass-bottle',
    name: { es: 'Botella de vidrio', en: 'Glass bottle', fr: 'Bouteille en verre' },
    bin: 'green',
    icon: '🍾',
  },
  {
    id: 'jam-jar',
    name: { es: 'Tarro de cristal', en: 'Glass jar', fr: 'Bocal en verre' },
    bin: 'green',
    icon: '🫙',
  },

  // 4. Marrón: Residuos orgánicos biodegradables
  {
    id: 'apple-core',
    name: { es: 'Restos de fruta', en: 'Fruit leftovers', fr: 'Restes de fruits' },
    bin: 'brown',
    icon: '🍎',
  },
  {
    id: 'fish-bone',
    name: { es: 'Restos de comida', en: 'Food leftovers', fr: 'Restes de repas' },
    bin: 'brown',
    icon: '🐟',
  },

  // 5. Gris / Verde oscuro: Basura no reciclable (Nivel Experto)
  {
    id: 'dust-ceramic',
    name: { es: 'Cerámica / Restos', en: 'Ceramics / Waste', fr: 'Céramique / Déchets' },
    bin: 'grey',
    icon: '🏺',
  },
];

// Colored Magic Stars for Expert Mode — Must be carried to the matching colored container!
export const STAR_ITEMS: Record<BinType, TrashItemDef> = {
  yellow: {
    id: 'star-yellow',
    name: { es: 'Estrella Mágica', en: 'Magic Star', fr: 'Étoile Magique' },
    bin: 'yellow',
    icon: '⭐',
    isStar: true,
    starColor: '#facc15',
  },
  blue: {
    id: 'star-blue',
    name: { es: 'Estrella Mágica', en: 'Magic Star', fr: 'Étoile Magique' },
    bin: 'blue',
    icon: '⭐',
    isStar: true,
    starColor: '#38bdf8',
  },
  green: {
    id: 'star-green',
    name: { es: 'Estrella Mágica', en: 'Magic Star', fr: 'Étoile Magique' },
    bin: 'green',
    icon: '⭐',
    isStar: true,
    starColor: '#22c55e',
  },
  brown: {
    id: 'star-brown',
    name: { es: 'Estrella Mágica', en: 'Magic Star', fr: 'Étoile Magique' },
    bin: 'brown',
    icon: '⭐',
    isStar: true,
    starColor: '#b45309',
  },
  grey: {
    id: 'star-grey',
    name: { es: 'Estrella Mágica', en: 'Magic Star', fr: 'Étoile Magique' },
    bin: 'grey',
    icon: '⭐',
    isStar: true,
    starColor: '#94a3b8',
  },
};

interface FallingObject {
  instanceId: number;
  item: TrashItemDef;
  xPercent: number; // 8% - 85%
  y: number; // px from top
  speed: number;
}

interface FloatingFeedback {
  id: number;
  x: number;
  y: number;
  text: string;
  isPositive: boolean;
}

const BIN_DEFINITIONS: Record<
  BinType,
  {
    name: { es: string; en: string; fr: string };
    desc: { es: string; en: string; fr: string };
    icons: string;
  }
> = {
  yellow: {
    name: { es: 'Amarillo', en: 'Yellow', fr: 'Jaune' },
    desc: { es: 'Envases y latas', en: 'Plastics & cans', fr: 'Plastiques & canettes' },
    icons: '🧴 🥫 🧃',
  },
  blue: {
    name: { es: 'Azul', en: 'Blue', fr: 'Bleu' },
    desc: { es: 'Papel y cartón', en: 'Paper & boxes', fr: 'Papiers et cartons' },
    icons: '📰 📦',
  },
  green: {
    name: { es: 'Verde', en: 'Green', fr: 'Vert' },
    desc: { es: 'Vidrio y tarros', en: 'Glass & jars', fr: 'Bouteilles en verre' },
    icons: '🍾 🫙',
  },
  brown: {
    name: { es: 'Marrón', en: 'Brown', fr: 'Marron' },
    desc: { es: 'Orgánico comida', en: 'Food waste', fr: 'Organique repas' },
    icons: '🍎 🐟',
  },
  grey: {
    name: { es: 'Gris / Resto', en: 'Grey / Trash', fr: 'Gris / Reste' },
    desc: { es: 'No reciclable', en: 'Non-recyclable', fr: 'Non recyclable' },
    icons: '🏺 🧻',
  },
};

export const MagicContainersGame: React.FC<BaseGameProps> = ({
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
  longDescription,
}) => {
  // Game States: SETUP -> PLAYING -> SUMMARY
  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING' | 'PAUSED' | 'SUMMARY'>('SETUP');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [showHelp, setShowHelp] = useState<boolean>(false);

  // Score & Metrics
  const [score, setScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [itemsRecycled, setItemsRecycled] = useState<number>(0);
  const [stars, setStars] = useState<number>(0);

  // Active falling objects
  const [fallingObjects, setFallingObjects] = useState<FallingObject[]>([]);
  const [selectedObjectId, setSelectedObjectId] = useState<number | null>(null);

  // Dragging state
  const draggedObjectRef = useRef<FallingObject | null>(null);
  const isDraggingRef = useRef<boolean>(false);
  const [dragPointerPos, setDragPointerPos] = useState<{ clientX: number; clientY: number } | null>(null);

  // Points popups (+20, -10, etc.)
  const [feedbacks, setFeedbacks] = useState<FloatingFeedback[]>([]);

  // Bins layout: Fácil/Medio = 4 bins, Experto = 5 bins
  const [binsOrder, setBinsOrder] = useState<BinType[]>(['yellow', 'blue', 'green', 'brown']);

  // Swap Pause Phases: 'idle' | 'warning' | 'moving' | 'ready'
  const [swapPhase, setSwapPhase] = useState<'idle' | 'warning' | 'moving' | 'ready'>('idle');

  // Mode Experto: Star counter quiz
  const [collectedStarsCount, setCollectedStarsCount] = useState<number>(0);
  const [isStarQuizActive, setIsStarQuizActive] = useState<boolean>(false);
  const [starQuizOptions, setStarQuizOptions] = useState<number[]>([]);
  const [starQuizFeedback, setStarQuizFeedback] = useState<{ text: string; isCorrect: boolean } | null>(null);

  // Arena & Loop References
  const arenaRef = useRef<HTMLDivElement>(null);
  const lastSpawnRef = useRef<number>(Date.now());
  const lastSwapRef = useRef<number>(Date.now());
  const lastQuizCheckRef = useRef<number>(Date.now());

  // Translations
  const t = {
    title: lang === 'fr' ? 'Conteneurs Magiques' : lang === 'en' ? 'Magic Containers' : 'Contenedores Mágicos',
    easy: lang === 'fr' ? 'Facile' : lang === 'en' ? 'Easy' : 'Fácil',
    medium: lang === 'fr' ? 'Moyen' : lang === 'en' ? 'Medium' : 'Medio',
    hard: lang === 'fr' ? 'Expert' : lang === 'en' ? 'Expert' : 'Experto',
    score: lang === 'fr' ? 'Puntos' : lang === 'en' ? 'Score' : 'Puntos',
    streak: lang === 'fr' ? 'Racha' : lang === 'en' ? 'Streak' : 'Racha',
    recycled: lang === 'fr' ? 'Reciclados' : lang === 'en' ? 'Recycled' : 'Reciclados',
    dragHint:
      lang === 'fr'
        ? 'Glissez l’objet vers son bac ou touchez l’objet puis le bac'
        : lang === 'en'
        ? 'Drag item to its bin or tap item then tap the bin'
        : 'Arrastra el objeto a su contenedor o toca el objeto y luego el contenedor',
    swapWarning:
      lang === 'fr'
        ? '🔄 Attention ! Les conteneurs vont changer de place'
        : lang === 'en'
        ? '🔄 Attention! The bins are about to swap places'
        : '🔄 ¡Atención! Los contenedores van a cambiar de sitio',
    swapSubWarning:
      lang === 'fr'
        ? 'Le jeu est en pause pour que vous puissiez observer le déplacement.'
        : lang === 'en'
        ? 'The game is paused so you can watch where they move.'
        : 'El juego se ha pausado para que puedas observar el movimiento.',
    swapMoving:
      lang === 'fr'
        ? '🔄 Déplacement des bacs en cours...'
        : lang === 'en'
        ? '🔄 Bins are swapping places now...'
        : '🔄 ¡Cambiando de posición! Observa los nuevos lugares...',
    swapSubMoving:
      lang === 'fr'
        ? 'Regardez bien où va chaque couleur.'
        : lang === 'en'
        ? 'Watch carefully where each color lands.'
        : 'Fíjate bien en qué posición queda cada color.',
    swapReady:
      lang === 'fr'
        ? '✅ Nouveaux emplacements prêts !'
        : lang === 'en'
        ? '✅ New positions set!'
        : '✅ ¡Nuevas posiciones listas!',
    swapSubReady:
      lang === 'fr'
        ? 'Reprise de la partie dans un instant...'
        : lang === 'en'
        ? 'Resuming the game in a moment...'
        : 'Reanudando la partida en unos instantes...',
    quizTitle:
      lang === 'fr'
        ? 'Défi Mémoire : Étoiles Magiques !'
        : lang === 'en'
        ? 'Memory Challenge: Magic Stars!'
        : '¡Reto de Memoria: Estrellas Mágicas!',
    quizQuestion:
      lang === 'fr'
        ? 'Combien d’étoiles magiques de couleur avez-vous collectées jusqu’à présent ?'
        : lang === 'en'
        ? 'How many colored magic stars have you collected so far?'
        : '¿Cuántas estrellas mágicas de color llevas recogidas hasta este momento?',
    quizRequirement:
      lang === 'fr'
        ? 'Touchez la bonne réponse pour reprendre la partie'
        : lang === 'en'
        ? 'Tap the correct answer to continue the game'
        : 'Toca la respuesta correcta para continuar la partida',
    quizCorrect:
      lang === 'fr'
        ? '⭐ Bravo ! Mémoire et attention au top (+50 pts)'
        : lang === 'en'
        ? '⭐ Correct! Outstanding working memory (+50 pts)'
        : '⭐ ¡Correcto! Excelente memoria y atención (+50 pts)',
    quizWrong:
      lang === 'fr'
        ? '❌ Ce n’est pas le bon chiffre. Réessayez !'
        : lang === 'en'
        ? '❌ Not quite. Try again!'
        : '❌ Ese no es el número. ¡Prueba otra vez!',
    helpTitle: lang === 'fr' ? 'Guide du Recyclage' : lang === 'en' ? 'Recycling Guide' : 'Guía de Reciclaje',
    startBtn: lang === 'fr' ? 'COMENZAR PARTIDA' : lang === 'en' ? 'START GAME' : 'COMENZAR PARTIDA',
    playAgain: lang === 'fr' ? 'Rejouer' : lang === 'en' ? 'Play Again' : 'Jugar Otra Vez',
    backToMenu: lang === 'fr' ? 'Volver al Menú' : lang === 'en' ? 'Back to Menu' : 'Volver al Menú',
    finishNow: lang === 'fr' ? 'Terminar' : lang === 'en' ? 'Finish' : 'Finalizar Partida',
    speechIntro:
      lang === 'fr'
        ? 'Bienvenue dans les Conteneurs Magiques. Classez les déchets dans leurs bacs avant qu’ils ne touchent le sol. En mode facile et moyen il y a 4 bacs. En mode expert il y a 5 bacs et des étoiles de couleur à déposer dans le bac de même couleur. Lorsque les bacs changent de place, le jeu se met en pause pour que vous puissiez observer leurs positions.'
        : lang === 'en'
        ? 'Welcome to Magic Containers. Sort items into their recycling bins before they reach the ground. Easy and medium modes have 4 bins. Expert mode has 5 bins and colored stars that must go into their matching colored bin. When bins swap places, the game pauses so you can watch their new positions.'
        : 'Bienvenido a Contenedores Mágicos. Clasifica los residuos en sus contenedores antes de que caigan al suelo. En fácil y medio juegas con 4 contenedores. En modo experto juegas con 5 contenedores y las estrellas mágicas deben ir a su contenedor de color. Cuando los contenedores cambien de sitio, el juego se pausará para que puedas ver sus nuevas posiciones.',
  };

  // Start game with chosen difficulty
  const startGame = useCallback((lvl: DifficultyLevel = difficulty) => {
    setDifficulty(lvl);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setItemsRecycled(0);
    setFallingObjects([]);
    setSelectedObjectId(null);

    // Rule 4: Fácil y Medio tienen 4 contenedores. Experto tiene 5.
    const initialBins: BinType[] =
      lvl === 'hard'
        ? ['yellow', 'blue', 'green', 'brown', 'grey']
        : ['yellow', 'blue', 'green', 'brown'];

    setBinsOrder(initialBins);
    setSwapPhase('idle');
    setCollectedStarsCount(0);
    setIsStarQuizActive(false);
    setStarQuizFeedback(null);
    draggedObjectRef.current = null;
    isDraggingRef.current = false;
    setDragPointerPos(null);
    setFeedbacks([]);
    lastSpawnRef.current = Date.now();
    lastSwapRef.current = Date.now();
    lastQuizCheckRef.current = Date.now();

    setGameState('PLAYING');
    sound.playClick();
  }, [difficulty]);

  // Read voice instructions
  const handleReadInstructions = () => {
    speech.speak(t.speechIntro, lang);
  };

  // Pausa automática al salir de la app y pantalla siempre encendida en partida
  usePageVisibilityGuard({
    active: gameState === 'PLAYING',
    keepAwake: gameState === 'PLAYING',
    onHidden: () => {
      speech.stop();
      draggedObjectRef.current = null;
      isDraggingRef.current = false;
      setDragPointerPos(null);
      setSelectedObjectId(null);
      setGameState('PAUSED');
    },
  });

  // Add floating points feedback
  const spawnFeedback = (x: number, y: number, text: string, isPositive: boolean) => {
    const id = Date.now() + Math.random();
    setFeedbacks(prev => [...prev, { id, x, y, text, isPositive }]);
    setTimeout(() => {
      setFeedbacks(prev => prev.filter(f => f.id !== id));
    }, 1100);
  };

  // Rule 2: Swap container positions with explicit PAUSE so user can watch them move and see where they land!
  const triggerContainerSwap = useCallback(() => {
    // Step 1: Warning phase (2.0 seconds) — game pauses, warning is displayed
    setSwapPhase('warning');
    sound.playClick();

    setTimeout(() => {
      // Step 2: Moving phase (2.0 seconds) — containers swap positions and highlight
      setSwapPhase('moving');
      sound.playClick();

      setBinsOrder(prev => {
        const next = [...prev];
        let attempts = 0;
        let shuffled = [...next];
        do {
          for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
          }
          attempts++;
        } while (attempts < 5 && shuffled.every((val, idx) => val === next[idx]));
        return shuffled;
      });

      setTimeout(() => {
        // Step 3: Ready phase (2.0 seconds) — containers are settled, user can observe calmly
        setSwapPhase('ready');

        setTimeout(() => {
          // Step 4: Resume game
          setSwapPhase('idle');
          lastSwapRef.current = Date.now();
        }, 2000);
      }, 2000);
    }, 2000);
  }, []);

  // Trigger Star Quiz (Modo Experto)
  const triggerStarQuiz = useCallback(() => {
    setIsStarQuizActive(true);
    setStarQuizFeedback(null);
    sound.playClick();

    const correct = collectedStarsCount;
    const optionsSet = new Set<number>([correct]);
    const candidates = [correct - 2, correct - 1, correct + 1, correct + 2, correct + 3].filter(
      n => n >= 0
    );

    while (optionsSet.size < 4 && candidates.length > 0) {
      const idx = Math.floor(Math.random() * candidates.length);
      optionsSet.add(candidates[idx]);
      candidates.splice(idx, 1);
    }
    while (optionsSet.size < 4) {
      optionsSet.add(optionsSet.size + 1);
    }

    setStarQuizOptions(Array.from(optionsSet).sort((a, b) => a - b));
  }, [collectedStarsCount]);

  // Answer Star Quiz: Must choose correct answer to continue!
  const handleAnswerStarQuiz = (answer: number) => {
    if (answer === collectedStarsCount) {
      sound.playVictory();
      setScore(s => s + 50);
      setStarQuizFeedback({ text: t.quizCorrect, isCorrect: true });

      setTimeout(() => {
        setIsStarQuizActive(false);
        setStarQuizFeedback(null);
        lastQuizCheckRef.current = Date.now();
      }, 1500);
    } else {
      sound.playError();
      setStarQuizFeedback({ text: t.quizWrong, isCorrect: false });
    }
  };

  // Rule 1: Deposit object into target bin — STARS MUST GO TO THE CONTAINER OF THEIR COLOR!
  const handleDepositObject = useCallback(
    (fallingObj: FallingObject, targetBin: BinType, screenX?: number, screenY?: number) => {
      // Must match the exact bin of the item, including colored stars!
      const isCorrect = fallingObj.item.bin === targetBin;

      const fallbackX = arenaRef.current ? arenaRef.current.clientWidth / 2 : 250;
      const fallbackY = arenaRef.current ? arenaRef.current.clientHeight - 130 : 500;
      const fx = screenX ?? fallbackX;
      const fy = screenY ?? fallbackY;

      if (isCorrect) {
        sound.playSuccess();
        const pts = fallingObj.item.isStar ? 30 : 20;
        setScore(s => s + pts);
        setStreak(curr => {
          const next = curr + 1;
          if (next > bestStreak) setBestStreak(next);
          return next;
        });
        setItemsRecycled(n => n + 1);
        spawnFeedback(fx, fy, `+${pts}`, true);

        // Track counted stars
        if (fallingObj.item.isStar) {
          setCollectedStarsCount(c => c + 1);
        }
      } else {
        sound.playError();
        setScore(s => Math.max(0, s - 10));
        setStreak(0);
        spawnFeedback(fx, fy, '-10', false);
      }

      // Remove item and clear drag state
      setFallingObjects(prev => prev.filter(o => o.instanceId !== fallingObj.instanceId));
      setSelectedObjectId(null);
      draggedObjectRef.current = null;
      isDraggingRef.current = false;
      setDragPointerPos(null);
    },
    [bestStreak]
  );

  // Main Game Animation Loop — FROZEN when swapPhase !== 'idle' or quiz is open!
  useEffect(() => {
    if (gameState !== 'PLAYING' || isStarQuizActive || swapPhase !== 'idle') return;

    let animId: number;
    let lastTime = performance.now();

    const loop = (currentTime: number) => {
      // Si la pestaña estuvo oculta (móvil), currentTime puede ser enorme:
      // se acota el delta para que los objetos no salten ni desaparezcan.
      const deltaSec = Math.min(Math.max((currentTime - lastTime) / 1000, 0), 0.1);
      lastTime = currentTime;

      const now = Date.now();

      // Spawn intervals (relaxed and accessible)
      const spawnInterval = difficulty === 'easy' ? 3000 : difficulty === 'medium' ? 2400 : 2200;
      if (now - lastSpawnRef.current > spawnInterval) {
        lastSpawnRef.current = now;

        let chosenItem: TrashItemDef;
        if (difficulty === 'hard' && Math.random() < 0.28) {
          // Spawn a colored star corresponding to one of the active containers!
          const randomBin = binsOrder[Math.floor(Math.random() * binsOrder.length)];
          chosenItem = STAR_ITEMS[randomBin];
        } else {
          // Regular items matching active bins
          const activeBinSet = new Set(binsOrder);
          const availableItems = TRASH_ITEMS.filter(
            i => activeBinSet.has(i.bin as BinType)
          );
          chosenItem = availableItems[Math.floor(Math.random() * availableItems.length)];
        }

        // Rule 2: In expert mode, items fall noticeably slower and calmer
        const baseSpeed = difficulty === 'easy' ? 48 : difficulty === 'medium' ? 60 : 66;
        const newObj: FallingObject = {
          instanceId: Date.now() + Math.random(),
          item: chosenItem,
          xPercent: Math.floor(8 + Math.random() * 76),
          y: -40,
          speed: baseSpeed + (Math.random() * 10 - 5),
        };

        setFallingObjects(prev => [...prev, newObj]);
      }

      // Rule 1: Swap containers in Medio and Experto much less frequently
      if (difficulty !== 'easy') {
        const swapInterval = difficulty === 'medium' ? 26000 : 24000;
        if (now - lastSwapRef.current > swapInterval) {
          lastSwapRef.current = now;
          triggerContainerSwap();
          return;
        }
      }

      // Quiz prompt in Experto
      if (difficulty === 'hard' && collectedStarsCount > 0) {
        if (now - lastQuizCheckRef.current > 24000) {
          lastQuizCheckRef.current = now;
          triggerStarQuiz();
          return;
        }
      }

      // Update falling positions down the tall vertical arena
      if (arenaRef.current) {
        const arenaHeight = arenaRef.current.clientHeight;
        const groundThreshold = arenaHeight - 130;

        setFallingObjects(prev => {
          const updated: FallingObject[] = [];
          for (const obj of prev) {
            if (draggedObjectRef.current?.instanceId === obj.instanceId) {
              updated.push(obj);
              continue;
            }

            const nextY = obj.y + obj.speed * deltaSec;

            if (nextY >= groundThreshold) {
              sound.playError();
              setScore(s => Math.max(0, s - 10));
              setStreak(0);
              const arenaWidth = arenaRef.current?.clientWidth || 300;
              spawnFeedback((obj.xPercent / 100) * arenaWidth, groundThreshold - 10, '¡Al suelo! -10', false);
            } else {
              updated.push({ ...obj, y: nextY });
            }
          }
          return updated;
        });
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [
    gameState,
    isStarQuizActive,
    swapPhase,
    difficulty,
    collectedStarsCount,
    binsOrder,
    triggerContainerSwap,
    triggerStarQuiz,
  ]);

  // Finish game session and record score
  const finishGameSession = () => {
    setGameState('SUMMARY');

    const earnedStars = score >= 200 ? 3 : score >= 100 ? 2 : score >= 40 ? 1 : 0;
    setStars(earnedStars);

    storage.recordGameCompletion('contenedores-magicos', score, earnedStars);
    if (onGameCompleted) {
      onGameCompleted(score, earnedStars);
    }
    sound.playVictory();
  };

  // Pointer drag start
  const handlePointerDownItem = (obj: FallingObject, e: React.PointerEvent) => {
    if (swapPhase !== 'idle') return; // Do not drag while containers are swapping
    e.stopPropagation();
    draggedObjectRef.current = obj;
    isDraggingRef.current = true;
    setSelectedObjectId(obj.instanceId);
    setDragPointerPos({ clientX: e.clientX, clientY: e.clientY });
    sound.playClick();
  };

  // Window Pointer listeners for smooth drag & drop
  useEffect(() => {
    const handleWindowPointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      setDragPointerPos({ clientX: e.clientX, clientY: e.clientY });
    };

    const handleWindowPointerUp = (e: PointerEvent) => {
      if (!isDraggingRef.current || !draggedObjectRef.current) {
        isDraggingRef.current = false;
        draggedObjectRef.current = null;
        setDragPointerPos(null);
        return;
      }

      const draggedItem = draggedObjectRef.current;
      const elements = document.elementsFromPoint(e.clientX, e.clientY);
      let targetBin: BinType | null = null;

      for (const el of elements) {
        const binAttr = el.getAttribute('data-bin') as BinType | null;
        if (binAttr) {
          targetBin = binAttr;
          break;
        }
      }

      if (targetBin && arenaRef.current) {
        const arenaRect = arenaRef.current.getBoundingClientRect();
        handleDepositObject(
          draggedItem,
          targetBin,
          e.clientX - arenaRect.left,
          e.clientY - arenaRect.top
        );
      } else {
        isDraggingRef.current = false;
        draggedObjectRef.current = null;
        setDragPointerPos(null);
      }
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerUp);

    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerUp);
    };
  }, [handleDepositObject]);

  // Click on bin directly (senior-friendly click-to-assign fallback)
  const handleClickBin = (bin: BinType, e: React.MouseEvent) => {
    if (swapPhase !== 'idle') return;
    if (selectedObjectId && arenaRef.current) {
      const obj = fallingObjects.find(o => o.instanceId === selectedObjectId);
      if (obj) {
        const arenaRect = arenaRef.current.getBoundingClientRect();
        handleDepositObject(
          obj,
          bin,
          e.clientX - arenaRect.left,
          e.clientY - arenaRect.top
        );
      }
    }
  };

  // Container styling helpers
  const getBinStyle = (bin: BinType) => {
    switch (bin) {
      case 'yellow':
        return {
          bg: 'bg-amber-500/20 hover:bg-amber-500/30',
          border: 'border-amber-400',
          lid: 'bg-amber-400 text-slate-950',
          accent: 'text-amber-400',
          glow: 'shadow-amber-500/30',
        };
      case 'blue':
        return {
          bg: 'bg-sky-500/20 hover:bg-sky-500/30',
          border: 'border-sky-400',
          lid: 'bg-sky-400 text-slate-950',
          accent: 'text-sky-400',
          glow: 'shadow-sky-500/30',
        };
      case 'green':
        return {
          bg: 'bg-emerald-500/20 hover:bg-emerald-500/30',
          border: 'border-emerald-400',
          lid: 'bg-emerald-400 text-slate-950',
          accent: 'text-emerald-400',
          glow: 'shadow-emerald-500/30',
        };
      case 'brown':
        return {
          bg: 'bg-amber-900/35 hover:bg-amber-900/45',
          border: 'border-amber-700',
          lid: 'bg-amber-800 text-amber-100',
          accent: 'text-amber-600',
          glow: 'shadow-amber-900/40',
        };
      case 'grey':
        return {
          bg: 'bg-slate-700/40 hover:bg-slate-700/50',
          border: 'border-slate-500',
          lid: 'bg-slate-600 text-white',
          accent: 'text-slate-400',
          glow: 'shadow-slate-600/30',
        };
    }
  };

  return (
    <div className="flex flex-col items-center w-full mx-auto pb-12 text-white font-sans select-none">
      {/* Top Header Bar */}
      <div className="w-full flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-2xl p-3 sm:p-4 shadow-lg mb-6">
        {/* Left: Back & Title */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            onClick={() => {
              sound.playClick();
              onBackToMenu();
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-bold text-sm transition-colors cursor-pointer shrink-0"
            aria-label={t.backToMenu}
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline">{t.backToMenu}</span>
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="text-lg sm:text-2xl font-black text-white tracking-tight truncate">
              {t.title}
            </h2>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider ${
                difficulty === 'easy'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  : difficulty === 'medium'
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                  : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
              }`}
            >
              {difficulty === 'easy' ? t.easy : difficulty === 'medium' ? t.medium : t.hard}
            </span>
          </div>
        </div>

        {/* Right Tools: Voice, Help, and In-Game Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 shrink-0 ml-auto">
          <button
            onClick={handleReadInstructions}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-amber-400 rounded-xl transition-colors cursor-pointer"
            title="Escuchar instrucciones"
          >
            <Volume2 className="w-5 h-5" />
          </button>

          <button
            onClick={() => setShowHelp(true)}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-amber-400 rounded-xl transition-colors cursor-pointer"
            title={t.helpTitle}
          >
            <HelpCircle className="w-5 h-5" />
          </button>

          {gameState === 'PLAYING' && (
            <>
              {/* Star counter in Hard mode */}
              {difficulty === 'hard' && (
                <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-amber-500/20 border border-amber-400/40 rounded-full text-xs font-bold text-amber-300">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  <span>{collectedStarsCount}</span>
                </div>
              )}

              {/* Streak */}
              <div className="text-center hidden sm:block">
                <span className="text-xs text-slate-400 uppercase font-semibold">{t.streak}</span>
                <div className="text-base sm:text-lg font-black text-emerald-400">
                  {streak}
                </div>
              </div>

              {/* Score */}
              <div className="text-right">
                <span className="text-xs text-slate-400 uppercase font-semibold">{t.score}</span>
                <div className="text-xl sm:text-2xl font-black text-amber-400 font-mono">
                  {score}
                </div>
              </div>

              {/* Reset to setup / restart */}
              <button
                onClick={() => setGameState('SETUP')}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors cursor-pointer"
                title="Cambiar nivel / Reiniciar"
              >
                <RotateCcw className="w-5 h-5" />
              </button>

              {/* Finalizar Partida button in top header */}
              <button
                onClick={finishGameSession}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-slate-300 hover:text-white border border-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                title={t.finishNow}
              >
                {t.finishNow}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Game Screen — Vertical & Wide (700px width x 680px height) */}
      <div className="relative w-full max-w-[700px] flex flex-col items-center">
        <div
          ref={arenaRef}
          className="relative w-full h-[620px] sm:h-[680px] rounded-3xl overflow-hidden shadow-2xl border-2 border-slate-700 bg-slate-950 flex flex-col justify-between select-none touch-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.05) 1px, transparent 0)',
            backgroundSize: '24px 24px',
          }}
        >
          {/* SETUP SCREEN — Direct level selector */}
          {gameState === 'SETUP' && (
            <div className="absolute inset-0 bg-slate-950/92 backdrop-blur-md z-30 flex flex-col items-center justify-center p-6 text-center space-y-5 animate-in fade-in">
              <div className="w-20 h-20 rounded-2xl bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/20 text-4xl">
                ♻️
              </div>

              <div className="space-y-1.5 max-w-md">
                <h3 className="text-3xl font-black text-white tracking-tight">{t.title}</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  {longDescription ||
                    'Clasifica los residuos que van cayendo en su contenedor correspondiente antes de que toquen el suelo.'}
                </p>
              </div>

              {/* Difficulty Selector */}
              <div className="space-y-2.5 w-full max-w-md">
                <div className="text-xs uppercase tracking-wider text-slate-400 font-bold">
                  Elige Dificultad
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['easy', 'medium', 'hard'] as DifficultyLevel[]).map(lvl => (
                    <button
                      key={lvl}
                      onClick={() => setDifficulty(lvl)}
                      className={`py-3 px-2 rounded-xl font-black text-sm uppercase transition-all cursor-pointer ${
                        difficulty === lvl
                          ? lvl === 'easy'
                            ? 'bg-emerald-500 text-slate-950 ring-2 ring-emerald-300'
                            : lvl === 'medium'
                            ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-200'
                            : 'bg-rose-500 text-white ring-2 ring-rose-300'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      {lvl === 'easy' ? t.easy : lvl === 'medium' ? t.medium : t.hard}
                    </button>
                  ))}
                </div>

                {/* Level details explanation */}
                <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-xl text-xs text-slate-300 text-left space-y-1">
                  {difficulty === 'easy' && (
                    <>
                      <p className="text-emerald-400 font-bold">🟢 Nivel Fácil:</p>
                      <p>• 4 contenedores (Amarillo, Azul, Verde, Marrón).</p>
                      <p>• Los elementos caen despacio para que dé tiempo de verlos.</p>
                      <p>• Los contenedores permanecen fijos abajo.</p>
                    </>
                  )}
                  {difficulty === 'medium' && (
                    <>
                      <p className="text-amber-400 font-bold">🟡 Nivel Medio:</p>
                      <p>• 4 contenedores (Amarillo, Azul, Verde, Marrón).</p>
                      <p>• Los contenedores rotan periódicamente. <strong>El juego se pausará para que veas con calma cómo se mueven.</strong></p>
                      <p>• Velocidad moderada.</p>
                    </>
                  )}
                  {difficulty === 'hard' && (
                    <>
                      <p className="text-rose-400 font-bold">🔴 Nivel Experto:</p>
                      <p>• 5 contenedores (Amarillo, Azul, Verde, Marrón y Gris).</p>
                      <p>• <strong>Cada Estrella Mágica tiene el color del contenedor al que debe ir.</strong></p>
                      <p>• Caída pausada de objetos para dar tiempo a verlos y clasificar con calma.</p>
                      <p>• Rotación espaciada con pausa completa para memorizar las nuevas posiciones.</p>
                      <p>• Cuenta mental de estrellas recogidas para las preguntas sorpresa.</p>
                    </>
                  )}
                </div>
              </div>

              {/* Big Start Button */}
              <button
                onClick={() => startGame()}
                className="w-full max-w-md py-4 px-8 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xl rounded-2xl shadow-xl shadow-amber-400/20 active:scale-98 transition-all flex items-center justify-center gap-3 cursor-pointer"
              >
                <Play className="w-6 h-6 fill-slate-950" />
                <span>{t.startBtn}</span>
              </button>
            </div>
          )}

          {/* PARTIDA PAUSADA: al cambiar de app o bloqueante la pantalla */}
          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-md z-40 flex flex-col items-center justify-center p-6 text-center space-y-5 animate-in fade-in">
              <div className="w-20 h-20 rounded-2xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/20">
                <Play className="w-10 h-10 text-amber-400" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3 className="text-2xl font-black text-white tracking-tight">Partida en pausa</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Has salido de la aplicación. Tu progreso sigue aquí: pulsa para continuar cuando estés listo.
                </p>
              </div>
              <button
                onClick={() => {
                  sound.playClick();
                  setGameState('PLAYING');
                }}
                className="w-full max-w-xs py-4 px-8 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xl rounded-2xl shadow-xl shadow-amber-400/20 active:scale-98 transition-all flex items-center justify-center gap-3 cursor-pointer"
              >
                <Play className="w-6 h-6 fill-slate-950" />
                <span>CONTINUAR</span>
              </button>
            </div>
          )}

          {/* PLAYING STATE: Falling items & containers */}
          {gameState === 'PLAYING' && (
            <>
              {/* Rule 2: Swap Alert Banner with prolonged pause and informative phases */}
              {swapPhase !== 'idle' && (
                <div className="absolute inset-x-6 top-16 z-30 flex flex-col items-center justify-center p-5 rounded-2xl bg-slate-900/95 border-2 border-amber-400 text-center shadow-2xl backdrop-blur-md animate-in fade-in zoom-in-95">
                  <div className="flex items-center gap-2 text-amber-300 font-black text-base sm:text-lg mb-1.5">
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>
                      {swapPhase === 'warning' && t.swapWarning}
                      {swapPhase === 'moving' && t.swapMoving}
                      {swapPhase === 'ready' && t.swapReady}
                    </span>
                  </div>
                  <p className="text-slate-200 text-xs sm:text-sm font-semibold max-w-md">
                    {swapPhase === 'warning' && t.swapSubWarning}
                    {swapPhase === 'moving' && t.swapSubMoving}
                    {swapPhase === 'ready' && t.swapSubReady}
                  </p>
                </div>
              )}

              {/* Floating points popups */}
              {feedbacks.map(f => (
                <div
                  key={f.id}
                  className={`absolute z-30 font-black text-sm px-2.5 py-1 rounded-full pointer-events-none transform -translate-x-1/2 -translate-y-1/2 animate-bounce shadow-lg ${
                    f.isPositive
                      ? 'bg-emerald-400 text-slate-950 shadow-emerald-400/40'
                      : 'bg-rose-500 text-white shadow-rose-500/40'
                  }`}
                  style={{ left: `${f.x}px`, top: `${f.y}px` }}
                >
                  {f.text}
                </div>
              ))}

              {/* Falling Items: Clean, unobstructed */}
              <div className="relative flex-1 w-full overflow-hidden pointer-events-auto">
                {fallingObjects.map(obj => {
                  const isSelected = selectedObjectId === obj.instanceId;
                  const itemName = obj.item.name[lang] || obj.item.name.es;

                  return (
                    <div
                      key={obj.instanceId}
                      onPointerDown={e => handlePointerDownItem(obj, e)}
                      onClick={() => setSelectedObjectId(obj.instanceId)}
                      role="button"
                      tabIndex={0}
                      className={`absolute flex flex-col items-center justify-center cursor-grab active:cursor-grabbing select-none transition-transform duration-75 ${
                        isSelected ? 'scale-115 ring-2 ring-amber-400 rounded-2xl p-1 bg-amber-400/15' : 'hover:scale-105'
                      }`}
                      style={{
                        left: `${obj.xPercent}%`,
                        top: `${obj.y}px`,
                        touchAction: 'none',
                        minWidth: '85px',
                      }}
                    >
                      {/* Rule 3: Star rendered in the EXACT color of the destination container */}
                      {obj.item.isStar ? (
                        <div className="flex flex-col items-center animate-pulse">
                          <Star
                            className="w-11 h-11 pointer-events-none"
                            style={{
                              fill: obj.item.starColor,
                              stroke: '#ffffff',
                              strokeWidth: 2,
                              filter: `drop-shadow(0 0 12px ${obj.item.starColor})`,
                            }}
                          />
                          <span
                            className="mt-0.5 text-xs font-black tracking-wide text-white px-2 py-0.5 rounded-md backdrop-blur-xs border whitespace-nowrap shadow-md pointer-events-none"
                            style={{
                              backgroundColor: `${obj.item.starColor}40`,
                              borderColor: obj.item.starColor,
                            }}
                          >
                            {itemName}
                          </span>
                        </div>
                      ) : (
                        <>
                          <span className="text-4xl drop-shadow-md filter pointer-events-none">
                            {obj.item.icon}
                          </span>
                          <span className="mt-0.5 text-xs font-black tracking-wide text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] text-center whitespace-nowrap pointer-events-none px-2 py-0.5 rounded-md bg-slate-900/60 backdrop-blur-xs">
                            {itemName}
                          </span>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Floating Dragged Element Visual following pointer */}
              {dragPointerPos && draggedObjectRef.current && (
                <div
                  className="fixed pointer-events-none z-50 flex flex-col items-center justify-center -translate-x-1/2 -translate-y-1/2 scale-120 drop-shadow-2xl"
                  style={{
                    left: `${dragPointerPos.clientX}px`,
                    top: `${dragPointerPos.clientY}px`,
                  }}
                >
                  {draggedObjectRef.current.item.isStar ? (
                    <Star
                      className="w-14 h-14"
                      style={{
                        fill: draggedObjectRef.current.item.starColor,
                        stroke: '#ffffff',
                        strokeWidth: 2.5,
                        filter: `drop-shadow(0 0 18px ${draggedObjectRef.current.item.starColor})`,
                      }}
                    />
                  ) : (
                    <span className="text-5xl filter drop-shadow-[0_0_12px_rgba(255,255,255,0.6)]">
                      {draggedObjectRef.current.item.icon}
                    </span>
                  )}
                  <span
                    className="text-xs font-black px-2 py-0.5 rounded-md shadow-md mt-1 border"
                    style={
                      draggedObjectRef.current.item.isStar
                        ? {
                            backgroundColor: draggedObjectRef.current.item.starColor,
                            color: '#020617',
                            borderColor: '#ffffff',
                          }
                        : {
                            backgroundColor: '#facc15',
                            color: '#020617',
                            borderColor: '#ffffff',
                          }
                    }
                  >
                    {draggedObjectRef.current.item.name[lang] || draggedObjectRef.current.item.name.es}
                  </span>
                </div>
              )}

              {/* Bottom Containers — 4 containers in Fácil/Medio, 5 containers in Experto */}
              <div
                className={`grid ${
                  binsOrder.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
                } gap-2 p-3 pt-0 border-t border-slate-800 bg-slate-900/90 rounded-b-3xl`}
              >
                {binsOrder.map(bin => {
                  const style = getBinStyle(bin);
                  const def = BIN_DEFINITIONS[bin];
                  const binName = def.name[lang] || def.name.es;
                  const binDesc = def.desc[lang] || def.desc.es;
                  const isHighlighted = swapPhase === 'moving' || swapPhase === 'ready';

                  return (
                    <div
                      key={bin}
                      data-bin={bin}
                      onClick={e => handleClickBin(bin, e)}
                      className={`relative h-28 sm:h-32 rounded-2xl border-2 ${style.border} ${style.bg} ${
                        style.glow
                      } flex flex-col items-center justify-between p-1.5 sm:p-2 text-center transition-all duration-700 cursor-pointer ${
                        isHighlighted
                          ? 'ring-4 ring-amber-400 scale-102 shadow-2xl shadow-amber-500/50 animate-pulse'
                          : 'hover:scale-102 active:scale-98 shadow-md'
                      }`}
                    >
                      {/* Bin Top Lid */}
                      <div
                        data-bin={bin}
                        className={`w-full py-1 rounded-lg text-[9px] sm:text-xs font-black uppercase tracking-wider ${style.lid}`}
                      >
                        {binName}
                      </div>

                      {/* Bin Body Icons */}
                      <div data-bin={bin} className="text-xl sm:text-2xl my-0.5 filter drop-shadow">
                        {def.icons}
                      </div>

                      {/* Subtitle description */}
                      <div
                        data-bin={bin}
                        className="text-[8px] sm:text-[10px] font-semibold text-slate-200 leading-tight truncate max-w-full"
                      >
                        {binDesc}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Star Quiz Modal (Modo Experto) */}
              {isStarQuizActive && (
                <div className="absolute inset-0 bg-slate-950/94 backdrop-blur-md z-40 flex flex-col items-center justify-center p-6 text-center animate-in fade-in">
                  <div className="w-16 h-16 rounded-full bg-yellow-400/20 border-2 border-yellow-400 flex items-center justify-center text-3xl mb-3 animate-spin">
                    ⭐
                  </div>
                  <h3 className="text-2xl font-black text-white mb-2">{t.quizTitle}</h3>
                  <p className="text-slate-200 text-base max-w-md mb-1 leading-relaxed font-semibold">
                    {t.quizQuestion}
                  </p>
                  <p className="text-slate-400 text-xs mb-5">
                    {t.quizRequirement}
                  </p>

                  {starQuizFeedback && (
                    <div
                      className={`text-base font-extrabold p-3 mb-4 rounded-xl border max-w-sm w-full animate-pulse ${
                        starQuizFeedback.isCorrect
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400'
                          : 'bg-rose-500/20 text-rose-300 border-rose-400'
                      }`}
                    >
                      {starQuizFeedback.text}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4 w-full max-w-sm">
                    {starQuizOptions.map(num => (
                      <button
                        key={num}
                        onClick={() => handleAnswerStarQuiz(num)}
                        className="py-4 bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-white font-black text-2xl rounded-2xl border-2 border-slate-700 hover:border-white transition-all cursor-pointer shadow-lg active:scale-95"
                      >
                        {num} ⭐
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* SUMMARY SCREEN */}
          {gameState === 'SUMMARY' && (
            <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center space-y-5 animate-in zoom-in-95">
              <div className="w-20 h-20 rounded-full bg-amber-400/20 border-2 border-amber-400 flex items-center justify-center shadow-lg shadow-amber-400/20">
                <Trophy className="w-10 h-10 text-amber-400" />
              </div>

              <div className="space-y-1">
                <h3 className="text-3xl font-black text-white">¡Partida Completada!</h3>
                <p className="text-slate-300 text-sm">
                  ¡Excelente trabajo clasificando y cuidando el planeta!
                </p>
              </div>

              {/* Star Rating */}
              <div className="flex items-center gap-2 text-3xl">
                {[1, 2, 3].map(s => (
                  <span key={s} className={s <= stars ? 'opacity-100 scale-110' : 'opacity-30 grayscale'}>
                    ⭐
                  </span>
                ))}
              </div>

              {/* Stats Breakdown Box */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 w-full max-w-sm space-y-3 text-left">
                <div className="flex justify-between items-center pb-2 border-b border-slate-800">
                  <span className="text-slate-400 text-sm font-semibold">Puntuación Final:</span>
                  <span className="text-xl font-black text-amber-400 font-mono">{score}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-800">
                  <span className="text-slate-400 text-sm font-semibold">Objetos Reciclados:</span>
                  <span className="text-base font-bold text-white">{itemsRecycled}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-800">
                  <span className="text-slate-400 text-sm font-semibold">Mejor Racha de Aciertos:</span>
                  <span className="text-base font-bold text-emerald-400">{bestStreak}</span>
                </div>
                {difficulty === 'hard' && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 text-sm font-semibold">Estrellas Contadas:</span>
                    <span className="text-base font-bold text-yellow-300">{collectedStarsCount} ⭐</span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 w-full max-w-sm pt-2">
                <button
                  onClick={() => setGameState('SETUP')}
                  className="flex-1 py-3.5 px-6 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-black text-base rounded-2xl shadow-lg shadow-amber-400/20 transition cursor-pointer"
                >
                  {t.playAgain}
                </button>
                <button
                  onClick={onBackToMenu}
                  className="flex-1 py-3.5 px-6 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-base rounded-2xl border border-slate-700 transition cursor-pointer"
                >
                  {t.backToMenu}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border-2 border-slate-700 w-full max-w-md rounded-3xl p-6 text-slate-100 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <span>♻️</span>
                <span>{t.helpTitle}</span>
              </h3>
              <button
                onClick={() => setShowHelp(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="p-3 bg-amber-500/20 border border-amber-400 rounded-xl">
                <span className="font-bold text-amber-300 block mb-0.5">🟡 Contenedor Amarillo:</span>
                <span className="text-slate-300 text-xs">
                  Envases de plástico, latas de refresco/conservas y briks metálicos.
                </span>
              </div>
              <div className="p-3 bg-sky-500/20 border border-sky-400 rounded-xl">
                <span className="font-bold text-sky-300 block mb-0.5">🔵 Contenedor Azul:</span>
                <span className="text-slate-300 text-xs">
                  Papel y cartón limpios y secos (periódicos, revistas, cajas).
                </span>
              </div>
              <div className="p-3 bg-emerald-500/20 border border-emerald-400 rounded-xl">
                <span className="font-bold text-emerald-300 block mb-0.5">🟢 Contenedor Verde:</span>
                <span className="text-slate-300 text-xs">
                  Vidrio (botellas y tarros de cristal, sin tapas).
                </span>
              </div>
              <div className="p-3 bg-amber-900/30 border border-amber-700 rounded-xl">
                <span className="font-bold text-amber-400 block mb-0.5">🟤 Contenedor Marrón:</span>
                <span className="text-slate-300 text-xs">
                  Residuos orgánicos biodegradables (restos de comida y vegetales).
                </span>
              </div>
              <div className="p-3 bg-slate-700/40 border border-slate-500 rounded-xl">
                <span className="font-bold text-slate-300 block mb-0.5">⚪ Contenedor Gris / Resto (Solo Modo Experto):</span>
                <span className="text-slate-300 text-xs">
                  Resto de basura no reciclable (pañales, cerámica, polvo).
                </span>
              </div>
              <div className="p-3 bg-yellow-400/20 border border-yellow-300 rounded-xl">
                <span className="font-bold text-yellow-300 block mb-0.5">⭐ Estrellas Mágicas (Modo Experto):</span>
                <span className="text-slate-300 text-xs">
                  Cada estrella tiene el color del contenedor al que debe ir (amarilla al amarillo, azul al azul, verde al verde, marrón al marrón, gris al gris). Cuenta mentalmente cuántas estrellas llevas recogidas para responder en los descansos sorpresa.
                </span>
              </div>
              <div className="p-3 bg-cyan-500/20 border border-cyan-400 rounded-xl">
                <span className="font-bold text-cyan-300 block mb-0.5">🔄 Rotación de Contenedores (Medio y Experto):</span>
                <span className="text-slate-300 text-xs">
                  El juego se detendrá por completo con un aviso visible para que puedas observar con calma cómo rotan los contenedores y en qué posición quedan antes de continuar.
                </span>
              </div>
            </div>

            <button
              onClick={() => setShowHelp(false)}
              className="w-full py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl cursor-pointer transition"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
