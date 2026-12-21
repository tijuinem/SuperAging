import React, { useState } from 'react';
import { MonitorDown, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { InstallGuideModal } from './InstallGuideModal';
import { sound } from '../services/sound';

export const PWAInstallButton: React.FC<{ variant?: 'header' | 'modal' | 'banner' }> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // If already installed as an app, don't show
  if (isInstalled) {
    return null;
  }

  const handleInstallClick = () => {
    sound.playClick();
    if (isInstallable) {
      install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {/* If installable in Chrome / Edge / Windows / Android */}
      {isInstallable && (
        <button
          onClick={handleInstallClick}
          aria-label="Instalar aplicación en tu dispositivo"
          title="Instalar SuperAging en tu ordenador o móvil"
          className="flex items-center gap-2 px-3.5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 active:scale-95 text-slate-950 font-extrabold text-sm rounded-xl shadow-md transition-all cursor-pointer whitespace-nowrap"
        >
          <MonitorDown className="w-4 h-4 stroke-[2.5]" />
          <span>Instalar App</span>
        </button>
      )}

      {/* If iOS Safari device */}
      {isIOS && (
        <button
          onClick={handleInstallClick}
          className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs sm:text-sm rounded-xl border border-slate-700 transition-colors cursor-pointer"
        >
          <Smartphone className="w-4 h-4 text-amber-400" />
          <span>Instalar en iPhone</span>
        </button>
      )}

      {/* Modal guide for iOS Safari */}
      {showIOSGuide && (
        <InstallGuideModal
          isOpen={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          isIOS
          title="Instalar en iPhone / iPad"
        />
      )}
    </>
  );
};
