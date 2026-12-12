import React, { useState } from 'react';
import { Star, Play, Award, Sparkles } from 'lucide-react';
import { GameDefinition, Language } from '../types';
import { translations } from '../i18n/translations';

interface GameCardProps {
  lang: Language;
  game: GameDefinition;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onPlayGame: (id: string) => void;
  record?: {
    timesPlayed: number;
    highScore: number;
    stars: number;
  };
}

export const GameCard: React.FC<GameCardProps> = ({
  lang,
  game,
  isFavorite,
  onToggleFavorite,
  onPlayGame,
  record,
}) => {
  const [imageError, setImageError] = useState(false);
  const t = translations[lang] || translations.es;
  const gameTrans = t.games[game.id] || {
    title: game.id,
    shortDescription: '',
    benefit: '',
  };
  const categoryLabel = t.categories[game.category] || game.category;

  return (
    <div className="group bg-slate-800/90 hover:bg-slate-800 border border-slate-700 hover:border-slate-600 rounded-2xl overflow-hidden shadow-lg transition-all duration-200 flex flex-col justify-between">
        {/* Visual Header / Cover Image */}
      <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
        {!imageError ? (
          <img
            src={game.coverImage}
            alt={gameTrans.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-900 flex flex-col items-center justify-center p-4 text-center">
            <Sparkles className="w-12 h-12 text-amber-400 mb-2 opacity-80" />
            <span className="text-slate-300 font-bold text-base">{gameTrans.title}</span>
          </div>
        )}

        {/* Coming soon badge */}
        {game.isComingSoon && (
          <div className="absolute top-3 left-3">
            <span className="px-3 py-1 bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-full shadow-lg backdrop-blur-sm">
              Próximamente
            </span>
          </div>
        )}

        {/* Favorite Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(game.id);
          }}
          aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
          className="absolute top-3 right-3 p-2 rounded-xl bg-slate-900/80 hover:bg-slate-900 text-amber-400 backdrop-blur-sm transition-colors border border-slate-700/80 cursor-pointer shadow-md"
        >
          <Star className={`w-5 h-5 ${isFavorite ? 'fill-amber-400 text-amber-400' : 'text-slate-400'}`} />
        </button>
      </div>

      {/* Content Area */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-2">
          {/* Zero-Pill Unboxed Metadata */}
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            <span className="text-amber-400">{categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{game.isComingSoon ? 'En Desarrollo' : (lang === 'fr' ? '3 Niveaux' : lang === 'en' ? '3 Levels' : '3 Niveles')}</span>
            {record && record.timesPlayed > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400 font-mono">
                  {record.timesPlayed} {t.common.timesPlayed}
                </span>
              </>
            )}
          </div>

          {/* Title */}
          <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-snug">
            {gameTrans.title}
          </h3>

          {/* Short, concise description */}
          <p className="text-slate-300 text-base leading-relaxed">
            {gameTrans.shortDescription}
          </p>

          {/* Cognitive Benefit */}
          <div className="text-xs text-slate-400 pt-1 flex items-start gap-1.5">
            <span className="text-amber-400 font-bold">
              {lang === 'fr' ? 'Stimule :' : lang === 'en' ? 'Boosts:' : 'Estimula:'}
            </span>
            <span>{gameTrans.benefit}</span>
          </div>
        </div>

        {/* Progress & Big Play Button */}
        <div className="pt-3 border-t border-slate-700/60 space-y-3">
          {record && record.stars > 0 && (
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1 text-amber-300 font-semibold">
                <Award className="w-4 h-4 text-amber-400" />
                <span>{t.common.record}: {record.highScore} {t.common.points.toLowerCase()}</span>
              </span>
              <span className="font-mono text-amber-400">
                {'⭐'.repeat(record.stars)}
              </span>
            </div>
          )}

          <button
            onClick={() => onPlayGame(game.id)}
            className={`w-full py-4 px-6 font-extrabold rounded-xl shadow-lg transition-transform active:scale-98 flex items-center justify-center gap-3 cursor-pointer ${
              game.isComingSoon
                ? 'bg-slate-750 hover:bg-slate-700 text-amber-300 border border-slate-600 text-base sm:text-lg'
                : 'bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 text-lg sm:text-xl'
            }`}
          >
            {game.isComingSoon ? (
              <>
                <Sparkles className="w-5 h-5 text-amber-400" />
                <span>Próximamente · Ver Ficha</span>
              </>
            ) : (
              <>
                <Play className="w-5 h-5 fill-slate-950" />
                <span>{t.common.playNow}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
