import React, { Suspense } from 'react';
import { BaseGameProps } from '../types';
import { getGameComponent } from './registry';
import { GAMES_CATALOG } from './catalog';
import { translations } from '../i18n/translations';
import { Sparkles, ArrowLeft, Target, Zap } from 'lucide-react';
import { FullscreenButton } from '../components/FullscreenButton';

interface GameHostProps extends BaseGameProps {
  gameId: string;
}

export const GameHost: React.FC<GameHostProps> = ({
  gameId,
  lang = 'es',
  onBackToMenu,
  onGameCompleted,
}) => {
  const Component = getGameComponent(gameId);
  const gameDef = GAMES_CATALOG.find(g => g.id === gameId);
  const t = translations[lang] || translations.es;
  const gameTrans = t.games[gameId];

  if (!Component) {
    if (gameDef?.isComingSoon) {
      return (
        <div className="space-y-6 animate-in fade-in duration-150 w-full mx-auto">
          <button
            onClick={onBackToMenu}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-sm font-bold border border-slate-700 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Modo Lúdico</span>
          </button>

          <div className="bg-slate-800/90 border border-slate-700 rounded-3xl overflow-hidden shadow-2xl">
            {/* Header image banner */}
            <div className="relative aspect-video max-h-[340px] w-full overflow-hidden bg-slate-950">
              <img
                src={gameDef.coverImage}
                alt={gameTrans?.title || gameId}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent" />
              <div className="absolute top-4 left-4">
                <span className="px-3.5 py-1.5 bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-full shadow-lg">
                  Próximamente en Modo Lúdico
                </span>
              </div>
            </div>

            <div className="p-6 sm:p-10 space-y-6 text-slate-200">
              <div>
                <h2 className="text-3xl sm:text-4xl font-black text-white">
                  {gameTrans?.title || gameId}
                </h2>
                <p className="text-slate-400 text-sm font-semibold mt-1">
                  Categoría: <span className="text-amber-400 uppercase">{gameDef.category}</span>
                </p>
              </div>

              <p className="text-slate-200 text-base sm:text-lg leading-relaxed">
                {gameTrans?.longDescription || gameTrans?.shortDescription}
              </p>

              {gameDef.comingSoonDescription && (
                <div className="p-5 bg-slate-850 rounded-2xl border border-slate-700 space-y-2">
                  <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                    <Zap className="w-4 h-4" />
                    <span>Mecánica y Dinámica de Juego:</span>
                  </div>
                  <p className="text-slate-300 text-sm leading-relaxed">
                    {gameDef.comingSoonDescription}
                  </p>
                </div>
              )}

              {gameTrans?.benefit && (
                <div className="p-4 bg-indigo-950/40 rounded-2xl border border-indigo-700/50 space-y-1">
                  <div className="flex items-center gap-2 text-indigo-300 font-bold text-xs uppercase tracking-wider">
                    <Target className="w-4 h-4" />
                    <span>Beneficio Cognitivo:</span>
                  </div>
                  <p className="text-slate-200 text-sm">{gameTrans.benefit}</p>
                </div>
              )}

              <div className="pt-4 border-t border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4">
                <span className="text-xs text-slate-400">
                  Estado: <strong>En fase de programación</strong> para la próxima actualización.
                </span>

                <button
                  onClick={onBackToMenu}
                  className="w-full sm:w-auto px-6 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-sm transition cursor-pointer shadow-md"
                >
                  Volver al Modo Lúdico
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-900 rounded-3xl border border-slate-800 text-center space-y-4 max-w-lg mx-auto">
        <Sparkles className="w-12 h-12 text-amber-400" />
        <h3 className="text-2xl font-bold text-white">Juego en preparación</h3>
        <p className="text-slate-300 text-sm">
          Este ejercicio se encuentra actualmente en desarrollo.
        </p>
        <button
          onClick={onBackToMenu}
          className="px-6 py-2.5 bg-amber-400 text-slate-950 font-bold rounded-xl cursor-pointer"
        >
          Volver al Modo Lúdico
        </button>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center min-h-[420px] p-8 space-y-4 text-center">
          <div className="w-12 h-12 border-4 border-amber-400 border-t-transparent rounded-full animate-spin" />
          <p className="text-amber-300 font-bold text-lg">
            Preparando ejercicio...
          </p>
        </div>
      }
    >
      {/* Contenedor de la ZONA DE JUEGO: es lo que pasa a pantalla completa.
          Incluye lienzo Y controles (ALETEAR, FRENAR, flechas...). */}
      <div data-fs-root className="relative animate-in fade-in duration-200">
        {/* Botón de pantalla completa: flota sobre el área de juego, en la misma
            esquina donde se dibuja la cabecera de cada juego. Se oculta en
            pantalla completa y al imprimir. */}
        <div className="fullscreen-toggle fixed top-2.5 right-2.5 z-[60] print:hidden">
          <FullscreenButton
            label={t.common.fullscreen}
            exitLabel={t.common.exitFullscreen}
            className="shadow-xl backdrop-blur-sm"
          />
        </div>
        <Component
          lang={lang}
          longDescription={gameTrans?.longDescription}
          onBackToMenu={onBackToMenu}
          onGameCompleted={onGameCompleted}
        />
      </div>
    </Suspense>
  );
};
