import React from 'react';
import { Filter, Search } from 'lucide-react';

export interface FollowUpFiltersProps {
  activeSubTab: any;
  agingFilter: any;
  availableLocations: any;
  locationFilter: any;
  overdue30Bills: any;
  overdue7Bills: any;
  searchQuery: any;
  setAgingFilter: any;
  setLocationFilter: any;
  setSearchQuery: any;
}

export const FollowUpFilters: React.FC<FollowUpFiltersProps> = ({ activeSubTab, agingFilter, availableLocations, locationFilter, overdue30Bills, overdue7Bills, searchQuery, setAgingFilter, setLocationFilter, setSearchQuery }) => {
  return (
    <>
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search party or bill no..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          {/* Location Filter */}
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-slate-700">City / Location:</span>
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="px-3 py-2 bg-indigo-50 border border-indigo-200 text-indigo-900 rounded-xl font-bold cursor-pointer"
            >
              <option value="all">📍 All Locations</option>
              {availableLocations.map((loc) => (
                <option key={loc} value={loc}>
                  📍 {loc}
                </option>
              ))}
            </select>
          </div>

          {activeSubTab === 'customer_payments' && (
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-500" />
              <span className="font-bold text-slate-700">Aging:</span>
              <select
                value={agingFilter}
                onChange={(e) => setAgingFilter(e.target.value as any)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 cursor-pointer"
              >
                <option value="all">All Overdue Bills</option>
                <option value="due_today">Due Today</option>
                <option value="overdue_7">🔴 &gt;7 Days Overdue ({overdue7Bills.length})</option>
                <option value="overdue_15">1-15 Days Overdue</option>
                <option value="overdue_30">🚨 &gt;30 Days Overdue ({overdue30Bills.length})</option>
              </select>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
