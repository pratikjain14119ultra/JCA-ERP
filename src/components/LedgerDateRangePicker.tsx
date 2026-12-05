import React from 'react';
import { Calendar, Filter, X, ChevronDown, Clock } from 'lucide-react';

interface LedgerDateRangePickerProps {
  startDate: string;
  endDate: string;
  onDateChange: (startDate: string, endDate: string) => void;
  accentColor?: 'indigo' | 'purple';
}

export const LedgerDateRangePicker: React.FC<LedgerDateRangePickerProps> = ({
  startDate,
  endDate,
  onDateChange,
  accentColor = 'indigo',
}) => {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth(); // 0-indexed

  // Generate Month Options for Current & Past Year
  const monthOptions = React.useMemo(() => {
    const options: { label: string; start: string; end: string }[] = [];
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    // Current Year Months
    for (let m = 0; m < 12; m++) {
      const year = currentYear;
      const firstDay = new Date(year, m, 1);
      const lastDay = new Date(year, m + 1, 0);
      const startStr = `${year}-${String(m + 1).padStart(2, '0')}-01`;
      const endStr = `${year}-${String(m + 1).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')}`;
      options.push({
        label: `${months[m]} ${year}`,
        start: startStr,
        end: endStr,
      });
    }

    // Previous Year Months
    for (let m = 0; m < 12; m++) {
      const year = currentYear - 1;
      const firstDay = new Date(year, m, 1);
      const lastDay = new Date(year, m + 1, 0);
      const startStr = `${year}-${String(m + 1).padStart(2, '0')}-01`;
      const endStr = `${year}-${String(m + 1).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')}`;
      options.push({
        label: `${months[m]} ${year}`,
        start: startStr,
        end: endStr,
      });
    }

    // Sort descending (most recent first)
    return options.sort((a, b) => b.start.localeCompare(a.start));
  }, [currentYear]);

  // Generate Quarter Options
  const quarterOptions = React.useMemo(() => {
    // Current FY year
    const fyStartYear = currentMonth >= 3 ? currentYear : currentYear - 1;
    const prevFyStartYear = fyStartYear - 1;

    return [
      {
        label: `Q1 FY ${fyStartYear}-${(fyStartYear + 1) % 100} (Apr - Jun)`,
        start: `${fyStartYear}-04-01`,
        end: `${fyStartYear}-06-30`,
      },
      {
        label: `Q2 FY ${fyStartYear}-${(fyStartYear + 1) % 100} (Jul - Sep)`,
        start: `${fyStartYear}-07-01`,
        end: `${fyStartYear}-09-30`,
      },
      {
        label: `Q3 FY ${fyStartYear}-${(fyStartYear + 1) % 100} (Oct - Dec)`,
        start: `${fyStartYear}-10-01`,
        end: `${fyStartYear}-12-31`,
      },
      {
        label: `Q4 FY ${fyStartYear}-${(fyStartYear + 1) % 100} (Jan - Mar)`,
        start: `${fyStartYear + 1}-01-01`,
        end: `${fyStartYear + 1}-03-31`,
      },
      {
        label: `Q1 FY ${prevFyStartYear}-${(prevFyStartYear + 1) % 100} (Apr - Jun)`,
        start: `${prevFyStartYear}-04-01`,
        end: `${prevFyStartYear}-06-30`,
      },
      {
        label: `Q2 FY ${prevFyStartYear}-${(prevFyStartYear + 1) % 100} (Jul - Sep)`,
        start: `${prevFyStartYear}-07-01`,
        end: `${prevFyStartYear}-09-30`,
      },
      {
        label: `Q3 FY ${prevFyStartYear}-${(prevFyStartYear + 1) % 100} (Oct - Dec)`,
        start: `${prevFyStartYear}-10-01`,
        end: `${prevFyStartYear}-12-31`,
      },
      {
        label: `Q4 FY ${prevFyStartYear}-${(prevFyStartYear + 1) % 100} (Jan - Mar)`,
        start: `${prevFyStartYear + 1}-01-01`,
        end: `${prevFyStartYear + 1}-03-31`,
      },
    ];
  }, [currentYear, currentMonth]);

  // Determine current active selection badge label
  const activeLabel = React.useMemo(() => {
    if (!startDate && !endDate) return 'All Recorded Dates';

    const matchedMonth = monthOptions.find((m) => m.start === startDate && m.end === endDate);
    if (matchedMonth) return `Month: ${matchedMonth.label}`;

    const matchedQuarter = quarterOptions.find((q) => q.start === startDate && q.end === endDate);
    if (matchedQuarter) return `Quarter: ${matchedQuarter.label}`;

    // Standard preset check
    const now = new Date();
    const fyStartYear = currentMonth >= 3 ? currentYear : currentYear - 1;
    if (startDate === `${fyStartYear}-04-01` && endDate === `${fyStartYear + 1}-03-31`) {
      return `Financial Year ${fyStartYear}-${(fyStartYear + 1) % 100}`;
    }

    return `Custom Range: ${startDate || 'Start'} to ${endDate || 'End'}`;
  }, [startDate, endDate, monthOptions, quarterOptions, currentMonth, currentYear]);

  // Quick Preset Handlers
  const handleSetPreset = (type: 'this_month' | 'last_month' | 'q1' | 'q2' | 'q3' | 'q4' | 'this_fy' | 'all') => {
    const now = new Date();
    const fyStartYear = currentMonth >= 3 ? currentYear : currentYear - 1;

    if (type === 'this_month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      const yyyy = firstDay.getFullYear();
      const mm = String(firstDay.getMonth() + 1).padStart(2, '0');
      onDateChange(`${yyyy}-${mm}-01`, `${yyyy}-${mm}-${String(lastDay.getDate()).padStart(2, '0')}`);
    } else if (type === 'last_month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth(), 0);
      const yyyy = firstDay.getFullYear();
      const mm = String(firstDay.getMonth() + 1).padStart(2, '0');
      onDateChange(`${yyyy}-${mm}-01`, `${yyyy}-${mm}-${String(lastDay.getDate()).padStart(2, '0')}`);
    } else if (type === 'q1') {
      onDateChange(`${fyStartYear}-04-01`, `${fyStartYear}-06-30`);
    } else if (type === 'q2') {
      onDateChange(`${fyStartYear}-07-01`, `${fyStartYear}-09-30`);
    } else if (type === 'q3') {
      onDateChange(`${fyStartYear}-10-01`, `${fyStartYear}-12-31`);
    } else if (type === 'q4') {
      onDateChange(`${fyStartYear + 1}-01-01`, `${fyStartYear + 1}-03-31`);
    } else if (type === 'this_fy') {
      onDateChange(`${fyStartYear}-04-01`, `${fyStartYear + 1}-03-31`);
    } else if (type === 'all') {
      onDateChange('', '');
    }
  };

  const isIndigo = accentColor === 'indigo';
  const badgeBg = isIndigo ? 'bg-indigo-50 text-indigo-800 border-indigo-200' : 'bg-purple-50 text-purple-800 border-purple-200';
  const hoverBtn = isIndigo ? 'hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700' : 'hover:bg-purple-50 hover:border-purple-300 hover:text-purple-700';

  return (
    <div className="bg-slate-50/90 border border-slate-200/90 p-3 rounded-2xl space-y-2.5">
      {/* Top Row: Date Inputs, Month Dropdown, Quarter Dropdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
        {/* From Date */}
        <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200">
          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
          <span className="text-[11px] font-bold text-slate-500 shrink-0">From:</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => onDateChange(e.target.value, endDate)}
            className="w-full bg-transparent focus:outline-none font-semibold text-slate-800"
          />
        </div>

        {/* To Date */}
        <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200">
          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
          <span className="text-[11px] font-bold text-slate-500 shrink-0">To:</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => onDateChange(startDate, e.target.value)}
            className="w-full bg-transparent focus:outline-none font-semibold text-slate-800"
          />
        </div>

        {/* Specific Month Picker Dropdown */}
        <div className="relative">
          <select
            value={
              monthOptions.find((m) => m.start === startDate && m.end === endDate)?.start || ''
            }
            onChange={(e) => {
              const selected = monthOptions.find((m) => m.start === e.target.value);
              if (selected) {
                onDateChange(selected.start, selected.end);
              }
            }}
            className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold text-slate-700 cursor-pointer appearance-none pr-7"
          >
            <option value="">🗓️ Select Specific Month...</option>
            {monthOptions.map((m) => (
              <option key={m.start} value={m.start}>
                {m.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>

        {/* Specific Quarter Picker Dropdown */}
        <div className="relative">
          <select
            value={
              quarterOptions.find((q) => q.start === startDate && q.end === endDate)?.start || ''
            }
            onChange={(e) => {
              const selected = quarterOptions.find((q) => q.start === e.target.value);
              if (selected) {
                onDateChange(selected.start, selected.end);
              }
            }}
            className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold text-slate-700 cursor-pointer appearance-none pr-7"
          >
            <option value="">📊 Select Specific Quarter...</option>
            {quarterOptions.map((q) => (
              <option key={q.start} value={q.start}>
                {q.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>
      </div>

      {/* Quick Presets Bar & Active Period Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 text-[11px]">
        <div className="flex items-center gap-1 flex-wrap">
          <span className="font-extrabold text-slate-400 uppercase tracking-wider text-[10px] mr-1 flex items-center gap-1">
            <Clock className="w-3 h-3 text-slate-400" />
            Quick Statement Presets:
          </span>
          <button
            type="button"
            onClick={() => handleSetPreset('this_month')}
            className={`px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold transition-all cursor-pointer ${hoverBtn}`}
          >
            This Month
          </button>
          <button
            type="button"
            onClick={() => handleSetPreset('last_month')}
            className={`px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold transition-all cursor-pointer ${hoverBtn}`}
          >
            Last Month
          </button>
          <button
            type="button"
            onClick={() => handleSetPreset('q1')}
            className={`px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold transition-all cursor-pointer ${hoverBtn}`}
            title="Q1: Apr 01 to Jun 30"
          >
            Q1 (Apr-Jun)
          </button>
          <button
            type="button"
            onClick={() => handleSetPreset('q2')}
            className={`px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold transition-all cursor-pointer ${hoverBtn}`}
            title="Q2: Jul 01 to Sep 30"
          >
            Q2 (Jul-Sep)
          </button>
          <button
            type="button"
            onClick={() => handleSetPreset('q3')}
            className={`px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold transition-all cursor-pointer ${hoverBtn}`}
            title="Q3: Oct 01 to Dec 31"
          >
            Q3 (Oct-Dec)
          </button>
          <button
            type="button"
            onClick={() => handleSetPreset('q4')}
            className={`px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold transition-all cursor-pointer ${hoverBtn}`}
            title="Q4: Jan 01 to Mar 31"
          >
            Q4 (Jan-Mar)
          </button>
          <button
            type="button"
            onClick={() => handleSetPreset('this_fy')}
            className={`px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold transition-all cursor-pointer ${hoverBtn}`}
          >
            This FY
          </button>
          <button
            type="button"
            onClick={() => handleSetPreset('all')}
            className="px-2 py-0.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold transition-all cursor-pointer"
          >
            All Dates
          </button>
        </div>

        {/* Active Statement Period Indicator */}
        <div className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border flex items-center gap-1 shrink-0 ${badgeBg}`}>
          <Filter className="w-3 h-3" />
          <span>Statement: {activeLabel}</span>
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => onDateChange('', '')}
              className="ml-1 p-0.5 hover:bg-stone-900/10 rounded-full cursor-pointer"
              title="Clear Date Filter"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
