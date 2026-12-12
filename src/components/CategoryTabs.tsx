import React from 'react';
import { Search, X, Star } from 'lucide-react';
import { GameCategory, Language } from '../types';
import { translations } from '../i18n/translations';

interface CategoryTabsProps {
  lang: Language;
  activeCategory: GameCategory;
  onSelectCategory: (cat: GameCategory) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  showOnlyFavorites: boolean;
  onToggleFavorites: () => void;
  counts: Record<GameCategory, number>;
}

export const CategoryTabs: React.FC<CategoryTabsProps> = ({
  lang,
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  showOnlyFavorites,
  onToggleFavorites,
  counts,
}) => {
  const t = translations[lang] || translations.es;

  const categories: { id: GameCategory; label: string }[] = [
    { id: 'todos', label: t.categories.todos },
    { id: 'matematicos', label: t.categories.matematicos },
    { id: 'logica', label: t.categories.logica },
    { id: 'puzzles', label: t.categories.puzzles },
    { id: 'arcade', label: t.categories.arcade },
    { id: 'habilidad', label: t.categories.habilidad },
    { id: 'multitarea', label: t.categories.multitarea },
  ];

  return (
    <div className="space-y-4">
      {/* Category Segmented Buttons */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {categories.map(cat => {
          const isSelected = activeCategory === cat.id && !showOnlyFavorites;
          const count = counts[cat.id] || 0;

          return (
            <button
              key={cat.id}
              onClick={() => {
                if (showOnlyFavorites) onToggleFavorites();
                onSelectCategory(cat.id);
              }}
              className={`px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl font-bold text-sm sm:text-base whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 border ${
                isSelected
                  ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md scale-102'
                  : 'bg-slate-800/90 text-slate-300 hover:text-white hover:bg-slate-750 border-slate-700/80'
              }`}
            >
              <span>{cat.label}</span>
              <span
                className={`text-xs px-2 py-0.5 rounded-full ${
                  isSelected ? 'bg-slate-900/30 text-slate-950 font-bold' : 'bg-slate-700/80 text-slate-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}

        {/* Favorite filter toggle button */}
        <button
          onClick={onToggleFavorites}
          className={`px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl font-bold text-sm sm:text-base whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 border ml-auto ${
            showOnlyFavorites
              ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md'
              : 'bg-slate-800/90 text-slate-300 hover:text-white hover:bg-slate-750 border-slate-700/80'
          }`}
        >
          <Star className={`w-4 h-4 ${showOnlyFavorites ? 'fill-slate-950 text-slate-950' : 'text-amber-400'}`} />
          <span className="hidden sm:inline">{t.common.onlyFavorites}</span>
        </button>
      </div>

      {/* Search Input Filter */}
      <div className="relative max-w-md w-full">
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
          <Search className="w-5 h-5" />
        </div>
        <input
          type="text"
          value={searchQuery}
          onChange={e => onSearchChange(e.target.value)}
          placeholder={t.common.searchPlaceholder}
          className="w-full pl-11 pr-10 py-3 bg-slate-800/90 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-400 text-base focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent transition-all shadow-inner"
        />
        {searchQuery && (
          <button
            onClick={() => onSearchChange('')}
            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
};
