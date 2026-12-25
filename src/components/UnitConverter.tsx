import React, { useState, useMemo } from 'react';
import { ArrowRightLeft, Copy, Check, RotateCcw } from 'lucide-react';

type UnitKey = 'kg' | 'gram' | 'nos' | 'pcs' | 'box' | 'roll' | 'meter' | 'liter';

interface UnitMeta {
  key: UnitKey;
  label: string;
  group: 'weight' | 'count' | 'length' | 'volume';
  short: string;
}

const UNITS: UnitMeta[] = [
  { key: 'kg', label: 'Kilogram (Kg)', group: 'weight', short: 'Kg' },
  { key: 'gram', label: 'Gram (g)', group: 'weight', short: 'g' },
  { key: 'nos', label: 'Numbers (Nos)', group: 'count', short: 'Nos' },
  { key: 'pcs', label: 'Pieces (Pcs)', group: 'count', short: 'Pcs' },
  { key: 'box', label: 'Box / Carton', group: 'count', short: 'Box' },
  { key: 'roll', label: 'Roll / Reel', group: 'count', short: 'Roll' },
  { key: 'meter', label: 'Meter (m)', group: 'length', short: 'm' },
  { key: 'liter', label: 'Liter (L)', group: 'volume', short: 'L' },
];

export const UnitConverter: React.FC = () => {
  const [inputValue, setInputValue] = useState<string>('1');
  const [fromUnit, setFromUnit] = useState<UnitKey>('kg');
  const [toUnit, setToUnit] = useState<UnitKey>('gram');
  const [copied, setCopied] = useState(false);

  // Configurable business conversion factors (editable for any industry!)
  const [gramsPerPc, setGramsPerPc] = useState<string>('25'); // 1 Pc/Nos = X Grams
  const [pcsPerBox, setPcsPerBox] = useState<string>('100'); // 1 Box = X Pcs
  const [metersPerRoll, setMetersPerRoll] = useState<string>('500'); // 1 Roll = X Meters
  const [gramsPerRoll, setGramsPerRoll] = useState<string>('10000'); // 1 Roll = X Grams
  const [gramsPerMeter, setGramsPerMeter] = useState<string>('20'); // 1 Meter = X Grams
  const [densityKgPerLiter, setDensityKgPerLiter] = useState<string>('1'); // 1 Liter = X Kg

  // Optional sheet/film thickness quick converter
  const [micronInput, setMicronInput] = useState<string>('75');
  const [gaugeInput, setGaugeInput] = useState<string>('300');

  const factors = useMemo(() => {
    const gPc = Math.max(0.0001, parseFloat(gramsPerPc) || 1);
    const pBox = Math.max(0.0001, parseFloat(pcsPerBox) || 1);
    const mRoll = Math.max(0.0001, parseFloat(metersPerRoll) || 1);
    const gRoll = Math.max(0.0001, parseFloat(gramsPerRoll) || 1);
    const gMeter = Math.max(0.0001, parseFloat(gramsPerMeter) || 1);
    const dKgL = Math.max(0.0001, parseFloat(densityKgPerLiter) || 1);

    // Express every unit in grams as the universal bridge
    const toGrams: Record<UnitKey, number> = {
      gram: 1,
      kg: 1000,
      nos: gPc,
      pcs: gPc,
      box: gPc * pBox,
      roll: gRoll,
      meter: gMeter,
      liter: dKgL * 1000,
    };

    return { toGrams, gPc, pBox, mRoll, gRoll, gMeter, dKgL };
  }, [gramsPerPc, pcsPerBox, metersPerRoll, gramsPerRoll, gramsPerMeter, densityKgPerLiter]);

  const numericValue = Math.max(0, parseFloat(inputValue) || 0);

  const convert = (val: number, src: UnitKey, dst: UnitKey): number => {
    if (src === dst) return val;
    if ((src === 'nos' && dst === 'pcs') || (src === 'pcs' && dst === 'nos')) return val;
    if (src === 'roll' && dst === 'meter') return val * factors.mRoll;
    if (src === 'meter' && dst === 'roll') return val / factors.mRoll;
    const grams = val * factors.toGrams[src];
    return grams / factors.toGrams[dst];
  };

  const result = convert(numericValue, fromUnit, toUnit);
  const fromMeta = UNITS.find((u) => u.key === fromUnit) || UNITS[0];
  const toMeta = UNITS.find((u) => u.key === toUnit) || UNITS[1];

  const handleSwap = () => {
    setFromUnit(toUnit);
    setToUnit(fromUnit);
  };

  const handleCopy = () => {
    const formatted = `${numericValue} ${fromMeta.short} = ${Number(result.toFixed(4))} ${toMeta.short}`;
    navigator.clipboard.writeText(formatted);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleReset = () => {
    setInputValue('1');
    setFromUnit('kg');
    setToUnit('gram');
    setGramsPerPc('25');
    setPcsPerBox('100');
    setMetersPerRoll('500');
    setGramsPerRoll('10000');
    setGramsPerMeter('20');
    setDensityKgPerLiter('1');
  };

  const formatOut = (n: number): string => {
    if (!isFinite(n)) return '0';
    if (Math.abs(n) >= 1000) return n.toLocaleString('en-IN', { maximumFractionDigits: 3 });
    return Number(n.toFixed(4)).toString();
  };

  return (
    <div className="space-y-6 pb-12 max-w-5xl mx-auto">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#243333] text-white flex items-center justify-center shrink-0">
            <ArrowRightLeft className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
              Unit Converter
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Convert between Kg, Gram, Nos, Pcs, Box, Roll, Meter &amp; Liter with custom item factors
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Defaults</span>
        </button>
      </div>

      {/* Main Converter Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-end">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Value</label>
            <input
              type="number"
              step="0.001"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="w-full px-3.5 py-2.5 text-base font-mono font-semibold tabular-nums bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#243333]"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">From Unit</label>
            <select
              value={fromUnit}
              onChange={(e) => setFromUnit(e.target.value as UnitKey)}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#243333]"
            >
              {UNITS.map((u) => (
                <option key={u.key} value={u.key}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={handleSwap}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
              title="Swap units"
              aria-label="Swap units"
            >
              <ArrowRightLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">To Unit</label>
            <select
              value={toUnit}
              onChange={(e) => setToUnit(e.target.value as UnitKey)}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#243333]"
            >
              {UNITS.map((u) => (
                <option key={u.key} value={u.key}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Highlighted Output */}
        <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs text-slate-500 block">Converted Result</span>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {formatOut(numericValue)} {fromMeta.short}{' '}
              <span className="text-slate-400 font-normal">=</span>{' '}
              <span className="text-[#C87D4B]">{formatOut(result)}</span> {toMeta.short}
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#243333] hover:bg-[#1A2626] rounded-lg cursor-pointer self-start sm:self-auto"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        {/* Live Conversion Matrix across ALL 8 units */}
        <div>
          <h3 className="text-xs font-semibold text-slate-700 mb-2.5">
            Instant Equivalence ({formatOut(numericValue)} {fromMeta.short})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {UNITS.map((u) => {
              const val = convert(numericValue, fromUnit, u.key);
              const isTarget = u.key === toUnit;
              return (
                <button
                  key={u.key}
                  type="button"
                  onClick={() => setToUnit(u.key)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    isTarget
                      ? 'bg-[#243333] text-white border-[#243333]'
                      : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-900'
                  }`}
                >
                  <span className={`text-[11px] block ${isTarget ? 'text-slate-300' : 'text-slate-500'}`}>
                    {u.label}
                  </span>
                  <span className="text-sm font-bold font-mono tabular-nums mt-0.5 block">
                    {formatOut(val)} {u.short}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Custom Conversion Ratios */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Custom Conversion Factors</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Adjust ratios to match your exact product specs (hardware, textiles, FMCG, chemicals, electronics, or packaging).
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-medium text-slate-600 mb-1">1 Pc / Nos = (Grams)</label>
            <input
              type="number"
              step="0.1"
              value={gramsPerPc}
              onChange={(e) => setGramsPerPc(e.target.value)}
              className="w-full px-3 py-2 font-mono tabular-nums border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-600 mb-1">1 Box = (Pcs / Nos)</label>
            <input
              type="number"
              step="1"
              value={pcsPerBox}
              onChange={(e) => setPcsPerBox(e.target.value)}
              className="w-full px-3 py-2 font-mono tabular-nums border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-600 mb-1">1 Roll = (Meters)</label>
            <input
              type="number"
              step="1"
              value={metersPerRoll}
              onChange={(e) => setMetersPerRoll(e.target.value)}
              className="w-full px-3 py-2 font-mono tabular-nums border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-600 mb-1">1 Roll = (Grams)</label>
            <input
              type="number"
              step="10"
              value={gramsPerRoll}
              onChange={(e) => setGramsPerRoll(e.target.value)}
              className="w-full px-3 py-2 font-mono tabular-nums border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-600 mb-1">1 Meter = (Grams)</label>
            <input
              type="number"
              step="0.5"
              value={gramsPerMeter}
              onChange={(e) => setGramsPerMeter(e.target.value)}
              className="w-full px-3 py-2 font-mono tabular-nums border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-600 mb-1">1 Liter = (Kg Density)</label>
            <input
              type="number"
              step="0.01"
              value={densityKgPerLiter}
              onChange={(e) => setDensityKgPerLiter(e.target.value)}
              className="w-full px-3 py-2 font-mono tabular-nums border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        {/* Optional Thickness Helper */}
        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            <span className="font-semibold text-slate-700">Thickness Reference:</span> 1 Micron = 4 Gauge (optional)
          </div>
          <div className="flex items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5">
              <span className="text-slate-500">Micron</span>
              <input
                type="number"
                value={micronInput}
                onChange={(e) => {
                  const v = e.target.value;
                  setMicronInput(v);
                  const n = parseFloat(v);
                  if (!isNaN(n)) setGaugeInput(String(Math.round(n * 4)));
                }}
                className="w-20 px-2 py-1 font-mono tabular-nums border border-slate-200 rounded-md text-right"
              />
            </label>
            <span className="text-slate-300">↔</span>
            <label className="flex items-center gap-1.5">
              <span className="text-slate-500">Gauge</span>
              <input
                type="number"
                value={gaugeInput}
                onChange={(e) => {
                  const v = e.target.value;
                  setGaugeInput(v);
                  const n = parseFloat(v);
                  if (!isNaN(n)) setMicronInput((n / 4).toFixed(2));
                }}
                className="w-20 px-2 py-1 font-mono tabular-nums border border-slate-200 rounded-md text-right"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
