import React, { useState } from 'react';
import { Download, MonitorDown, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border-2 border-slate-700 p-6 shadow-2xl text-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-amber-400" />
                <span>Instalar en iPhone / iPad</span>
              </h3>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              1. Pulsa el botón de <strong>Compartir</strong> (el icono con una flecha hacia arriba) en la barra inferior de Safari.<br /><br />
              2. Desplázate hacia abajo y selecciona <strong>&quot;Añadir a pantalla de inicio&quot;</strong>.<br /><br />
              3. ¡Listo! Ya tendrás el icono de <strong>SuperAging</strong> en tu pantalla para abrirlo sin internet y a pantalla completa.
            </p>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="w-full rounded-xl bg-amber-400 py-3 text-base font-bold text-slate-950 hover:bg-amber-300 transition"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
