import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  X,
  Users,
  Factory,
  Building2,
  Phone,
  MessageSquare,
  FileText,
  CreditCard,
  Plus,
  Copy,
  Check,
  MapPin,
  ShieldCheck,
  ChevronRight,
  IndianRupee,
  AlertTriangle,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { Party, Bill } from '../types';
import { formatCurrency } from '../utils/formatters';

interface QuickPartySearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  parties: Party[];
  bills?: Bill[];
  onNavigateTab: (tab: any, partyId?: string) => void;
  onNewBill: () => void;
}

export const QuickPartySearchModal: React.FC<QuickPartySearchModalProps> = ({
  isOpen,
  onClose,
  parties = [],
  bills = [],
  onNavigateTab,
  onNewBill,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'customer' | 'manufacturer'>('all');
  const [copiedPartyId, setCopiedPartyId] = useState<string | null>(null);

  // Auto-focus search input when opened
  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
    }
  }, [isOpen]);

  const highlightMatch = (text: string | undefined, query: string) => {
    if (!text) return '';
    const trimmedQuery = query.trim();
    if (!trimmedQuery) return text;

    const tokens = trimmedQuery
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => t.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&'));

    if (tokens.length === 0) return text;

    try {
      const regex = new RegExp(`(${tokens.join('|')})`, 'gi');
      const parts = text.split(regex);

      return (
        <>
          {parts.map((part, i) => {
            const isMatch = tokens.some((token) => {
              try {
                return new RegExp(`^${token}$`, 'i').test(part);
              } catch {
                return part.toLowerCase() === token.toLowerCase();
              }
            });

            return isMatch ? (
              <mark
                key={i}
                className="bg-amber-300 text-amber-950 font-black px-1 py-0.5 rounded-xs ring-1 ring-amber-400/80 shadow-2xs"
              >
                {part}
              </mark>
            ) : (
              part
            );
          })}
        </>
      );
    } catch {
      return text;
    }
  };

  // Compute outstanding balance & bill counts for each party
  const partyStatsMap = useMemo(() => {
    const stats: Record<string, { totalOutstanding: number; totalBillsCount: number; lastBillDate?: string }> = {};

    parties.forEach((p) => {
      let totalOutstanding = 0;
      let totalBillsCount = 0;
      let lastBillDate: string | undefined = undefined;

      if (p.type === 'customer') {
        const customerBills = bills.filter((b) => b.customerId === p.id || b.customerName?.toLowerCase() === p.name.toLowerCase());
        totalBillsCount = customerBills.length;
        customerBills.forEach((b) => {
          totalOutstanding += b.customerBalanceDue || 0;
          if (!lastBillDate || b.date > lastBillDate) {
            lastBillDate = b.date;
          }
        });
      } else {
        const mfgBills = bills.filter((b) => b.manufacturerId === p.id || b.manufacturerName?.toLowerCase() === p.name.toLowerCase());
        totalBillsCount = mfgBills.length;
        mfgBills.forEach((b) => {
          totalOutstanding += b.manufacturerBalanceDue || 0;
          if (!lastBillDate || b.date > lastBillDate) {
            lastBillDate = b.date;
          }
        });
      }

      stats[p.id] = { totalOutstanding, totalBillsCount, lastBillDate };
    });

    return stats;
  }, [parties, bills]);

  // Filtered party list
  const filteredParties = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return parties.filter((party) => {
      // Type Filter
      if (filterType !== 'all' && party.type !== filterType) {
        return false;
      }

      // Search Query Filter
      if (!query) return true;

      const nameMatch = party.name.toLowerCase().includes(query);
      const shortNameMatch = party.shortName?.toLowerCase().includes(query) || false;
      const phoneMatch = party.phone.includes(query) || (party.whatsappNumbers && party.whatsappNumbers.includes(query));
      const cityMatch = party.city?.toLowerCase().includes(query) || false;
      const addressMatch = party.address?.toLowerCase().includes(query) || false;
      const gstinMatch = party.gstin?.toLowerCase().includes(query) || false;

      return nameMatch || shortNameMatch || phoneMatch || cityMatch || addressMatch || gstinMatch;
    });
  }, [parties, searchQuery, filterType]);

  const handleCopyPartyInfo = (party: Party) => {
    const infoText = `Party: ${party.name}\nPhone: ${party.phone}\nGSTIN: ${party.gstin || 'N/A'}\nCity: ${party.city || 'N/A'}`;
    navigator.clipboard.writeText(infoText);
    setCopiedPartyId(party.id);
    setTimeout(() => setCopiedPartyId(null), 2000);
  };

  const handleOpenLedger = (party: Party) => {
    onClose();
    if (party.type === 'customer') {
      onNavigateTab('client-ledgers');
    } else {
      onNavigateTab('manufacturer-ledgers');
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/80 backdrop-blur-xs animate-in fade-in duration-200 no-print">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-4 sm:p-5 flex items-center justify-between gap-4 border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-500/20 text-indigo-400 rounded-xl border border-indigo-500/30 shrink-0">
                <Search className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-black tracking-tight text-white">
                    Quick Party Search & Ledger Lookup
                  </h2>
                  <span className="text-xs bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2.5 py-0.5 rounded-full font-extrabold">
                    {filteredParties.length} Found
                  </span>
                </div>
                <p className="text-xs text-slate-300 font-medium mt-0.5">
                  Instant search for clients, factories, contacts, GSTIN numbers & ledger balances
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors cursor-pointer shrink-0"
              title="Close Party Search"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                placeholder="Type party name, short code, phone, GSTIN, city or address..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-10 py-3 text-sm font-bold bg-white border border-slate-300 rounded-xl focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none text-slate-900 shadow-2xs placeholder:font-normal placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Category Filter Tabs */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setFilterType('all')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    filterType === 'all'
                      ? 'bg-slate-900 text-white shadow-2xs font-extrabold'
                      : 'bg-white hover:bg-slate-200 text-slate-700 border border-slate-200'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>All Parties ({parties.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('customer')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    filterType === 'customer'
                      ? 'bg-indigo-600 text-white shadow-2xs font-extrabold'
                      : 'bg-white hover:bg-slate-200 text-slate-700 border border-slate-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Customers ({parties.filter((p) => p.type === 'customer').length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('manufacturer')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    filterType === 'manufacturer'
                      ? 'bg-amber-600 text-white shadow-2xs font-extrabold'
                      : 'bg-white hover:bg-slate-200 text-slate-700 border border-slate-200'
                  }`}
                >
                  <Factory className="w-3.5 h-3.5 text-amber-400" />
                  <span>Manufacturers ({parties.filter((p) => p.type === 'manufacturer').length})</span>
                </button>
              </div>

              <span className="text-[11px] text-slate-500 font-medium">
                Click party card to open full ledger
              </span>
            </div>
          </div>

          {/* Party List Content */}
          <div className="p-4 overflow-y-auto space-y-3 flex-1 bg-slate-100/50">
            {filteredParties.length === 0 ? (
              <div className="p-10 bg-white rounded-2xl border border-dashed border-slate-200 text-center space-y-2">
                <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="text-sm font-black text-slate-800">No matching parties found</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Try searching with a different keyword or create a new bill directly.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNewBill();
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Bill / Invoice</span>
                </button>
              </div>
            ) : (
              filteredParties.map((party) => {
                const stats = partyStatsMap[party.id] || { totalOutstanding: 0, totalBillsCount: 0 };
                const isCustomer = party.type === 'customer';
                const hasCreditLimitAlert =
                  isCustomer && party.creditLimit && stats.totalOutstanding > party.creditLimit;

                return (
                  <div
                    key={party.id}
                    className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs hover:shadow-xs hover:border-indigo-300 transition-all space-y-3 group"
                  >
                    {/* Top Row: Name, Badges & Stats */}
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-3">
                        <div
                          className={`p-2.5 rounded-xl border shrink-0 ${
                            isCustomer
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {isCustomer ? <Users className="w-5 h-5" /> : <Factory className="w-5 h-5" />}
                        </div>

                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-black text-slate-900 group-hover:text-indigo-600 transition-colors">
                              {highlightMatch(party.name, searchQuery)}
                            </h3>
                            {party.shortName && (
                              <span className="text-[10px] font-extrabold px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md border border-slate-200">
                                {highlightMatch(party.shortName, searchQuery)}
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                                isCustomer
                                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {isCustomer ? 'Client / Buyer' : 'Factory / Supplier'}
                            </span>
                            {party.taxPreference === 'gst' ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full flex items-center gap-0.5">
                                <ShieldCheck className="w-3 h-3 text-emerald-600" /> GST Tax
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-600 border border-slate-200 rounded-full">
                                Non-GST
                              </span>
                            )}
                          </div>

                          {/* Location & GSTIN info */}
                          <div className="flex items-center gap-3 text-xs text-slate-500 font-medium mt-1 flex-wrap">
                            {party.city && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-slate-400" />
                                <span>{highlightMatch(party.city, searchQuery)}</span>
                              </span>
                            )}
                            {party.phone && (
                              <span className="flex items-center gap-1">
                                <Phone className="w-3 h-3 text-slate-400" />
                                <span>{highlightMatch(party.phone, searchQuery)}</span>
                              </span>
                            )}
                            {party.gstin && (
                              <span className="font-mono text-[11px] bg-slate-50 px-2 py-0.5 rounded border border-slate-200 text-slate-700">
                                GST: {highlightMatch(party.gstin, searchQuery)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Outstanding Balance Badge */}
                      <div className="text-right">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          {isCustomer ? 'Pending Receivable' : 'Pending Payable'}
                        </span>
                        <div
                          className={`text-base font-black ${
                            stats.totalOutstanding > 0
                              ? isCustomer
                                ? 'text-rose-600'
                                : 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {formatCurrency(stats.totalOutstanding)}
                        </div>
                        <span className="text-[10px] text-slate-400 font-medium block">
                          {stats.totalBillsCount} total bills logged
                        </span>
                      </div>
                    </div>

                    {/* Credit Limit Alert Banner */}
                    {hasCreditLimitAlert && (
                      <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 font-bold flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>
                            Credit Limit Exceeded! Outstanding ({formatCurrency(stats.totalOutstanding)}) exceeds set limit of {formatCurrency(party.creditLimit!)}.
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Bottom Action Bar */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyPartyInfo(party)}
                          className="px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
                          title="Copy party name, contact & GSTIN"
                        >
                          {copiedPartyId === party.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          <span>{copiedPartyId === party.id ? 'Copied' : 'Copy Info'}</span>
                        </button>

                        {party.phone && (
                          <a
                            href={`https://wa.me/${party.phone.replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200 transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                            <span>WhatsApp</span>
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onNewBill();
                          }}
                          className="px-3 py-1.5 text-xs font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 text-blue-600" />
                          <span>New Bill</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenLedger(party)}
                          className="px-3.5 py-1.5 text-xs font-extrabold bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
                        >
                          <span>Open Ledger</span>
                          <ArrowRight className="w-3.5 h-3.5 text-indigo-300" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="bg-slate-100 p-3.5 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0 text-xs font-medium text-slate-600">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <span>Real-time party directory synchronized with ledgers</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-bold bg-white hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
