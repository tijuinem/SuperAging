import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { Globe, Check } from 'lucide-react';
import { Language } from '../types';
import { sound } from '../services/sound';

interface LanguageSelectorProps {
  currentLanguage: Language;
  onLanguageChange: (lang: Language) => void;
}

const LANGUAGES: { code: Language; label: string; flag: string }[] = [
  { code: 'es', label: 'Español', flag: '🇪🇸' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
];

const DROPDOWN_WIDTH = 176; // w-44
const VIEWPORT_MARGIN = 8;

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  currentLanguage,
  onLanguageChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  /**
   * Coloca el desplegable alineado con el botón pero SIEMPRE dentro de la
   * pantalla. Antes usaba `right-0` fijo: en móvil, con los iconos centrados en
   * una segunda línea, el desplegable se salía por la izquierda y no se leía.
   */
  const positionDropdown = useCallback(() => {
    const button = buttonRef.current;
    const container = containerRef.current;
    if (!button || !container) return;

    const btn = button.getBoundingClientRect();
    const parent = container.getBoundingClientRect();
    const vw = window.innerWidth;

    // Se prefiere alinear el borde derecho del menú con el del botón...
    let leftPx = btn.right - DROPDOWN_WIDTH;
    // ...pero nunca fuera de la ventana.
    leftPx = Math.max(VIEWPORT_MARGIN, Math.min(leftPx, vw - DROPDOWN_WIDTH - VIEWPORT_MARGIN));
    // `left` es relativo al contenedor (position: relative).
    setLeft(leftPx - parent.left);
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    positionDropdown();
  }, [isOpen, positionDropdown]);

  // Cierra al pulsar fuera y recalcula si cambia el tamaño de la ventana
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleResize = () => positionDropdown();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleResize, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleResize, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, positionDropdown]);

  const handleSelect = (lang: Language) => {
    sound.playClick();
    onLanguageChange(lang);
    setIsOpen(false);
  };

  return (
    <div className="relative inline-block text-left" ref={containerRef}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          sound.playClick();
          setIsOpen(prev => !prev);
        }}
        aria-label="Seleccionar idioma / Select language"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="flex items-center gap-1.5 px-3 py-2 bg-slate-800/90 hover:bg-slate-700/90 active:bg-slate-600 rounded-xl text-slate-100 border border-slate-700/90 hover:border-slate-500 font-bold text-sm tracking-wide shadow-sm transition-all cursor-pointer"
      >
        <Globe className="w-4 h-4 text-slate-300 stroke-[2.2]" />
        <span className="uppercase">{currentLanguage}</span>
      </button>

      {isOpen && (
        <div
          role="menu"
          style={{ left: left ?? undefined }}
          className="absolute top-full mt-2 w-44 rounded-2xl bg-slate-900 border-2 border-slate-700 shadow-2xl p-1.5 z-[70] animate-in fade-in zoom-in-95"
        >
          <div className="space-y-1">
            {LANGUAGES.map(item => {
              const isSelected = item.code === currentLanguage;
              return (
                <button
                  key={item.code}
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => handleSelect(item.code)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-amber-400 text-slate-950 font-bold shadow'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-base">{item.flag}</span>
                    <span>{item.label}</span>
                  </span>
                  {isSelected && <Check className="w-4 h-4 text-slate-950 stroke-[3]" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
