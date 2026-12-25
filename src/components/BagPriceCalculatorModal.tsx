import React, { useState } from 'react';
import { motion } from 'motion/react';
import { formatCurrency } from '../utils/formatters';
import {
  X,
  Calculator,
  Check,
  Copy,
  Layers,
  TrendingUp,
} from 'lucide-react';

interface BagPriceCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BagPriceCalculatorModal: React.FC<BagPriceCalculatorModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'general' | 'dimensional'>('general');

  // --- TAB 1: GENERAL COST & MARGIN CALCULATOR (Any Industry) ---
  const [itemName, setItemName] = useState('');
  const [baseCostRate, setBaseCostRate] = useState('150');
  const [quantity, setQuantity] = useState('100');
  const [unitLabel, setUnitLabel] = useState('Nos');
  const [unitWeightKg, setUnitWeightKg] = useState('0.25');
  const [overheadPerOrder, setOverheadPerOrder] = useState('500');
  const [overheadPercent, setOverheadPercent] = useState('0');
  const [marginPercent, setMarginPercent] = useState('20');
  const [gstPercent, setGstPercent] = useState('18');
  const [pricingBasis, setPricingBasis] = useState<'margin' | 'markup'>('margin');

  // --- TAB 2: OPTIONAL DIMENSIONAL / FILM WEIGHT CALCULATOR ---
  const [widthInches, setWidthInches] = useState('12');
  const [heightInches, setHeightInches] = useState('18');
  const [gaugeThickness, setGaugeThickness] = useState('300');
  const [rawMaterialRateKg, setRawMaterialRateKg] = useState('185');
  const [dimOverhead1000, setDimOverhead1000] = useState('650');
  const [dimWastagePct, setDimWastagePct] = useState('3');
  const [dimOrderQty, setDimOrderQty] = useState('1000');

  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  // --- TAB 1 CALCULATIONS ---
  const costRate = Math.max(0, parseFloat(baseCostRate) || 0);
  const qty = Math.max(0, parseFloat(quantity) || 0);
  const wtPerUnit = Math.max(0, parseFloat(unitWeightKg) || 0);
  const flatOverhead = Math.max(0, parseFloat(overheadPerOrder) || 0);
  const pctOverhead = Math.max(0, parseFloat(overheadPercent) || 0);
  const marginPct = Math.max(0, Math.min(99.9, parseFloat(marginPercent) || 0));
  const gstPct = Math.max(0, parseFloat(gstPercent) || 0);

  const baseMaterialCost = qty * costRate;
  const overheadTotal = flatOverhead + (baseMaterialCost * pctOverhead) / 100;
  const totalLandedCost = baseMaterialCost + overheadTotal;
  const landedCostPerUnit = qty > 0 ? totalLandedCost / qty : 0;
  const totalWeightKg = qty * wtPerUnit;

  // Selling Price before GST
  const sellingSubtotal =
    pricingBasis === 'margin'
      ? marginPct < 100
        ? totalLandedCost / (1 - marginPct / 100)
        : totalLandedCost
      : totalLandedCost * (1 + marginPct / 100);

  const sellingRatePerUnit = qty > 0 ? sellingSubtotal / qty : 0;
  const grossProfit = sellingSubtotal - totalLandedCost;
  const actualMarginPct = sellingSubtotal > 0 ? (grossProfit / sellingSubtotal) * 100 : 0;
  const gstAmount = (sellingSubtotal * gstPct) / 100;
  const finalQuoteTotal = sellingSubtotal + gstAmount;
  const finalRateWithGst = qty > 0 ? finalQuoteTotal / qty : 0;

  // --- TAB 2 CALCULATIONS ---
  const w = parseFloat(widthInches) || 0;
  const h = parseFloat(heightInches) || 0;
  const g = parseFloat(gaugeThickness) || 0;
  const rmRate = parseFloat(rawMaterialRateKg) || 0;
  const print1000 = parseFloat(dimOverhead1000) || 0;
  const wastePct = parseFloat(dimWastagePct) || 0;
  const dQty = parseFloat(dimOrderQty) || 0;

  const weightPer1000Kg = w > 0 && h > 0 && g > 0 ? (w * h * g) / 3300 : 0;
  const weightPerUnitGm = weightPer1000Kg;
  const costPer1000 = (weightPer1000Kg * rmRate + print1000) * (1 + wastePct / 100);
  const costPerPc = costPer1000 / 1000;
  const dimTotalBasic = dQty * costPerPc;
  const dimTotalWithGst = dimTotalBasic * (1 + gstPct / 100);

  const copySummary = () => {
    const companyTitle = (localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP').toUpperCase();
    const lines = [
      `*COST & MARGIN QUOTE (${companyTitle})*`,
      itemName.trim() ? `Item: ${itemName.trim()}` : null,
      `Quantity: ${qty} ${unitLabel}${totalWeightKg > 0 ? ` (Total Wt: ${totalWeightKg.toFixed(2)} Kg)` : ''}`,
      `Base Cost Rate: ${formatCurrency(costRate)} / ${unitLabel}`,
      `Overhead: ${formatCurrency(overheadTotal)}`,
      `Total Landed Cost: ${formatCurrency(totalLandedCost)} (${formatCurrency(landedCostPerUnit)}/${unitLabel})`,
      `Net Profit (${actualMarginPct.toFixed(1)}% margin): ${formatCurrency(grossProfit)}`,
      `Selling Rate (Excl. GST): ${formatCurrency(sellingRatePerUnit)} / ${unitLabel}`,
      `Taxable Subtotal: ${formatCurrency(sellingSubtotal)}`,
      `GST (${gstPct}%): ${formatCurrency(gstAmount)}`,
      `*FINAL QUOTE TOTAL:* ${formatCurrency(finalQuoteTotal)} (${formatCurrency(finalRateWithGst)}/${unitLabel})`,
    ].filter(Boolean);

    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden text-slate-800 my-6"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#243333] text-white flex items-center justify-center shadow-2xs shrink-0">
              <Calculator className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 tracking-tight">
                Cost &amp; Margin Calculator
              </h2>
              <p className="text-xs text-slate-500">
                Calculate Cost Rate, Qty, Unit Weight, Overhead, Margin % &amp; GST for any product or industry
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg cursor-pointer transition-colors"
            aria-label="Close calculator"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-6 pt-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`px-4 py-2 text-xs font-semibold rounded-t-lg border-t border-x transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'general'
                ? 'bg-white border-slate-200 text-slate-900 -mb-px'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-[#C87D4B]" />
            <span>Cost, Overhead &amp; Margin</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dimensional')}
            className={`px-4 py-2 text-xs font-semibold rounded-t-lg border-t border-x transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'dimensional'
                ? 'bg-white border-slate-200 text-slate-900 -mb-px'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            <span>Dimensional / Sheet Formula</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {activeTab === 'general' ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Inputs */}
              <div className="md:col-span-7 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Product / Job Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="e.g. Corrugated Box, Steel Flange, Printed Roll"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Cost Rate (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={baseCostRate}
                      onChange={(e) => setBaseCostRate(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Quantity
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Unit
                    </label>
                    <select
                      value={unitLabel}
                      onChange={(e) => setUnitLabel(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    >
                      <option value="Nos">Nos</option>
                      <option value="Pcs">Pcs</option>
                      <option value="Kg">Kg</option>
                      <option value="Gram">Gram</option>
                      <option value="Box">Box</option>
                      <option value="Roll">Roll</option>
                      <option value="Meter">Meter</option>
                      <option value="Liter">Liter</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Unit Weight (Kg)
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      value={unitWeightKg}
                      onChange={(e) => setUnitWeightKg(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Overhead (₹ Flat)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={overheadPerOrder}
                      onChange={(e) => setOverheadPerOrder(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Overhead (%)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={overheadPercent}
                      onChange={(e) => setOverheadPercent(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Calculation Mode
                    </label>
                    <select
                      value={pricingBasis}
                      onChange={(e) => setPricingBasis(e.target.value as 'margin' | 'markup')}
                      className="w-full px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    >
                      <option value="margin">Target Margin %</option>
                      <option value="markup">Cost Markup %</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {pricingBasis === 'margin' ? 'Margin %' : 'Markup %'}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={marginPercent}
                      onChange={(e) => setMarginPercent(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      GST %
                    </label>
                    <select
                      value={gstPercent}
                      onChange={(e) => setGstPercent(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    >
                      <option value="0">0%</option>
                      <option value="5">5%</option>
                      <option value="12">12%</option>
                      <option value="18">18%</option>
                      <option value="28">28%</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Summary Card */}
              <div className="md:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Base Cost ({qty} {unitLabel})</span>
                    <span className="font-mono tabular-nums font-medium">{formatCurrency(baseMaterialCost)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Overhead Cost</span>
                    <span className="font-mono tabular-nums font-medium">{formatCurrency(overheadTotal)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-200 text-slate-900 font-semibold">
                    <span>Landed Cost Total</span>
                    <span className="font-mono tabular-nums">{formatCurrency(totalLandedCost)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span>Landed Cost / {unitLabel}</span>
                    <span className="font-mono tabular-nums">{formatCurrency(landedCostPerUnit)}</span>
                  </div>
                  {totalWeightKg > 0 && (
                    <div className="flex justify-between text-slate-500 text-[11px]">
                      <span>Total Dispatch Weight</span>
                      <span className="font-mono tabular-nums">{totalWeightKg.toFixed(2)} Kg</span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200 flex justify-between text-emerald-700 font-semibold">
                    <span>Est. Profit ({actualMarginPct.toFixed(1)}%)</span>
                    <span className="font-mono tabular-nums">{formatCurrency(grossProfit)}</span>
                  </div>
                  <div className="flex justify-between text-slate-700">
                    <span>Selling Rate (Excl. GST)</span>
                    <span className="font-mono tabular-nums font-semibold">
                      {formatCurrency(sellingRatePerUnit)} / {unitLabel}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Taxable Subtotal</span>
                    <span className="font-mono tabular-nums">{formatCurrency(sellingSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>GST ({gstPct}%)</span>
                    <span className="font-mono tabular-nums">{formatCurrency(gstAmount)}</span>
                  </div>

                  <div className="pt-3 border-t border-slate-300 flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-slate-900">Final Quote</span>
                    <div className="text-right">
                      <span className="text-lg font-bold font-mono tabular-nums text-slate-900 block leading-tight">
                        {formatCurrency(finalQuoteTotal)}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {formatCurrency(finalRateWithGst)} / {unitLabel} incl. GST
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={copySummary}
                  className="w-full py-2 bg-[#243333] hover:bg-[#1A2626] text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Quote Copied!' : 'Copy Quote Summary'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-7 space-y-4">
                <p className="text-xs text-slate-500">
                  Optional dimensional formula (<code className="font-mono bg-slate-100 px-1 rounded">W × H × Thickness ÷ 3300</code>) for sheet, film, pouch, or packaging manufacturers.
                </p>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Width (in)</label>
                    <input
                      type="number"
                      value={widthInches}
                      onChange={(e) => setWidthInches(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Height (in)</label>
                    <input
                      type="number"
                      value={heightInches}
                      onChange={(e) => setHeightInches(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Gauge</label>
                    <input
                      type="number"
                      value={gaugeThickness}
                      onChange={(e) => setGaugeThickness(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Rate / Kg</label>
                    <input
                      type="number"
                      value={rawMaterialRateKg}
                      onChange={(e) => setRawMaterialRateKg(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Print / 1000</label>
                    <input
                      type="number"
                      value={dimOverhead1000}
                      onChange={(e) => setDimOverhead1000(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Wastage %</label>
                    <input
                      type="number"
                      value={dimWastagePct}
                      onChange={(e) => setDimWastagePct(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Qty (Pcs)</label>
                    <input
                      type="number"
                      value={dimOrderQty}
                      onChange={(e) => setDimOrderQty(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div className="md:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Weight / 1,000 Pcs</span>
                  <span className="font-mono font-medium">{weightPer1000Kg.toFixed(3)} Kg</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Weight / Piece</span>
                  <span className="font-mono font-medium">{weightPerUnitGm.toFixed(2)} g</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Cost / 1,000 Pcs</span>
                  <span className="font-mono font-medium">{formatCurrency(costPer1000)}</span>
                </div>
                <div className="flex justify-between text-slate-700 font-semibold">
                  <span>Unit Cost / Pc</span>
                  <span className="font-mono">{formatCurrency(costPerPc)}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between text-slate-700">
                  <span>Basic Total ({dQty} Pcs)</span>
                  <span className="font-mono font-semibold">{formatCurrency(dimTotalBasic)}</span>
                </div>
                <div className="pt-2 border-t border-slate-300 flex justify-between text-slate-900 font-bold text-sm">
                  <span>Total incl. {gstPct}% GST</span>
                  <span className="font-mono">{formatCurrency(dimTotalWithGst)}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            Jainam ERP · Cost &amp; Margin Calculator
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
