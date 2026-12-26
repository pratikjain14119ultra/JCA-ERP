import React from 'react';
import { AlertCircle, BookOpen, Building2, Package, Plus, Sparkles, Trash2 } from 'lucide-react';
import { VoiceMicButton } from '../VoiceMicButton';
import { formatCurrency } from '../../utils/formatters';
import { type UnitType } from '../../types';

export interface BillItemsTableProps {
  ItemPriceHistoryTooltip: any;
  addItem: any;
  catalogProducts: any;
  existingBills: any;
  handleApplyCatalogToItem: any;
  itemValidationErrors: any;
  items: any;
  removeItem: any;
  setCatalogModalTargetIdx: any;
  setIsCatalogModalOpen: any;
  updateItem: any;
}

export const BillItemsTable: React.FC<BillItemsTableProps> = ({ ItemPriceHistoryTooltip, addItem, catalogProducts, existingBills, handleApplyCatalogToItem, itemValidationErrors, items, removeItem, setCatalogModalTargetIdx, setIsCatalogModalOpen, updateItem }) => {
  return (
    <>
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-50 text-amber-700 rounded-xl border border-amber-100/80">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 tracking-tight">Billing Items</h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Line items, dual-unit conversion (Kg ↔ Pcs), opening stock vs mfg order, and rate histories
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-extrabold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-full">
                  {items.length} {items.length === 1 ? 'Item' : 'Items'}
                </span>
                {catalogProducts.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setCatalogModalTargetIdx(null);
                        setIsCatalogModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300/80 px-3 py-1 rounded-lg transition-colors cursor-pointer shadow-2xs"
                      title="Open full product catalog specs picker modal"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-amber-700" />
                      <span>Browse Catalog ({catalogProducts.length})</span>
                    </button>

                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          handleApplyCatalogToItem(e.target.value, null);
                          e.target.value = '';
                        }
                      }}
                      className="px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs font-bold focus:outline-none cursor-pointer max-w-[200px] truncate"
                    >
                      <option value="">+ Add Catalog Product...</option>
                      {catalogProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.productName} ({p.bagSize || 'Std'}) — ₹{p.baseSellRate}/{p.defaultSellUnit}
                        </option>
                      ))}
                    </select>
                  </>
                )}
                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer bg-indigo-50/70 hover:bg-indigo-100/80 px-2.5 py-1 rounded-lg border border-indigo-200 shadow-2xs transition-colors"
                >
                  <Plus className="w-4 h-4" /> Blank Item
                </button>
              </div>
            </div>

            {/* Line Items Validation Error Alert Banner */}
            {itemValidationErrors.length > 0 && (
              <div className="bg-rose-50 border border-rose-200 text-rose-900 p-3 rounded-xl text-xs space-y-1.5 animate-fade-in shadow-2xs">
                <div className="flex items-center gap-1.5 font-black text-rose-950">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Item Validation Alert ({itemValidationErrors.length} issues need attention):</span>
                </div>
                <ul className="list-disc list-inside text-rose-800 text-[11px] font-semibold space-y-0.5 pl-1">
                  {itemValidationErrors.map((err, errIdx) => (
                    <li key={errIdx}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-3">
              {items.map((item, idx) => {
                const itemDescLower = (item.description || '').toLowerCase().trim();
                const matchedCatalog = catalogProducts.find((p) => {
                  const pName = p.productName.toLowerCase().trim();
                  return pName && (itemDescLower.includes(pName) || pName.includes(itemDescLower));
                }) || (item.bagSize ? catalogProducts.find((p) => p.bagSize && p.bagSize.toLowerCase().trim() === item.bagSize?.toLowerCase().trim()) : null);

                return (
                  <div key={item.id} className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 flex items-center gap-1.5">
                        <input
                          type="text"
                          placeholder="Item Description & Size (e.g. Poly Bag 12x18 200g)"
                          value={item.description}
                          onChange={(e) => updateItem(idx, { description: e.target.value })}
                          className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900"
                        />
                        <VoiceMicButton
                          onTranscript={(spokenText) =>
                            updateItem(idx, {
                              description: item.description ? `${item.description} ${spokenText}` : spokenText,
                            })
                          }
                          title="Dictate item description & size using voice"
                          size="sm"
                        />
                        {catalogProducts.length > 0 && (
                          <div className="flex items-center gap-1">
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  handleApplyCatalogToItem(e.target.value, idx);
                                  e.target.value = '';
                                }
                              }}
                              className="px-2 py-1 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-[11px] font-bold cursor-pointer max-w-[140px] truncate"
                              title="Auto-fill this line item with selected Catalog Product specs & rates"
                            >
                              <option value="">📖 Pick Catalog...</option>
                              {catalogProducts.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.productName} ({p.bagSize || 'Size'})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                setCatalogModalTargetIdx(idx);
                                setIsCatalogModalOpen(true);
                              }}
                              className="p-1.5 text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg border border-amber-300 cursor-pointer shrink-0"
                              title="Browse Catalog Products Modal for Line Item"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/80">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-slate-500">Source:</span>
                        <button
                          type="button"
                          onClick={() => updateItem(idx, { isFromOldStock: !item.isFromOldStock })}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                            item.isFromOldStock
                              ? 'bg-amber-100 text-amber-900 border-amber-300 shadow-xs'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                          title="Toggle between New Mfg Production Order and Old Opening Stock Fulfillment"
                        >
                          {item.isFromOldStock ? (
                            <>
                              <Package className="w-3.5 h-3.5 text-amber-700" />
                              <span>📦 Old / Opening Stock</span>
                            </>
                          ) : (
                            <>
                              <Building2 className="w-3.5 h-3.5 text-slate-500" />
                              <span>🏭 New Mfg Order</span>
                            </>
                          )}
                        </button>
                      </div>

                      {item.isFromOldStock ? (
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          ⚡ Auto-deducts from Warehouse Opening Inventory
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-500">
                          Creates new Mfg Production Job
                        </span>
                      )}
                    </div>

                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {matchedCatalog && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 bg-amber-50/80 rounded-lg border border-amber-200/80 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5 font-medium text-amber-950">
                        <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>
                          Catalog Match: <strong className="font-bold">{matchedCatalog.productName}</strong>
                          {matchedCatalog.category ? ` (${matchedCatalog.category})` : ''}
                        </span>
                        <span className="text-amber-300">|</span>
                        <span className="text-slate-700">
                          Mfg Rate: <strong className="font-bold">₹{matchedCatalog.baseBuyRate}/{matchedCatalog.defaultBuyUnit}</strong>
                        </span>
                        <span className="text-amber-300">|</span>
                        <span className="text-indigo-700">
                          Client Rate: <strong className="font-bold">₹{matchedCatalog.baseSellRate}/{matchedCatalog.defaultSellUnit}</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleApplyCatalogToItem(matchedCatalog.id, idx)}
                        className="text-[10px] font-bold text-amber-900 hover:text-amber-950 bg-amber-200/80 hover:bg-amber-300/80 px-2 py-0.5 rounded border border-amber-400/60 transition-colors cursor-pointer"
                        title="Reset rates, units, and conversion factor to Catalog defaults"
                      >
                        Apply Catalog Specs
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {/* Buy Quantity & Unit */}
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase">Buy Qty (Mfg)</label>
                        <VoiceMicButton
                          onTranscript={(spokenText) => {
                            const nums = spokenText.match(/\d+(\.\d+)?/g);
                            if (nums && nums[0]) {
                              updateItem(idx, { buyQty: parseFloat(nums[0]) });
                            }
                          }}
                          title="Dictate Buy Quantity number"
                          size="sm"
                        />
                      </div>
                      <div className="flex gap-1 mt-0.5">
                        <input
                          type="number"
                          value={item.buyQty}
                          onChange={(e) => updateItem(idx, { buyQty: parseFloat(e.target.value) || 0 })}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-800"
                        />
                        <select
                          value={item.buyUnit}
                          onChange={(e) => updateItem(idx, { buyUnit: e.target.value as UnitType })}
                          className="px-1.5 py-1 bg-slate-100 border border-slate-200 rounded-lg font-bold text-slate-800"
                        >
                          <option value="kg">kg</option>
                          <option value="pcs">pcs</option>
                        </select>
                      </div>
                    </div>

                    {/* Sell Quantity & Unit */}
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase">Sell Qty (Client)</label>
                        <VoiceMicButton
                          onTranscript={(spokenText) => {
                            const nums = spokenText.match(/\d+(\.\d+)?/g);
                            if (nums && nums[0]) {
                              updateItem(idx, { sellQty: parseFloat(nums[0]) });
                            }
                          }}
                          title="Dictate Sell Quantity number"
                          size="sm"
                        />
                      </div>
                      <div className="flex gap-1 mt-0.5">
                        <input
                          type="number"
                          value={item.sellQty}
                          onChange={(e) => updateItem(idx, { sellQty: parseFloat(e.target.value) || 0 })}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold text-indigo-700"
                        />
                        <select
                          value={item.sellUnit}
                          onChange={(e) => updateItem(idx, { sellUnit: e.target.value as UnitType })}
                          className="px-1.5 py-1 bg-slate-100 border border-slate-200 rounded-lg font-bold text-indigo-700"
                        >
                          <option value="pcs">pcs</option>
                          <option value="kg">kg</option>
                        </select>
                      </div>
                    </div>

                    {/* Buy Rate */}
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase">Mfg Rate (₹/{item.buyUnit})</label>
                        <VoiceMicButton
                          onTranscript={(spokenText) => {
                            const nums = spokenText.match(/\d+(\.\d+)?/g);
                            if (nums && nums[0]) {
                              updateItem(idx, { buyRate: parseFloat(nums[0]) });
                            }
                          }}
                          title="Dictate Mfg Buy Rate"
                          size="sm"
                        />
                      </div>
                      <input
                        type="number"
                        value={item.buyRate}
                        onChange={(e) => updateItem(idx, { buyRate: parseFloat(e.target.value) || 0 })}
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold mt-0.5 text-slate-800"
                      />
                    </div>

                    {/* Sell Rate */}
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase truncate">
                            Client Rate (₹/{item.sellUnit})
                          </label>
                          <ItemPriceHistoryTooltip
                            item={item}
                            catalogProducts={catalogProducts}
                            existingBills={existingBills}
                            onSelectRate={(rate) => updateItem(idx, { sellRate: rate })}
                          />
                        </div>
                        <VoiceMicButton
                          onTranscript={(spokenText) => {
                            const nums = spokenText.match(/\d+(\.\d+)?/g);
                            if (nums && nums[0]) {
                              updateItem(idx, { sellRate: parseFloat(nums[0]) });
                            }
                          }}
                          title="Dictate Client Sell Rate"
                          size="sm"
                        />
                      </div>
                      <input
                        type="number"
                        value={item.sellRate}
                        onChange={(e) => updateItem(idx, { sellRate: parseFloat(e.target.value) || 0 })}
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold text-indigo-700"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                    <span>Conversion: 1 {item.buyUnit} = {item.conversionFactor.toFixed(2)} {item.sellUnit}</span>
                    <div className="flex gap-4 font-bold">
                      <span>Cost: {formatCurrency(item.buyAmount)}</span>
                      <span className="text-indigo-700">Sale: {formatCurrency(item.sellAmount)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
            </div>
          </div>
    </>
  );
};
