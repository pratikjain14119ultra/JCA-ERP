import React, { useState } from 'react';
import { Bill } from '../types';
import {
  parseWorkbookDrafts,
  convertDraftsToBills,
  exportBillsToExcel,
  ParsedRowDraft,
  WorkbookParseResult,
} from '../utils/excelParser';
import { formatCurrency } from '../utils/formatters';
import {
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertCircle,
  Download,
  ArrowRight,
  Sparkles,
  Layers,
  Edit3,
  Trash2,
  Plus,
  RefreshCw,
  Search,
  Check,
  Building2,
  ShieldAlert,
  Calculator,
  Package,
} from 'lucide-react';

interface Props {
  existingBills?: Bill[];
  onImportBills: (importedBills: Bill[]) => void;
  onOpenUploadHelp: () => void;
}

export const ExcelImporter: React.FC<Props> = ({
  existingBills = [],
  onImportBills,
  onOpenUploadHelp,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [parseResult, setParseResult] = useState<WorkbookParseResult | null>(null);
  const [activeSheet, setActiveSheet] = useState<string>('');
  const [drafts, setDrafts] = useState<ParsedRowDraft[]>([]);
  
  // Settings
  const [duplicateStrategy, setDuplicateStrategy] = useState<'suffix' | 'overwrite' | 'skip'>('suffix');
  const [filterMode, setFilterMode] = useState<'all' | 'incomplete' | 'duplicates' | 'ready'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Multi-file state
  const [uploadedFileCount, setUploadedFileCount] = useState<number>(0);
  const [isLoadingFiles, setIsLoadingFiles] = useState<boolean>(false);
  
  // Batch quick fill tools
  const [batchMfgName, setBatchMfgName] = useState('');

  const handleFilesUpload = async (fileList: FileList | File[]) => {
    const allFiles = Array.from(fileList).filter((f) =>
      f.name.match(/\.(xlsx|xls|csv|png|jpg|jpeg|webp|pdf)$/i)
    );
    if (allFiles.length === 0) return;

    const visualFiles = allFiles.filter((f) => f.name.match(/\.(png|jpg|jpeg|webp|pdf)$/i));
    const spreadsheetFiles = allFiles.filter((f) => f.name.match(/\.(xlsx|xls|csv)$/i));

    if (visualFiles.length > 0 && spreadsheetFiles.length === 0) {
      window.dispatchEvent(new CustomEvent('open_bulk_queue_wizard'));
    }

    const files = spreadsheetFiles.length > 0 ? spreadsheetFiles : allFiles;

    setIsLoadingFiles(true);
    setUploadedFileCount(files.length);

    const combinedResult: WorkbookParseResult = {
      sheetNames: [],
      draftsBySheet: {},
      totalRows: 0,
      errors: [],
    };

    const allDraftsList: ParsedRowDraft[] = [];

    for (const file of files) {
      await new Promise<void>((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const buffer = e.target?.result as ArrayBuffer;
          if (buffer) {
            const res = parseWorkbookDrafts(buffer, existingBills, file.name);
            combinedResult.totalRows += res.totalRows;
            if (res.errors.length > 0) {
              combinedResult.errors.push(...res.errors.map((err) => `[${file.name}] ${err}`));
            }
            res.sheetNames.forEach((s) => {
              const displayKey = files.length > 1 ? `${file.name} (${s})` : s;
              combinedResult.sheetNames.push(displayKey);
              const sheetDrafts = res.draftsBySheet[s] || [];
              combinedResult.draftsBySheet[displayKey] = sheetDrafts;
              allDraftsList.push(...sheetDrafts);
            });
          }
          resolve();
        };
        reader.onerror = () => resolve();
        reader.readAsArrayBuffer(file);
      });
    }

    if (combinedResult.sheetNames.length > 1) {
      const combinedKey = `ALL FILES COMBINED (${allDraftsList.length} Bills)`;
      combinedResult.sheetNames.unshift(combinedKey);
      combinedResult.draftsBySheet[combinedKey] = allDraftsList;
      setActiveSheet(combinedKey);
    } else if (combinedResult.sheetNames.length === 1) {
      setActiveSheet(combinedResult.sheetNames[0]);
    }

    setParseResult(combinedResult);
    setDrafts(allDraftsList);
    setIsLoadingFiles(false);
  };

  const handleSheetChange = (sheetName: string) => {
    setActiveSheet(sheetName);
    if (parseResult && parseResult.draftsBySheet[sheetName]) {
      setDrafts(parseResult.draftsBySheet[sheetName]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesUpload(e.dataTransfer.files);
    }
  };

  const updateDraft = (id: string, updates: Partial<ParsedRowDraft>) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const updated = { ...d, ...updates };
        
        // Re-evaluate missing fields
        const missing: string[] = [];
        if (!updated.customerName || updated.customerName.startsWith('Party Row #')) missing.push('Customer Name');
        if (!updated.billNumber) missing.push('Bill/Estimate No');
        if (updated.sellQty === 0 && updated.totalSale === 0) missing.push('Qty & Rates');

        return {
          ...updated,
          missingFields: missing,
        };
      })
    );
  };

  const deleteDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  // Quick Assist Tools
  const handleAutoCalculateRates = () => {
    setDrafts((prev) =>
      prev.map((d) => {
        let sRate = d.sellRate;
        let sQty = d.sellQty;
        let tSale = d.totalSale;

        if (sRate === 0 && sQty > 0 && tSale > 0) {
          sRate = Math.round((tSale / sQty) * 100) / 100;
        } else if (tSale === 0 && sQty > 0 && sRate > 0) {
          tSale = Math.round(sQty * sRate * 100) / 100;
        }

        let bRate = d.buyRate;
        let bQty = d.buyQty;
        let tCost = d.totalCost;

        if (bRate === 0 && bQty > 0 && tCost > 0) {
          bRate = Math.round((tCost / bQty) * 100) / 100;
        } else if (tCost === 0 && bQty > 0 && bRate > 0) {
          tCost = Math.round(bQty * bRate * 100) / 100;
        }

        return {
          ...d,
          sellRate: sRate,
          totalSale: tSale,
          buyRate: bRate,
          totalCost: tCost,
          missingFields: d.missingFields.filter((f) => f !== 'Qty & Rates'),
        };
      })
    );
  };

  const handleApplyTaxTypeAll = (taxType: 'gst' | 'non_gst') => {
    setDrafts((prev) =>
      prev.map((d) => ({
        ...d,
        customerTaxType: taxType,
        manufacturerTaxType: taxType === 'non_gst' ? 'non_gst' : d.manufacturerTaxType,
      }))
    );
  };

  const handleApplyBatchMfgName = () => {
    if (!batchMfgName.trim()) return;
    setDrafts((prev) =>
      prev.map((d) => ({
        ...d,
        manufacturerName: batchMfgName.trim(),
      }))
    );
    setBatchMfgName('');
  };

  const handleConfirmImport = () => {
    if (drafts.length === 0) return;

    const { bills, addedCount, skippedCount, updatedCount } = convertDraftsToBills(
      drafts,
      existingBills,
      duplicateStrategy
    );

    if (bills.length > 0) {
      onImportBills(bills);
      alert(
        `Import Complete!\n• Added: ${addedCount} new bills/estimates\n• Updated: ${updatedCount}\n• Skipped: ${skippedCount}\n\nAll entries are safely added to your business ledger!`
      );
      setDrafts([]);
      setParseResult(null);
    }
  };

  const downloadSampleTemplate = () => {
    const sampleRows = [
      {
        'Bill No': 'INV-EXCEL-001',
        Date: '2026-07-28',
        Customer: 'Sharma Steel Supplies',
        Item: 'HM Side Seal Bag 16x24',
        'Sell Qty': 100,
        'Sell Unit': 'kg',
        'Sell Rate': 180,
        'Total Sale': 18000,
        Tax: 'GST',
        Manufacturer: 'Balaji Casting',
        'Buy Qty': 100,
        'Buy Unit': 'kg',
        'Buy Rate': 140,
        'Mfg Tax': 'GST',
        Received: 18000,
        'Paid To Mfg': 14000,
      },
      {
        'Bill No': 'EST-ESTIMATE-002',
        Date: '2026-07-28',
        Customer: 'Rajkot Hardware',
        Item: '2L Pouch Packaging Film',
        'Sell Qty': 500,
        'Sell Unit': 'pcs',
        'Sell Rate': 35,
        'Total Sale': 17500,
        Tax: 'Non-GST',
        Manufacturer: 'Direct Mill',
        'Buy Qty': 500,
        'Buy Unit': 'pcs',
        'Buy Rate': 25,
        'Mfg Tax': 'Non-GST',
        Received: 10000,
        'Paid To Mfg': 10000,
      },
    ];
    exportBillsToExcel(sampleRows as any, 'Jainam_ERP_Sample_Import_Template.xlsx');
  };

  // Filtering drafts
  const filteredDrafts = drafts.filter((d) => {
    const matchesSearch =
      d.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.billNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.itemDescription.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.manufacturerName.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (filterMode === 'incomplete') return d.missingFields.length > 0;
    if (filterMode === 'duplicates') return d.isDuplicate;
    if (filterMode === 'ready') return d.missingFields.length === 0 && !d.isDuplicate;
    return true;
  });

  const incompleteCount = drafts.filter((d) => d.missingFields.length > 0).length;
  const duplicateCount = drafts.filter((d) => d.isDuplicate).length;

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Smart Guided Excel & Bill Importer
            </h2>
            <p className="text-xs text-slate-500">
              Upload any Excel file (.xlsx, .xls, .csv). Auto-extracts sales, purchases, estimates & costing with interactive review and missing field filling.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={downloadSampleTemplate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Sample Excel</span>
          </button>
          <button
            onClick={onOpenUploadHelp}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl transition-colors cursor-pointer"
          >
            <span>How to Attach in Chat?</span>
          </button>
        </div>
      </div>

      {/* Drag & Drop Box */}
      {!parseResult && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-2xl p-10 text-center transition-all ${
            isDragging
              ? 'border-emerald-500 bg-emerald-50/50 scale-[0.99]'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          {isLoadingFiles ? (
            <div className="max-w-md mx-auto space-y-3 py-6">
              <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
              <h3 className="font-bold text-slate-800 text-base">
                Processing {uploadedFileCount} Excel / CSV files...
              </h3>
              <p className="text-xs text-slate-500">
                Extracting bills, estimates, customer names, units & rates into unified ledger preview...
              </p>
            </div>
          ) : (
            <div className="max-w-md mx-auto space-y-4">
              <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto shadow-xs">
                <Upload className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 text-base">
                  Drag & Drop Excel or CSV files here
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  You can drop single files or <strong>batch drop up to 100+ files</strong> at once. Automatically parses customer names, estimate numbers, material, kg/pcs units & purchase costs.
                </p>
              </div>
              <div>
                <label className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-colors shadow-xs cursor-pointer">
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Browse Excel Files (Select 1 or Multiple)</span>
                  <input
                    type="file"
                    multiple
                    accept=".xlsx, .xls, .csv, .png, .jpg, .jpeg, .webp, .pdf"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        handleFilesUpload(e.target.files);
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sheet Selector & Toolbar */}
      {parseResult && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                <Layers className="w-4 h-4 text-slate-500 ml-1.5" />
                <span className="text-slate-600 mr-1">Sheets:</span>
                {parseResult.sheetNames.map((s) => (
                  <button
                    key={s}
                    onClick={() => handleSheetChange(s)}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      activeSheet === s
                        ? 'bg-white text-slate-900 font-bold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {s} ({parseResult.draftsBySheet[s]?.length || 0})
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer bg-slate-100 hover:bg-slate-200 px-3 py-1.5 border border-slate-200 rounded-xl transition-colors">
                <span>Upload More / Different Files</span>
                <input
                  type="file"
                  multiple
                  accept=".xlsx, .xls, .csv, .png, .jpg, .jpeg, .webp, .pdf"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      handleFilesUpload(e.target.files);
                    }
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className="font-semibold">Duplicates Action:</span>
                <select
                  value={duplicateStrategy}
                  onChange={(e: any) => setDuplicateStrategy(e.target.value)}
                  className="bg-slate-50 border border-slate-200/80 rounded-lg px-2 py-1 text-xs font-bold text-slate-800"
                >
                  <option value="suffix">Add Suffix (-COPY)</option>
                  <option value="overwrite">Overwrite Existing</option>
                  <option value="skip">Skip Duplicates</option>
                </select>
              </div>

              <button
                onClick={handleConfirmImport}
                disabled={drafts.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md transition-colors cursor-pointer disabled:opacity-50"
              >
                <span>Confirm & Add ({drafts.length}) to Ledger</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Assist Toolbar */}
          <div className="bg-emerald-50/60 p-3.5 rounded-2xl border border-emerald-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-emerald-900 font-bold">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>Smart Review & Fill Tools:</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleAutoCalculateRates}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-white hover:bg-emerald-100 text-emerald-800 font-semibold border border-emerald-300 rounded-lg shadow-2xs transition-colors cursor-pointer"
                title="Auto calculate missing rates from Total / Qty"
              >
                <Calculator className="w-3.5 h-3.5 text-emerald-600" />
                <span>Auto-Calc Rates</span>
              </button>

              <button
                onClick={() => handleApplyTaxTypeAll('gst')}
                className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-indigo-700 font-semibold border border-slate-200 rounded-lg cursor-pointer"
              >
                Set All GST
              </button>

              <button
                onClick={() => handleApplyTaxTypeAll('non_gst')}
                className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-amber-700 font-semibold border border-slate-200 rounded-lg cursor-pointer"
              >
                Set All Non-GST
              </button>

              <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1">
                <input
                  type="text"
                  placeholder="Set Manufacturer for All..."
                  value={batchMfgName}
                  onChange={(e) => setBatchMfgName(e.target.value)}
                  className="w-40 text-xs focus:outline-hidden"
                />
                <button
                  onClick={handleApplyBatchMfgName}
                  className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-md cursor-pointer"
                >
                  Apply
                </button>
              </div>

              <button
                onClick={() => {
                  setDrafts((prev) => prev.map((d) => ({ ...d, isFromOldStock: true })));
                }}
                className="px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-bold rounded-lg cursor-pointer flex items-center gap-1 shadow-2xs"
                title="Mark all uploaded draft bills as fulfilled from Old Opening Warehouse Stock"
              >
                <Package className="w-3.5 h-3.5 text-amber-700" />
                <span>Mark All Old Stock</span>
              </button>
            </div>
          </div>

          {/* Filter Tabs & Search */}
          <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setFilterMode('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  filterMode === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Rows ({drafts.length})
              </button>
              {incompleteCount > 0 && (
                <button
                  onClick={() => setFilterMode('incomplete')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                    filterMode === 'incomplete'
                      ? 'bg-amber-600 text-white'
                      : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Missing Details ({incompleteCount})</span>
                </button>
              )}
              {duplicateCount > 0 && (
                <button
                  onClick={() => setFilterMode('duplicates')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                    filterMode === 'duplicates'
                      ? 'bg-rose-600 text-white'
                      : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Duplicates ({duplicateCount})</span>
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search row details..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200/80 rounded-xl focus:outline-hidden w-56"
              />
            </div>
          </div>

          {/* Interactive Draft Rows Grid */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-500 uppercase tracking-wider text-[10px] font-bold">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Customer Name</th>
                    <th className="py-2.5 px-3">Bill / Est No</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Tax Mode</th>
                    <th className="py-2.5 px-3">Stock Origin</th>
                    <th className="py-2.5 px-3">Item Description</th>
                    <th className="py-2.5 px-3">Sale Qty & Unit</th>
                    <th className="py-2.5 px-3">Sale Rate (₹)</th>
                    <th className="py-2.5 px-3">Total Sale (₹)</th>
                    <th className="py-2.5 px-3">Supplier (Mfg)</th>
                    <th className="py-2.5 px-3">Buy Rate (₹)</th>
                    <th className="py-2.5 px-3">Total Cost (₹)</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDrafts.length === 0 ? (
                    <tr>
                      <td colSpan={14} className="py-8 text-center text-slate-400">
                        No rows found matching current filter or search criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredDrafts.map((d) => (
                      <tr
                        key={d.id}
                        className={`hover:bg-slate-50 transition-colors ${
                          d.missingFields.length > 0 ? 'bg-amber-50/20' : d.isDuplicate ? 'bg-rose-50/20' : ''
                        }`}
                      >
                        <td className="py-2.5 px-3 font-semibold text-slate-400">{d.rowIndex}</td>

                        {/* Status */}
                        <td className="py-2.5 px-3">
                          {d.missingFields.length > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800" title={d.missingFields.join(', ')}>
                              <AlertCircle className="w-3 h-3 text-amber-600" />
                              <span>Fix Info</span>
                            </span>
                          ) : d.isDuplicate ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-800">
                              <ShieldAlert className="w-3 h-3 text-rose-600" />
                              <span>Duplicate</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Ready</span>
                            </span>
                          )}
                        </td>

                        {/* Customer Name */}
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={d.customerName}
                            onChange={(e) => updateDraft(d.id, { customerName: e.target.value })}
                            className={`w-36 text-xs font-semibold px-2 py-1 rounded-lg border focus:outline-hidden ${
                              d.customerName.startsWith('Party Row #') ? 'border-amber-400 bg-amber-50' : 'border-slate-200 bg-white'
                            }`}
                          />
                        </td>

                        {/* Bill No */}
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={d.billNumber}
                            onChange={(e) => updateDraft(d.id, { billNumber: e.target.value })}
                            className="w-28 text-xs font-bold text-slate-900 px-2 py-1 rounded-lg border border-slate-200 bg-white focus:outline-hidden"
                          />
                        </td>

                        {/* Date */}
                        <td className="py-2 px-3">
                          <input
                            type="date"
                            value={d.date}
                            onChange={(e) => updateDraft(d.id, { date: e.target.value })}
                            className="text-xs px-2 py-1 rounded-lg border border-slate-200 bg-white focus:outline-hidden"
                          />
                        </td>

                        {/* Customer Tax Mode */}
                        <td className="py-2 px-3">
                          <select
                            value={d.customerTaxType}
                            onChange={(e: any) => updateDraft(d.id, { customerTaxType: e.target.value })}
                            className={`text-xs font-bold px-2 py-1 rounded-lg border focus:outline-hidden ${
                              d.customerTaxType === 'gst' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            <option value="gst">GST</option>
                            <option value="non_gst">Non-GST</option>
                          </select>
                        </td>

                        {/* Stock Origin */}
                        <td className="py-2 px-3">
                          <button
                            type="button"
                            onClick={() => updateDraft(d.id, { isFromOldStock: !d.isFromOldStock })}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer flex items-center gap-1 shrink-0 ${
                              d.isFromOldStock
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                            title="Toggle if item comes from Old Warehouse Stock"
                          >
                            {d.isFromOldStock ? (
                              <>
                                <Package className="w-3 h-3 text-amber-700" />
                                <span>📦 Old Stock</span>
                              </>
                            ) : (
                              <span>🏭 New Mfg</span>
                            )}
                          </button>
                        </td>

                        {/* Item Description */}
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={d.itemDescription}
                            onChange={(e) => updateDraft(d.id, { itemDescription: e.target.value })}
                            className="w-36 text-xs px-2 py-1 rounded-lg border border-slate-200 bg-white focus:outline-hidden"
                          />
                        </td>

                        {/* Qty & Unit */}
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              value={d.sellQty || ''}
                              onChange={(e) => updateDraft(d.id, { sellQty: parseFloat(e.target.value) || 0 })}
                              className="w-16 text-xs px-1.5 py-1 rounded-lg border border-slate-200 bg-white focus:outline-hidden"
                              placeholder="Qty"
                            />
                            <select
                              value={d.sellUnit}
                              onChange={(e: any) => updateDraft(d.id, { sellUnit: e.target.value })}
                              className="text-xs px-1 py-1 rounded-lg border border-slate-200 bg-slate-50 font-semibold"
                            >
                              <option value="pcs">pcs</option>
                              <option value="kg">kg</option>
                            </select>
                          </div>
                        </td>

                        {/* Sell Rate */}
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            value={d.sellRate || ''}
                            onChange={(e) => updateDraft(d.id, { sellRate: parseFloat(e.target.value) || 0 })}
                            className="w-16 text-xs font-semibold px-2 py-1 rounded-lg border border-slate-200 bg-white focus:outline-hidden"
                            placeholder="Rate"
                          />
                        </td>

                        {/* Total Sale */}
                        <td className="py-2 px-3 font-bold text-indigo-700">
                          {formatCurrency(d.totalSale > 0 ? d.totalSale : d.sellQty * d.sellRate)}
                        </td>

                        {/* Supplier Name */}
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={d.manufacturerName}
                            onChange={(e) => updateDraft(d.id, { manufacturerName: e.target.value })}
                            className="w-32 text-xs px-2 py-1 rounded-lg border border-slate-200 bg-white focus:outline-hidden"
                          />
                        </td>

                        {/* Buy Rate */}
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            value={d.buyRate || ''}
                            onChange={(e) => updateDraft(d.id, { buyRate: parseFloat(e.target.value) || 0 })}
                            className="w-16 text-xs font-semibold px-2 py-1 rounded-lg border border-slate-200 bg-white focus:outline-hidden"
                            placeholder="Cost"
                          />
                        </td>

                        {/* Total Cost */}
                        <td className="py-2 px-3 font-bold text-purple-700">
                          {formatCurrency(d.totalCost > 0 ? d.totalCost : (d.buyQty > 0 ? d.buyQty : d.sellQty) * d.buyRate)}
                        </td>

                        {/* Actions */}
                        <td className="py-2 px-3 text-right">
                          <button
                            onClick={() => deleteDraft(d.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Remove row from import list"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
