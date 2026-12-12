import { Language } from '../types';

class SpeechService {
  private enabled: boolean = false;
  private currentLanguage: Language = 'es';

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public setLanguage(lang: Language) {
    this.currentLanguage = lang;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public speak(text: string, overrideLang?: Language) {
    if (!this.enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    try {
      window.speechSynthesis.cancel(); // Cancel any current utterance
      const lang = overrideLang || this.currentLanguage;
      const utterance = new SpeechSynthesisUtterance(text);
      
      const langCode = lang === 'es' ? 'es-ES' : lang === 'fr' ? 'fr-FR' : 'en-US';
      utterance.lang = langCode;
      utterance.rate = 0.88; // Slightly relaxed, clear cadence for seniors
      utterance.pitch = 1.0;

      // Try to find matching voice
      const voices = window.speechSynthesis.getVoices();
      const matchedVoice = voices.find(v => v.lang.toLowerCase().startsWith(lang));
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors
    }
  }

  public stop() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}

export const speech = new SpeechService();
