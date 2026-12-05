import React, { useState } from 'react';
import {
  Calculator,
  ArrowRightLeft,
  RefreshCw,
  Layers,
  Scale,
  Sparkles,
  Zap,
  Info,
  Package,
  CheckCircle2,
  Sliders,
  DollarSign,
  TrendingUp,
  FileSpreadsheet,
} from 'lucide-react';
import { formatCurrency, formatNumber } from '../utils/formatters';

interface PolymerDensity {
  id: string;
  name: string;
  density: number; // in g/cm3
  defaultGauge: number;
  description: string;
}

const POLYMER_MATERIALS: PolymerDensity[] = [
  {
    id: 'ldpe',
    name: 'LDPE / LLDPE (Low Density)',
    density: 0.92,
    defaultGauge: 300,
    description: 'Flexible, high impact strength, standard printed carry bags & liner pouches',
  },
  {
    id: 'hdpe',
    name: 'HM-HDPE (High Molecular)',
    density: 0.95,
    defaultGauge: 120,
    description: 'High tensile strength, crinkly texture, thin grocery bags & trash liners',
  },
  {
    id: 'pp',
    name: 'PP (Polypropylene)',
    density: 0.9,
    defaultGauge: 160,
    description: 'High gloss, crystal clear packaging for garments, textiles & confectionery',
  },
  {
    id: 'bopp',
    name: 'BOPP (Biaxially Oriented PP)',
    density: 0.91,
    defaultGauge: 100,
    description: 'Reverse printed laminate film pouches, barrier packaging',
  },
  {
    id: 'bio',
    name: 'Compostable PLA / PBAT',
    density: 1.25,
    defaultGauge: 200,
    description: 'Certified biodegradable organic polymer compound bags',
  },
];

export const UnitConverter: React.FC = () => {
  // Packaging Conversion State
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>('ldpe');
  const [customDensity, setCustomDensity] = useState<number>(0.92);
  const [bagWidth, setBagWidth] = useState<number>(12); // inches
  const [bagLength, setBagLength] = useState<number>(18); // inches
  const [bagGusset, setBagGusset] = useState<number>(0); // inches (side/bottom)
  const [bagGauge, setBagGauge] = useState<number>(300); // 300 Gauge
  const [bagMicron, setBagMicron] = useState<number>(75); // 75 Micron
  const [bagType, setBagType] = useState<'flat' | 'gusseted' | 'd_cut'>('flat');

  // Converter input values
  const [inputWeightKg, setInputWeightKg] = useState<number>(100);
  const [inputTargetPcs, setInputTargetPcs] = useState<number>(5000);

  // Costing inputs
  const [rmRatePerKg, setRmRatePerKg] = useState<number>(185);
  const [printingPer1000, setPrintingPer1000] = useState<number>(650);
  const [wastagePercent, setWastagePercent] = useState<number>(3);

  // Dispatched Gauge Reverse Verification
  const [dispatchedKg, setDispatchedKg] = useState<number>(113.5);
  const [dispatchedPcs, setDispatchedPcs] = useState<number>(5040);

  // Active density
  const currentMaterial = POLYMER_MATERIALS.find((m) => m.id === selectedMaterialId) || POLYMER_MATERIALS[0];
  const activeDensity = selectedMaterialId === 'custom' ? customDensity : currentMaterial.density;

  // Handle Gauge change ➔ update Micron
  const handleGaugeChange = (val: number) => {
    setBagGauge(val);
    setBagMicron(parseFloat((val / 4).toFixed(2)));
  };

  // Handle Micron change ➔ update Gauge
  const handleMicronChange = (val: number) => {
    setBagMicron(val);
    setBagGauge(Math.round(val * 4));
  };

  // Single Bag Weight Calculation (Accurate Polymer Physics Formula):
  // Total Width Area = Width + (Gusset * 2 for 4 sides or Gusset * 1 depending on gusset type)
  // Single bag area (sq inches) = (Width + bagGusset) * bagLength * 2 (both front and back layers)
  // Sq inches to Sq cm = areaInches * 6.4516
  // Thickness in cm = (Micron / 10000)
  // Volume in cm3 = Area in cm2 * Thickness in cm
  // Weight in grams = Volume in cm3 * Density (g/cm3)
  const totalWidthInches = bagWidth + (bagGusset > 0 ? bagGusset : 0);
  const singleBagAreaSqCm = totalWidthInches * bagLength * 2 * 6.4516;
  const thicknessCm = bagMicron / 10000;
  const singleBagWeightGrams = Math.max(0.001, singleBagAreaSqCm * thicknessCm * activeDensity);

  // Pcs per 1 Kg
  const pcsPerKg = Math.max(0.1, 1000 / singleBagWeightGrams);

  // Dynamic Conversions
  const calculatedPcsFromKg = Math.round(inputWeightKg * pcsPerKg);
  const calculatedKgFromPcs = parseFloat(((inputTargetPcs * singleBagWeightGrams) / 1000).toFixed(3));

  // 1000 Bags Weight in Kg
  const weightPer1000BagsKg = parseFloat(((singleBagWeightGrams * 1000) / 1000).toFixed(4));

  // Costing calculations
  const rawMaterialCost1000 = weightPer1000BagsKg * rmRatePerKg;
  const subtotalCost1000 = rawMaterialCost1000 + printingPer1000;
  const basicCost1000WithWastage = subtotalCost1000 * (1 + wastagePercent / 100);
  const costPerSingleBag = basicCost1000WithWastage / 1000;
  const totalCostForTargetPcs = inputTargetPcs * costPerSingleBag;
  const totalCostWithGst18 = totalCostForTargetPcs * 1.18;

  // Dispatched Gauge Reverse Calculation
  const dispatchTotalGrams = dispatchedKg * 1000;
  const actualGramsPerPc = dispatchedPcs > 0 ? dispatchTotalGrams / dispatchedPcs : 0;
  const calculatedActualGauge =
    bagWidth > 0 && bagLength > 0
      ? (actualGramsPerPc * 3300) / (totalWidthInches * bagLength)
      : 0;
  const calculatedActualMicron = calculatedActualGauge / 4;

  const loadPreset = (preset: {
    materialId: string;
    width: number;
    length: number;
    gusset: number;
    gauge: number;
    rmRate: number;
    printRate: number;
  }) => {
    setSelectedMaterialId(preset.materialId);
    setBagWidth(preset.width);
    setBagLength(preset.length);
    setBagGusset(preset.gusset);
    handleGaugeChange(preset.gauge);
    setRmRatePerKg(preset.rmRate);
    setPrintingPer1000(preset.printRate);
  };

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="bg-slate-900 text-white p-6 rounded-3xl border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3.5 bg-indigo-600/30 border border-indigo-400/40 text-indigo-300 rounded-2xl">
            <Calculator className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-black text-white tracking-tight">
                Flexible Packaging Conversion & Polymer Weight Engine
              </h2>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-mono px-2.5 py-0.5 rounded-full border border-emerald-500/30 font-black">
                Kg ↔ Pcs by Micron/Gauge
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Dynamic conversion between kilograms and pieces based on polymer density, gauge thickness, and bag dimensions.
            </p>
          </div>
        </div>

        {/* Quick Industry Presets */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() =>
              loadPreset({
                materialId: 'ldpe',
                width: 12,
                length: 18,
                gusset: 0,
                gauge: 300,
                rmRate: 185,
                printRate: 650,
              })
            }
            className="px-3 py-1.5 bg-indigo-950/80 hover:bg-indigo-900 text-indigo-200 border border-indigo-800 rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            12×18" LDPE (300G)
          </button>
          <button
            type="button"
            onClick={() =>
              loadPreset({
                materialId: 'hdpe',
                width: 8,
                length: 12,
                gusset: 2,
                gauge: 120,
                rmRate: 175,
                printRate: 400,
              })
            }
            className="px-3 py-1.5 bg-indigo-950/80 hover:bg-indigo-900 text-indigo-200 border border-indigo-800 rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            8×12" HM Grocery (120G)
          </button>
          <button
            type="button"
            onClick={() =>
              loadPreset({
                materialId: 'pp',
                width: 10,
                length: 14,
                gusset: 0,
                gauge: 160,
                rmRate: 195,
                printRate: 500,
              })
            }
            className="px-3 py-1.5 bg-indigo-950/80 hover:bg-indigo-900 text-indigo-200 border border-indigo-800 rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            10×14" PP Liner (160G)
          </button>
        </div>
      </div>

      {/* Main Grid: Parameters on Left & Dynamic Outputs on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Material & Specification Inputs */}
        <div className="lg:col-span-6 space-y-4">
          {/* Card 1: Polymer Material & Density */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
            <h3 className="font-black text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-indigo-600" />
              1. Polymer Material & Density Specifications
            </h3>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">Select Polymer Type</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {POLYMER_MATERIALS.map((mat) => (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() => {
                      setSelectedMaterialId(mat.id);
                      handleGaugeChange(mat.defaultGauge);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      selectedMaterialId === mat.id
                        ? 'border-indigo-600 bg-indigo-50/80 shadow-2xs'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-black text-xs text-slate-900">{mat.name}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{mat.description}</div>
                    </div>
                    <div className="text-[10px] font-mono font-bold text-indigo-700 mt-2">
                      Density: {mat.density} g/cm³
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Dimensions: Width, Length, Gusset */}
            <div className="pt-2 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Bag Dimensions (Inches)</span>
                <span className="text-[10px] text-slate-400 font-mono">Formula: W × L × Gauge</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Width (in)</label>
                  <input
                    type="number"
                    step="0.25"
                    value={bagWidth}
                    onChange={(e) => setBagWidth(Math.max(0.1, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono text-slate-900 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Length / Ht (in)</label>
                  <input
                    type="number"
                    step="0.25"
                    value={bagLength}
                    onChange={(e) => setBagLength(Math.max(0.1, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono text-slate-900 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Gusset / Lip (in)</label>
                  <input
                    type="number"
                    step="0.25"
                    value={bagGusset}
                    onChange={(e) => setBagGusset(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono text-slate-900 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Thickness: Micron & Gauge synchronized inputs */}
            <div className="pt-2 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Thickness (Bi-directional Sync)</span>
                <span className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full font-bold">
                  1 Micron = 4 Gauge
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600">Micron (µm)</label>
                  <input
                    type="number"
                    step="1"
                    value={bagMicron}
                    onChange={(e) => handleMicronChange(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-black font-mono text-indigo-700 text-sm"
                  />
                  <span className="text-[10px] text-slate-400 block">Common: 25, 50, 75, 100 µ</span>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600">Gauge (G)</label>
                  <input
                    type="number"
                    step="10"
                    value={bagGauge}
                    onChange={(e) => handleGaugeChange(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-black font-mono text-indigo-700 text-sm"
                  />
                  <span className="text-[10px] text-slate-400 block">Common: 100, 200, 300, 400G</span>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Costing Parameters */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3">
            <h3 className="font-black text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-emerald-600" />
              2. Raw Material Rates & Manufacturing Overhead
            </h3>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="block text-slate-600 font-bold mb-1">RM Rate (₹/Kg)</label>
                <input
                  type="number"
                  value={rmRatePerKg}
                  onChange={(e) => setRmRatePerKg(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-bold mb-1">Printing (₹/1000)</label>
                <input
                  type="number"
                  value={printingPer1000}
                  onChange={(e) => setPrintingPer1000(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-bold mb-1">Mfg Wastage (%)</label>
                <input
                  type="number"
                  value={wastagePercent}
                  onChange={(e) => setWastagePercent(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Dynamic Real-time Calculations & Bidirectional Convertors */}
        <div className="lg:col-span-6 space-y-4">
          {/* Card 3: Derived Physics Yield Specs */}
          <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 shadow-xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <span className="text-xs font-black uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Unit Yield & Piece Weight Matrix
              </span>
              <span className="text-[10px] font-mono bg-indigo-500/30 text-indigo-200 px-2 py-0.5 rounded-full border border-indigo-400/30">
                Density: {activeDensity} g/cm³
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-slate-950/70 p-3 rounded-2xl border border-slate-800 space-y-1">
                <span className="text-[10px] text-slate-400 block font-medium">Single Bag Weight</span>
                <div className="text-lg font-black text-amber-300 font-mono">
                  {singleBagWeightGrams.toFixed(2)} <span className="text-xs font-normal text-slate-400">g</span>
                </div>
              </div>

              <div className="bg-slate-950/70 p-3 rounded-2xl border border-slate-800 space-y-1">
                <span className="text-[10px] text-slate-400 block font-medium">Pieces per 1 Kg</span>
                <div className="text-lg font-black text-emerald-400 font-mono">
                  {pcsPerKg.toFixed(1)} <span className="text-xs font-normal text-slate-400">pcs/kg</span>
                </div>
              </div>

              <div className="bg-slate-950/70 p-3 rounded-2xl border border-slate-800 space-y-1 sm:col-span-1 col-span-2">
                <span className="text-[10px] text-slate-400 block font-medium">1000 Bags Weight</span>
                <div className="text-lg font-black text-sky-400 font-mono">
                  {weightPer1000BagsKg.toFixed(3)} <span className="text-xs font-normal text-slate-400">kg</span>
                </div>
              </div>
            </div>

            {/* Formula Explanation box */}
            <div className="p-3 bg-slate-950/80 rounded-2xl border border-slate-800 text-[11px] font-mono text-slate-300 space-y-1">
              <div className="text-slate-400 font-bold font-sans">Formula Breakdown:</div>
              <p className="text-indigo-300">
                Area = ({bagWidth}" + {bagGusset}") × {bagLength}" × 2 layers = {(totalWidthInches * bagLength * 2).toFixed(1)} sq.in
              </p>
              <p className="text-slate-300">
                1000 Bags Wt = {weightPer1000BagsKg} kg | Cost per Pc = <strong className="text-emerald-400">₹{costPerSingleBag.toFixed(3)}</strong>
              </p>
            </div>
          </div>

          {/* Card 4: Bidirectional Interactive Converters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Converter A: Given Kg ➔ Calculate Pcs */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="font-black text-slate-800 text-xs flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-indigo-600" />
                  Given Kg ➔ Get Pcs
                </span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                  Buy Weight
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Total Weight (Kg)</label>
                <input
                  type="number"
                  value={inputWeightKg}
                  onChange={(e) => setInputWeightKg(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono text-xs"
                />
              </div>

              <div className="p-3 bg-indigo-950 text-white rounded-xl space-y-1">
                <span className="text-[10px] text-slate-300 block">Output Quantity:</span>
                <div className="text-lg font-black text-emerald-400 font-mono">
                  {formatNumber(calculatedPcsFromKg, 0)} Pcs
                </div>
                <div className="text-[10px] text-indigo-200">
                  Total RM Cost: ₹{Math.round(inputWeightKg * rmRatePerKg).toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {/* Converter B: Given Target Pcs ➔ Calculate Required Kg */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="font-black text-slate-800 text-xs flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-purple-600" />
                  Given Pcs ➔ Get Kg
                </span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700">
                  Target Order
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Order Quantity (Pcs)</label>
                <input
                  type="number"
                  value={inputTargetPcs}
                  onChange={(e) => setInputTargetPcs(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold font-mono text-xs"
                />
              </div>

              <div className="p-3 bg-purple-950 text-white rounded-xl space-y-1">
                <span className="text-[10px] text-slate-300 block">Required Polymer Weight:</span>
                <div className="text-lg font-black text-amber-300 font-mono">
                  {formatNumber(calculatedKgFromPcs, 2)} Kg
                </div>
                <div className="text-[10px] text-purple-200">
                  Total Job Cost: ₹{Math.round(totalCostForTargetPcs).toLocaleString('en-IN')}
                </div>
              </div>
            </div>
          </div>

          {/* Card 5: Dispatched Gauge Reverse Quality Control */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="font-black text-slate-800 text-xs flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-amber-600" />
                Dispatched Gauge Reverse Quality Verification
              </span>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800">
                QC Check
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="block text-[11px] text-slate-500 font-bold mb-1">Delivered Wt (Kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={dispatchedKg}
                  onChange={(e) => setDispatchedKg(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 font-bold mb-1">Delivered Pcs</label>
                <input
                  type="number"
                  value={dispatchedPcs}
                  onChange={(e) => setDispatchedPcs(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold font-mono"
                />
              </div>
            </div>

            <div className="p-3 bg-amber-950 text-white rounded-xl flex items-center justify-between text-xs font-mono">
              <div>
                <span className="text-[10px] text-slate-300 block">Actual Dispatched Thickness:</span>
                <span className="text-base font-black text-amber-400">
                  {calculatedActualGauge.toFixed(1)} Gauge ({calculatedActualMicron.toFixed(1)} µm)
                </span>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-slate-300 block">Average Grams/Pc:</span>
                <span className="text-sm font-bold text-white">{actualGramsPerPc.toFixed(2)} g</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
