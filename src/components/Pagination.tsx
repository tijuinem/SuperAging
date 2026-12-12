import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { sound } from '../services/sound';

interface PaginationProps {
  /** Página actual (base 0). */
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  previousLabel: string;
  nextLabel: string;
  pageLabel: string;
  /** Texto de aviso que indica que hay más resultados. */
  moreResultsLabel: string;
}

/**
 * Paginación sencilla y accesible: solo se muestran los controles cuando hay
 * más de una página, con botones grandes y un indicador claro.
 */
export const Pagination: React.FC<PaginationProps> = ({
  page,
  totalPages,
  onPageChange,
  previousLabel,
  nextLabel,
  pageLabel,
  moreResultsLabel,
}) => {
  if (totalPages <= 1) return null;

  const hasPrevious = page > 0;
  const hasNext = page < totalPages - 1;

  const goTo = (target: number) => {
    sound.playClick();
    onPageChange(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex flex-col items-center gap-3 pt-2">
      <div className="flex items-center justify-center gap-3 sm:gap-5">
        <button
          onClick={() => goTo(page - 1)}
          disabled={!hasPrevious}
          className={`inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl font-bold text-sm sm:text-base border transition cursor-pointer ${
            hasPrevious
              ? 'bg-slate-800 text-slate-100 border-slate-700 hover:bg-slate-750 hover:text-white'
              : 'bg-slate-850 text-slate-500 border-slate-800 cursor-not-allowed'
          }`}
        >
          <ChevronLeft className="w-5 h-5" />
          <span>{previousLabel}</span>
        </button>

        <span className="text-slate-300 font-extrabold text-sm sm:text-base whitespace-nowrap">
          {pageLabel} {page + 1} / {totalPages}
        </span>

        <button
          onClick={() => goTo(page + 1)}
          disabled={!hasNext}
          className={`inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl font-black text-sm sm:text-base transition cursor-pointer ${
            hasNext
              ? 'bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 shadow-lg'
              : 'bg-slate-850 text-slate-500 border border-slate-800 cursor-not-allowed'
          }`}
        >
          <span>{nextLabel}</span>
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {hasNext && (
        <p className="text-xs sm:text-sm text-amber-400/90 font-semibold text-center">
          {moreResultsLabel}
        </p>
      )}
    </div>
  );
};
