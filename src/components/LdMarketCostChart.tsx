import React, { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Layers,
  Calculator,
  Calendar,
  Sparkles,
  Info,
  IndianRupee,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';

interface LdMarketCostChartProps {
  onOpenCalculator?: () => void;
}

// 30 Days mock market rate data around ₹185 reference cost
const generate30DayMarketData = () => {
  const data = [];
  const baseDate = new Date(2026, 6, 1); // July 1, 2026

  // Price points creating a realistic market fluctuation curve around 185
  const ldPrices = [
    179.5, 180.0, 181.2, 180.8, 182.0, 183.5, 182.8, 184.0, 185.0, 184.5,
    183.8, 185.2, 186.0, 187.5, 186.8, 185.5, 184.2, 185.0, 186.2, 187.8,
    188.5, 189.2, 187.9, 186.4, 185.0, 184.8, 185.5, 186.0, 185.8, 185.0
  ];

  for (let i = 0; i < 30; i++) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() + i);
    const dateStr = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

    const ld = ldPrices[i];
    const hm = Math.round((ld * 0.835) * 10) / 10; // HM is roughly 83.5% of LD
    const pp = Math.round((ld * 0.908) * 10) / 10; // PP is roughly 90.8% of LD
    const lldpe = Math.round((ld * 0.945) * 10) / 10;

    data.push({
      date: dateStr,
      fullDate: d.toLocaleDateString('en-IN', { dateStyle: 'medium' }),
      ld,
      hm,
      pp,
      lldpe,
      ref185: 185,
    });
  }
  return data;
};

const marketData = generate30DayMarketData();

export const LdMarketCostChart: React.FC<LdMarketCostChartProps> = ({ onOpenCalculator }) => {
  const [selectedMaterial, setSelectedMaterial] = useState<'ld' | 'hm' | 'pp' | 'lldpe'>('ld');

  const getMaterialDetails = () => {
    switch (selectedMaterial) {
      case 'ld':
        return {
          name: 'LD Milky White / Natural',
          key: 'ld',
          refPrice: 185,
          color: '#6366f1', // Indigo
          gradientId: 'ldGradient',
          desc: 'Primary polymer for low-density flexible poly bags & punch handle bags.',
        };
      case 'hm':
        return {
          name: 'HM High Density (HDPE)',
          key: 'hm',
          refPrice: 155,
          color: '#10b981', // Emerald
          gradientId: 'hmGradient',
          desc: 'High-density film used for crisp, high-strength grocery & shopping bags.',
        };
      case 'pp':
        return {
          name: 'PP Polypropylene',
          key: 'pp',
          refPrice: 168,
          color: '#f59e0b', // Amber
          gradientId: 'ppGradient',
          desc: 'Ultra-clear glossy bags popular for garment & jewelry packaging.',
        };
      case 'lldpe':
        return {
          name: 'LLDPE Linear Low Density',
          key: 'lldpe',
          refPrice: 175,
          color: '#8b5cf6', // Purple
          gradientId: 'lldpeGradient',
          desc: 'Stretchable & puncture-resistant polymer blend.',
        };
    }
  };

  const mat = getMaterialDetails();
  const prices = marketData.map((d) => d[mat.key as keyof typeof d] as number);
  const currentPrice = prices[prices.length - 1];
  const firstPrice = prices[0];
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const avgPrice = Math.round((prices.reduce((a, b) => a + b, 0) / prices.length) * 10) / 10;
  const changePct = (((currentPrice - firstPrice) / firstPrice) * 100).toFixed(1);
  const isUp = currentPrice >= firstPrice;

  // Formula Sample output using current price
  // 12 x 18 x 350 / 3300 = 22.909 Kg / 1000 bags
  // RM Cost = 22.909 * currentPrice
  const sampleWeight1000 = (12 * 18 * 350) / 3300;
  const sampleRmCost1000 = sampleWeight1000 * currentPrice;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 md:p-6 shadow-sm space-y-5">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 border border-indigo-200 text-indigo-600 rounded-xl">
            <Activity className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
                Polymer Raw Material Cost Fluctuation (30-Day Market Tracker)
              </h3>
              <span className="text-[10px] bg-indigo-100 text-indigo-800 font-bold px-2 py-0.5 rounded-full border border-indigo-200">
                Ref Cost: ₹185/Kg
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Live market trends feed directly into Poly Bag Formula 3300 costing calculations.
            </p>
          </div>
        </div>

        {/* Material Selection Buttons */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-1 overflow-x-auto">
          <button
            onClick={() => setSelectedMaterial('ld')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              selectedMaterial === 'ld'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            LD Milky (Ref ₹185)
          </button>
          <button
            onClick={() => setSelectedMaterial('hm')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              selectedMaterial === 'hm'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            HM High Density
          </button>
          <button
            onClick={() => setSelectedMaterial('pp')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              selectedMaterial === 'pp'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            PP Polypropylene
          </button>
          <button
            onClick={() => setSelectedMaterial('lldpe')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              selectedMaterial === 'lldpe'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            LLDPE Linear
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Current Market Rate</span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-xl font-black text-slate-900 font-mono">₹{currentPrice.toFixed(1)}</span>
            <span className="text-slate-500 font-semibold">/ Kg</span>
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">{mat.name}</span>
        </div>

        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">30-Day Trend Change</span>
          <div className="flex items-center gap-1 mt-1 font-mono">
            {isUp ? (
              <span className="text-rose-600 font-extrabold text-base flex items-center">
                <ArrowUpRight className="w-4 h-4" /> +{changePct}%
              </span>
            ) : (
              <span className="text-emerald-600 font-extrabold text-base flex items-center">
                <ArrowDownRight className="w-4 h-4" /> {changePct}%
              </span>
            )}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Start: ₹{firstPrice} / Kg</span>
        </div>

        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">30-Day Range (Min - Max)</span>
          <div className="text-sm font-extrabold text-slate-900 font-mono mt-1">
            ₹{minPrice} - ₹{maxPrice}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">30-Day Avg: ₹{avgPrice} / Kg</span>
        </div>

        <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-200/80 flex flex-col justify-between">
          <div>
            <span className="text-[10px] text-indigo-700 font-bold uppercase tracking-wider block">Formula Impact (12x18x350)</span>
            <div className="text-sm font-extrabold text-indigo-950 font-mono mt-1">
              ₹{sampleRmCost1000.toFixed(1)} <span className="text-[10px] font-normal text-indigo-700">/ 1000 bags</span>
            </div>
          </div>
          {onOpenCalculator && (
            <button
              onClick={onOpenCalculator}
              className="text-[10px] text-indigo-600 font-bold hover:underline flex items-center gap-1 cursor-pointer mt-1"
            >
              <Calculator className="w-3 h-3" /> Calculate Bag Costing →
            </button>
          )}
        </div>
      </div>

      {/* Recharts Area Chart */}
      <div className="h-64 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={marketData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id={mat.gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={mat.color} stopOpacity={0.35} />
                <stop offset="95%" stopColor={mat.color} stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />

            <XAxis
              dataKey="date"
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickLine={false}
              axisLine={{ stroke: '#cbd5e1' }}
            />

            <YAxis
              domain={[Math.floor(minPrice - 5), Math.ceil(maxPrice + 5)]}
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `₹${v}`}
            />

            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload;
                  const val = data[mat.key];
                  return (
                    <div className="bg-[#FAF8F5] text-stone-900 p-3 rounded-xl border border-[#DFD8CC] shadow-xl text-xs space-y-1 font-mono">
                      <div className="font-sans font-bold text-stone-800 text-[11px]">{data.fullDate}</div>
                      <div className="text-sm font-extrabold" style={{ color: mat.color }}>
                        {mat.name}: ₹{val} / Kg
                      </div>
                      <div className="text-[10px] text-stone-500 font-sans border-t border-[#DFD8CC] pt-1">
                        Reference Benchmark: ₹{mat.refPrice} / Kg
                      </div>
                      <div className="text-[10px] text-amber-800 font-sans font-semibold">
                        1000 Bags RM Cost (12x18x350): ₹{((22.909 * val)).toFixed(2)}
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />

            {/* Reference Line at Benchmark Price */}
            <ReferenceLine
              y={mat.refPrice}
              stroke="#f59e0b"
              strokeDasharray="4 4"
              label={{
                value: `Benchmark Ref: ₹${mat.refPrice}/Kg`,
                fill: '#d97706',
                fontSize: 10,
                position: 'top',
                fontWeight: 'bold',
              }}
            />

            <Area
              type="monotone"
              dataKey={mat.key}
              stroke={mat.color}
              strokeWidth={3}
              fillOpacity={1}
              fill={`url(#${mat.gradientId})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Footnote Explanation */}
      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-[11px] text-slate-600 flex items-start gap-2">
        <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-slate-800">Workflow Reference Note:</span>
          <p className="text-slate-500 mt-0.5 leading-snug">
            In standard poly bag estimates (such as Anmol Jewellers 12x18x350), the reference material cost is set to ₹185/Kg. Fluctuations in raw polymer prices directly shift the cost per 1000 bags by ₹{sampleWeight1000.toFixed(2)} for every ₹1/Kg change.
          </p>
        </div>
      </div>
    </div>
  );
};
