import React from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

export interface BillDetailLineItemsProps {
  bill: any;
  filteredItems: any;
  itemSearchQuery: any;
  setItemSearchQuery: any;
}

export const BillDetailLineItems: React.FC<BillDetailLineItemsProps> = ({ bill, filteredItems, itemSearchQuery, setItemSearchQuery }) => {
  return (
    <>
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Items & Dual Unit Conversion (Kg ↔ Pcs)
              </h3>
              {itemSearchQuery.trim() && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs px-2.5 py-0.5 rounded-full font-extrabold bg-indigo-100 text-indigo-900 border border-indigo-200 shadow-2xs">
                    Found {filteredItems.length} of {bill.items.length} item(s)
                  </span>
                  <button
                    type="button"
                    onClick={() => setItemSearchQuery('')}
                    className="text-[11px] font-bold text-slate-500 hover:text-indigo-600 underline cursor-pointer"
                  >
                    Clear Filter
                  </button>
                </div>
              )}
            </div>

            {filteredItems.length === 0 ? (
              <div className="bg-white p-6 rounded-2xl border border-dashed border-slate-300 text-center space-y-2">
                <Search className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs text-slate-600 font-medium">
                  No items match "<strong>{itemSearchQuery}</strong>" in description or size specifications.
                </p>
                <button
                  type="button"
                  onClick={() => setItemSearchQuery('')}
                  className="px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  Clear Search Filter
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredItems.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className={`p-3.5 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs transition-all ${
                      itemSearchQuery.trim()
                        ? 'bg-amber-50/70 border-amber-300 ring-2 ring-amber-200/80 shadow-xs'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <span>{item.description}</span>
                        {itemSearchQuery.trim() && (
                          <span className="text-[10px] uppercase font-black px-1.5 py-0.5 bg-amber-200 text-amber-900 rounded-md">
                            Match
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-slate-600 font-medium">
                        <span>Bought from Mfg: <strong>{item.buyQty} {item.buyUnit}</strong></span>
                        <ArrowRight className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Sold to Client: <strong>{item.sellQty} {item.sellUnit}</strong></span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Conversion factor: 1 {item.buyUnit} = {item.conversionFactor} {item.sellUnit}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-right border-t md:border-t-0 md:border-l border-slate-100 pt-2 md:pt-0 md:pl-4">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Mfg Cost</span>
                        <p className="font-bold text-slate-800">
                          {formatCurrency(item.buyAmount)} ({formatCurrency(item.buyRate)}/{item.buyUnit})
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Customer Sale</span>
                        <p className="font-bold text-indigo-700">
                          {formatCurrency(item.sellAmount)} ({formatCurrency(item.sellRate)}/{item.sellUnit})
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
    </>
  );
};
