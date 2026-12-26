import React, { useEffect, useState } from 'react';
import { Hash, Check, Pencil, Layers } from 'lucide-react';
import type { Bill } from '../../types';
import {
  type BillSeriesId,
  SERIES_UPDATED_EVENT,
  getSeriesTrackerSnapshot,
  updateSeriesConfig,
} from '../../utils/seriesNumbering';

interface ActiveSeriesTrackerProps {
  bills: Bill[];
  editable?: boolean;
  activeSeries?: BillSeriesId | 'all';
  onSelectSeries?: (series: BillSeriesId) => void;
  title?: string;
}

const SERIES_ORDER: BillSeriesId[] = ['series_1', 'series_2', 'series_3'];

const SERIES_STYLES: Record<
  BillSeriesId,
  { border: string; badge: string; dot: string; activeRing: string }
> = {
  series_1: {
    border: 'border-emerald-200/80 bg-emerald-50/40',
    badge: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    dot: 'bg-emerald-500',
    activeRing: 'ring-2 ring-emerald-400',
  },
  series_2: {
    border: 'border-amber-200/80 bg-amber-50/40',
    badge: 'bg-amber-100 text-amber-900 border-amber-200',
    dot: 'bg-amber-500',
    activeRing: 'ring-2 ring-amber-400',
  },
  series_3: {
    border: 'border-indigo-200/90 bg-indigo-50/50',
    badge: 'bg-indigo-100 text-indigo-900 border-indigo-200',
    dot: 'bg-indigo-500',
    activeRing: 'ring-2 ring-indigo-400',
  },
};

export const ActiveSeriesTracker: React.FC<ActiveSeriesTrackerProps> = ({
  bills,
  editable = false,
  activeSeries,
  onSelectSeries,
  title = 'Active Series Tracker',
}) => {
  const [tick, setTick] = useState(0);
  const [editingId, setEditingId] = useState<BillSeriesId | null>(null);
  const [prefixDraft, setPrefixDraft] = useState('');
  const [seqDraft, setSeqDraft] = useState('1');

  useEffect(() => {
    const handler = () => setTick((t) => t + 1);
    window.addEventListener(SERIES_UPDATED_EVENT, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(SERIES_UPDATED_EVENT, handler);
      window.removeEventListener('storage', handler);
    };
  }, []);

  const snapshot = React.useMemo(
    () => getSeriesTrackerSnapshot(bills),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bills, tick]
  );

  const startEdit = (id: BillSeriesId) => {
    const info = snapshot[id];
    setEditingId(id);
    setPrefixDraft(info.prefix);
    setSeqDraft(String(info.nextSeq));
  };

  const commitEdit = (id: BillSeriesId) => {
    const parsedSeq = Math.max(1, parseInt(seqDraft, 10) || 1);
    updateSeriesConfig(id, { prefix: prefixDraft, nextSeq: parsedSeq });
    setEditingId(null);
    setTick((t) => t + 1);
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-2xs space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-[#C87D4B]" />
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-800">
            {title}
          </span>
        </div>
        <span className="text-[10px] font-semibold text-slate-500">
          Updates live after every bill save or manual override
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {SERIES_ORDER.map((id) => {
          const info = snapshot[id];
          const st = SERIES_STYLES[id];
          const isEditing = editingId === id;
          const isSelected = activeSeries === id;

          return (
            <div
              key={id}
              onClick={() => !isEditing && onSelectSeries?.(id)}
              className={`rounded-xl border px-3 py-2.5 transition-all ${st.border} ${
                isSelected ? st.activeRing : ''
              } ${onSelectSeries && !isEditing ? 'cursor-pointer hover:shadow-xs' : ''}`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
                  <span className="text-[11px] font-extrabold text-slate-900 truncate">
                    {id === 'series_1'
                      ? 'Series 1 (GST)'
                      : id === 'series_2'
                      ? 'Series 2 (Estimate / Non-GST)'
                      : 'Series 3 (Default Sales)'}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className={`text-[9px] font-black px-1.5 py-0.5 rounded border ${st.badge}`}>
                    {info.billCount} bills
                  </span>
                  {editable && !isEditing && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        startEdit(id);
                      }}
                      className="p-1 text-slate-500 hover:text-slate-900 hover:bg-white rounded-md cursor-pointer"
                      title={`Edit ${info.shortLabel} prefix / next sequence`}
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {isEditing ? (
                <div className="flex items-end gap-1.5 pt-1" onClick={(e) => e.stopPropagation()}>
                  <div className="flex-1 min-w-0">
                    <label className="block text-[9px] font-bold text-slate-500 uppercase">Prefix</label>
                    <input
                      type="text"
                      value={prefixDraft}
                      onChange={(e) => setPrefixDraft(e.target.value)}
                      className="w-full px-2 py-1 text-[11px] font-mono font-bold bg-white border border-slate-300 rounded-lg text-slate-900"
                    />
                  </div>
                  <div className="w-20">
                    <label className="block text-[9px] font-bold text-slate-500 uppercase">Next #</label>
                    <input
                      type="number"
                      min={1}
                      value={seqDraft}
                      onChange={(e) => setSeqDraft(e.target.value)}
                      className="w-full px-2 py-1 text-[11px] font-mono font-bold bg-white border border-slate-300 rounded-lg text-slate-900"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => commitEdit(id)}
                    className="p-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer"
                    title="Save series counter"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                  <div className="bg-white/80 rounded-lg px-2 py-1 border border-slate-200/60">
                    <span className="block text-[9px] font-bold text-slate-400 uppercase">Prefix</span>
                    <span className="font-mono font-extrabold text-slate-800 truncate block">
                      {info.prefix}
                    </span>
                  </div>
                  <div className="bg-white/80 rounded-lg px-2 py-1 border border-slate-200/60">
                    <span className="block text-[9px] font-bold text-slate-400 uppercase">Last Used</span>
                    <span className="font-mono font-extrabold text-slate-700 truncate block" title={info.lastUsed}>
                      {info.lastUsed}
                    </span>
                  </div>
                  <div className="bg-white rounded-lg px-2 py-1 border border-slate-300/70">
                    <span className="block text-[9px] font-bold text-slate-400 uppercase flex items-center gap-0.5">
                      <Hash className="w-2.5 h-2.5" />Next Auto
                    </span>
                    <span className="font-mono font-black text-slate-950 truncate block" title={info.nextAuto}>
                      {info.nextAuto}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
