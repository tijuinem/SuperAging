import React from 'react';
import { X, Type, Eye, Volume2 } from 'lucide-react';
import { UserSettings, FontSizeSetting } from '../types';
import { sound } from '../services/sound';
import { speech } from '../services/speech';
import { translations } from '../i18n/translations';

interface AccessibilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: UserSettings;
  onUpdateSettings: (newSettings: UserSettings) => void;
}

export const AccessibilityModal: React.FC<AccessibilityModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
}) => {
  if (!isOpen) return null;
  const t = translations[settings.language] || translations.es;
  const sm = t.settingsModal;

  const handleFontSizeChange = (size: FontSizeSetting) => {
    sound.playClick();
    onUpdateSettings({ ...settings, fontSize: size });
  };

  const handleContrastToggle = () => {
    sound.playClick();
    onUpdateSettings({ ...settings, highContrast: !settings.highContrast });
  };

  const handleVoiceToggle = () => {
    sound.playClick();
    const nextVoice = !settings.voiceNarration;
    speech.setEnabled(nextVoice);
    if (nextVoice) {
      speech.speak(sm.testVoicePrompt, settings.language);
    }
    onUpdateSettings({ ...settings, voiceNarration: nextVoice });
  };

  const handleSoundToggle = () => {
    sound.playClick();
    const nextSound = !settings.soundEnabled;
    sound.setEnabled(nextSound);
    onUpdateSettings({ ...settings, soundEnabled: nextSound });
  };

  const handleTestSpeech = () => {
    speech.setEnabled(true);
    speech.speak(sm.testVoicePrompt, settings.language);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className="bg-slate-900 border-2 border-slate-700 w-full max-w-lg rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl text-slate-100 relative">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400">
              <Eye className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">{sm.title}</h2>
              <p className="text-slate-400 text-xs">{sm.subtitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* 1. Font Size Control */}
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-base font-bold text-amber-300">
            <Type className="w-5 h-5 text-amber-400" />
            <span>{sm.fontSize}</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'normal', label: sm.sizeNormal, sample: 'Aa' },
              { id: 'large', label: sm.sizeLarge, sample: 'Aa+' },
              { id: 'extra-large', label: sm.sizeExtraLarge, sample: 'Aa++' },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => handleFontSizeChange(item.id as FontSizeSetting)}
                className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                  settings.fontSize === item.id
                    ? 'bg-amber-400 text-slate-950 font-bold border-amber-300 shadow-md'
                    : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-750'
                }`}
              >
                <span className="text-lg font-extrabold">{item.sample}</span>
                <span className="text-xs">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 2. High Contrast Mode */}
        <div className="flex items-center justify-between p-4 bg-slate-800/80 rounded-2xl border border-slate-700">
          <div>
            <div className="font-bold text-base text-white">{sm.highContrast}</div>
            <div className="text-xs text-slate-400">{sm.highContrastDesc}</div>
          </div>
          <button
            onClick={handleContrastToggle}
            className={`w-14 h-8 rounded-full transition-colors relative cursor-pointer ${
              settings.highContrast ? 'bg-amber-400' : 'bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-6 h-6 rounded-full bg-slate-950 transition-transform ${
                settings.highContrast ? 'transform translate-x-6' : ''
              }`}
            />
          </button>
        </div>

        {/* 3. Voice Reading (Narrator) */}
        <div className="p-4 bg-slate-800/80 rounded-2xl border border-slate-700 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-bold text-base text-white">{sm.narration}</div>
              <div className="text-xs text-slate-400">{sm.narrationDesc}</div>
            </div>
            <button
              onClick={handleVoiceToggle}
              className={`w-14 h-8 rounded-full transition-colors relative cursor-pointer ${
                settings.voiceNarration ? 'bg-amber-400' : 'bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-6 h-6 rounded-full bg-slate-950 transition-transform ${
                  settings.voiceNarration ? 'transform translate-x-6' : ''
                }`}
              />
            </button>
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleTestSpeech}
              className="text-xs text-amber-400 hover:text-amber-300 font-semibold underline cursor-pointer"
            >
              {sm.testVoice}
            </button>
          </div>
        </div>

        {/* 4. Sounds */}
        <div className="flex items-center justify-between p-4 bg-slate-800/80 rounded-2xl border border-slate-700">
          <div>
            <div className="font-bold text-base text-white">{sm.sounds}</div>
            <div className="text-xs text-slate-400">{sm.soundsDesc}</div>
          </div>
          <button
            onClick={handleSoundToggle}
            className={`w-14 h-8 rounded-full transition-colors relative cursor-pointer ${
              settings.soundEnabled ? 'bg-amber-400' : 'bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-6 h-6 rounded-full bg-slate-950 transition-transform ${
                settings.soundEnabled ? 'transform translate-x-6' : ''
              }`}
            />
          </button>
        </div>

        {/* Close button */}
        <button
          onClick={onClose}
          className="w-full py-4 bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-extrabold text-lg rounded-2xl shadow transition-colors cursor-pointer"
        >
          {sm.saveAndClose}
        </button>
      </div>
    </div>
  );
};
