import React from 'react';
import { Download, X } from 'lucide-react';
import { Portal } from './Portal';

interface InstallGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** iOS Safari necesita instrucciones distintas (Compartir → Añadir a pantalla de inicio). */
  isIOS: boolean;
  title?: string;
  closeLabel?: string;
}

/**
 * Popup con las instrucciones para instalar SuperAging como app (PWA).
 * Se reutiliza desde el menú de tres puntos, el botón de instalación y la portada.
 */
export const InstallGuideModal: React.FC<InstallGuideModalProps> = ({
  isOpen,
  onClose,
  isIOS,
  title = 'Instalar SuperAging',
  closeLabel = 'Entendido',
}) => {
  if (!isOpen) return null;

  return (
    <Portal>
      {/* z-[80] por encima del menú de tres puntos (z-[70]). max-h + overflow por
          si la letra está en "muy grande": nunca se corta por arriba ni abajo. */}
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
        <div className="w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl bg-slate-900 border-2 border-slate-700 p-6 shadow-2xl text-slate-100 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Download className="w-5 h-5 text-emerald-400" />
              <span>{title}</span>
            </h3>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          {isIOS ? (
            <p className="text-sm text-slate-300 leading-relaxed">
              1. Pulsa el botón <strong>Compartir</strong> (cuadrado con flecha arriba) en Safari.<br /><br />
              2. Baja y pulsa <strong>&quot;Añadir a pantalla de inicio&quot;</strong>.<br /><br />
              3. Pulsa <strong>&quot;Añadir&quot;</strong> para tener el icono en tu pantalla.
            </p>
          ) : (
            <p className="text-sm text-slate-300 leading-relaxed">
              1. Abre el menú de tu navegador (los tres puntos arriba a la derecha en Chrome).<br /><br />
              2. Pulsa <strong>&quot;Añadir a pantalla de inicio&quot;</strong> o <strong>&quot;Instalar aplicación&quot;</strong>.<br /><br />
              3. Confirma para tener el icono de <strong>SuperAging</strong> en tu móvil.
            </p>
          )}
          <button
            onClick={onClose}
            className="w-full rounded-xl bg-amber-400 py-3 text-base font-bold text-slate-950 hover:bg-amber-300 transition cursor-pointer"
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </Portal>
  );
};
