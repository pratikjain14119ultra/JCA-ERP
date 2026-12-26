import React from 'react';
import { formatCurrency } from '../../utils/formatters';
import { Calculator, Calendar, CheckCircle, Download, FileSpreadsheet, Landmark, ReceiptIndianRupee } from 'lucide-react';
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BankReconciliationReport } from '../BankReconciliationReport';

export interface CaReportsPanelProps {
  MonthlyProfitTrendSection: any;
  activeTab: any;
  bills: any;
  currentFyStartYear: any;
  customerReceivables: any;
  expenses: any;
  fyDeductibleExpenses: any;
  fyEndDateStr: any;
  fyExcessItc: any;
  fyGstBills: any;
  fyGstr1GrossInvoiceValue: any;
  fyGstr1OutputGst: any;
  fyGstr1TaxableSales: any;
  fyGstr3bExpensesInputGst: any;
  fyGstr3bExpensesTaxable: any;
  fyGstr3bMfgInputGst: any;
  fyGstr3bMfgTaxablePurchases: any;
  fyLabelStr: any;
  fyMonthlyGstData: any;
  fyNetGstPayable: any;
  fyStartDateStr: any;
  fyTotalEligibleItc: any;
  grossProfit: any;
  grossPurchasesGst: any;
  grossPurchasesNonGst: any;
  grossSalesGst: any;
  grossSalesNonGst: any;
  gstFyFilter: any;
  handleExportGstReportCsv: any;
  maintenanceExpenses: any;
  manufacturerPayables: any;
  netCashBankInHand: any;
  netGstPayableToGovt: any;
  netOperatingProfit: any;
  netProfitMarginPercent: any;
  onAddCustomerPayment: any;
  parties: any;
  salaryExpenses: any;
  setGstFyFilter: any;
  totalAssets: any;
  totalCostOfGoodsSold: any;
  totalFdInterestIncome: any;
  totalFdPrincipal: any;
  totalGrossTurnover: any;
  totalOperatingExpenses: any;
  transportExpenses: any;
  utilityExpenses: any;
}

export const CaReportsPanel: React.FC<CaReportsPanelProps> = ({ MonthlyProfitTrendSection, activeTab, bills, currentFyStartYear, customerReceivables, expenses, fyDeductibleExpenses, fyEndDateStr, fyExcessItc, fyGstBills, fyGstr1GrossInvoiceValue, fyGstr1OutputGst, fyGstr1TaxableSales, fyGstr3bExpensesInputGst, fyGstr3bExpensesTaxable, fyGstr3bMfgInputGst, fyGstr3bMfgTaxablePurchases, fyLabelStr, fyMonthlyGstData, fyNetGstPayable, fyStartDateStr, fyTotalEligibleItc, grossProfit, grossPurchasesGst, grossPurchasesNonGst, grossSalesGst, grossSalesNonGst, gstFyFilter, handleExportGstReportCsv, maintenanceExpenses, manufacturerPayables, netCashBankInHand, netGstPayableToGovt, netOperatingProfit, netProfitMarginPercent, onAddCustomerPayment, parties, salaryExpenses, setGstFyFilter, totalAssets, totalCostOfGoodsSold, totalFdInterestIncome, totalFdPrincipal, totalGrossTurnover, totalOperatingExpenses, transportExpenses, utilityExpenses }) => {
  return (
    <>
      {activeTab === 'pnl' && (
        <div className="space-y-6">
          {/* Recharts Monthly Profit Trend Section */}
          <MonthlyProfitTrendSection bills={bills} expenses={expenses} />

          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Jainam ERP — Statement of Profit & Loss</h3>
                <p className="text-xs text-slate-500">Comprehensive CA Income, Expenses & Bank FD Interest Breakdown</p>
              </div>
              <div className="text-right">
                <span className="text-xs font-semibold text-slate-500">Net Business Profit Margin</span>
                <div className="text-xl font-extrabold text-emerald-600">
                  {netProfitMarginPercent.toFixed(2)}%
                </div>
              </div>
            </div>

            {/* Income & Cost Grid */}
            <div className="grid md:grid-cols-2 gap-6">
              {/* Sales Revenue */}
              <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
                <div className="flex items-center justify-between font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">
                  <span>1. Gross Sales Turnover</span>
                  <span className="text-emerald-700">{formatCurrency(totalGrossTurnover)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 pl-3">
                  <span>• GST Tax Invoices Sales</span>
                  <span className="font-semibold">{formatCurrency(grossSalesGst)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 pl-3">
                  <span>• Non-GST Estimates Sales</span>
                  <span className="font-semibold">{formatCurrency(grossSalesNonGst)}</span>
                </div>
              </div>

              {/* COGS Purchases */}
              <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
                <div className="flex items-center justify-between font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">
                  <span>2. Cost of Goods Sold (Purchases)</span>
                  <span className="text-purple-700">{formatCurrency(totalCostOfGoodsSold)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 pl-3">
                  <span>• Mill GST Purchases</span>
                  <span className="font-semibold">{formatCurrency(grossPurchasesGst)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 pl-3">
                  <span>• Direct Non-GST Purchases</span>
                  <span className="font-semibold">{formatCurrency(grossPurchasesNonGst)}</span>
                </div>
              </div>
            </div>

            {/* Gross Trading Profit Highlight */}
            <div className="bg-indigo-50/70 p-4 rounded-2xl border border-indigo-200/80 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-indigo-900">GROSS TRADING PROFIT (Sales - Purchases)</span>
                <p className="text-[11px] text-indigo-700">Profit from manufacturing & trading bags before expenses</p>
              </div>
              <div className="text-xl font-extrabold text-indigo-950">
                {formatCurrency(grossProfit)}
              </div>
            </div>

            {/* Other Business Income (FD Interest) */}
            <div className="bg-emerald-50/80 p-4 rounded-2xl border border-emerald-200 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <Landmark className="w-4 h-4 text-emerald-700" />
                  <span className="text-xs font-bold text-emerald-950">OTHER INCOME: Bank Fixed Deposit (FD) Interest</span>
                </div>
                <p className="text-[11px] text-emerald-700 mt-0.5">Interest earned on Jainam ERP company bank reserves</p>
              </div>
              <div className="text-lg font-extrabold text-emerald-800">
                + {formatCurrency(totalFdInterestIncome)}
              </div>
            </div>

            {/* Less: Operating Expenses */}
            <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
              <div className="flex items-center justify-between font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">
                <span>3. Operating & Administrative Expenses</span>
                <span className="text-rose-700">{formatCurrency(totalOperatingExpenses)}</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-2 text-xs text-slate-600 pt-1">
                <div className="flex items-center justify-between bg-white p-2 rounded-xl border border-slate-200/60">
                  <span>Staff Salaries & Wages</span>
                  <span className="font-bold">{formatCurrency(salaryExpenses)}</span>
                </div>
                <div className="flex items-center justify-between bg-white p-2 rounded-xl border border-slate-200/60">
                  <span>Transportation & Bilty Freight</span>
                  <span className="font-bold">{formatCurrency(transportExpenses)}</span>
                </div>
                <div className="flex items-center justify-between bg-white p-2 rounded-xl border border-slate-200/60">
                  <span>Electricity & Factory Power</span>
                  <span className="font-bold">{formatCurrency(utilityExpenses)}</span>
                </div>
                <div className="flex items-center justify-between bg-white p-2 rounded-xl border border-slate-200/60">
                  <span>Machine Servicing & Maintenance</span>
                  <span className="font-bold">{formatCurrency(maintenanceExpenses)}</span>
                </div>
              </div>
            </div>

            {/* Final Net Profit Banner */}
            <div className="bg-slate-900 text-white p-5 rounded-2xl flex items-center justify-between shadow-md">
              <div>
                <span className="text-xs text-emerald-400 font-bold uppercase tracking-wider">
                  FINAL NET BUSINESS PROFIT (Trading + FD Interest - Expenses)
                </span>
                <h4 className="text-2xl font-extrabold text-white mt-0.5">
                  {formatCurrency(netOperatingProfit)}
                </h4>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400">CA Status</span>
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 mt-0.5">
                  <CheckCircle className="w-4 h-4" />
                  <span>Auditing Balanced</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CA BALANCE SHEET */}
      {activeTab === 'balancesheet' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-6">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Jainam ERP — Balance Sheet (Financial Position)</h3>
              <p className="text-xs text-slate-500">Statement of Assets, Liabilities & Capital Equity</p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* ASSETS */}
              <div className="space-y-4 border border-emerald-200 bg-emerald-50/30 p-5 rounded-2xl">
                <div className="flex items-center justify-between text-emerald-950 font-extrabold border-b border-emerald-200 pb-2">
                  <span>TOTAL BUSINESS ASSETS</span>
                  <span>{formatCurrency(totalAssets)}</span>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-slate-700">Accounts Receivable (Customer Outstandings)</span>
                    <span className="font-bold text-emerald-800">{formatCurrency(customerReceivables)}</span>
                  </div>
                  <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-slate-700">Bank Fixed Deposits (FD Principal Investments)</span>
                    <span className="font-bold text-indigo-800">{formatCurrency(totalFdPrincipal)}</span>
                  </div>
                  <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-slate-700">Estimated Cash & Bank Liquidity</span>
                    <span className="font-bold text-emerald-800">{formatCurrency(netCashBankInHand)}</span>
                  </div>
                </div>
              </div>

              {/* LIABILITIES */}
              <div className="space-y-4 border border-rose-200 bg-rose-50/30 p-5 rounded-2xl">
                <div className="flex items-center justify-between text-rose-950 font-extrabold border-b border-rose-200 pb-2">
                  <span>CURRENT LIABILITIES</span>
                  <span>{formatCurrency(manufacturerPayables + netGstPayableToGovt)}</span>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-rose-100">
                    <span className="text-slate-700">Accounts Payable (Manufacturer Dues)</span>
                    <span className="font-bold text-rose-800">{formatCurrency(manufacturerPayables)}</span>
                  </div>
                  <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-rose-100">
                    <span className="text-slate-700">Net GST Output Tax Payable to Govt</span>
                    <span className="font-bold text-rose-800">{formatCurrency(netGstPayableToGovt)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* NET WORTH EQUITY */}
            <div className="bg-slate-900 text-white p-5 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-xs text-indigo-400 font-bold">NET BUSINESS WORTH (Assets - Liabilities)</span>
                <div className="text-2xl font-extrabold text-white mt-1">
                  {formatCurrency(totalAssets - (manufacturerPayables + netGstPayableToGovt))}
                </div>
              </div>
              <div className="text-xs text-right text-slate-400">
                Calculated automatically from real billing, purchase & FD ledgers
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: FINANCIAL YEAR GST SUMMARY REPORT (GSTR-1 & GSTR-3B) */}
      {activeTab === 'gst' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-6">
            {/* Header & FY Selection Bar */}
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900">
                      Financial Year GST Summary Report
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">
                      GSTR-1 Outward Sales Tax Liability vs GSTR-3B Inward Supplies & Eligible Input Tax Credit (ITC)
                    </p>
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-3 flex-wrap w-full lg:w-auto justify-start lg:justify-end">
                {/* FY Filter Selector */}
                <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-extrabold border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setGstFyFilter('current_fy')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      gstFyFilter === 'current_fy'
                        ? 'bg-white text-indigo-950 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Current FY ({currentFyStartYear}-{(currentFyStartYear + 1).toString().slice(-2)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGstFyFilter('prev_fy')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      gstFyFilter === 'prev_fy'
                        ? 'bg-white text-indigo-950 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Prev FY ({currentFyStartYear - 1}-{currentFyStartYear.toString().slice(-2)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGstFyFilter('all')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      gstFyFilter === 'all'
                        ? 'bg-white text-indigo-950 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All Time
                  </button>
                </div>

                {/* Export Report Button */}
                <button
                  type="button"
                  onClick={handleExportGstReportCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-extrabold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Export CA Audit Report (.csv)</span>
                </button>
              </div>
            </div>

            {/* Period Badge & Quick Alert Banner */}
            <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200/80 text-xs text-slate-700 font-semibold flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>
                  Reporting Period: <strong className="text-slate-900">{fyLabelStr}</strong> ({fyStartDateStr ? `${fyStartDateStr} to ${fyEndDateStr}` : 'All Invoices & Vouchers'})
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="text-indigo-800 font-bold bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                  GSTR-1 Invoices: {fyGstBills.length}
                </span>
                <span className="text-emerald-800 font-bold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  GSTR-3B Expense Vouchers: {fyDeductibleExpenses.length}
                </span>
              </div>
            </div>

            {/* Metric KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Card 1: GSTR-1 Sales Tax Liability */}
              <div className="bg-gradient-to-br from-indigo-50/90 to-slate-50 p-5 rounded-2xl border border-indigo-200/80 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-indigo-900 uppercase tracking-wider">
                    1. GSTR-1 Outward Supplies
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-indigo-100 text-indigo-800 border border-indigo-300">
                    Sales Tax Collected
                  </span>
                </div>
                <div className="text-2xl font-black text-indigo-950">
                  {formatCurrency(fyGstr1OutputGst)}
                </div>
                <div className="pt-2 border-t border-indigo-100/80 text-[11px] text-slate-600 space-y-0.5">
                  <div className="flex justify-between">
                    <span>Taxable Sales:</span>
                    <strong className="text-slate-900">{formatCurrency(fyGstr1TaxableSales)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Gross Invoice Value:</span>
                    <strong className="text-slate-900">{formatCurrency(fyGstr1GrossInvoiceValue)}</strong>
                  </div>
                </div>
              </div>

              {/* Card 2: GSTR-3B Input Tax Credit (ITC) */}
              <div className="bg-gradient-to-br from-emerald-50/90 to-slate-50 p-5 rounded-2xl border border-emerald-200/80 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-emerald-900 uppercase tracking-wider">
                    2. GSTR-3B Eligible ITC
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                    Inward Tax Credit
                  </span>
                </div>
                <div className="text-2xl font-black text-emerald-950">
                  {formatCurrency(fyTotalEligibleItc)}
                </div>
                <div className="pt-2 border-t border-emerald-100/80 text-[11px] text-slate-600 space-y-0.5">
                  <div className="flex justify-between">
                    <span>Mfg Purchases ITC:</span>
                    <strong className="text-emerald-900">{formatCurrency(fyGstr3bMfgInputGst)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Business Expenses ITC:</span>
                    <strong className="text-emerald-900">{formatCurrency(fyGstr3bExpensesInputGst)}</strong>
                  </div>
                </div>
              </div>

              {/* Card 3: Net GST Tax Payable */}
              <div className="bg-gradient-to-br from-amber-50/90 to-slate-50 p-5 rounded-2xl border border-amber-200/80 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-amber-900 uppercase tracking-wider">
                    3. Net GST Payable / Status
                  </span>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-extrabold rounded-full border ${
                      fyNetGstPayable > 0
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                    }`}
                  >
                    {fyNetGstPayable > 0 ? 'Tax Due to Govt' : 'ITC Carryforward'}
                  </span>
                </div>
                <div className="text-2xl font-black text-amber-950">
                  {formatCurrency(fyNetGstPayable)}
                </div>
                <div className="pt-2 border-t border-amber-100/80 text-[11px] text-slate-600 space-y-0.5">
                  <div className="flex justify-between">
                    <span>Output Tax minus ITC:</span>
                    <strong className={fyNetGstPayable > 0 ? 'text-amber-900' : 'text-emerald-800'}>
                      {fyNetGstPayable > 0 ? formatCurrency(fyNetGstPayable) : '₹0 (Fully Offset)'}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Excess Credit Balance:</span>
                    <strong className="text-emerald-800">{formatCurrency(fyExcessItc)}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Detailed GSTR-1 vs GSTR-3B Computation Table */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="bg-slate-900 text-white px-4 py-3 font-extrabold text-xs flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ReceiptIndianRupee className="w-4 h-4 text-amber-300" />
                  <span>GSTR-1 & GSTR-3B Tax Filing Computation Breakdown ({fyLabelStr})</span>
                </div>
                <span className="text-[10px] text-slate-300 font-normal">
                  Standard CGST (9%) + SGST (9%) Split
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600 divide-y divide-slate-200">
                  <thead className="bg-slate-100 text-[10px] font-black text-slate-700 uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Tax Head / Return Section</th>
                      <th className="py-3 px-4 text-right">Taxable Value (₹)</th>
                      <th className="py-3 px-4 text-right">CGST (9%) (₹)</th>
                      <th className="py-3 px-4 text-right">SGST (9%) (₹)</th>
                      <th className="py-3 px-4 text-right">Total Tax (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {/* GSTR-1 Outward Sales */}
                    <tr className="bg-indigo-50/30 hover:bg-indigo-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-slate-900 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
                        <span>(A) GSTR-1 Outward Supplies (Sales)</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold">{formatCurrency(fyGstr1TaxableSales)}</td>
                      <td className="py-3.5 px-4 text-right">{formatCurrency(fyGstr1OutputGst / 2)}</td>
                      <td className="py-3.5 px-4 text-right">{formatCurrency(fyGstr1OutputGst / 2)}</td>
                      <td className="py-3.5 px-4 text-right font-extrabold text-indigo-700">{formatCurrency(fyGstr1OutputGst)}</td>
                    </tr>

                    {/* GSTR-3B Mfg Purchases */}
                    <tr className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-semibold text-slate-800 pl-8">
                        (B1) Inward Supplies — Mill Manufacturing Purchases
                      </td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyGstr3bMfgTaxablePurchases)}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyGstr3bMfgInputGst / 2)}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyGstr3bMfgInputGst / 2)}</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">{formatCurrency(fyGstr3bMfgInputGst)}</td>
                    </tr>

                    {/* GSTR-3B Business Expenses */}
                    <tr className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-semibold text-slate-800 pl-8">
                        (B2) Inward Supplies — GST Deductible Business Expenses
                      </td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyGstr3bExpensesTaxable)}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyGstr3bExpensesInputGst / 2)}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyGstr3bExpensesInputGst / 2)}</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">{formatCurrency(fyGstr3bExpensesInputGst)}</td>
                    </tr>

                    {/* Total Eligible ITC */}
                    <tr className="bg-emerald-50/40 hover:bg-emerald-50/70 font-bold text-slate-900 border-t border-slate-200">
                      <td className="py-3 px-4 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                        <span>(B) Total Eligible Input Tax Credit (ITC) (B1 + B2)</span>
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold">{formatCurrency(fyGstr3bMfgTaxablePurchases + fyGstr3bExpensesTaxable)}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyTotalEligibleItc / 2)}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyTotalEligibleItc / 2)}</td>
                      <td className="py-3 px-4 text-right font-black text-emerald-800">{formatCurrency(fyTotalEligibleItc)}</td>
                    </tr>

                    {/* Net Tax Liability Row */}
                    <tr className="bg-slate-900 text-white font-extrabold text-sm">
                      <td className="py-4 px-4 text-amber-300 uppercase tracking-wider flex items-center gap-2">
                        <Calculator className="w-4 h-4 text-amber-400" />
                        <span>NET GST TAX PAYABLE TO GOVT (A - B)</span>
                      </td>
                      <td className="py-4 px-4 text-right text-slate-400">-</td>
                      <td className="py-4 px-4 text-right">{formatCurrency(fyNetGstPayable / 2)}</td>
                      <td className="py-4 px-4 text-right">{formatCurrency(fyNetGstPayable / 2)}</td>
                      <td className="py-4 px-4 text-right text-emerald-400 font-black text-base">
                        {formatCurrency(fyNetGstPayable)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Monthly Trend Recharts Bar Chart */}
            <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                    12-Month Financial Year GST Trend ({fyLabelStr})
                  </h4>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Monthly Output GST (GSTR-1) vs Eligible ITC (GSTR-3B)
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  <span className="flex items-center gap-1.5 text-indigo-700">
                    <span className="w-3 h-3 bg-indigo-600 rounded-xs inline-block"></span>
                    <span>Output GST</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-emerald-700">
                    <span className="w-3 h-3 bg-emerald-500 rounded-xs inline-block"></span>
                    <span>Input ITC</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-amber-800">
                    <span className="w-3 h-1 bg-amber-600 inline-block"></span>
                    <span>Net Payable</span>
                  </span>
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={fyMonthlyGstData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#64748b' }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      formatter={(val: any) => [formatCurrency(Number(val) || 0), '']}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', borderRadius: '12px', fontSize: '11px' }}
                    />
                    <Bar dataKey="outputGst" name="Output GST (GSTR-1)" fill="#4f46e5" radius={[4, 4, 0, 0]} barSize={16} />
                    <Bar dataKey="inputGst" name="Eligible ITC (GSTR-3B)" fill="#10b981" radius={[4, 4, 0, 0]} barSize={16} />
                    <Line type="monotone" dataKey="netPayable" name="Net Tax Payable" stroke="#d97706" strokeWidth={2.5} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Month-by-Month Audit Breakdown Table */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="bg-slate-100 px-4 py-3 border-b border-slate-200 font-extrabold text-xs text-slate-800 flex items-center justify-between">
                <span>Month-by-Month Financial Year Tax Breakdown Ledger</span>
                <span className="text-[10px] text-slate-500 font-normal">
                  All 12 Months (April to March)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600 divide-y divide-slate-100">
                  <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Month</th>
                      <th className="py-2.5 px-3 text-right">GSTR-1 Sales (₹)</th>
                      <th className="py-2.5 px-3 text-right">Output GST (₹)</th>
                      <th className="py-2.5 px-3 text-right">Inward Mfg (₹)</th>
                      <th className="py-2.5 px-3 text-right">Expense ITC (₹)</th>
                      <th className="py-2.5 px-3 text-right">Eligible ITC (₹)</th>
                      <th className="py-2.5 px-3 text-right">Net GST Payable (₹)</th>
                      <th className="py-2.5 px-3 text-center">Invoices</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px] font-medium">
                    {fyMonthlyGstData.map((m, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{m.fullMonthName}</td>
                        <td className="py-2.5 px-3 text-right">{formatCurrency(m.salesTaxable)}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-indigo-700">{formatCurrency(m.outputGst)}</td>
                        <td className="py-2.5 px-3 text-right">{formatCurrency(m.mfgTaxable)}</td>
                        <td className="py-2.5 px-3 text-right">{formatCurrency(m.expTaxable)}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-700">{formatCurrency(m.inputGst)}</td>
                        <td className="py-2.5 px-3 text-right font-black">
                          {m.netPayable > 0 ? (
                            <span className="text-amber-800">{formatCurrency(m.netPayable)}</span>
                          ) : (
                            <span className="text-emerald-700">₹0 (Excess ITC)</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-700">{m.invoiceCount}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-900 text-white font-extrabold text-xs">
                    <tr>
                      <td className="py-3 px-3 uppercase text-amber-300">FY Total Summary</td>
                      <td className="py-3 px-3 text-right">{formatCurrency(fyGstr1TaxableSales)}</td>
                      <td className="py-3 px-3 text-right text-indigo-300">{formatCurrency(fyGstr1OutputGst)}</td>
                      <td className="py-3 px-3 text-right">{formatCurrency(fyGstr3bMfgTaxablePurchases)}</td>
                      <td className="py-3 px-3 text-right">{formatCurrency(fyGstr3bExpensesTaxable)}</td>
                      <td className="py-3 px-3 text-right text-emerald-300">{formatCurrency(fyTotalEligibleItc)}</td>
                      <td className="py-3 px-3 text-right text-emerald-400 font-black">{formatCurrency(fyNetGstPayable)}</td>
                      <td className="py-3 px-3 text-center">{fyGstBills.length}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* TAB 6: BANK RECONCILIATION REPORT */}
      {activeTab === 'bankReconciliation' && (
        <BankReconciliationReport
          bills={bills}
          parties={parties}
          onAddCustomerPayment={onAddCustomerPayment}
        />
      )}
    </>
  );
};
