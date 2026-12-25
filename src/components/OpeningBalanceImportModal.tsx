import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { X, Upload, CheckCircle2, AlertCircle, Download, FileSpreadsheet } from 'lucide-react';
import { Party } from '../types';
import { formatCurrency } from '../utils/formatters';

interface ParsedOpeningRow {
  name: string;
  phone: string;
  gstin: string;
  type: 'customer' | 'manufacturer' | 'both';
  openingBalance: number;
  openingBalanceType: 'debit' | 'credit';
  matchedExistingId?: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  existingParties: Party[];
  defaultType?: 'customer' | 'manufacturer';
  onImportParties: (partiesToSave: Party[]) => void;
}

function normalizeHeader(h: string): string {
  return String(h || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function parseBalanceValue(
  rawVal: any,
  rawDrCr: any,
  partyType: 'customer' | 'manufacturer' | 'both'
): { amount: number; drCr: 'debit' | 'credit' } {
  const defaultDir: 'debit' | 'credit' = partyType === 'manufacturer' ? 'credit' : 'debit';
  const s = String(rawVal ?? '').trim();
  const dirHint = String(rawDrCr ?? '').trim().toLowerCase();

  let drCr: 'debit' | 'credit' = defaultDir;
  if (/\bcr\b|credit|payable/i.test(s) || /^c|cr|credit|payable/.test(dirHint)) {
    drCr = 'credit';
  } else if (/\bdr\b|debit|receivable/i.test(s) || /^d|dr|debit|receivable/.test(dirHint)) {
    drCr = 'debit';
  }

  const numStr = s.replace(/[^0-9.-]/g, '');
  let num = parseFloat(numStr);
  if (Number.isNaN(num)) num = 0;

  if (num < 0) {
    num = Math.abs(num);
    // Negative flips natural direction
    drCr = defaultDir === 'debit' ? 'credit' : 'debit';
  }

  return { amount: Math.round(num * 100) / 100, drCr };
}

export const OpeningBalanceImportModal: React.FC<Props> = ({
  isOpen,
  onClose,
  existingParties,
  defaultType = 'customer',
  onImportParties,
}) => {
  const [rows, setRows] = useState<ParsedOpeningRow[]>([]);
  const [error, setError] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const fileRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    const csv = [
      'Party Name,Phone,GSTIN,Type (Customer/Supplier),Opening Balance',
      'Example Traders,+91 98250 00000,24AAAAA0000A1Z5,Customer,25000 Dr',
      'Example Mill Pvt Ltd,+91 98250 11111,24BBBBB1111B1Z2,Supplier,18500 Cr',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Jainam_ERP_Opening_Balances_Template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });

      if (!rawRows || rawRows.length === 0) {
        setError('No data rows found in the uploaded file.');
        setRows([]);
        return;
      }

      const parsed: ParsedOpeningRow[] = [];

      rawRows.forEach((raw) => {
        const mapped: Record<string, any> = {};
        Object.keys(raw).forEach((k) => {
          mapped[normalizeHeader(k)] = raw[k];
        });

        const name = String(
          mapped.partyname || mapped.party || mapped.name || mapped.ledger || mapped.accountname || ''
        ).trim();
        if (!name) return;

        const phone = String(
          mapped.phone || mapped.mobile || mapped.whatsapp || mapped.contact || ''
        ).trim();
        const gstin = String(mapped.gstin || mapped.gst || mapped.gstno || '')
          .trim()
          .toUpperCase();
        const rawType = String(
          mapped.type || mapped.typecustomersupplier || mapped.partytype || mapped.accounttype || ''
        )
          .trim()
          .toLowerCase();

        let type: 'customer' | 'manufacturer' | 'both' =
          defaultType === 'manufacturer' ? 'manufacturer' : 'customer';
        if (rawType.includes('both')) type = 'both';
        else if (rawType.includes('supp') || rawType.includes('mfg') || rawType.includes('manuf') || rawType.includes('vend')) {
          type = 'manufacturer';
        } else if (rawType.includes('cust') || rawType.includes('client') || rawType.includes('debt')) {
          type = 'customer';
        }

        const rawBal =
          mapped.openingbalance ?? mapped.openingbal ?? mapped.balance ?? mapped.closingbalance ?? 0;
        const rawDrCr = mapped.drcr ?? mapped.balancetype ?? mapped.drcrflag ?? '';
        const { amount, drCr } = parseBalanceValue(rawBal, rawDrCr, type);

        const existing = existingParties.find(
          (p) =>
            (gstin && p.gstin && p.gstin.trim().toUpperCase() === gstin) ||
            p.name.trim().toLowerCase() === name.toLowerCase()
        );

        parsed.push({
          name,
          phone,
          gstin,
          type,
          openingBalance: amount,
          openingBalanceType: drCr,
          matchedExistingId: existing?.id,
        });
      });

      if (parsed.length === 0) {
        setError('Could not find valid Party Name rows. Check column headers match the template.');
        setRows([]);
        return;
      }

      setRows(parsed);
    } catch (err: any) {
      setError(err?.message || 'Unable to parse CSV/Excel file.');
      setRows([]);
    }
  };

  const handleConfirmImport = () => {
    const now = Date.now();
    const toSave: Party[] = rows.map((r, idx) => {
      const existing = r.matchedExistingId
        ? existingParties.find((p) => p.id === r.matchedExistingId)
        : undefined;

      if (existing) {
        return {
          ...existing,
          phone: r.phone || existing.phone,
          gstin: r.gstin || existing.gstin,
          openingBalance: r.openingBalance,
          openingBalanceType: r.openingBalanceType,
        };
      }

      const prefix = r.type === 'manufacturer' ? 'mfg' : 'cust';
      return {
        id: `${prefix}-ob-${now}-${idx}`,
        name: r.name,
        type: r.type,
        phone: r.phone || '',
        whatsappNumbers: r.phone || '',
        gstin: r.gstin || undefined,
        preferredPaymentMode: r.gstin ? 'bank_transfer' : 'cash',
        taxPreference: r.gstin ? 'gst' : 'non_gst',
        openingBalance: r.openingBalance,
        openingBalanceType: r.openingBalanceType,
      };
    });

    onImportParties(toSave);
    setRows([]);
    setFileName('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden text-slate-800">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-[#FAF9F6]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#1E2929] text-[#C87D4B]">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Import Opening Balances (CSV / Excel)</h3>
              <p className="text-[11px] text-slate-500">
                Columns: Party Name | Phone | GSTIN | Type (Customer/Supplier) | Opening Balance
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-dashed border-slate-300 bg-slate-50">
            <div className="space-y-0.5">
              <div className="font-medium text-slate-900">
                {fileName ? `Selected: ${fileName}` : 'Upload closing balances from Tally, Vyapar, or Excel'}
              </div>
              <div className="text-[11px] text-slate-500">
                Existing parties matched by GSTIN or name will have their Opening Balance updated.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Template</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-[#C87D4B] hover:bg-[#b86f3e] text-white font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Choose CSV/XLSX</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {rows.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] font-medium text-slate-600">
                <span>Preview ({rows.length} party rows detected)</span>
                <span>
                  {rows.filter((r) => r.matchedExistingId).length} updating ·{' '}
                  {rows.filter((r) => !r.matchedExistingId).length} new
                </span>
              </div>
              <div className="overflow-x-auto max-h-64">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-white border-b border-slate-200 text-slate-500 sticky top-0">
                    <tr>
                      <th className="py-2 px-3 font-medium">Party Name</th>
                      <th className="py-2 px-3 font-medium">Type</th>
                      <th className="py-2 px-3 font-medium">Phone</th>
                      <th className="py-2 px-3 font-medium">GSTIN</th>
                      <th className="py-2 px-3 font-medium text-right">Opening Balance</th>
                      <th className="py-2 px-3 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-medium text-slate-900">{r.name}</td>
                        <td className="py-2 px-3 capitalize text-slate-600">
                          {r.type === 'manufacturer' ? 'Supplier' : r.type}
                        </td>
                        <td className="py-2 px-3 text-slate-600 font-mono">{r.phone || '—'}</td>
                        <td className="py-2 px-3 text-slate-600 font-mono">{r.gstin || '—'}</td>
                        <td className="py-2 px-3 text-right font-mono font-medium text-slate-900 tabular-nums">
                          {formatCurrency(r.openingBalance)}{' '}
                          <span className="text-[10px] text-slate-500 uppercase">
                            {r.openingBalanceType === 'debit' ? 'Dr' : 'Cr'}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <span className="text-[10px] font-medium text-slate-600">
                            {r.matchedExistingId ? 'Update' : 'Create'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleConfirmImport}
            className="px-4 py-1.5 rounded-lg bg-[#1E2929] hover:bg-[#243333] disabled:opacity-40 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#C87D4B]" />
            <span>Import {rows.length > 0 ? `${rows.length} Balances` : 'Balances'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
