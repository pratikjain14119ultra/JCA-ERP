import React, { useMemo, useState } from 'react';
import {
  Link2,
  Unlink,
  Search,
  Plus,
  Pencil,
  CheckCircle2,
  AlertCircle,
  ArrowLeftRight,
  RotateCcw,
  Trash2,
  FilePlus2,
  HardDriveUpload,
} from 'lucide-react';
import type { Bill, SalePurchaseLink } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { round2 } from '../utils/billingMath';
import { getBillSeriesId, getPurchaseSeriesId, type BillSeriesId } from '../utils/seriesNumbering';
import {
  createSalePurchaseLink,
  getAllocatedPurchaseTotal,
  getAllocatedSaleTotal,
  getBillPreGstPurchase,
  getBillPreGstSale,
  getLinksForPurchase,
  getLinksForSale,
  getUnallocatedPurchaseAmount,
  getUnallocatedSaleAmount,
  formatNowDDMMYYYYHHMM,
} from '../utils/salePurchaseLinks';

interface SalePurchaseLinkingHubProps {
  bills: Bill[];
  links: SalePurchaseLink[];
  onUpsertLink: (link: SalePurchaseLink) => void;
  onRemoveLink: (linkId: string) => void;
  onCreateBill?: () => void;
  onOpenBackup?: () => void;
}

type LinkFilterStatus = 'all' | 'unlinked' | 'partial' | 'linked';
type SeriesFilter = 'all' | BillSeriesId;

function seriesChip(series: BillSeriesId) {
  if (series === 'series_1') {
    return (
      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
        S1 · GST
      </span>
    );
  }
  if (series === 'series_2') {
    return (
      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
        S2 · No GST
      </span>
    );
  }
  return (
    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 whitespace-nowrap">
      S3 · Draft
    </span>
  );
}

function allocationBadge(allocated: number, total: number) {
  if (total <= 0) {
    return <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-500 whitespace-nowrap">₹0</span>;
  }
  if (allocated <= 0) {
    return <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">Unlinked</span>;
  }
  if (allocated + 0.01 < total) {
    return <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">Partial</span>;
  }
  return <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">Linked</span>;
}

export const SalePurchaseLinkingHub: React.FC<SalePurchaseLinkingHubProps> = ({
  bills,
  links,
  onUpsertLink,
  onRemoveLink,
  onCreateBill,
  onOpenBackup,
}) => {
  const [saleSearch, setSaleSearch] = useState('');
  const [saleSeriesFilter, setSaleSeriesFilter] = useState<SeriesFilter>('all');
  const [saleStatusFilter, setSaleStatusFilter] = useState<LinkFilterStatus>('all');

  const [purchaseSearch, setPurchaseSearch] = useState('');
  const [purchaseSeriesFilter, setPurchaseSeriesFilter] = useState<SeriesFilter>('all');
  const [purchaseStatusFilter, setPurchaseStatusFilter] = useState<LinkFilterStatus>('all');

  const [selectedSaleId, setSelectedSaleId] = useState<string | null>(null);
  const [selectedPurchaseId, setSelectedPurchaseId] = useState<string | null>(null);
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);

  const [allocSaleInput, setAllocSaleInput] = useState<string>('');
  const [allocPurchaseInput, setAllocPurchaseInput] = useState<string>('');
  const [linkNotes, setLinkNotes] = useState<string>('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [linksTableSearch, setLinksTableSearch] = useState('');

  const saleBills = useMemo(
    () => bills.filter((b) => !b.isHistorical && (b.totalSaleAmount || 0) > 0),
    [bills]
  );

  const purchaseBills = useMemo(
    () => bills.filter((b) => !b.isHistorical && (b.totalCostAmount || 0) > 0),
    [bills]
  );

  const billsById = useMemo(() => {
    const map = new Map<string, Bill>();
    bills.forEach((b) => map.set(b.id, b));
    return map;
  }, [bills]);

  const filteredSales = useMemo(() => {
    const q = saleSearch.trim().toLowerCase();
    return saleBills.filter((b) => {
      if (saleSeriesFilter !== 'all' && getBillSeriesId(b) !== saleSeriesFilter) return false;
      const total = getBillPreGstSale(b);
      const allocated = getAllocatedSaleTotal(links, b.id);
      if (saleStatusFilter === 'unlinked' && allocated > 0) return false;
      if (saleStatusFilter === 'partial' && !(allocated > 0 && allocated + 0.01 < total)) return false;
      if (saleStatusFilter === 'linked' && !(total > 0 && allocated + 0.01 >= total)) return false;
      if (!q) return true;
      return (
        (b.billNumber || '').toLowerCase().includes(q) ||
        (b.customerName || '').toLowerCase().includes(q) ||
        (b.masterRefNo || '').toLowerCase().includes(q)
      );
    });
  }, [saleBills, links, saleSearch, saleSeriesFilter, saleStatusFilter]);

  const filteredPurchases = useMemo(() => {
    const q = purchaseSearch.trim().toLowerCase();
    return purchaseBills.filter((b) => {
      if (purchaseSeriesFilter !== 'all' && getPurchaseSeriesId(b) !== purchaseSeriesFilter) return false;
      const total = getBillPreGstPurchase(b);
      const allocated = getAllocatedPurchaseTotal(links, b.id);
      if (purchaseStatusFilter === 'unlinked' && allocated > 0) return false;
      if (purchaseStatusFilter === 'partial' && !(allocated > 0 && allocated + 0.01 < total)) return false;
      if (purchaseStatusFilter === 'linked' && !(total > 0 && allocated + 0.01 >= total)) return false;
      if (!q) return true;
      return (
        (b.billNumber || '').toLowerCase().includes(q) ||
        (b.vendorInvoiceNumber || '').toLowerCase().includes(q) ||
        (b.manufacturerName || '').toLowerCase().includes(q) ||
        (b.masterRefNo || '').toLowerCase().includes(q)
      );
    });
  }, [purchaseBills, links, purchaseSearch, purchaseSeriesFilter, purchaseStatusFilter]);

  const selectedSale = selectedSaleId ? billsById.get(selectedSaleId) || null : null;
  const selectedPurchase = selectedPurchaseId ? billsById.get(selectedPurchaseId) || null : null;

  const handleSelectSale = (b: Bill) => {
    setSelectedSaleId(b.id);
    setEditingLinkId(null);
    const rem = getUnallocatedSaleAmount(b, links);
    setAllocSaleInput(rem > 0 ? String(rem) : String(getBillPreGstSale(b)));
    setFeedback(null);
  };

  const handleSelectPurchase = (b: Bill) => {
    setSelectedPurchaseId(b.id);
    setEditingLinkId(null);
    const rem = getUnallocatedPurchaseAmount(b, links);
    setAllocPurchaseInput(rem > 0 ? String(rem) : String(getBillPreGstPurchase(b)));
    setFeedback(null);
  };

  const handleEditExistingLink = (link: SalePurchaseLink) => {
    setEditingLinkId(link.id);
    setSelectedSaleId(link.saleId);
    setSelectedPurchaseId(link.purchaseId);
    setAllocSaleInput(String(link.allocatedSaleAmount));
    setAllocPurchaseInput(String(link.allocatedPurchaseAmount));
    setLinkNotes(link.notes || '');
    setFeedback(null);
  };

  const handleClearSelection = () => {
    setSelectedSaleId(null);
    setSelectedPurchaseId(null);
    setEditingLinkId(null);
    setAllocSaleInput('');
    setAllocPurchaseInput('');
    setLinkNotes('');
  };

  const draftAllocSale = round2(Math.max(0, parseFloat(allocSaleInput) || 0));
  const draftAllocPurchase = round2(Math.max(0, parseFloat(allocPurchaseInput) || 0));
  const draftProfit = round2(draftAllocSale - draftAllocPurchase);
  const draftMargin = draftAllocSale > 0 ? round2((draftProfit / draftAllocSale) * 100) : 0;

  const handleSubmitLink = () => {
    if (!selectedSale || !selectedPurchase) {
      setFeedback({ type: 'err', text: 'Select one Sale invoice (left) and one Purchase bill (right).' });
      return;
    }
    if (draftAllocSale <= 0 && draftAllocPurchase <= 0) {
      setFeedback({ type: 'err', text: 'Enter a valid pre-GST allocation amount greater than ₹0.' });
      return;
    }

    const nextLink: SalePurchaseLink = editingLinkId
      ? {
          id: editingLinkId,
          saleId: selectedSale.id,
          purchaseId: selectedPurchase.id,
          allocatedSaleAmount: draftAllocSale,
          allocatedPurchaseAmount: draftAllocPurchase,
          notes: linkNotes.trim(),
          linkedAt: formatNowDDMMYYYYHHMM(),
        }
      : createSalePurchaseLink({
          saleId: selectedSale.id,
          purchaseId: selectedPurchase.id,
          allocatedSaleAmount: draftAllocSale,
          allocatedPurchaseAmount: draftAllocPurchase,
          notes: linkNotes.trim(),
        });

    onUpsertLink(nextLink);
    setFeedback({
      type: 'ok',
      text: editingLinkId
        ? `Updated link: ${selectedSale.billNumber} ↔ ${selectedPurchase.vendorInvoiceNumber || selectedPurchase.billNumber}`
        : `Linked ${selectedSale.billNumber} ↔ ${selectedPurchase.vendorInvoiceNumber || selectedPurchase.billNumber} (Net Profit: ${formatCurrency(draftProfit)})`,
    });
    setEditingLinkId(null);
    setLinkNotes('');
    // Refresh remaining balances automatically
    const nextLinks = editingLinkId
      ? links.map((l) => (l.id === nextLink.id ? nextLink : l))
      : [nextLink, ...links];
    const nextSaleRem = getUnallocatedSaleAmount(selectedSale, nextLinks);
    const nextPurRem = getUnallocatedPurchaseAmount(selectedPurchase, nextLinks);
    setAllocSaleInput(nextSaleRem > 0 ? String(nextSaleRem) : '0');
    setAllocPurchaseInput(nextPurRem > 0 ? String(nextPurRem) : '0');
  };

  // Summary metrics across all active links
  const linkTotals = useMemo(() => {
    const totalLinkedSale = round2(links.reduce((s, l) => s + (l.allocatedSaleAmount || 0), 0));
    const totalLinkedPurchase = round2(links.reduce((s, l) => s + (l.allocatedPurchaseAmount || 0), 0));
    const netProfit = round2(totalLinkedSale - totalLinkedPurchase);
    const margin = totalLinkedSale > 0 ? round2((netProfit / totalLinkedSale) * 100) : 0;
    const unlinkedSalesCount = saleBills.filter((b) => getAllocatedSaleTotal(links, b.id) <= 0).length;
    const unlinkedPurchasesCount = purchaseBills.filter((b) => getAllocatedPurchaseTotal(links, b.id) <= 0).length;
    return { totalLinkedSale, totalLinkedPurchase, netProfit, margin, unlinkedSalesCount, unlinkedPurchasesCount };
  }, [links, saleBills, purchaseBills]);

  const filteredLinks = useMemo(() => {
    const q = linksTableSearch.trim().toLowerCase();
    return links.filter((l) => {
      if (!q) return true;
      const sale = billsById.get(l.saleId);
      const pur = billsById.get(l.purchaseId);
      return (
        (sale?.billNumber || '').toLowerCase().includes(q) ||
        (sale?.customerName || '').toLowerCase().includes(q) ||
        (pur?.billNumber || '').toLowerCase().includes(q) ||
        (pur?.vendorInvoiceNumber || '').toLowerCase().includes(q) ||
        (pur?.manufacturerName || '').toLowerCase().includes(q) ||
        (l.notes || '').toLowerCase().includes(q)
      );
    });
  }, [links, linksTableSearch, billsById]);

  if (bills.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center">
          <ArrowLeftRight className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900">Link Sales ↔ Purchases (M:N)</h2>
          <p className="text-sm text-slate-500 mt-1">
            No invoices yet — Create your first bill or Restore from Backup
          </p>
        </div>
        <div className="flex items-center justify-center gap-3 flex-wrap pt-1">
          {onCreateBill && (
            <button
              type="button"
              onClick={onCreateBill}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-[#243333] hover:bg-[#182222] text-white rounded-xl cursor-pointer transition-colors"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Create First Bill</span>
            </button>
          )}
          {onOpenBackup && (
            <button
              type="button"
              onClick={onOpenBackup}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl cursor-pointer transition-colors"
            >
              <HardDriveUpload className="w-4 h-4 text-[#C87D4B]" />
              <span>Restore from Backup</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & KPI Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5 text-[#C87D4B]" />
              <span>Link Sales ↔ Purchases (Many-to-Many)</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Connect 1 Sale invoice to multiple Purchase bills, or 1 Purchase bill to multiple Sale invoices with exact pre-GST profit allocations.
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap tabular-nums">
              {linkTotals.unlinkedSalesCount} Unlinked Sales
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap tabular-nums">
              {linkTotals.unlinkedPurchasesCount} Unlinked Purchases
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-[11px] text-slate-500 font-medium">Active M:N Links</p>
            <p className="text-base font-extrabold font-mono tabular-nums text-slate-900 mt-0.5 whitespace-nowrap">
              {links.length}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-[11px] text-slate-500 font-medium">Allocated Sale (Excl. GST)</p>
            <p className="text-base font-extrabold font-mono tabular-nums text-slate-900 mt-0.5 whitespace-nowrap">
              {formatCurrency(linkTotals.totalLinkedSale)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-[11px] text-slate-500 font-medium">Allocated Purchase (Excl. GST)</p>
            <p className="text-base font-extrabold font-mono tabular-nums text-slate-900 mt-0.5 whitespace-nowrap">
              {formatCurrency(linkTotals.totalLinkedPurchase)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <p className="text-[11px] text-emerald-800 font-semibold">Linked Net Profit (Pre-GST)</p>
            <p className={`text-base font-extrabold font-mono tabular-nums mt-0.5 whitespace-nowrap ${linkTotals.netProfit >= 0 ? 'text-emerald-900' : 'text-rose-700'}`}>
              {formatCurrency(linkTotals.netProfit)} ({linkTotals.margin}%)
            </p>
          </div>
        </div>
      </div>

      {/* 50/50 Vertical Split-Screen Selector */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* LEFT PANE: SALES */}
        <div className="bg-white border border-slate-200 rounded-2xl flex flex-col overflow-hidden">
          <div className="p-3.5 bg-slate-50 border-b border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-800">
                Left Pane · Sale Invoices ({filteredSales.length})
              </h2>
              <span className="text-[10px] font-semibold text-slate-500">Click to select</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <div className="sm:col-span-6 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={saleSearch}
                  onChange={(e) => setSaleSearch(e.target.value)}
                  placeholder="Search invoice # or customer..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                />
              </div>
              <select
                value={saleSeriesFilter}
                onChange={(e) => setSaleSeriesFilter(e.target.value as SeriesFilter)}
                className="sm:col-span-3 px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
              >
                <option value="all">All Series</option>
                <option value="series_1">S1 · GST</option>
                <option value="series_2">S2 · No GST</option>
                <option value="series_3">S3 · Draft</option>
              </select>
              <select
                value={saleStatusFilter}
                onChange={(e) => setSaleStatusFilter(e.target.value as LinkFilterStatus)}
                className="sm:col-span-3 px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
              >
                <option value="all">All Status</option>
                <option value="unlinked">Unlinked</option>
                <option value="partial">Partial</option>
                <option value="linked">Linked</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
            {filteredSales.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No matching sale invoices found.
              </div>
            ) : (
              filteredSales.map((b) => {
                const preGst = getBillPreGstSale(b);
                const allocated = getAllocatedSaleTotal(links, b.id);
                const remaining = round2(Math.max(0, preGst - allocated));
                const linkCount = getLinksForSale(links, b.id).length;
                const isSelected = selectedSaleId === b.id;

                return (
                  <button
                    key={`sale-${b.id}`}
                    type="button"
                    onClick={() => handleSelectSale(b)}
                    className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#243333] text-white'
                        : 'hover:bg-slate-50 text-slate-900'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`font-mono font-black text-xs whitespace-nowrap ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                          {b.billNumber}
                        </span>
                        {!isSelected && seriesChip(getBillSeriesId(b))}
                        {!isSelected && allocationBadge(allocated, preGst)}
                        {linkCount > 0 && (
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap ${isSelected ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'}`}>
                            {linkCount} link{linkCount > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                      <div className={`text-[11px] truncate ${isSelected ? 'text-white/80' : 'text-slate-600'}`}>
                        {b.customerName} · <span className="font-mono">{formatDate(b.date)}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      <div className={`font-mono font-bold text-xs tabular-nums whitespace-nowrap ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                        {formatCurrency(preGst)}
                      </div>
                      <div className={`font-mono text-[10px] tabular-nums whitespace-nowrap ${isSelected ? 'text-emerald-200' : remaining > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                        Rem: {formatCurrency(remaining)}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT PANE: PURCHASES */}
        <div className="bg-white border border-slate-200 rounded-2xl flex flex-col overflow-hidden">
          <div className="p-3.5 bg-slate-50 border-b border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-800">
                Right Pane · Purchase Bills ({filteredPurchases.length})
              </h2>
              <span className="text-[10px] font-semibold text-slate-500">Click to select</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <div className="sm:col-span-6 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={purchaseSearch}
                  onChange={(e) => setPurchaseSearch(e.target.value)}
                  placeholder="Search bill #, vendor inv # or mill..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                />
              </div>
              <select
                value={purchaseSeriesFilter}
                onChange={(e) => setPurchaseSeriesFilter(e.target.value as SeriesFilter)}
                className="sm:col-span-3 px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
              >
                <option value="all">All Series</option>
                <option value="series_1">S1 · ITC</option>
                <option value="series_2">S2 · Memo</option>
                <option value="series_3">S3 · Draft</option>
              </select>
              <select
                value={purchaseStatusFilter}
                onChange={(e) => setPurchaseStatusFilter(e.target.value as LinkFilterStatus)}
                className="sm:col-span-3 px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
              >
                <option value="all">All Status</option>
                <option value="unlinked">Unlinked</option>
                <option value="partial">Partial</option>
                <option value="linked">Linked</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
            {filteredPurchases.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No matching purchase bills found.
              </div>
            ) : (
              filteredPurchases.map((b) => {
                const preGst = getBillPreGstPurchase(b);
                const allocated = getAllocatedPurchaseTotal(links, b.id);
                const remaining = round2(Math.max(0, preGst - allocated));
                const linkCount = getLinksForPurchase(links, b.id).length;
                const isSelected = selectedPurchaseId === b.id;

                return (
                  <button
                    key={`pur-${b.id}`}
                    type="button"
                    onClick={() => handleSelectPurchase(b)}
                    className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#C87D4B] text-white'
                        : 'hover:bg-slate-50 text-slate-900'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`font-mono font-black text-xs whitespace-nowrap ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                          {b.vendorInvoiceNumber || b.billNumber}
                        </span>
                        {b.vendorInvoiceNumber && (
                          <span className={`text-[10px] font-mono whitespace-nowrap ${isSelected ? 'text-white/80' : 'text-slate-400'}`}>
                            ({b.billNumber})
                          </span>
                        )}
                        {!isSelected && seriesChip(getPurchaseSeriesId(b))}
                        {!isSelected && allocationBadge(allocated, preGst)}
                        {linkCount > 0 && (
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap ${isSelected ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'}`}>
                            {linkCount} link{linkCount > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                      <div className={`text-[11px] truncate ${isSelected ? 'text-white/85' : 'text-slate-600'}`}>
                        {b.manufacturerName || 'Factory / Vendor'} · <span className="font-mono">{formatDate(b.date)}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      <div className={`font-mono font-bold text-xs tabular-nums whitespace-nowrap ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                        {formatCurrency(preGst)}
                      </div>
                      <div className={`font-mono text-[10px] tabular-nums whitespace-nowrap ${isSelected ? 'text-white' : remaining > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                        Rem: {formatCurrency(remaining)}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Interactive Allocation & Link Action Bar */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Link2 className="w-4 h-4 text-[#C87D4B]" />
            <span>
              {editingLinkId ? 'Edit Existing Link Allocation' : 'Create Sale ↔ Purchase Link (Pre-GST Allocation)'}
            </span>
          </div>
          {(selectedSale || selectedPurchase || editingLinkId) && (
            <button
              type="button"
              onClick={handleClearSelection}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear Selection</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3 bg-slate-800/80 border border-slate-700 rounded-xl p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Selected Sale</div>
            <div className="text-xs font-mono font-bold truncate mt-0.5 whitespace-nowrap">
              {selectedSale ? `${selectedSale.billNumber} · ${selectedSale.customerName}` : '— Select from left pane —'}
            </div>
            <label className="block text-[10px] text-slate-300 mt-2 mb-0.5">Allocated Sale (Pre-GST ₹)</label>
            <input
              type="number"
              step="0.01"
              value={allocSaleInput}
              onChange={(e) => setAllocSaleInput(e.target.value)}
              placeholder="0.00"
              className="w-full px-2.5 py-1.5 text-xs font-mono font-bold tabular-nums bg-slate-950 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div className="md:col-span-3 bg-slate-800/80 border border-slate-700 rounded-xl p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Selected Purchase</div>
            <div className="text-xs font-mono font-bold truncate mt-0.5 whitespace-nowrap">
              {selectedPurchase
                ? `${selectedPurchase.vendorInvoiceNumber || selectedPurchase.billNumber} · ${selectedPurchase.manufacturerName}`
                : '— Select from right pane —'}
            </div>
            <label className="block text-[10px] text-slate-300 mt-2 mb-0.5">Allocated Purchase (Pre-GST ₹)</label>
            <input
              type="number"
              step="0.01"
              value={allocPurchaseInput}
              onChange={(e) => setAllocPurchaseInput(e.target.value)}
              placeholder="0.00"
              className="w-full px-2.5 py-1.5 text-xs font-mono font-bold tabular-nums bg-slate-950 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="md:col-span-2 bg-slate-800/80 border border-slate-700 rounded-xl p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Link Profit (Pre-GST)</div>
            <div className={`text-sm font-mono font-black tabular-nums mt-1 whitespace-nowrap ${draftProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {formatCurrency(draftProfit)}
            </div>
            <div className={`text-[11px] font-mono tabular-nums whitespace-nowrap ${draftProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              Margin: {draftMargin}%
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-1">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={linkNotes}
              onChange={(e) => setLinkNotes(e.target.value)}
              placeholder="e.g. Partial dispatch lot 1"
              className="w-full px-2.5 py-2 text-xs bg-slate-950 border border-slate-600 rounded-xl text-white focus:outline-none focus:border-[#C87D4B]"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              onClick={handleSubmitLink}
              disabled={!selectedSale || !selectedPurchase}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-black bg-[#C87D4B] hover:bg-[#b56d3d] disabled:opacity-40 text-white rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{editingLinkId ? 'Update Link' : 'Create Link'}</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`text-xs font-semibold flex items-center gap-1.5 px-3 py-2 rounded-lg border ${
              feedback.type === 'ok'
                ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                : 'bg-rose-950/60 text-rose-300 border-rose-800'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {/* Active Links Join Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Active `salePurchaseLinks` Join Table ({filteredLinks.length})
            </h2>
            <p className="text-[11px] text-slate-500">
              Full normalized many-to-many link ledger exported automatically with every backup.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={linksTableSearch}
              onChange={(e) => setLinksTableSearch(e.target.value)}
              placeholder="Filter linked bills or notes..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#243333]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {filteredLinks.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
              <Unlink className="w-6 h-6 text-slate-300" />
              <span>No Sale ↔ Purchase links recorded yet. Select a Sale on the left and a Purchase on the right to link them.</span>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-3 whitespace-nowrap">Sale Invoice</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Purchase Bill</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Allocated Sale (Excl. GST)</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Allocated Purchase (Excl. GST)</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Net Profit</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Notes</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Linked At</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLinks.map((l) => {
                  const sale = billsById.get(l.saleId);
                  const pur = billsById.get(l.purchaseId);
                  const profit = round2(l.allocatedSaleAmount - l.allocatedPurchaseAmount);
                  const margin = l.allocatedSaleAmount > 0 ? round2((profit / l.allocatedSaleAmount) * 100) : 0;

                  return (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">{sale?.billNumber || l.saleId}</div>
                        <div className="text-[11px] text-slate-500">{sale?.customerName || 'Deleted Bill'}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">
                          {pur?.vendorInvoiceNumber || pur?.billNumber || l.purchaseId}
                        </div>
                        <div className="text-[11px] text-slate-500">{pur?.manufacturerName || 'Deleted Bill'}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap text-slate-900">
                        {formatCurrency(l.allocatedSaleAmount)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap text-slate-900">
                        {formatCurrency(l.allocatedPurchaseAmount)}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-mono font-black tabular-nums whitespace-nowrap ${profit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {formatCurrency(profit)} <span className="text-[10px] font-bold">({margin}%)</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-[180px] truncate">{l.notes || '—'}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">{l.linkedAt}</td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditExistingLink(l)}
                            className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg cursor-pointer"
                            title="Edit allocation"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveLink(l.id)}
                            className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title="Unlink"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
