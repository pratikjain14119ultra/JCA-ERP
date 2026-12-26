import React from 'react';
import {
  Plus,
  Trash2,
  Link2,
  Unlink,
  ShieldCheck,
  Building2,
  UserCheck,
  Check,
} from 'lucide-react';
import type { Bill, LineItem, Party, UnitType } from '../../types';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { GST_RATE_OPTIONS, round2, type TaxSupplyType } from '../../utils/billingMath';
import {
  SERIES_META,
  PURCHASE_SERIES_META,
  type BillSeriesId,
  type SeriesTrackerInfo,
} from '../../utils/seriesNumbering';

export type BillEntryViewMode = 'split' | 'sale_only' | 'purchase_only' | 'classic';

interface SplitBillEntryWorkspaceProps {
  viewMode: 'split' | 'sale_only' | 'purchase_only';
  // Left Pane (Sale)
  billSeries: BillSeriesId;
  seriesSnapshot: Record<BillSeriesId, SeriesTrackerInfo>;
  onSelectSeries: (s: BillSeriesId) => void;
  billNumber: string;
  onChangeBillNumber: (val: string) => void;
  dateDisplay: string;
  onChangeDateDisplay: (val: string) => void;
  onBlurDateDisplay: () => void;
  customers: Party[];
  custMode: 'saved' | 'new';
  setCustMode: (m: 'saved' | 'new') => void;
  selectedCustId: string;
  setSelectedCustId: (id: string) => void;
  customCustName: string;
  setCustomCustName: (v: string) => void;
  salePaymentMode: 'credit' | 'cash';
  setSalePaymentMode: (m: 'credit' | 'cash') => void;
  gstEnabled: boolean;
  gstRatePercent: number;
  taxSupplyType: TaxSupplyType;
  onToggleGst: (enabled: boolean) => void;
  onChangeGstRate: (rate: number) => void;
  onChangeTaxSupplyType: (t: TaxSupplyType) => void;
  subtotalSale: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  gstAmountSale: number;
  roundOff: number;
  setRoundOff: (val: number) => void;
  totalSaleAmount: number;

  // Right Pane (Purchase)
  linkPurchaseMode: 'now' | 'later';
  setLinkPurchaseMode: (m: 'now' | 'later') => void;
  purchaseSeries: BillSeriesId;
  purchaseSeriesSnapshot: Record<BillSeriesId, SeriesTrackerInfo>;
  onSelectPurchaseSeries: (s: BillSeriesId) => void;
  vendorInvoiceNumber: string;
  setVendorInvoiceNumber: (v: string) => void;
  manufacturers: Party[];
  mfgMode: 'saved' | 'new';
  setMfgMode: (m: 'saved' | 'new') => void;
  selectedMfgId: string;
  setSelectedMfgId: (id: string) => void;
  customMfgName: string;
  setCustomMfgName: (v: string) => void;
  purchaseGstEnabled: boolean;
  purchaseGstRatePercent: number;
  purchaseTaxSupplyType: TaxSupplyType;
  onTogglePurchaseGst: (enabled: boolean) => void;
  onChangePurchaseGstRate: (rate: number) => void;
  onChangePurchaseTaxSupplyType: (t: TaxSupplyType) => void;
  itcEligible: boolean;
  subtotalCost: number;
  purchaseCgstAmount: number;
  purchaseSgstAmount: number;
  purchaseIgstAmount: number;
  gstAmountCost: number;
  totalCostAmount: number;

  // Shared line items grid
  items: LineItem[];
  updateItem: (idx: number, field: keyof LineItem, value: any) => void;
  addItem: () => void;
  removeItem: (idx: number) => void;

  // Optional quick-link existing purchases when "Link Later" / linking existing
  existingPurchaseBills: Bill[];
  quickLinkPurchaseIds: string[];
  onToggleQuickLinkPurchaseId: (purchaseId: string) => void;
}

const UNIT_OPTIONS: UnitType[] = ['kg', 'pcs'];

export const SplitBillEntryWorkspace: React.FC<SplitBillEntryWorkspaceProps> = ({
  viewMode,
  billSeries,
  seriesSnapshot,
  onSelectSeries,
  billNumber,
  onChangeBillNumber,
  dateDisplay,
  onChangeDateDisplay,
  onBlurDateDisplay,
  customers,
  custMode,
  setCustMode,
  selectedCustId,
  setSelectedCustId,
  customCustName,
  setCustomCustName,
  salePaymentMode,
  setSalePaymentMode,
  gstEnabled,
  gstRatePercent,
  taxSupplyType,
  onToggleGst,
  onChangeGstRate,
  onChangeTaxSupplyType,
  subtotalSale,
  cgstAmount,
  sgstAmount,
  igstAmount,
  gstAmountSale,
  roundOff,
  setRoundOff,
  totalSaleAmount,

  linkPurchaseMode,
  setLinkPurchaseMode,
  purchaseSeries,
  purchaseSeriesSnapshot,
  onSelectPurchaseSeries,
  vendorInvoiceNumber,
  setVendorInvoiceNumber,
  manufacturers,
  mfgMode,
  setMfgMode,
  selectedMfgId,
  setSelectedMfgId,
  customMfgName,
  setCustomMfgName,
  purchaseGstEnabled,
  purchaseGstRatePercent,
  purchaseTaxSupplyType,
  onTogglePurchaseGst,
  onChangePurchaseGstRate,
  onChangePurchaseTaxSupplyType,
  itcEligible,
  subtotalCost,
  purchaseCgstAmount,
  purchaseSgstAmount,
  purchaseIgstAmount,
  gstAmountCost,
  totalCostAmount,

  items,
  updateItem,
  addItem,
  removeItem,

  existingPurchaseBills,
  quickLinkPurchaseIds,
  onToggleQuickLinkPurchaseId,
}) => {
  const showSalePane = viewMode === 'split' || viewMode === 'sale_only';
  const showPurchasePane = viewMode === 'split' || viewMode === 'purchase_only';
  const isSeries2 = billSeries === 'series_2';
  const isPurchaseSeries2 = purchaseSeries === 'series_2';
  const halfSaleRate = round2(gstRatePercent / 2);
  const halfPurRate = round2(purchaseGstRatePercent / 2);

  return (
    <div
      className={`grid gap-2.5 ${
        viewMode === 'split' ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
      }`}
    >
      {/* ==================== LEFT PANE: SALE (CUSTOMER) ==================== */}
      {showSalePane && (
        <section className="bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden shadow-2xs">
          {/* Pane Header */}
          <div className="px-3 py-1.5 bg-[#243333] text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span className="text-[11px] font-black tracking-wide uppercase">
                Sale (Customer)
              </span>
            </div>
            <div className="flex items-center gap-1 bg-black/25 p-0.5 rounded-lg">
              {(['credit', 'cash'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSalePaymentMode(m)}
                  className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-md cursor-pointer transition-colors ${
                    salePaymentMode === m
                      ? 'bg-[#C87D4B] text-white'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="p-2.5 space-y-2 flex-1 flex flex-col">
            {/* Series Selector */}
            <div className="grid grid-cols-3 gap-1.5">
              {(['series_1', 'series_2', 'series_3'] as BillSeriesId[]).map((sId) => {
                const active = billSeries === sId;
                const label =
                  sId === 'series_1'
                    ? 'S1 · Tax Invoice [GST]'
                    : sId === 'series_2'
                    ? 'S2 · Estimate [No GST]'
                    : 'S3 · Default';
                return (
                  <button
                    key={sId}
                    type="button"
                    onClick={() => onSelectSeries(sId)}
                    className={`px-2 py-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                      active
                        ? sId === 'series_1'
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : sId === 'series_2'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-[10px] font-black leading-tight truncate">{label}</div>
                    <div className={`text-[9px] font-mono mt-0.5 truncate whitespace-nowrap ${active ? 'text-white/85' : 'text-slate-400'}`}>
                      Next: {seriesSnapshot[sId].nextAuto}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Doc #, Date, Customer Row */}
            <div className="grid grid-cols-12 gap-2 text-xs">
              <div className="col-span-4">
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                  {SERIES_META[billSeries].docLabel}
                </label>
                <input
                  type="text"
                  value={billNumber}
                  onChange={(e) => onChangeBillNumber(e.target.value)}
                  className="w-full px-2 py-1.5 bg-slate-50 focus:bg-white border border-slate-300 rounded-lg font-mono font-bold text-slate-900 text-xs whitespace-nowrap"
                />
              </div>
              <div className="col-span-3">
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                  Date (DD-MM-YYYY)
                </label>
                <input
                  type="text"
                  value={dateDisplay}
                  onChange={(e) => onChangeDateDisplay(e.target.value)}
                  onBlur={onBlurDateDisplay}
                  placeholder="DD-MM-YYYY"
                  className="w-full px-2 py-1.5 bg-slate-50 focus:bg-white border border-slate-300 rounded-lg font-mono font-bold text-slate-900 text-xs"
                />
              </div>
              <div className="col-span-5">
                <div className="flex items-center justify-between mb-0.5">
                  <label className="text-[10px] font-bold text-slate-500">Customer</label>
                  <button
                    type="button"
                    onClick={() => setCustMode(custMode === 'saved' ? 'new' : 'saved')}
                    className="text-[9px] font-bold text-indigo-700 hover:underline cursor-pointer"
                  >
                    {custMode === 'saved' ? '+ New' : 'Saved'}
                  </button>
                </div>
                {custMode === 'saved' ? (
                  <select
                    value={selectedCustId}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'new') {
                        setCustMode('new');
                        setSelectedCustId('new');
                      } else {
                        setSelectedCustId(val);
                      }
                    }}
                    className="w-full px-2 py-1.5 bg-slate-50 focus:bg-white border border-slate-300 rounded-lg font-semibold text-slate-900 text-xs"
                  >
                    <option value="">Select customer...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                    <option value="new">+ Type New Customer</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    value={customCustName}
                    onChange={(e) => setCustomCustName(e.target.value)}
                    placeholder="Customer company name"
                    className="w-full px-2 py-1.5 bg-amber-50 focus:bg-white border border-amber-300 rounded-lg font-semibold text-slate-900 text-xs"
                  />
                )}
              </div>
            </div>

            {/* GST Bar (hidden on Series 2) */}
            {!isSeries2 && (
              <div className="flex items-center justify-between flex-wrap gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
                <label className="inline-flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gstEnabled}
                    onChange={(e) => onToggleGst(e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-emerald-700 cursor-pointer"
                  />
                  <span>Apply GST</span>
                </label>
                {gstEnabled && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <select
                      value={gstRatePercent}
                      onChange={(e) => onChangeGstRate(parseFloat(e.target.value) || 0)}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono font-bold text-[11px]"
                    >
                      {GST_RATE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}%
                        </option>
                      ))}
                    </select>
                    <select
                      value={taxSupplyType}
                      onChange={(e) => onChangeTaxSupplyType(e.target.value as TaxSupplyType)}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-semibold text-[11px]"
                    >
                      <option value="intra_state">CGST + SGST</option>
                      <option value="inter_state">IGST</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Compact Spreadsheet Item Grid (SALE) */}
            <div className="border border-slate-200 rounded-xl overflow-x-auto flex-1">
              <table className="w-full text-[11px] border-collapse">
                <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="py-1.5 px-2 text-left min-w-[140px]">Item</th>
                    <th className="py-1.5 px-1.5 text-right w-16">Qty</th>
                    <th className="py-1.5 px-1.5 text-left w-16">Unit</th>
                    <th className="py-1.5 px-1.5 text-right w-20">Rate (₹)</th>
                    {!isSeries2 && <th className="py-1.5 px-1.5 text-right w-12">GST</th>}
                    <th className="py-1.5 px-2 text-right w-24 whitespace-nowrap">Amount</th>
                    <th className="py-1.5 px-1 w-7"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <tr key={`s-${item.id}`} className="hover:bg-slate-50/70">
                      <td className="p-1">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => updateItem(idx, 'description', e.target.value)}
                          placeholder="Item / bag spec..."
                          className="w-full px-1.5 py-1 bg-transparent focus:bg-white border border-transparent focus:border-indigo-400 rounded outline-none font-medium text-slate-900"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          step="0.01"
                          value={item.sellQty || ''}
                          onChange={(e) => updateItem(idx, 'sellQty', parseFloat(e.target.value) || 0)}
                          placeholder="0"
                          className="w-full px-1.5 py-1 text-right font-mono tabular-nums bg-transparent focus:bg-white border border-transparent focus:border-indigo-400 rounded outline-none"
                        />
                      </td>
                      <td className="p-1">
                        <select
                          value={item.sellUnit}
                          onChange={(e) => updateItem(idx, 'sellUnit', e.target.value)}
                          className="w-full px-1 py-1 bg-transparent focus:bg-white border border-transparent focus:border-indigo-400 rounded outline-none text-[11px]"
                        >
                          {UNIT_OPTIONS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          step="0.01"
                          value={item.sellRate || ''}
                          onChange={(e) => updateItem(idx, 'sellRate', parseFloat(e.target.value) || 0)}
                          placeholder="0.00"
                          className="w-full px-1.5 py-1 text-right font-mono tabular-nums bg-transparent focus:bg-white border border-transparent focus:border-indigo-400 rounded outline-none"
                        />
                      </td>
                      {!isSeries2 && (
                        <td className="p-1 text-right font-mono text-[10px] text-slate-500 tabular-nums whitespace-nowrap">
                          {gstEnabled ? `${gstRatePercent}%` : '0%'}
                        </td>
                      )}
                      <td className="p-1.5 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(item.sellAmount || 0)}
                      </td>
                      <td className="p-1 text-center">
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          disabled={items.length <= 1}
                          className="p-1 text-slate-300 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                          title="Remove row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              onClick={addItem}
              className="self-start inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-[#243333] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Row</span>
            </button>

            {/* Sale Totals Summary */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Subtotal (Excl. GST)</span>
                <span className="font-mono font-bold tabular-nums whitespace-nowrap">
                  {formatCurrency(subtotalSale)}
                </span>
              </div>
              {!isSeries2 && gstEnabled && gstAmountSale > 0 && (
                taxSupplyType === 'inter_state' ? (
                  <div className="flex justify-between text-emerald-800">
                    <span>IGST ({gstRatePercent}%)</span>
                    <span className="font-mono font-semibold tabular-nums whitespace-nowrap">
                      {formatCurrency(igstAmount)}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-emerald-800">
                      <span>CGST ({halfSaleRate}%)</span>
                      <span className="font-mono font-semibold tabular-nums whitespace-nowrap">
                        {formatCurrency(cgstAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-emerald-800">
                      <span>SGST ({halfSaleRate}%)</span>
                      <span className="font-mono font-semibold tabular-nums whitespace-nowrap">
                        {formatCurrency(sgstAmount)}
                      </span>
                    </div>
                  </>
                )
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Round Off</span>
                <input
                  type="number"
                  step="0.01"
                  value={roundOff || ''}
                  onChange={(e) => setRoundOff(parseFloat(e.target.value) || 0)}
                  placeholder="0.00"
                  className="w-20 px-1.5 py-0.5 text-right font-mono text-xs tabular-nums bg-white border border-slate-300 rounded"
                />
              </div>
              <div className="flex justify-between pt-1.5 border-t border-slate-300 text-sm font-black text-slate-900">
                <span>Grand Total</span>
                <span className="font-mono tabular-nums whitespace-nowrap">
                  {formatCurrency(totalSaleAmount)}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== RIGHT PANE: PURCHASE (VENDOR / MILL) ==================== */}
      {showPurchasePane && (
        <section className="bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden shadow-2xs">
          {/* Pane Header */}
          <div className="px-3 py-1.5 bg-[#3B2F27] text-white flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Building2 className="w-3.5 h-3.5 text-[#E3A073] shrink-0" />
              <span className="text-[11px] font-black tracking-wide uppercase">
                Purchase (Vendor / Mill)
              </span>
            </div>
            <div className="flex items-center gap-1 bg-black/25 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setLinkPurchaseMode('now')}
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md cursor-pointer transition-colors ${
                  linkPurchaseMode === 'now'
                    ? 'bg-[#C87D4B] text-white'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                <Link2 className="w-3 h-3" />
                <span>Enter / Link Now</span>
              </button>
              <button
                type="button"
                onClick={() => setLinkPurchaseMode('later')}
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md cursor-pointer transition-colors ${
                  linkPurchaseMode === 'later'
                    ? 'bg-slate-600 text-white'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                <Unlink className="w-3 h-3" />
                <span>Leave Unlinked</span>
              </button>
            </div>
          </div>

          {linkPurchaseMode === 'later' && viewMode === 'split' ? (
            <div className="p-4 flex-1 flex flex-col gap-3">
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1.5">
                <div className="font-black flex items-center gap-1.5">
                  <Unlink className="w-4 h-4 text-amber-700" />
                  <span>Sale will be saved unlinked (link later)</span>
                </div>
                <p className="text-[11px] text-amber-900">
                  You can link this Sale invoice to one or multiple Purchase bills anytime from the dedicated{' '}
                  <strong>Link Sales ↔ Purchases</strong> screen.
                </p>
              </div>

              {existingPurchaseBills.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden flex-1 flex flex-col">
                  <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700">
                    Or quickly link existing Purchase Bill(s) on save ({quickLinkPurchaseIds.length} selected)
                  </div>
                  <div className="divide-y divide-slate-100 max-h-[250px] overflow-y-auto">
                    {existingPurchaseBills.slice(0, 20).map((pb) => {
                      const checked = quickLinkPurchaseIds.includes(pb.id);
                      return (
                        <button
                          key={pb.id}
                          type="button"
                          onClick={() => onToggleQuickLinkPurchaseId(pb.id)}
                          className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            checked ? 'bg-indigo-50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                checked
                                  ? 'bg-indigo-600 border-indigo-600 text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                            <div className="min-w-0">
                              <div className="font-mono font-bold text-slate-900 truncate whitespace-nowrap">
                                {pb.vendorInvoiceNumber || pb.billNumber}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {pb.manufacturerName} · {formatDate(pb.date)}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap shrink-0">
                            {formatCurrency(pb.subtotalCost || pb.totalCostAmount || 0)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-3 space-y-3 flex-1 flex flex-col">
              {/* Purchase Series Selector */}
              <div className="grid grid-cols-3 gap-1.5">
                {(['series_1', 'series_2', 'series_3'] as BillSeriesId[]).map((sId) => {
                  const active = purchaseSeries === sId;
                  const label =
                    sId === 'series_1'
                      ? 'S1 · With GST [ITC]'
                      : sId === 'series_2'
                      ? 'S2 · No GST [Memo]'
                      : 'S3 · Draft';
                  return (
                    <button
                      key={`p-${sId}`}
                      type="button"
                      onClick={() => onSelectPurchaseSeries(sId)}
                      className={`px-2 py-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                        active
                          ? sId === 'series_1'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : sId === 'series_2'
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-[10px] font-black leading-tight truncate">{label}</div>
                      <div className={`text-[9px] font-mono mt-0.5 truncate whitespace-nowrap ${active ? 'text-white/85' : 'text-slate-400'}`}>
                        {purchaseSeriesSnapshot[sId].nextAuto}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Vendor Bill #, Date, Vendor Row */}
              <div className="grid grid-cols-12 gap-2 text-xs">
                <div className="col-span-4">
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                    Vendor Bill #
                  </label>
                  <input
                    type="text"
                    value={vendorInvoiceNumber}
                    onChange={(e) => setVendorInvoiceNumber(e.target.value)}
                    placeholder={PURCHASE_SERIES_META[purchaseSeries].defaultPrefix + '001'}
                    className="w-full px-2 py-1.5 bg-slate-50 focus:bg-white border border-slate-300 rounded-lg font-mono font-bold text-slate-900 text-xs whitespace-nowrap"
                  />
                </div>
                <div className="col-span-3">
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                    Date (DD-MM-YYYY)
                  </label>
                  <input
                    type="text"
                    value={dateDisplay}
                    onChange={(e) => onChangeDateDisplay(e.target.value)}
                    onBlur={onBlurDateDisplay}
                    placeholder="DD-MM-YYYY"
                    className="w-full px-2 py-1.5 bg-slate-50 focus:bg-white border border-slate-300 rounded-lg font-mono font-bold text-slate-900 text-xs"
                  />
                </div>
                <div className="col-span-5">
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[10px] font-bold text-slate-500">Vendor / Mill</label>
                    <button
                      type="button"
                      onClick={() => setMfgMode(mfgMode === 'saved' ? 'new' : 'saved')}
                      className="text-[9px] font-bold text-indigo-700 hover:underline cursor-pointer"
                    >
                      {mfgMode === 'saved' ? '+ New' : 'Saved'}
                    </button>
                  </div>
                  {mfgMode === 'saved' ? (
                    <select
                      value={selectedMfgId}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'new') {
                          setMfgMode('new');
                          setSelectedMfgId('new');
                        } else {
                          setSelectedMfgId(val);
                        }
                      }}
                      className="w-full px-2 py-1.5 bg-slate-50 focus:bg-white border border-slate-300 rounded-lg font-semibold text-slate-900 text-xs"
                    >
                      <option value="">Select vendor...</option>
                      {manufacturers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                      <option value="new">+ Type New Vendor</option>
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={customMfgName}
                      onChange={(e) => setCustomMfgName(e.target.value)}
                      placeholder="Factory / vendor name"
                      className="w-full px-2 py-1.5 bg-amber-50 focus:bg-white border border-amber-300 rounded-lg font-semibold text-slate-900 text-xs"
                    />
                  )}
                </div>
              </div>

              {/* Purchase GST / ITC Bar */}
              <div className="flex items-center justify-between flex-wrap gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
                <div className="flex items-center gap-2">
                  {!isPurchaseSeries2 && (
                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={purchaseGstEnabled}
                        onChange={(e) => onTogglePurchaseGst(e.target.checked)}
                        className="w-3.5 h-3.5 rounded text-emerald-700 cursor-pointer"
                      />
                      <span>Apply GST</span>
                    </label>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      itcEligible
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span>{itcEligible ? 'ITC Eligible' : 'No ITC / Memo'}</span>
                  </span>
                </div>
                {!isPurchaseSeries2 && purchaseGstEnabled && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <select
                      value={purchaseGstRatePercent}
                      onChange={(e) => onChangePurchaseGstRate(parseFloat(e.target.value) || 0)}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono font-bold text-[11px]"
                    >
                      {GST_RATE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}%
                        </option>
                      ))}
                    </select>
                    <select
                      value={purchaseTaxSupplyType}
                      onChange={(e) => onChangePurchaseTaxSupplyType(e.target.value as TaxSupplyType)}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-semibold text-[11px]"
                    >
                      <option value="intra_state">CGST + SGST</option>
                      <option value="inter_state">IGST</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Compact Spreadsheet Item Grid (PURCHASE) */}
              <div className="border border-slate-200 rounded-xl overflow-x-auto flex-1">
                <table className="w-full text-[11px] border-collapse">
                  <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="py-1.5 px-2 text-left min-w-[140px]">Item</th>
                      <th className="py-1.5 px-1.5 text-right w-16">Qty</th>
                      <th className="py-1.5 px-1.5 text-left w-16">Unit</th>
                      <th className="py-1.5 px-1.5 text-right w-20">Buy Rate</th>
                      {!isPurchaseSeries2 && <th className="py-1.5 px-1.5 text-right w-12">GST</th>}
                      <th className="py-1.5 px-2 text-right w-24 whitespace-nowrap">Amount</th>
                      <th className="py-1.5 px-1 w-7"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item, idx) => (
                      <tr key={`p-${item.id}`} className="hover:bg-slate-50/70">
                        <td className="p-1">
                          <input
                            type="text"
                            value={item.description}
                            onChange={(e) => updateItem(idx, 'description', e.target.value)}
                            placeholder="Item / bag spec..."
                            className="w-full px-1.5 py-1 bg-transparent focus:bg-white border border-transparent focus:border-[#C87D4B] rounded outline-none font-medium text-slate-900"
                          />
                        </td>
                        <td className="p-1">
                          <input
                            type="number"
                            step="0.01"
                            value={item.buyQty || ''}
                            onChange={(e) => updateItem(idx, 'buyQty', parseFloat(e.target.value) || 0)}
                            placeholder="0"
                            className="w-full px-1.5 py-1 text-right font-mono tabular-nums bg-transparent focus:bg-white border border-transparent focus:border-[#C87D4B] rounded outline-none"
                          />
                        </td>
                        <td className="p-1">
                          <select
                            value={item.buyUnit}
                            onChange={(e) => updateItem(idx, 'buyUnit', e.target.value)}
                            className="w-full px-1 py-1 bg-transparent focus:bg-white border border-transparent focus:border-[#C87D4B] rounded outline-none text-[11px]"
                          >
                            {UNIT_OPTIONS.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1">
                          <input
                            type="number"
                            step="0.01"
                            value={item.buyRate || ''}
                            onChange={(e) => updateItem(idx, 'buyRate', parseFloat(e.target.value) || 0)}
                            placeholder="0.00"
                            className="w-full px-1.5 py-1 text-right font-mono tabular-nums bg-transparent focus:bg-white border border-transparent focus:border-[#C87D4B] rounded outline-none"
                          />
                        </td>
                        {!isPurchaseSeries2 && (
                          <td className="p-1 text-right font-mono text-[10px] text-slate-500 tabular-nums whitespace-nowrap">
                            {purchaseGstEnabled ? `${purchaseGstRatePercent}%` : '0%'}
                          </td>
                        )}
                        <td className="p-1.5 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                          {formatCurrency(item.buyAmount || 0)}
                        </td>
                        <td className="p-1 text-center">
                          <button
                            type="button"
                            onClick={() => removeItem(idx)}
                            disabled={items.length <= 1}
                            className="p-1 text-slate-300 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                            title="Remove row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                onClick={addItem}
                className="self-start inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-[#3B2F27] bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Row</span>
              </button>

              {/* Purchase Totals Summary */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Subtotal (Excl. GST)</span>
                  <span className="font-mono font-bold tabular-nums whitespace-nowrap">
                    {formatCurrency(subtotalCost)}
                  </span>
                </div>
                {!isPurchaseSeries2 && purchaseGstEnabled && gstAmountCost > 0 && (
                  purchaseTaxSupplyType === 'inter_state' ? (
                    <div className="flex justify-between text-emerald-800">
                      <span>Input IGST ({purchaseGstRatePercent}%) · ITC</span>
                      <span className="font-mono font-semibold tabular-nums whitespace-nowrap">
                        {formatCurrency(purchaseIgstAmount)}
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between text-emerald-800">
                        <span>Input CGST ({halfPurRate}%) · ITC</span>
                        <span className="font-mono font-semibold tabular-nums whitespace-nowrap">
                          {formatCurrency(purchaseCgstAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between text-emerald-800">
                        <span>Input SGST ({halfPurRate}%) · ITC</span>
                        <span className="font-mono font-semibold tabular-nums whitespace-nowrap">
                          {formatCurrency(purchaseSgstAmount)}
                        </span>
                      </div>
                    </>
                  )
                )}
                <div className="flex justify-between pt-1.5 border-t border-slate-300 text-sm font-black text-slate-900">
                  <span>Total Purchase</span>
                  <span className="font-mono tabular-nums whitespace-nowrap">
                    {formatCurrency(totalCostAmount)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
