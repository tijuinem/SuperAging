export type Language = 'es' | 'en' | 'fr';

export type GameCategory = 'todos' | 'matematicos' | 'logica' | 'puzzles' | 'arcade' | 'habilidad' | 'multitarea' | 'modo-serio';

export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export type GameEngineType = 'ui-reactive' | 'canvas-2d' | 'webgl-3d' | 'drawing-board';

export interface GameDefinition {
  id: string;
  category: 'matematicos' | 'logica' | 'puzzles' | 'arcade' | 'habilidad' | 'multitarea' | 'modo-serio';
  secondaryCategories?: ('matematicos' | 'logica' | 'puzzles' | 'arcade' | 'habilidad' | 'multitarea' | 'modo-serio')[];
  coverImage: string;
  iconName: string;
  featured?: boolean;
  isComingSoon?: boolean;
  comingSoonDescription?: string;
  engineType?: GameEngineType;
  supportedInputs?: ('mouse' | 'touch' | 'keyboard')[];
}

export interface BaseGameProps {
  lang?: Language;
  /** Descripción larga del juego, mostrada en su pantalla de inicio. */
  longDescription?: string;
  onBackToMenu: () => void;
  onGameCompleted?: (score: number, stars: number) => void;
}

export interface UserStats {
  gamesPlayedTotal: number;
  starsEarnedTotal: number;
  streakDays: number;
  lastPlayedDate: string;
  gameRecords: Record<string, {
    timesPlayed: number;
    highScore: number;
    bestTimeSeconds?: number;
    stars: number;
    lastPlayed: string;
  }>;
}

export type FontSizeSetting = 'normal' | 'large' | 'extra-large';

export interface UserSettings {
  language: Language;
  fontSize: FontSizeSetting;
  highContrast: boolean;
  soundEnabled: boolean;
  soundVolume: number; // 0 to 1
  voiceNarration: boolean;
  hapticFeedback: boolean;
}
