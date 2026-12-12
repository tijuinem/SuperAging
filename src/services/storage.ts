import { UserSettings, UserStats } from '../types';

const SETTINGS_KEY = 'superaging_settings_v1';
const STATS_KEY = 'superaging_stats_v1';
const FAVORITES_KEY = 'superaging_favorites_v1';
const LEGACY_SETTINGS_KEY = 'neurorazer_settings_v3';
const LEGACY_STATS_KEY = 'neurorazer_stats_v3';
const LEGACY_FAVORITES_KEY = 'neurorazer_favorites_v3';

export const defaultSettings: UserSettings = {
  language: 'es',
  fontSize: 'normal',
  highContrast: false,
  soundEnabled: true,
  soundVolume: 0.7,
  voiceNarration: false,
  hapticFeedback: true,
};

export const defaultStats: UserStats = {
  gamesPlayedTotal: 0,
  starsEarnedTotal: 0,
  streakDays: 1,
  lastPlayedDate: new Date().toISOString().split('T')[0],
  gameRecords: {},
};

export const storage = {
  getSettings(): UserSettings {
    try {
      const data = localStorage.getItem(SETTINGS_KEY) || localStorage.getItem(LEGACY_SETTINGS_KEY);
      if (data) {
        return { ...defaultSettings, ...JSON.parse(data) };
      }
    } catch {
      // Fallback
    }
    return defaultSettings;
  },

  saveSettings(settings: UserSettings): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  },

  getStats(): UserStats {
    try {
      const data = localStorage.getItem(STATS_KEY) || localStorage.getItem(LEGACY_STATS_KEY);
      if (data) {
        return { ...defaultStats, ...JSON.parse(data) };
      }
    } catch {
      // Fallback
    }
    return defaultStats;
  },

  saveStats(stats: UserStats): void {
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch {
      // Ignore
    }
  },

  recordGameCompletion(gameId: string, score: number, starsEarned: number, timeSeconds?: number): UserStats {
    const current = this.getStats();
    const today = new Date().toISOString().split('T')[0];

    // Check streak
    let streak = current.streakDays;
    if (current.lastPlayedDate !== today) {
      const lastDate = new Date(current.lastPlayedDate);
      const currentDate = new Date(today);
      const diffTime = Math.abs(currentDate.getTime() - lastDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        streak += 1;
      } else if (diffDays > 1) {
        streak = 1;
      }
    }

    const prevRecord = current.gameRecords[gameId] || {
      timesPlayed: 0,
      highScore: 0,
      bestTimeSeconds: timeSeconds,
      stars: 0,
      lastPlayed: today,
    };

    const updatedRecord = {
      timesPlayed: prevRecord.timesPlayed + 1,
      highScore: Math.max(prevRecord.highScore, score),
      bestTimeSeconds: timeSeconds
        ? prevRecord.bestTimeSeconds
          ? Math.min(prevRecord.bestTimeSeconds, timeSeconds)
          : timeSeconds
        : prevRecord.bestTimeSeconds,
      stars: Math.max(prevRecord.stars, starsEarned),
      lastPlayed: today,
    };

    const newStats: UserStats = {
      ...current,
      gamesPlayedTotal: current.gamesPlayedTotal + 1,
      starsEarnedTotal: current.starsEarnedTotal + starsEarned,
      streakDays: streak,
      lastPlayedDate: today,
      gameRecords: {
        ...current.gameRecords,
        [gameId]: updatedRecord,
      },
    };

    this.saveStats(newStats);
    return newStats;
  },

  getFavorites(): string[] {
    try {
      const data = localStorage.getItem(FAVORITES_KEY) || localStorage.getItem(LEGACY_FAVORITES_KEY);
      if (data) return JSON.parse(data);
    } catch {
      // Fallback
    }
    return ['math-sums', 'memory-cards'];
  },

  toggleFavorite(gameId: string): string[] {
    const favs = this.getFavorites();
    const next = favs.includes(gameId) ? favs.filter(id => id !== gameId) : [...favs, gameId];
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
    return next;
  },

  exportData(): string {
    const payload = {
      settings: this.getSettings(),
      stats: this.getStats(),
      favorites: this.getFavorites(),
      version: 'SuperAging-1.0',
      exportTimestamp: new Date().toISOString(),
    };
    return JSON.stringify(payload, null, 2);
  },

  importData(jsonString: string): boolean {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed.settings) this.saveSettings(parsed.settings);
      if (parsed.stats) this.saveStats(parsed.stats);
      if (parsed.favorites) localStorage.setItem(FAVORITES_KEY, JSON.stringify(parsed.favorites));
      return true;
    } catch {
      return false;
    }
  },

  resetAll(): void {
    try {
      localStorage.removeItem(SETTINGS_KEY);
      localStorage.removeItem(STATS_KEY);
      localStorage.removeItem(FAVORITES_KEY);
    } catch {
      // Ignore
    }
  },
};
