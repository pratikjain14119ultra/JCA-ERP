import React, { useState } from 'react';
import { motion } from 'motion/react';
import { formatCurrency } from '../utils/formatters';
import {
  X,
  Calculator,
  ArrowRight,
  ShieldCheck,
  Zap,
  HelpCircle,
  Scale,
  Sparkles,
  Check,
  Info,
  Copy,
  Printer,
  Layers,
  FileSpreadsheet,
} from 'lucide-react';

interface BagPriceCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BagPriceCalculatorModal: React.FC<BagPriceCalculatorModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'costing' | 'gaugeCheck'>('costing');

  // --- TAB 1: BAG COSTING FORMULA (The 3300 Poly Formula) ---
  const [materialType, setMaterialType] = useState('LD Milky White');
  const [widthInches, setWidthInches] = useState('12');
  const [heightInches, setHeightInches] = useState('18');
  const [gaugeThickness, setGaugeThickness] = useState('350');
  const [rawMaterialRateKg, setRawMaterialRateKg] = useState('185'); // RM Cost per Kg (e.g. 185)
  const [printingCostPerThousand, setPrintingCostPerThousand] = useState('650'); // Printing charge per 1000 bags
  const [wastagePercent, setWastagePercent] = useState('3'); // Wastage %
  const [orderQtyPcs, setOrderQtyPcs] = useState('5040'); // Order quantity
  const [gstPercent, setGstPercent] = useState('18'); // GST %

  // --- TAB 2: DISPATCHED GAUGE REVERSE VERIFICATION ---
  const [dispatchWeightKg, setDispatchWeightKg] = useState('113.500');
  const [dispatchQtyPcs, setDispatchQtyPcs] = useState('5040');
  const [dispatchWidth, setDispatchWidth] = useState('12');
  const [dispatchHeight, setDispatchHeight] = useState('18');
  const [targetGauge, setTargetGauge] = useState('350');

  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  // --- CALCULATIONS FOR TAB 1: COSTING ---
  const w = parseFloat(widthInches) || 0;
  const h = parseFloat(heightInches) || 0;
  const g = parseFloat(gaugeThickness) || 0;
  const rmRate = parseFloat(rawMaterialRateKg) || 0;
  const printCost1000 = parseFloat(printingCostPerThousand) || 0;
  const wastePct = parseFloat(wastagePercent) || 0;
  const qtyPcs = parseFloat(orderQtyPcs) || 0;
  const gstPct = parseFloat(gstPercent) || 0;

  // 1. Weight of 1000 bags (Kg) = (W * H * G) / 3300
  const weightPerThousandKg = w > 0 && h > 0 && g > 0 ? (w * h * g) / 3300 : 0;

  // 2. Raw Material Cost for 1000 bags = Weight_1000 * RM_Rate
  const rmCostPerThousand = weightPerThousandKg * rmRate;

  // 3. RM + Printing Cost per 1000 bags
  const subtotalCost1000 = rmCostPerThousand + printCost1000;

  // 4. Basic Cost per 1000 bags with Wastage = (Subtotal) * (1 + WastePct/100)
  const basicCostPerThousand = subtotalCost1000 * (1 + wastePct / 100);

  // 5. Basic Cost per 1 Bag (Pcs)
  const basicCostPerBag = basicCostPerThousand / 1000;

  // 6. Total Basic Order Amount = Qty * Basic Cost per Bag
  const totalOrderBasicCost = qtyPcs * basicCostPerBag;

  // 7. GST Amount
  const totalGstAmount = totalOrderBasicCost * (gstPct / 100);

  // 8. Total Order Amount with GST
  const totalOrderAmountWithGst = totalOrderBasicCost + totalGstAmount;

  // Total Order Weight in Kg
  const totalOrderWeightKg = (weightPerThousandKg / 1000) * qtyPcs;

  // --- CALCULATIONS FOR TAB 2: DISPATCHED GAUGE REVERSE VERIFICATION ---
  const dWeightKg = parseFloat(dispatchWeightKg) || 0;
  const dQtyPcs = parseFloat(dispatchQtyPcs) || 0;
  const dWidth = parseFloat(dispatchWidth) || 0;
  const dHeight = parseFloat(dispatchHeight) || 0;
  const tGauge = parseFloat(targetGauge) || 0;

  // Total dispatched grams = Weight_Kg * 1000
  const totalGrams = dWeightKg * 1000;

  // Weight per bag in grams = Total_Grams / Quantity_Pcs
  const weightPerBagGrams = dQtyPcs > 0 ? totalGrams / dQtyPcs : 0;

  // Dispatched Actual Gauge = (Weight_per_bag_grams * 3300) / (Width * Height)
  const actualDispatchedGauge =
    dWidth > 0 && dHeight > 0 ? (weightPerBagGrams * 3300) / (dWidth * dHeight) : 0;

  const gaugeDifference = tGauge > 0 ? actualDispatchedGauge - tGauge : 0;
  const gaugeDiffPercentage = tGauge > 0 ? (gaugeDifference / tGauge) * 100 : 0;

  // Helper preset loader for "Anmol Jewellers" example
  const loadAnmolPreset = () => {
    setMaterialType('LD Milky White');
    setWidthInches('12');
    setHeightInches('18');
    setGaugeThickness('350');
    setRawMaterialRateKg('185');
    setPrintingCostPerThousand('650');
    setWastagePercent('3');
    setOrderQtyPcs('5040');
    setGstPercent('18');

    setDispatchWeightKg('113.500');
    setDispatchQtyPcs('5040');
    setDispatchWidth('12');
    setDispatchHeight('18');
    setTargetGauge('350');
  };

  const copyCostingSummary = () => {
    const companyTitle = (localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP').toUpperCase();
    const summary =
      `*BAG COSTING BREAKDOWN (${companyTitle})*\n` +
      `-------------------------------------\n` +
      `Material: ${materialType}\n` +
      `Size: ${widthInches}" W x ${heightInches}" H | Gauge: ${gaugeThickness}\n` +
      `Weight/1000 Bags: ${weightPerThousandKg.toFixed(4)} Kg\n` +
      `RM Rate: ${formatCurrency(rawMaterialRateKg)}/Kg | Printing: ${formatCurrency(printingCostPerThousand)}/1000\n` +
      `Wastage: ${wastagePercent}% | Basic Cost/1000 Bags: ${formatCurrency(basicCostPerThousand.toFixed(2))}\n` +
      `Basic Rate/Bag: ${formatCurrency(basicCostPerBag.toFixed(3))}\n` +
      `-------------------------------------\n` +
      `Order Quantity: ${qtyPcs} Pcs (Total Wt: ${totalOrderWeightKg.toFixed(2)} Kg)\n` +
      `Basic Total: ${formatCurrency(Math.round(totalOrderBasicCost))}\n` +
      `GST (${gstPercent}%): ${formatCurrency(Math.round(totalGstAmount))}\n` +
      `*TOTAL AMOUNT WITH GST:* ${formatCurrency(Math.round(totalOrderAmountWithGst))}`;

    navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-[#FAF8F5] border border-[#E5DFD5] rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden text-slate-800 my-6"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#F4EFE6] border-b border-[#E0D7C8] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-700 text-white flex items-center justify-center shadow-sm">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                Bag Costing & Gauge Verification Engine
                <span className="text-[10px] bg-amber-100 text-amber-900 font-mono px-2 py-0.5 rounded-full border border-amber-200">
                  Standard Formula 3300
                </span>
              </h2>
              <p className="text-xs text-slate-600">
                Precision Poly Bag Weight, Manufacturing Cost & Dispatched Gauge Calculator
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadAnmolPreset}
              className="px-2.5 py-1.5 bg-[#EAE2D2] hover:bg-[#DFD6C4] text-amber-950 border border-[#D5CBB8] text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
              title="Load Anmol Jewellers 12x18x350 Example"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-700" />
              <span className="hidden sm:inline">Load Sample (Anmol 12x18x350)</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-[#EFEAE0] rounded-lg cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation Bar */}
        <div className="bg-[#EFEAE0] px-6 pt-3 border-b border-[#E0D7C8] flex items-center gap-2">
          <button
            onClick={() => setActiveTab('costing')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all border-t border-x cursor-pointer flex items-center gap-2 ${
              activeTab === 'costing'
                ? 'bg-[#FAF8F5] border-[#E0D7C8] text-indigo-900 shadow-2xs'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calculator className="w-4 h-4" />
            <span>1. Manufacturing Costing & Price Quote</span>
          </button>
          <button
            onClick={() => setActiveTab('gaugeCheck')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all border-t border-x cursor-pointer flex items-center gap-2 ${
              activeTab === 'gaugeCheck'
                ? 'bg-[#FAF8F5] border-[#E0D7C8] text-amber-900 shadow-2xs'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Scale className="w-4 h-4" />
            <span>2. Dispatched Gauge Reverse Check</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* ================= TAB 1: COSTING FORMULA ================= */}
          {activeTab === 'costing' && (
            <div className="space-y-6">
              {/* Formula Banner */}
              <div className="p-3.5 bg-[#F4EFE6] border border-[#DDD4C5] rounded-xl text-xs text-slate-700 flex items-start gap-3">
                <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-900 block">Standard Factory Formula 3300:</span>
                  <code className="text-amber-900 font-mono text-[11px] block mt-0.5 font-bold">
                    Weight/1000 Bags (Kg) = (Width × Height × Gauge) ÷ 3300
                  </code>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Includes RM cost, printing charge per 1000 bags, manufacturing wastage %, and GST.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* Bag Specifications */}
                <div className="p-4 rounded-xl bg-white border border-[#E5DFD5] space-y-3 shadow-2xs">
                  <h3 className="font-bold text-indigo-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-600" /> Bag Dimensions & Material
                  </h3>

                  <div>
                    <label className="text-slate-600 font-medium">Material Name / Grade</label>
                    <input
                      type="text"
                      value={materialType}
                      onChange={(e) => setMaterialType(e.target.value)}
                      placeholder="e.g. LD Milky White, HM Transparent"
                      className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg p-2 text-slate-900 font-semibold mt-1 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-slate-600">Width (Inches)</label>
                      <input
                        type="number"
                        value={widthInches}
                        onChange={(e) => setWidthInches(e.target.value)}
                        className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg p-2 text-slate-900 font-mono mt-1 font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600">Height (Inches)</label>
                      <input
                        type="number"
                        value={heightInches}
                        onChange={(e) => setHeightInches(e.target.value)}
                        className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg p-2 text-slate-900 font-mono mt-1 font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600">Gauge Thickness</label>
                      <input
                        type="number"
                        value={gaugeThickness}
                        onChange={(e) => setGaugeThickness(e.target.value)}
                        className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg p-2 text-amber-900 font-mono mt-1 font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-700 font-bold block">Order Quantity (Pcs)</label>
                    <input
                      type="number"
                      value={orderQtyPcs}
                      onChange={(e) => setOrderQtyPcs(e.target.value)}
                      className="w-full bg-[#FAF5EB] border border-[#D8CEBC] rounded-lg p-2 text-amber-950 font-mono text-sm font-extrabold mt-1 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                </div>

                {/* Costing Inputs */}
                <div className="p-4 rounded-xl bg-white border border-[#E5DFD5] space-y-3 shadow-2xs">
                  <h3 className="font-bold text-emerald-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" /> Market Rates & Printing Costs
                  </h3>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-slate-600">RM Cost (₹ / Kg)</label>
                      <input
                        type="number"
                        value={rawMaterialRateKg}
                        onChange={(e) => setRawMaterialRateKg(e.target.value)}
                        className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg p-2 text-slate-900 font-mono mt-1 font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600">Printing Charge (₹/1000)</label>
                      <input
                        type="number"
                        value={printingCostPerThousand}
                        onChange={(e) => setPrintingCostPerThousand(e.target.value)}
                        className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg p-2 text-slate-900 font-mono mt-1 font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-slate-600">Mfg Wastage %</label>
                      <input
                        type="number"
                        value={wastagePercent}
                        onChange={(e) => setWastagePercent(e.target.value)}
                        className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg p-2 text-slate-900 font-mono mt-1 font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600">GST %</label>
                      <input
                        type="number"
                        value={gstPercent}
                        onChange={(e) => setGstPercent(e.target.value)}
                        className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg p-2 text-slate-900 font-mono mt-1 font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                  </div>

                  <div className="p-2.5 bg-[#FAF6EE] rounded-lg border border-[#E0D7C8] text-[11px] text-slate-700">
                    <span className="font-bold text-emerald-800">Step Calculation Formula:</span>
                    <ul className="list-disc pl-3 mt-1 space-y-0.5 text-[10px] text-slate-600 font-mono">
                      <li>Wt/1000 = ({w}×{h}×{g}) ÷ 3300 = {weightPerThousandKg.toFixed(4)} Kg</li>
                      <li>RM Cost/1000 = {weightPerThousandKg.toFixed(4)} × {rmRate} = ₹{rmCostPerThousand.toFixed(2)}</li>
                      <li>Subtotal/1000 = ₹{rmCostPerThousand.toFixed(2)} + ₹{printCost1000} = ₹{subtotalCost1000.toFixed(2)}</li>
                      <li>With {wastePct}% Wastage = ₹{basicCostPerThousand.toFixed(2)} / 1000</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Costing Results Panel */}
              <div className="p-5 rounded-2xl bg-[#F7F2EB] border border-[#DFD6C7] space-y-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-[#E2D9CC] pb-2">
                  <h3 className="text-xs font-extrabold text-amber-950 uppercase tracking-wider flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-700" /> Factory Costing Output
                  </h3>
                  <button
                    onClick={copyCostingSummary}
                    className="px-3 py-1 bg-amber-700 hover:bg-amber-800 text-white text-[11px] font-bold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied Summary' : 'Copy Costing'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center font-mono">
                  <div className="p-3 bg-white rounded-xl border border-[#E0D7C8] shadow-2xs">
                    <span className="text-[10px] text-slate-500 uppercase font-sans block">Weight / 1,000 Bags</span>
                    <p className="text-base font-black text-slate-900 mt-1">
                      {weightPerThousandKg.toFixed(4)} <span className="text-xs">Kg</span>
                    </p>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-[#E0D7C8] shadow-2xs">
                    <span className="text-[10px] text-slate-500 uppercase font-sans block">Basic Cost / 1,000 Bags</span>
                    <p className="text-base font-black text-amber-900 mt-1">
                      ₹{basicCostPerThousand.toFixed(2)}
                    </p>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-[#E0D7C8] shadow-2xs">
                    <span className="text-[10px] text-slate-500 uppercase font-sans block">Basic Price / Bag (Pcs)</span>
                    <p className="text-base font-black text-emerald-800 mt-1">
                      ₹{basicCostPerBag.toFixed(3)}
                    </p>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-[#E0D7C8] shadow-2xs">
                    <span className="text-[10px] text-slate-500 uppercase font-sans block">Total Batch Weight</span>
                    <p className="text-base font-black text-indigo-900 mt-1">
                      {totalOrderWeightKg.toFixed(2)} <span className="text-xs">Kg</span>
                    </p>
                  </div>
                </div>

                {/* Final Order Amount Summary */}
                <div className="bg-white p-4 rounded-xl border border-[#E0D7C8] flex flex-wrap items-center justify-between gap-4 shadow-2xs">
                  <div>
                    <span className="text-xs text-slate-500 block font-semibold">Order Basic Amount ({qtyPcs} Pcs)</span>
                    <span className="text-lg font-black text-slate-900 font-mono">
                      ₹{totalOrderBasicCost.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div>
                    <span className="text-xs text-slate-500 block font-semibold">GST ({gstPct}%)</span>
                    <span className="text-lg font-black text-indigo-900 font-mono">
                      + ₹{totalGstAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-200">
                    <span className="text-xs text-emerald-900 block font-bold uppercase tracking-wider">
                      Total Invoice Amount (With GST)
                    </span>
                    <span className="text-xl font-black text-emerald-800 font-mono">
                      ₹{Math.round(totalOrderAmountWithGst).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 2: DISPATCHED GAUGE REVERSE VERIFICATION ================= */}
          {activeTab === 'gaugeCheck' && (
            <div className="space-y-6">
              <div className="p-3.5 bg-[#F4EFE6] border border-[#DDD4C5] rounded-xl text-xs text-slate-700 flex items-start gap-3">
                <Scale className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-900 block">Dispatched Gauge Reverse Formula:</span>
                  <code className="text-amber-900 font-mono text-[11px] block mt-0.5 font-bold">
                    Weight per Bag (g) = (Dispatched Net Wt Kg × 1000) ÷ Dispatched Pcs
                  </code>
                  <code className="text-emerald-800 font-mono text-[11px] block mt-0.5 font-bold">
                    Dispatched Actual Gauge = (Weight per Bag g × 3300) ÷ (Width × Height)
                  </code>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* Inputs */}
                <div className="p-4 rounded-xl bg-white border border-[#E5DFD5] space-y-3 shadow-2xs">
                  <h3 className="font-bold text-amber-900 uppercase tracking-wider text-[11px]">
                    1. Dispatched Shipment Data
                  </h3>

                  <div>
                    <label className="text-slate-600 font-bold block">Net Dispatched Weight (Kg)</label>
                    <input
                      type="number"
                      step="0.001"
                      value={dispatchWeightKg}
                      onChange={(e) => setDispatchWeightKg(e.target.value)}
                      placeholder="e.g. 113.500"
                      className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg p-2.5 text-amber-950 font-mono text-sm font-bold mt-1 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="text-slate-600 font-bold block">Dispatched Bag Quantity (Pcs)</label>
                    <input
                      type="number"
                      value={dispatchQtyPcs}
                      onChange={(e) => setDispatchQtyPcs(e.target.value)}
                      placeholder="e.g. 5040"
                      className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg p-2.5 text-slate-900 font-mono text-sm font-bold mt-1 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-slate-600">Width (Inches)</label>
                      <input
                        type="number"
                        value={dispatchWidth}
                        onChange={(e) => setDispatchWidth(e.target.value)}
                        className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg p-2 text-slate-900 font-mono mt-1 font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600">Height (Inches)</label>
                      <input
                        type="number"
                        value={dispatchHeight}
                        onChange={(e) => setDispatchHeight(e.target.value)}
                        className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg p-2 text-slate-900 font-mono mt-1 font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600">Target Gauge</label>
                      <input
                        type="number"
                        value={targetGauge}
                        onChange={(e) => setTargetGauge(e.target.value)}
                        className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg p-2 text-indigo-900 font-mono mt-1 font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Reverse Calculation Step-by-Step Output */}
                <div className="p-4 rounded-xl bg-white border border-[#E5DFD5] space-y-3 shadow-2xs">
                  <h3 className="font-bold text-emerald-900 uppercase tracking-wider text-[11px]">
                    2. Reverse Verification Calculations
                  </h3>

                  <div className="space-y-2 text-xs">
                    <div className="p-2.5 bg-[#FAF8F5] rounded-lg flex items-center justify-between font-mono border border-[#E8E1D5]">
                      <span className="text-slate-600">Total Dispatched Grams:</span>
                      <span className="font-bold text-slate-900">{totalGrams.toLocaleString('en-IN')} g</span>
                    </div>

                    <div className="p-2.5 bg-[#FAF8F5] rounded-lg flex items-center justify-between font-mono border border-[#E8E1D5]">
                      <span className="text-slate-600">Weight per Bag:</span>
                      <span className="font-bold text-indigo-900">{weightPerBagGrams.toFixed(3)} g / bag</span>
                    </div>

                    <div className="p-2.5 bg-[#FAF8F5] rounded-lg flex items-center justify-between font-mono border border-[#E8E1D5]">
                      <span className="text-slate-600">(Gram Wt × 3300):</span>
                      <span className="font-bold text-slate-800">{(weightPerBagGrams * 3300).toFixed(2)}</span>
                    </div>

                    <div className="p-3 bg-[#FAF5EB] border border-[#DFD5C4] rounded-xl flex items-center justify-between font-mono">
                      <span className="text-amber-950 font-bold">Dispatched Actual Gauge:</span>
                      <span className="text-lg font-black text-amber-900">
                        {actualDispatchedGauge.toFixed(2)} Gauge
                      </span>
                    </div>

                    {tGauge > 0 && (
                      <div className="p-2.5 bg-[#FAF8F5] rounded-lg flex items-center justify-between text-[11px] font-mono border border-[#E8E1D5]">
                        <span className="text-slate-600">Target vs Actual Diff:</span>
                        <span
                          className={`font-bold ${
                            Math.abs(gaugeDiffPercentage) <= 3 ? 'text-emerald-700' : 'text-amber-800'
                          }`}
                        >
                          {gaugeDifference >= 0 ? '+' : ''}
                          {gaugeDifference.toFixed(2)} Gauge ({gaugeDiffPercentage.toFixed(1)}%)
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#F4EFE6] border-t border-[#E0D7C8] flex items-center justify-between">
          <span className="text-xs text-slate-600">
            Jainam ERP • Poly Bag Weight & Gauge Precision Engine
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-stone-800 hover:bg-stone-900 text-[#FAF8F5] text-xs font-bold rounded-xl cursor-pointer transition-colors shadow-2xs"
          >
            Close Calculator
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
