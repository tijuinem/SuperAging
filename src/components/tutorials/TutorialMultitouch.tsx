import React, { useState, useRef } from 'react';
import { RotateCcw, Volume2, Sparkles, Smartphone, CheckCircle2 } from 'lucide-react';
import { sound } from '../../services/sound';
import { speech } from '../../services/speech';
import { Language } from '../../types';
import { tutorialsTranslations } from '../../i18n/tutorialsTranslations';

interface Props {
  lang?: Language;
  onBack: () => void;
}

export const TutorialMultitouch: React.FC<Props> = ({ lang = 'es', onBack }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeTouches, setActiveTouches] = useState<{ id: number; x: number; y: number }[]>([]);
  const [successCount, setSuccessCount] = useState<number>(0);
  const [desktopHold, setDesktopHold] = useState<{ left: boolean; right: boolean }>({ left: false, right: false });

  const tSection = tutorialsTranslations[lang] || tutorialsTranslations.es;
  const t = tSection.dynamics[5];

  const [lastFeedback, setLastFeedback] = useState<string>(t.touchTwoFingers || 'Touch with 2 fingers');

  const handleTouch = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();

    const touches = Array.from(e.touches).map(touchItem => ({
      id: touchItem.identifier,
      x: touchItem.clientX - rect.left,
      y: touchItem.clientY - rect.top,
    }));

    setActiveTouches(touches);

    if (touches.length >= 2) {
      setLastFeedback(t.twoFingersDetected || '2 fingers detected!');
      sound.playSuccess();
      setSuccessCount(prev => prev + 1);

      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([40, 30, 40]);
      }
    } else if (touches.length === 1) {
      setLastFeedback(t.oneFingerDetected || '1 finger detected...');
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const touches = Array.from(e.touches).map(touchItem => ({
      id: touchItem.identifier,
      x: touchItem.clientX - rect.left,
      y: touchItem.clientY - rect.top,
    }));
    setActiveTouches(touches);
  };

  const handleDesktopPress = (side: 'left' | 'right', pressed: boolean) => {
    setDesktopHold(prev => {
      const updated = { ...prev, [side]: pressed };
      if (updated.left && updated.right) {
        setLastFeedback(t.simulationCompleted || 'Simulation complete!');
        sound.playSuccess();
        setSuccessCount(s => s + 1);
      }
      return updated;
    });
  };

  const handleReadInstruction = () => {
    speech.speak(t.speech, lang);
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto space-y-4">
      {/* Header Info */}
      <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-pink-500 text-white text-xs font-black uppercase tracking-wider">
              {t.tag}
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white">{t.title}</h2>
          </div>
          <p className="text-slate-300 text-sm sm:text-base">
            {t.summary}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleReadInstruction}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-xl text-slate-200 text-sm font-semibold transition cursor-pointer"
            title={tSection.listen}
          >
            <Volume2 className="w-4 h-4 text-pink-400" />
            <span className="hidden sm:inline">{tSection.listen}</span>
          </button>
          <button
            onClick={() => {
              setActiveTouches([]);
              setSuccessCount(0);
              setLastFeedback(t.touchTwoFingers || 'Touch with 2 fingers');
              setDesktopHold({ left: false, right: false });
              sound.playClick();
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-xl text-slate-200 text-sm font-semibold transition cursor-pointer"
            title={tSection.restart}
          >
            <RotateCcw className="w-4 h-4 text-slate-300" />
            <span>{tSection.restart}</span>
          </button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="flex items-center justify-between px-2 text-sm text-slate-400">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>
            {t.counterLabel}: <strong className="text-white text-base">{successCount}</strong>
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-amber-300 font-semibold">
          <Smartphone className="w-4 h-4" />
          <span>{lastFeedback}</span>
        </div>
      </div>

      {/* Interactive Arena */}
      <div
        ref={containerRef}
        onTouchStart={handleTouch}
        onTouchMove={handleTouch}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className="relative flex-1 min-h-[380px] sm:min-h-[440px] bg-slate-950/80 rounded-3xl border-2 border-dashed border-pink-500/40 overflow-hidden shadow-inner select-none touch-none flex flex-col justify-between p-6"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(236,72,153,0.15) 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      >
        {/* Connection line between 2 fingers */}
        {activeTouches.length >= 2 && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            <line
              x1={activeTouches[0].x}
              y1={activeTouches[0].y}
              x2={activeTouches[1].x}
              y2={activeTouches[1].y}
              stroke="#ec4899"
              strokeWidth="4"
              strokeDasharray="8 6"
              className="animate-pulse"
            />
          </svg>
        )}

        {/* Dynamic touch markers */}
        {activeTouches.map((touchItem, idx) => (
          <div
            key={touchItem.id}
            className="absolute w-20 h-20 -ml-10 -mt-10 rounded-full border-4 border-white bg-pink-500/60 shadow-2xl shadow-pink-500/80 flex items-center justify-center text-white font-black text-xl pointer-events-none animate-ping duration-1000"
            style={{
              left: touchItem.x,
              top: touchItem.y,
            }}
          >
            {idx + 1}
          </div>
        ))}

        {/* Dual Interactive Zones for guided practice */}
        <div className="flex-1 flex flex-col sm:flex-row items-center justify-around gap-6 z-10">
          {/* Target Zone 1 (Left / Dedo 1) */}
          <div
            onPointerDown={() => handleDesktopPress('left', true)}
            onPointerUp={() => handleDesktopPress('left', false)}
            onPointerLeave={() => handleDesktopPress('left', false)}
            className={`w-36 h-36 rounded-3xl border-4 flex flex-col items-center justify-center p-3 text-center transition-all cursor-pointer shadow-xl ${
              desktopHold.left || activeTouches.length > 0
                ? 'border-cyan-400 bg-cyan-500/30 scale-105 shadow-cyan-500/40'
                : 'border-slate-700 bg-slate-900/80 hover:border-cyan-400/50'
            }`}
          >
            <span className="text-3xl mb-1">👆</span>
            <span className="text-cyan-300 font-black text-sm uppercase">{t.finger1}</span>
            <span className="text-slate-400 text-xs">{t.zoneLeft}</span>
          </div>

          <div className="text-slate-500 text-2xl font-black">+</div>

          {/* Target Zone 2 (Right / Dedo 2) */}
          <div
            onPointerDown={() => handleDesktopPress('right', true)}
            onPointerUp={() => handleDesktopPress('right', false)}
            onPointerLeave={() => handleDesktopPress('right', false)}
            className={`w-36 h-36 rounded-3xl border-4 flex flex-col items-center justify-center p-3 text-center transition-all cursor-pointer shadow-xl ${
              desktopHold.right || activeTouches.length >= 2
                ? 'border-pink-400 bg-pink-500/30 scale-105 shadow-pink-500/40'
                : 'border-slate-700 bg-slate-900/80 hover:border-pink-400/50'
            }`}
          >
            <span className="text-3xl mb-1">✌️</span>
            <span className="text-pink-300 font-black text-sm uppercase">{t.finger2}</span>
            <span className="text-slate-400 text-xs">{t.zoneRight}</span>
          </div>
        </div>

        <div className="text-center text-xs text-slate-400 z-10 bg-slate-900/80 p-2 rounded-xl border border-slate-800">
          {t.instructionsTip}
        </div>
      </div>

      {/* Footer Navigation */}
      <div className="pt-2 flex justify-between items-center">
        <button
          onClick={onBack}
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-700 transition cursor-pointer"
        >
          {tSection.backToTutorials}
        </button>
        {successCount >= 3 && (
          <span className="text-emerald-400 text-sm font-semibold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            {t.success}
          </span>
        )}
      </div>
    </div>
  );
};
