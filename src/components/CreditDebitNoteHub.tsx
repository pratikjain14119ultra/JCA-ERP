import React, { useState } from 'react';
import { CreditDebitNote, Party, Bill } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  FileText,
  Plus,
  Search,
  Printer,
  X,
  Building,
  User,
  Trash2,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle,
} from 'lucide-react';

interface Props {
  notes: CreditDebitNote[];
  customers: Party[];
  manufacturers: Party[];
  bills: Bill[];
  onAddNote: (note: CreditDebitNote) => void;
  onDeleteNote: (id: string) => void;
}

export const CreditDebitNoteHub: React.FC<Props> = ({
  notes,
  customers,
  manufacturers,
  bills,
  onAddNote,
  onDeleteNote,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'credit_note' | 'debit_note'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedNoteForPrint, setSelectedNoteForPrint] = useState<CreditDebitNote | null>(null);

  // Form State
  const [noteType, setNoteType] = useState<'credit_note' | 'debit_note'>('credit_note');
  const [partyType, setPartyType] = useState<'customer' | 'manufacturer'>('customer');
  const [selectedPartyId, setSelectedPartyId] = useState(customers[0]?.id || '');
  const [partyName, setPartyName] = useState(customers[0]?.name || '');
  const [partyGstin, setPartyGstin] = useState(customers[0]?.gstin || '');

  const [originalBillId, setOriginalBillId] = useState('');
  const [originalBillNo, setOriginalBillNo] = useState('');
  const [originalBillDate, setOriginalBillDate] = useState('');
  const [linkedIsVault, setLinkedIsVault] = useState<boolean>(false);
  const [reason, setReason] = useState<CreditDebitNote['reason']>('sales_return');
  const [taxableAmount, setTaxableAmount] = useState<number>(1000);
  const [gstRate, setGstRate] = useState<number>(18);
  const [remarks, setRemarks] = useState('');

  const partyMatchingBills = bills
    .filter((b) =>
      partyType === 'customer'
        ? !selectedPartyId || b.customerId === selectedPartyId || b.customerName.toLowerCase() === partyName.toLowerCase()
        : !selectedPartyId || b.manufacturerId === selectedPartyId || b.manufacturerName.toLowerCase() === partyName.toLowerCase()
    )
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const handlePartyTypeChange = (pt: 'customer' | 'manufacturer') => {
    setPartyType(pt);
    setOriginalBillId('');
    setOriginalBillNo('');
    setOriginalBillDate('');
    setLinkedIsVault(false);
    if (pt === 'customer') {
      const p = customers[0];
      setSelectedPartyId(p?.id || '');
      setPartyName(p?.name || '');
      setPartyGstin(p?.gstin || '');
    } else {
      const p = manufacturers[0];
      setSelectedPartyId(p?.id || '');
      setPartyName(p?.name || '');
      setPartyGstin(p?.gstin || '');
    }
  };

  const handleSelectParty = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const pId = e.target.value;
    setSelectedPartyId(pId);
    setOriginalBillId('');
    setOriginalBillNo('');
    setOriginalBillDate('');
    setLinkedIsVault(false);
    const list = partyType === 'customer' ? customers : manufacturers;
    const found = list.find((p) => p.id === pId);
    if (found) {
      setPartyName(found.name);
      setPartyGstin(found.gstin || '');
    }
  };

  const handleSelectLinkedBill = (billId: string) => {
    setOriginalBillId(billId);
    const found = bills.find((b) => b.id === billId);
    if (!found) {
      setLinkedIsVault(false);
      return;
    }
    setOriginalBillNo(found.billNumber);
    setOriginalBillDate(found.date);
    const isVault = Boolean(
      found.isNonGstVault ||
        (partyType === 'customer' ? found.customerTaxType === 'non_gst' : found.manufacturerTaxType === 'non_gst')
    );
    setLinkedIsVault(isVault);
    if (isVault) {
      setGstRate(0);
    } else if (gstRate === 0) {
      setGstRate(18);
    }
  };

  const calculatedGst = Math.round((taxableAmount * gstRate) / 100);
  const calculatedTotal = taxableAmount + calculatedGst;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyName.trim() || taxableAmount <= 0) return;

    const prefix = noteType === 'credit_note' ? 'CN-2627-' : 'DN-2627-';
    const noteNo = `${prefix}${String(notes.length + 101).padStart(3, '0')}`;

    const newNote: CreditDebitNote = {
      id: `cdn_${Date.now()}`,
      noteNumber: noteNo,
      type: noteType,
      date: new Date().toISOString().split('T')[0],
      partyType,
      partyId: selectedPartyId,
      partyName,
      partyGstin,
      originalBillId: originalBillId || undefined,
      originalBillNumber: originalBillNo,
      originalBillDate,
      isNonGstVault: linkedIsVault || gstRate === 0,
      reason,
      taxableAmount,
      gstRate,
      gstAmount: calculatedGst,
      totalAmount: calculatedTotal,
      remarks,
      status: 'applied',
    };

    onAddNote(newNote);
    setOriginalBillId('');
    setOriginalBillNo('');
    setOriginalBillDate('');
    setRemarks('');
    setIsModalOpen(false);
  };

  const filteredNotes = notes.filter((n) => {
    const matchesSearch =
      n.noteNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.partyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (n.originalBillNumber && n.originalBillNumber.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesType = filterType === 'all' || n.type === filterType;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#FAF8F5] rounded-2xl p-6 text-stone-800 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border border-[#E5DFD5]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200">
              GST ADVICE & ADJUSTMENTS
            </span>
          </div>
          <h2 className="text-2xl font-black tracking-tight text-stone-900 flex items-center gap-2">
            <FileText className="w-7 h-7 text-amber-700" />
            <span>Credit Note & Debit Note Manager</span>
          </h2>
          <p className="text-xs text-stone-600 mt-1 max-w-xl">
            Issue GST Credit Notes for sales returns, micron defects, or weight shortages, and track Debit Notes for vendor purchase rate adjustments.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-5 py-3 bg-stone-800 hover:bg-stone-900 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-2 transform active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Issue Credit / Debit Note</span>
        </button>
      </div>

      {/* Filter and Search */}
      <div className="bg-white p-4 rounded-2xl border border-[#E5DFD5] shadow-2xs flex flex-col sm:flex-row gap-3 justify-between items-center">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            placeholder="Search Note No, Party, Bill Ref..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-[#FAF8F5] border border-[#DFD8CC] rounded-xl text-xs font-medium text-stone-800 focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-bold text-stone-500">Note Type:</span>
          {(['all', 'credit_note', 'debit_note'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer capitalize ${
                filterType === t
                  ? 'bg-stone-800 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {t === 'all' ? 'All Notes' : t === 'credit_note' ? 'Credit Notes' : 'Debit Notes'}
            </button>
          ))}
        </div>
      </div>

      {/* Notes Table */}
      <div className="bg-white rounded-2xl border border-[#E5DFD5] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F5EFE6] text-stone-700 font-bold uppercase text-[10px] tracking-wider border-b border-[#E5DFD5]">
                <th className="p-3.5">Note No & Date</th>
                <th className="p-3.5">Type</th>
                <th className="p-3.5">Party Name</th>
                <th className="p-3.5">Reason & Original Bill</th>
                <th className="p-3.5 text-right">Taxable & GST</th>
                <th className="p-3.5 text-right">Total Adjustment</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredNotes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400 font-medium">
                    No Credit or Debit Notes issued yet. Click "Issue Credit / Debit Note" above.
                  </td>
                </tr>
              ) : (
                filteredNotes.map((note) => (
                  <tr key={note.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3.5">
                      <div className="font-mono font-extrabold text-purple-900">{note.noteNumber}</div>
                      <div className="text-[11px] text-slate-500 font-medium">{formatDate(note.date)}</div>
                    </td>

                    <td className="p-3.5">
                      {note.type === 'credit_note' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <ArrowDownRight className="w-3 h-3 text-emerald-600" />
                          <span>CREDIT NOTE</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
                          <ArrowUpRight className="w-3 h-3 text-amber-600" />
                          <span>DEBIT NOTE</span>
                        </span>
                      )}
                    </td>

                    <td className="p-3.5">
                      <div className="font-bold text-slate-900">{note.partyName}</div>
                      <div className="text-[11px] text-slate-500 uppercase">{note.partyType} • {note.partyGstin || 'Non-GST'}</div>
                    </td>

                    <td className="p-3.5">
                      <div className="font-semibold text-slate-800 uppercase">{note.reason.replace('_', ' ')}</div>
                      <div className="text-[11px] font-mono text-slate-500">Bill: {note.originalBillNumber || 'N/A'}</div>
                    </td>

                    <td className="p-3.5 text-right font-mono">
                      <div>{formatCurrency(note.taxableAmount)}</div>
                      <div className="text-[10px] text-slate-400">+ GST {note.gstRate}% ({formatCurrency(note.gstAmount)})</div>
                    </td>

                    <td className="p-3.5 text-right font-mono font-black text-sm text-slate-900">
                      {formatCurrency(note.totalAmount)}
                    </td>

                    <td className="p-3.5 text-right space-x-2">
                      <button
                        onClick={() => setSelectedNoteForPrint(note)}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Voucher</span>
                      </button>

                      <button
                        onClick={() => onDeleteNote(note.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Note Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-3 overflow-y-auto">
          <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-2xl w-full text-stone-800 border border-[#DFD8CC] my-4 overflow-hidden">
            <div className="bg-[#FAF7F2] border-b border-[#DFD8CC] px-6 py-4 text-stone-900 flex justify-between items-center">
              <h3 className="font-bold text-base flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-700" />
                <span>Issue GST Credit or Debit Note</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-stone-500 hover:text-stone-800 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setNoteType('credit_note')}
                  className={`p-3 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                    noteType === 'credit_note'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-400/20'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  CREDIT NOTE (Given to Customer)
                </button>

                <button
                  type="button"
                  onClick={() => setNoteType('debit_note')}
                  className={`p-3 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                    noteType === 'debit_note'
                      ? 'bg-amber-50 border-amber-500 text-amber-800 ring-2 ring-amber-400/20'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  DEBIT NOTE (Issued to Vendor)
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Party Type</label>
                  <select
                    value={partyType}
                    onChange={(e) => handlePartyTypeChange(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold"
                  >
                    <option value="customer">Customer</option>
                    <option value="manufacturer">Manufacturer / Vendor</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Select Party</label>
                  <select
                    value={selectedPartyId}
                    onChange={handleSelectParty}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold"
                  >
                    {(partyType === 'customer' ? customers : manufacturers).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Direct Original Sales / Purchase Bill Linker */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  Link to Original {partyType === 'customer' ? 'Sales Invoice' : 'Purchase Bill'} (Syncs Balance & Profit)
                </label>
                <select
                  value={originalBillId}
                  onChange={(e) => handleSelectLinkedBill(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold"
                >
                  <option value="">-- Select Original Invoice (or enter ref manually below) --</option>
                  {partyMatchingBills.map((b) => (
                    <option key={b.id} value={b.id}>
                      #{b.billNumber} · {formatDate(b.date)} ·{' '}
                      {partyType === 'customer'
                        ? `Sale ${formatCurrency(b.totalSaleAmount)} (Due ${formatCurrency(b.customerBalanceDue)})`
                        : `Cost ${formatCurrency(b.totalCostAmount)} (Due ${formatCurrency(b.manufacturerBalanceDue)})`}
                      {b.isNonGstVault ? ' [Vault]' : ' [GST]'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Original Invoice Ref No</label>
                  <input
                    type="text"
                    value={originalBillNo}
                    onChange={(e) => setOriginalBillNo(e.target.value)}
                    placeholder="e.g. JP-2627-042"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Reason for Adjustment</label>
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold"
                  >
                    <option value="sales_return">Sales Return (Rejected Goods)</option>
                    <option value="weight_shortage">Weight Shortage / Tare Difference</option>
                    <option value="micron_defect">Micron Gauge / Thickness Defect</option>
                    <option value="rate_difference">Rate / Freight Difference</option>
                    <option value="printing_mistake">Color / Printing Defect</option>
                    <option value="other">Other Commercial Adjustment</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 bg-purple-50/50 p-4 rounded-xl border border-purple-100">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Taxable Amount (₹)</label>
                  <input
                    type="number"
                    required
                    value={taxableAmount}
                    onChange={(e) => setTaxableAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">GST Rate (%)</label>
                  <select
                    value={gstRate}
                    onChange={(e) => setGstRate(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold"
                  >
                    <option value={18}>18% (Standard Plastic)</option>
                    <option value={12}>12%</option>
                    <option value={5}>5%</option>
                    <option value={0}>0% (Exempt)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Total Adjustment (₹)</label>
                  <div className="px-3 py-2 bg-white border border-purple-300 rounded-xl text-xs font-mono font-black text-purple-900">
                    {formatCurrency(calculatedTotal)}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Remarks / Internal Note</label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. 15 kg returned due to seal rupture in batch #4"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer"
                >
                  Issue GST Voucher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print Voucher Modal */}
      {selectedNoteForPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-3 overflow-y-auto">
          <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-2xl w-full text-stone-800 border border-[#DFD8CC] my-4 flex flex-col overflow-hidden">
            <div className="p-4 bg-[#FAF7F2] border-b border-[#DFD8CC] text-stone-900 flex justify-between items-center no-print">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Printer className="w-4 h-4 text-amber-700" />
                <span>GST Voucher Print Preview</span>
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-1.5 bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Voucher
                </button>
                <button
                  onClick={() => setSelectedNoteForPrint(null)}
                  className="p-1 text-stone-500 hover:text-stone-900 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 bg-slate-100 flex justify-center">
              <div className="printable-statement-sheet bg-white p-8 rounded-xl border border-slate-300 max-w-xl w-full text-xs text-slate-900 space-y-4">
                <div className="border-b-2 border-purple-950 pb-3 flex justify-between items-start">
                  <div>
                    <h1 className="text-xl font-black text-slate-900 uppercase">
                      {typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP') : 'JAINAM ERP'}
                    </h1>
                    <p className="text-[10px] text-slate-600 font-semibold">Official GST Adjustment Voucher</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-mono font-black px-3 py-1 bg-purple-100 text-purple-950 rounded-lg">
                      {selectedNoteForPrint.noteNumber}
                    </span>
                    <p className="text-[10px] font-bold text-slate-500 mt-1">Date: {formatDate(selectedNoteForPrint.date)}</p>
                  </div>
                </div>

                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Party Details:</span>
                  <strong className="text-sm font-extrabold block text-slate-900">{selectedNoteForPrint.partyName}</strong>
                  <p className="text-[11px] text-slate-600">GSTIN: {selectedNoteForPrint.partyGstin || 'URP'}</p>
                  <p className="text-[11px] text-slate-600">Original Invoice Ref: {selectedNoteForPrint.originalBillNumber || 'N/A'}</p>
                </div>

                <div className="border border-slate-300 rounded-lg p-4 space-y-2 font-mono">
                  <div className="flex justify-between">
                    <span>Taxable Adjustment:</span>
                    <strong>{formatCurrency(selectedNoteForPrint.taxableAmount)}</strong>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>GST @ {selectedNoteForPrint.gstRate}%:</span>
                    <span>{formatCurrency(selectedNoteForPrint.gstAmount)}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-300 flex justify-between text-base font-black text-purple-950">
                    <span>Net Total:</span>
                    <span>{formatCurrency(selectedNoteForPrint.totalAmount)}</span>
                  </div>
                </div>

                <div className="pt-6 flex justify-between text-[10px] text-slate-600">
                  <p className="border-t border-slate-400 pt-1 font-bold">Party Signature</p>
                  <p className="border-t border-slate-400 pt-1 font-bold">
                    For {typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP') : 'JAINAM ERP'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
