import React, { useState } from 'react';
import { Award, Flame, Trophy, Download, Upload, CheckCircle2 } from 'lucide-react';
import { UserStats, Language } from '../types';
import { GAMES_CATALOG } from '../games/catalog';
import { storage } from '../services/storage';
import { translations } from '../i18n/translations';

interface StatsViewProps {
  lang: Language;
  stats: UserStats;
  onRefreshStats: () => void;
  onPlayGame: (id: string) => void;
}

export const StatsView: React.FC<StatsViewProps> = ({ lang, stats, onRefreshStats, onPlayGame }) => {
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const t = translations[lang] || translations.es;

  const handleExport = () => {
    const json = storage.exportData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `superaging-progreso-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const success = storage.importData(content);
      if (success) {
        setImportMessage(t.statsView.restoredSuccess);
        onRefreshStats();
        setTimeout(() => setImportMessage(null), 3000);
      } else {
        setImportMessage(t.statsView.restoredError);
        setTimeout(() => setImportMessage(null), 3000);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 py-4">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-800/90 border border-slate-700 p-6 rounded-2xl flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
            <Flame className="w-8 h-8" />
          </div>
          <div>
            <div className="text-3xl font-extrabold text-white">
              {stats.streakDays} {stats.streakDays === 1 ? t.statsView.day : t.statsView.days}
            </div>
            <div className="text-sm text-slate-400 font-medium">{t.statsView.activeStreak}</div>
          </div>
        </div>

        <div className="bg-slate-800/90 border border-slate-700 p-6 rounded-2xl flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400">
            <Trophy className="w-8 h-8" />
          </div>
          <div>
            <div className="text-3xl font-extrabold text-white">{stats.gamesPlayedTotal}</div>
            <div className="text-sm text-slate-400 font-medium">{t.statsView.gamesCompleted}</div>
          </div>
        </div>

        <div className="bg-slate-800/90 border border-slate-700 p-6 rounded-2xl flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
            <Award className="w-8 h-8" />
          </div>
          <div>
            <div className="text-3xl font-extrabold text-white">{stats.starsEarnedTotal}</div>
            <div className="text-sm text-slate-400 font-medium">{t.statsView.starsEarned}</div>
          </div>
        </div>
      </div>

      {/* Per Game Detailed Records */}
      <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-6 space-y-4">
        <h3 className="text-2xl font-bold text-white">{t.statsView.breakdownTitle}</h3>
        <p className="text-slate-300 text-sm">
          {t.statsView.breakdownDesc}
        </p>

        <div className="divide-y divide-slate-700/60">
          {GAMES_CATALOG.map(game => {
            const rec = stats.gameRecords[game.id];
            const gameTrans = t.games[game.id] || { title: game.id, benefit: '' };
            return (
              <div key={game.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-bold text-lg text-white">{gameTrans.title}</div>
                  <div className="text-xs text-slate-400">{gameTrans.benefit}</div>
                </div>

                <div className="flex items-center gap-6">
                  {rec ? (
                    <>
                      <div className="text-right">
                        <div className="text-base font-bold text-amber-300">{rec.highScore} {t.common.points.toLowerCase()}</div>
                        <div className="text-xs text-slate-400">{rec.timesPlayed} {t.common.timesPlayed}</div>
                      </div>
                      <div className="text-amber-400 text-lg">
                        {'⭐'.repeat(rec.stars || 1)}
                      </div>
                    </>
                  ) : (
                    <span className="text-xs text-slate-500">{t.statsView.notPlayedYet}</span>
                  )}

                  <button
                    onClick={() => onPlayGame(game.id)}
                    className="px-4 py-2 bg-slate-700 hover:bg-slate-600 active:bg-amber-500 active:text-slate-950 text-slate-200 text-sm font-bold rounded-xl transition-colors cursor-pointer"
                  >
                    {t.common.playNow}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Offline Backup & Data Export */}
      <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-6 space-y-4">
        <h4 className="text-xl font-bold text-white">{t.statsView.backupTitle}</h4>
        <p className="text-slate-300 text-sm">
          {t.statsView.backupDesc}
        </p>

        {importMessage && (
          <div className="p-3 bg-emerald-950/70 border border-emerald-500/50 rounded-xl text-emerald-300 text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span>{importMessage}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-4 pt-2">
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-5 py-3 bg-slate-700 hover:bg-slate-650 text-slate-100 font-bold rounded-xl transition-colors cursor-pointer border border-slate-600 text-base"
          >
            <Download className="w-5 h-5 text-amber-400" />
            <span>{t.statsView.downloadBackup}</span>
          </button>

          <label className="flex items-center gap-2 px-5 py-3 bg-slate-700 hover:bg-slate-650 text-slate-100 font-bold rounded-xl transition-colors cursor-pointer border border-slate-600 text-base">
            <Upload className="w-5 h-5 text-sky-400" />
            <span>{t.statsView.restoreBackup}</span>
            <input type="file" accept=".json" onChange={handleImport} className="hidden" />
          </label>
        </div>
      </div>
    </div>
  );
};
