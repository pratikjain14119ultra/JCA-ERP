import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Bill, Party, LineItem, UnitType, TaxType, ManufacturerPaymentModeType, OrderStatus, CatalogProduct, DocumentAttachment } from '../types';
import { formatCurrency, formatDate, calculateNextBillNumbers } from '../utils/formatters';
import { getStoredGoLiveDate, isDateBeforeGoLive, formatIsoToDDMMYYYY } from '../utils/goLiveUtils';
import { getSavedCities, rememberCity } from '../utils/citySuggestions';
import { validateBillLineItems, checkDuplicateBillRef } from '../utils/formSanitizer';
import { recordAuditLog } from '../utils/auditLogger';
import { validateGSTIN, openGSTPortalVerification, getWhatsAppDirectLink } from '../utils/gstValidator';
import { VoiceMicButton } from './VoiceMicButton';
import { DocumentCameraModal } from './DocumentCameraModal';
import { AutomatedBillExtractorModal } from './AutomatedBillExtractorModal';
import {
  detectProductCategory,
  STANDARD_PRODUCT_CATEGORIES,
} from '../utils/categorySuggester';
import {
  X,
  Plus,
  Trash2,
  Building2,
  QrCode,
  ArrowRight,
  TrendingUp,
  Save,
  MessageSquare,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  FileText,
  RotateCcw,
  BookOpen,
  Package,
  Boxes,
  History,
  Camera,
  Eye,
  Paperclip,
  Tag,
  Sparkles,
  Search,
  Filter,
  Check,
  UserCheck,
  Calculator,
  ReceiptText,
  Mail,
  Upload,
} from 'lucide-react';
import {
  isAutoEmailOnSaveEnabled,
  setAutoEmailOnSaveEnabled,
  autoDispatchInvoiceEmail,
} from '../utils/emailInvoiceManager';

interface ItemPriceHistoryTooltipProps {
  item: LineItem;
  catalogProducts: CatalogProduct[];
  existingBills: Bill[];
  onSelectRate: (rate: number) => void;
}

const ItemPriceHistoryTooltip: React.FC<ItemPriceHistoryTooltipProps> = ({
  item,
  catalogProducts = [],
  existingBills = [],
  onSelectRate,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  // 1. Find matching catalog product
  const matchedCatalog = React.useMemo(() => {
    if (!catalogProducts || catalogProducts.length === 0) return null;

    const itemDescLower = (item.description || '').toLowerCase().trim();

    // Direct product name match or inclusion
    let match = catalogProducts.find((p) => {
      const pName = p.productName.toLowerCase().trim();
      return pName && (itemDescLower.includes(pName) || pName.includes(itemDescLower));
    });
    if (match) return match;

    // Bag size match
    if (item.bagSize) {
      match = catalogProducts.find(
        (p) => p.bagSize && p.bagSize.toLowerCase().trim() === item.bagSize?.toLowerCase().trim()
      );
      if (match) return match;
    }

    return null;
  }, [item.description, item.bagSize, item.micronGauge, catalogProducts]);

  // 2. Find last 3 sold prices in existing bills
  const recentSales = React.useMemo(() => {
    if (!existingBills || existingBills.length === 0) return [];

    const itemDescLower = (item.description || '').toLowerCase().trim();
    const catalogNameLower = matchedCatalog?.productName.toLowerCase().trim();
    const bagSizeLower = (item.bagSize || matchedCatalog?.bagSize || '').toLowerCase().trim();

    const results: Array<{
      billId: string;
      billRef: string;
      customerName: string;
      date: string;
      sellRate: number;
      sellUnit: UnitType;
      sellQty: number;
    }> = [];

    // Sort bills by date descending (newest first)
    const sortedBills = [...existingBills].sort((a, b) => {
      const dateA = new Date(a.date || 0).getTime();
      const dateB = new Date(b.date || 0).getTime();
      return dateB - dateA;
    });

    for (const bill of sortedBills) {
      if (!bill.items || bill.items.length === 0) continue;

      for (const billItem of bill.items) {
        if (!billItem.sellRate || billItem.sellRate <= 0) continue;

        const bDescLower = (billItem.description || '').toLowerCase().trim();
        const bBagSizeLower = (billItem.bagSize || '').toLowerCase().trim();

        let isMatch = false;

        // Check match by catalog product name
        if (catalogNameLower && (bDescLower.includes(catalogNameLower) || catalogNameLower.includes(bDescLower))) {
          isMatch = true;
        }
        // Or check match by item description
        else if (
          itemDescLower &&
          itemDescLower.length >= 3 &&
          (bDescLower.includes(itemDescLower) || itemDescLower.includes(bDescLower))
        ) {
          isMatch = true;
        }
        // Or check match by bagSize
        else if (bagSizeLower && bagSizeLower.length >= 2 && bBagSizeLower === bagSizeLower) {
          isMatch = true;
        }

        if (isMatch) {
          results.push({
            billId: bill.id,
            billRef: bill.masterRefNo || bill.billNumber,
            customerName: bill.customerName || 'Customer',
            date: bill.date,
            sellRate: billItem.sellRate,
            sellUnit: billItem.sellUnit || 'pcs',
            sellQty: billItem.sellQty || 0,
          });
          break; // Avoid double counting the same bill if multiple line items match
        }
      }

      if (results.length >= 3) break;
    }

    return results;
  }, [item.description, item.bagSize, matchedCatalog, existingBills]);

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-extrabold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 rounded-md transition-all cursor-pointer shadow-2xs"
        title="Click to view recent price history"
      >
        <History className="w-2.5 h-2.5 text-indigo-600" />
        <span>Price History</span>
      </button>

      {isOpen && (
        <>
          {/* Backdrop click listener to close popover when clicking outside */}
          <div className="fixed inset-0 z-30" onClick={() => setIsOpen(false)} />

          {/* Popover Card */}
          <div className="absolute right-0 sm:left-0 top-full mt-1.5 z-40 w-72 bg-[#FAF8F5] text-stone-900 rounded-xl p-3 shadow-2xl border border-[#DFD8CC] text-xs space-y-2.5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-[#DFD8CC] pb-1.5">
              <div className="flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-amber-700" />
                <span className="font-extrabold text-xs text-stone-900">Product Price History</span>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-stone-400 hover:text-stone-800 text-[10px] p-0.5 rounded hover:bg-stone-200/60 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Matched Catalog Info */}
            <div className="bg-[#FAF7F2] p-2 rounded-lg border border-[#DFD8CC] space-y-1">
              <p className="text-[11px] font-extrabold text-stone-900 truncate">
                {matchedCatalog ? matchedCatalog.productName : item.description || 'Current Item'}
              </p>

              {matchedCatalog ? (
                <div className="flex items-center justify-between text-[10px] text-slate-300 pt-1 border-t border-slate-700/50">
                  <span>Catalog Base Spec Rate:</span>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectRate(matchedCatalog.baseSellRate);
                      setIsOpen(false);
                    }}
                    className="font-black text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer flex items-center gap-1"
                    title="Click to apply base rate"
                  >
                    <span>₹{matchedCatalog.baseSellRate}/{matchedCatalog.defaultSellUnit}</span>
                    <span className="text-[9px] bg-emerald-950 text-emerald-300 font-extrabold px-1.5 py-0.2 rounded border border-emerald-800">
                      Apply
                    </span>
                  </button>
                </div>
              ) : (
                <p className="text-[10px] text-slate-400 italic">No catalog spec linked</p>
              )}
            </div>

            {/* Last 3 Sold Prices */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                  Last 3 Invoiced Sales:
                </p>
                {recentSales.length > 0 && (
                  <span className="text-[9px] text-slate-400 font-medium">Click rate to apply</span>
                )}
              </div>

              {recentSales.length === 0 ? (
                <div className="p-2.5 bg-slate-800/40 rounded-lg text-[10px] text-slate-400 text-center italic border border-slate-800">
                  No prior sales recorded for this product spec.
                </div>
              ) : (
                recentSales.map((sale, idx) => (
                  <div
                    key={sale.billId + idx}
                    onClick={() => {
                      onSelectRate(sale.sellRate);
                      setIsOpen(false);
                    }}
                    className="p-2 bg-slate-800 hover:bg-slate-750 border border-slate-700 hover:border-indigo-500/80 rounded-lg transition-all cursor-pointer flex items-center justify-between gap-2 group"
                    title={`Click to set sell rate to ₹${sale.sellRate}`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[11px] text-slate-200 truncate group-hover:text-indigo-300">
                          {sale.customerName}
                        </span>
                        <span className="text-[9px] text-slate-400 font-mono">
                          #{sale.billRef}
                        </span>
                      </div>
                      <p className="text-[9px] text-slate-400">
                        {formatDate(sale.date)} • Qty: {sale.sellQty} {sale.sellUnit}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-extrabold text-xs text-emerald-400 group-hover:text-emerald-300 block">
                        ₹{sale.sellRate}/{sale.sellUnit}
                      </span>
                      <span className="text-[9px] font-bold text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity">
                        Set Rate ↵
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

interface CatalogProductPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalogProducts: CatalogProduct[];
  onSelectProduct: (catalogProdId: string, itemIdx?: number | null) => void;
  targetItemIdx?: number | null;
}

const CatalogProductPickerModal: React.FC<CatalogProductPickerModalProps> = ({
  isOpen,
  onClose,
  catalogProducts,
  onSelectProduct,
  targetItemIdx,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  if (!isOpen) return null;

  const categories = Array.from(
    new Set(catalogProducts.map((p) => p.category).filter(Boolean))
  ) as string[];

  const filteredProducts = catalogProducts.filter((p) => {
    const matchesCategory =
      selectedCategory === 'all' || p.category === selectedCategory;
    const query = search.toLowerCase().trim();
    const matchesSearch =
      !query ||
      p.productName.toLowerCase().includes(query) ||
      (p.category && p.category.toLowerCase().includes(query)) ||
      (p.bagSize && p.bagSize.toLowerCase().includes(query)) ||
      (p.micronGauge && p.micronGauge.toLowerCase().includes(query)) ||
      (p.notes && p.notes.toLowerCase().includes(query));

    return matchesCategory && matchesSearch;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs animate-fadeIn">
      <div className="bg-[#FAF8F5] rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-[#DFD8CC] overflow-hidden">
        {/* Header */}
        <div className="bg-[#FAF7F2] text-stone-900 p-4 flex items-center justify-between shrink-0 border-b border-[#DFD8CC]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-500/10 text-amber-800 rounded-xl border border-amber-500/20">
              <BookOpen className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                Product Catalog Specs Picker
                {targetItemIdx !== null && targetItemIdx !== undefined ? (
                  <span className="text-xs font-semibold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300">
                    Updating Line #{targetItemIdx + 1}
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-emerald-900 bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-300">
                    + New Line Item
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-300">
                Select a product from your catalog to auto-populate description, units, conversion factor, & default rates
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Category Filter Bar */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search catalog product by name, category, size (12x15), gauge (150 Micron)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-2xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
            <span className="text-[11px] font-bold text-slate-500 shrink-0 flex items-center gap-1 mr-1">
              <Filter className="w-3 h-3" /> Filter:
            </span>
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                selectedCategory === 'all'
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              All ({catalogProducts.length})
            </button>
            {categories.map((cat) => {
              const count = catalogProducts.filter((p) => p.category === cat).length;
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Cards List */}
        <div className="p-4 overflow-y-auto flex-1 space-y-3">
          {filteredProducts.length === 0 ? (
            <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-bold text-slate-600">No matching catalog products found</p>
              <p className="text-[11px] text-slate-400">Try adjusting your search query or category filter</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  onClick={() => {
                    onSelectProduct(product.id, targetItemIdx);
                    onClose();
                  }}
                  className="p-3.5 bg-white rounded-xl border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between space-y-2.5 group"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-extrabold text-slate-900 text-xs group-hover:text-indigo-600 transition-colors">
                        {product.productName}
                      </h4>
                      {product.category && (
                        <span className="text-[10px] font-bold bg-amber-50 text-amber-800 px-2 py-0.5 rounded-md border border-amber-200/80 shrink-0">
                          {product.category}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {product.bagSize && (
                        <span className="bg-slate-100 text-slate-700 font-semibold px-2 py-0.5 rounded border border-slate-200">
                          Size: {product.bagSize}
                        </span>
                      )}
                      {product.micronGauge && (
                        <span className="bg-slate-100 text-slate-700 font-semibold px-2 py-0.5 rounded border border-slate-200">
                          Gauge: {product.micronGauge}
                        </span>
                      )}
                      <span className="bg-indigo-50 text-indigo-800 font-semibold px-2 py-0.5 rounded border border-indigo-200">
                        Ratio: 1 {product.defaultBuyUnit || 'kg'} = {product.defaultConversionFactor || 1} {product.defaultSellUnit || 'pcs'}
                      </span>
                    </div>

                    {product.notes && (
                      <p className="text-[11px] text-slate-500 italic line-clamp-1">
                        {product.notes}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 text-xs">
                      <div>
                        <span className="text-[9px] uppercase font-bold text-slate-400 block">Mfg Rate</span>
                        <span className="font-extrabold text-slate-800">
                          ₹{product.baseBuyRate || 0}/{product.defaultBuyUnit || 'kg'}
                        </span>
                      </div>
                      <div className="h-6 w-px bg-slate-200" />
                      <div>
                        <span className="text-[9px] uppercase font-bold text-indigo-400 block">Client Rate</span>
                        <span className="font-extrabold text-indigo-700">
                          ₹{product.baseSellRate || 0}/{product.defaultSellUnit || 'pcs'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="px-3 py-1.5 bg-indigo-600 group-hover:bg-indigo-700 text-white rounded-lg font-bold text-xs shadow-2xs flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Select</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface QuickAddPartyMiniModalProps {
  isOpen: boolean;
  partyType: 'customer' | 'manufacturer';
  isNonGstUnlocked?: boolean;
  onClose: () => void;
  onSave: (newParty: Party) => void;
}

const QuickAddPartyMiniModal: React.FC<QuickAddPartyMiniModalProps> = ({
  isOpen,
  partyType: initialPartyType,
  isNonGstUnlocked = false,
  onClose,
  onSave,
}) => {
  const [type, setType] = useState<'customer' | 'manufacturer'>(initialPartyType);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [taxPreference, setTaxPreference] = useState<TaxType>('gst');
  const [gstin, setGstin] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setType(initialPartyType);
    setError('');
  }, [initialPartyType, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter party / company name.');
      return;
    }

    const trimmedCity = city.trim();
    if (trimmedCity) {
      rememberCity(trimmedCity);
    }

    const newParty: Party = {
      id: `${type === 'customer' ? 'cust' : 'mfg'}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: name.trim(),
      shortName: shortName.trim() || undefined,
      type,
      phone: phone.trim() || 'N/A',
      whatsappNumbers: phone.trim() || undefined,
      email: email.trim() || undefined,
      taxPreference,
      gstin: gstin.trim().toUpperCase() || undefined,
      address: address.trim() || undefined,
      city: trimmedCity || undefined,
      creditLimit: creditLimit ? parseFloat(creditLimit) || 0 : undefined,
      preferredPaymentMode: taxPreference === 'gst' ? 'bank_transfer' : 'cash',
    };

    onSave(newParty);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-900/40 backdrop-blur-xs animate-in fade-in">
      <div className="bg-[#FAF8F5] rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl border border-[#DFD8CC] overflow-hidden">
        {/* Header */}
        <div className="p-4 bg-[#FAF7F2] text-stone-900 flex items-center justify-between shrink-0 border-b border-[#DFD8CC]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl border bg-amber-500/10 text-amber-800 border-amber-500/20">
              <Building2 className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <h3 className="text-base font-bold flex items-center gap-2 text-stone-900">
                <span>Quick Add {type === 'customer' ? 'Customer' : 'Manufacturer'}</span>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                  Fast Register
                </span>
              </h3>
              <p className="text-xs text-stone-600">
                Instantly register party and continue billing without leaving
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 rounded-lg cursor-pointer border border-[#DFD8CC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {error && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs font-bold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Party Type Toggle */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Party Classification</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('customer')}
                className={`py-2 px-3 text-xs font-bold rounded-xl border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  type === 'customer'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>Customer / Buyer</span>
              </button>
              <button
                type="button"
                onClick={() => setType('manufacturer')}
                className={`py-2 px-3 text-xs font-bold rounded-xl border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  type === 'manufacturer'
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>Manufacturer / Factory</span>
              </button>
            </div>
          </div>

          {/* Party Name with Dictation */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-800">
                {type === 'customer' ? 'Customer / Firm Name' : 'Manufacturer / Mill Name'} *
              </label>
              <VoiceMicButton
                onTranscript={(txt) => setName((prev) => (prev ? `${prev} ${txt}` : txt))}
                title="Dictate party name"
                size="sm"
              />
            </div>
            <input
              type="text"
              required
              placeholder={type === 'customer' ? 'e.g. Kohinoor Farsan & Sweets' : 'e.g. Balaji Extrusions'}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-xs font-bold text-slate-900 outline-none transition-all"
              autoFocus
            />
          </div>

          {/* Short Name / Code & Location City */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Short Name / Code
              </label>
              <input
                type="text"
                placeholder={type === 'customer' ? 'e.g. KOHI' : 'e.g. BLJ'}
                value={shortName}
                onChange={(e) => setShortName(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-xs font-bold text-slate-900 outline-none uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Location / City
              </label>
              <input
                type="text"
                list="billform-mini-city-suggestions"
                placeholder="Enter city (e.g., Surat, Mumbai, Delhi)"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                autoComplete="off"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-xs font-bold text-slate-900 outline-none"
              />
              <datalist id="billform-mini-city-suggestions">
                {getSavedCities().map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Tax Preference: GST vs Non-GST */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">Billing Tax Mode</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTaxPreference('gst')}
                className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                  taxPreference === 'gst'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                GST Regular (18%)
              </button>
              {isNonGstUnlocked && (
                <button
                  type="button"
                  onClick={() => setTaxPreference('non_gst')}
                  className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                    taxPreference === 'non_gst'
                      ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Non-GST / Estimate
                </button>
              )}
            </div>
          </div>

          {/* GSTIN & Credit Limit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                GSTIN (Optional)
              </label>
              <input
                type="text"
                maxLength={15}
                placeholder="24AAAAA0000A1Z5"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-xs font-mono font-bold text-slate-900 outline-none uppercase"
              />
            </div>

            {type === 'customer' ? (
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Credit Limit (₹)
                </label>
                <input
                  type="number"
                  step="5000"
                  placeholder="e.g. 100000"
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-xs font-bold text-slate-900 outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Phone / WhatsApp
                </label>
                <input
                  type="text"
                  placeholder="+91 98250 12345"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-xs font-bold text-slate-900 outline-none"
                />
              </div>
            )}
          </div>

          {type === 'customer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Phone / WhatsApp Number(s)
                </label>
                <input
                  type="text"
                  placeholder="+91 98250 12345, 94261 11223"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-xs font-bold text-slate-900 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Official Email ID
                </label>
                <input
                  type="email"
                  placeholder="billing@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-xs font-bold text-slate-900 outline-none"
                />
              </div>
            </div>
          )}

          {/* Address */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Dispatch / Office Address
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Shop 12, Main Road, Industrial Area"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-xs font-medium text-slate-900 outline-none resize-none"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`px-5 py-2 text-xs font-bold text-white rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5 ${
                type === 'customer'
                  ? 'bg-indigo-600 hover:bg-indigo-700'
                  : 'bg-purple-600 hover:bg-purple-700'
              }`}
            >
              <Check className="w-4 h-4" />
              <span>Save & Select Party</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface Props {
  parties: Party[];
  existingBills?: Bill[];
  initialBillNumber?: string;
  initialBillToDuplicate?: Bill;
  initialBillToEdit?: Bill;
  isNonGstUnlocked?: boolean;
  catalogProducts?: CatalogProduct[];
  onOpenSecretVault?: () => void;
  onAddParty?: (party: Party) => void;
  onSaveBill: (bill: Bill) => void;
  onClose: () => void;
  goLiveDate?: string;
}

export const BillForm: React.FC<Props> = ({
  parties,
  existingBills = [],
  initialBillNumber,
  initialBillToDuplicate,
  initialBillToEdit,
  isNonGstUnlocked = false,
  catalogProducts = [],
  onOpenSecretVault,
  onAddParty,
  onSaveBill,
  onClose,
  goLiveDate,
}) => {
  const effectiveGoLiveDate = goLiveDate || getStoredGoLiveDate();
  const initialRefBill = initialBillToEdit || initialBillToDuplicate;
  const isEditing = !!initialBillToEdit;

  // Catalog Picker Modal State
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState<boolean>(false);
  const [catalogModalTargetIdx, setCatalogModalTargetIdx] = useState<number | null>(null);

  const savedCityOptions = React.useMemo(() => getSavedCities(parties), [parties]);

  const customers = parties
    .filter((p) => p.type === 'customer' || p.type === 'both')
    .filter((p) => (isNonGstUnlocked ? true : p.taxPreference !== 'non_gst'));

  const manufacturers = parties
    .filter((p) => p.type === 'manufacturer' || p.type === 'both')
    .filter((p) =>
      isNonGstUnlocked ? true : p.paymentModeType === 'both' || p.taxPreference !== 'non_gst'
    );

  const autoNumbers = calculateNextBillNumbers(existingBills);
  const initialIsPurchaseOnly = Boolean(
    initialRefBill &&
      (initialRefBill.customerId === 'self_warehouse' ||
        ((initialRefBill.totalSaleAmount || 0) <= 0 && (initialRefBill.totalCostAmount || 0) > 0))
  );

  const [masterRefNo, setMasterRefNo] = useState(
    initialIsPurchaseOnly
      ? initialRefBill?.billNumber || initialRefBill?.masterRefNo || ''
      : initialRefBill?.masterRefNo || initialBillNumber || autoNumbers.masterRefNo
  );
  const [billNumber, setBillNumber] = useState(
    initialIsPurchaseOnly
      ? initialRefBill?.billNumber || ''
      : initialRefBill?.billNumber ||
        initialBillNumber ||
        (initialRefBill?.customerTaxType === 'non_gst' ? autoNumbers.nonGstBillNo : autoNumbers.gstBillNo)
  );
  const [date, setDate] = useState(initialRefBill?.date || new Date().toISOString().split('T')[0]);
  const [isHistorical, setIsHistorical] = useState<boolean>(() => {
    if (initialRefBill?.isHistorical !== undefined) return Boolean(initialRefBill.isHistorical);
    return isDateBeforeGoLive(initialRefBill?.date || new Date().toISOString().split('T')[0], effectiveGoLiveDate);
  });
  const [dueDate, setDueDate] = useState(
    initialRefBill?.dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );

  // Dispatch & Dye Details
  const [transportName, setTransportName] = useState(initialRefBill?.transportName || '');
  const [lrNumber, setLrNumber] = useState(initialRefBill?.lrNumber || '');
  const [stereoDyeCost, setStereoDyeCost] = useState<number>(initialRefBill?.stereoDyeCost || 0);
  const [stereoDyeSale, setStereoDyeSale] = useState<number>(initialRefBill?.stereoDyeSale || 0);
  const [dyeCode, setDyeCode] = useState(initialRefBill?.dyeCode || '');

  // Product Category Tag & Keyword Auto-Suggestion State
  const [categoryTag, setCategoryTag] = useState<string>(initialRefBill?.category || '');
  const [userModifiedCategory, setUserModifiedCategory] = useState<boolean>(!!initialRefBill?.category);

  // Customer Matching for Duplicated / Edited Bills
  const matchedCustomer = initialRefBill?.customerId
    ? customers.find((c) => c.id === initialRefBill.customerId)
    : customers.find((c) => c.name.toLowerCase() === (initialRefBill?.customerName || '').toLowerCase());

  const matchedMfg = initialRefBill?.manufacturerId
    ? manufacturers.find((m) => m.id === initialRefBill.manufacturerId)
    : manufacturers.find((m) => m.name.toLowerCase() === (initialRefBill?.manufacturerName || '').toLowerCase());

  // Customer State
  const [custMode, setCustMode] = useState<'saved' | 'new'>(
    initialRefBill ? (matchedCustomer ? 'saved' : 'new') : 'saved'
  );
  const [selectedCustId, setSelectedCustId] = useState<string>(matchedCustomer?.id || '');
  const [customCustName, setCustomCustName] = useState(initialRefBill?.customerName || '');
  const [custCityInput, setCustCityInput] = useState(
    initialRefBill?.customerCity || matchedCustomer?.city || ''
  );
  const [custAddressInput, setCustAddressInput] = useState(
    initialRefBill?.customerAddress || matchedCustomer?.address || ''
  );
  const [custEmailInput, setCustEmailInput] = useState(
    initialRefBill?.customerEmail || matchedCustomer?.email || ''
  );
  const [custWhatsappInput, setCustWhatsappInput] = useState(
    initialRefBill?.customerPhone || initialRefBill?.customerWhatsapp || matchedCustomer?.whatsappNumbers || matchedCustomer?.phone || ''
  );
  const [custGstinInput, setCustGstinInput] = useState(
    initialRefBill?.customerGstin || matchedCustomer?.gstin || ''
  );
  const [custCreditLimitInput, setCustCreditLimitInput] = useState(
    initialRefBill?.customerCreditLimit !== undefined
      ? initialRefBill.customerCreditLimit.toString()
      : matchedCustomer?.creditLimit !== undefined
      ? matchedCustomer.creditLimit.toString()
      : ''
  );
  const [custTaxType, setCustTaxType] = useState<TaxType>(initialRefBill?.customerTaxType || 'gst');
  const [autoEmailInvoice, setAutoEmailInvoice] = useState(() => isAutoEmailOnSaveEnabled());

  // Manufacturer State
  const [mfgMode, setMfgMode] = useState<'saved' | 'new'>(
    initialRefBill ? (matchedMfg ? 'saved' : 'new') : 'saved'
  );
  const [selectedMfgId, setSelectedMfgId] = useState<string>(matchedMfg?.id || '');
  const [customMfgName, setCustomMfgName] = useState(initialRefBill?.manufacturerName || '');
  const [mfgCityInput, setMfgCityInput] = useState(
    initialRefBill?.manufacturerCity || matchedMfg?.city || ''
  );
  const [mfgShortNameInput, setMfgShortNameInput] = useState(
    initialRefBill?.manufacturerShortName || matchedMfg?.shortName || ''
  );
  const [mfgGstinInput, setMfgGstinInput] = useState(
    initialRefBill?.manufacturerGstin || matchedMfg?.gstin || ''
  );
  const [mfgPhoneInput, setMfgPhoneInput] = useState(matchedMfg?.phone || '');
  const [mfgTaxType, setMfgTaxType] = useState<TaxType>(initialRefBill?.manufacturerTaxType || 'gst');
  const [mfgPaymentModeType, setMfgPaymentModeType] = useState<ManufacturerPaymentModeType>(
    initialRefBill?.manufacturerPaymentModeType ||
      matchedMfg?.paymentModeType ||
      (initialRefBill?.manufacturerTaxType === 'non_gst' ? 'direct_qr' : 'gst_bank')
  );
  const [mfgBankAccountInput, setMfgBankAccountInput] = useState(
    initialRefBill?.manufacturerBankAccount || matchedMfg?.bankAccount || ''
  );
  const [mfgIfscInput, setMfgIfscInput] = useState(
    initialRefBill?.manufacturerIfscCode || matchedMfg?.ifscCode || ''
  );
  const [mfgQrDetailInput, setMfgQrDetailInput] = useState(
    initialRefBill?.manufacturerQrDetail || matchedMfg?.qrCodeDetail || ''
  );

  // Line items state
  const [items, setItems] = useState<LineItem[]>(
    initialRefBill?.items && initialRefBill.items.length > 0
      ? initialRefBill.items.map((it, idx) => ({
          ...it,
          id: it.id || `item-${Date.now()}-${idx}`,
        }))
      : [
          {
            id: `item-${Date.now()}`,
            description: '',
            buyUnit: 'kg',
            sellUnit: 'pcs',
            buyQty: 0,
            sellQty: 0,
            conversionFactor: 1,
            buyRate: 0,
            buyAmount: 0,
            sellRate: 0,
            sellAmount: 0,
          },
        ]
  );

  // Automatic Product Category Keyword Detection
  const suggestedCategoryInfo = React.useMemo(() => {
    return detectProductCategory(items, catalogProducts);
  }, [items, catalogProducts]);

  // Sync auto-suggested category when user hasn't overridden it manually
  React.useEffect(() => {
    if (!userModifiedCategory && suggestedCategoryInfo) {
      setCategoryTag(suggestedCategoryInfo.category);
    }
  }, [suggestedCategoryInfo, userModifiedCategory]);

  // Initial Payments
  const [custAdvance, setCustAdvance] = useState<number>(
    initialBillToEdit ? initialBillToEdit.customerPaidAmount : 0
  );
  const [mfgAdvance, setMfgAdvance] = useState<number>(
    initialBillToEdit ? initialBillToEdit.manufacturerPaidAmount : 0
  );

  const [orderStatus, setOrderStatus] = useState<OrderStatus>(initialRefBill?.orderStatus || 'pending');
  const [notes, setNotes] = useState(initialRefBill?.notes || '');
  const [attachments, setAttachments] = useState<DocumentAttachment[]>(
    initialBillToEdit?.attachments || initialRefBill?.attachments || []
  );
  const [isScanModalOpen, setIsScanModalOpen] = useState<boolean>(false);
  const [viewingAttachment, setViewingAttachment] = useState<DocumentAttachment | null>(null);
  const [isDraggingAttachments, setIsDraggingAttachments] = useState<boolean>(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const attachmentInputRef = React.useRef<HTMLInputElement | null>(null);

  const isPdfAttachment = (att: DocumentAttachment) =>
    att.fileType === 'application/pdf' ||
    att.url.startsWith('data:application/pdf') ||
    /\.pdf$/i.test(att.name || '');

  const formatFileSize = (bytes?: number) => {
    if (!bytes || bytes <= 0) return '';
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  };

  const handleAttachmentFiles = (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    setAttachmentError(null);
    const allowedMime = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
    const allowedExt = /\.(pdf|jpe?g|png|webp)$/i;
    const maxBytes = 10 * 1024 * 1024;
    const files = Array.from(fileList);
    const validFiles: File[] = [];
    const rejected: string[] = [];

    for (const file of files) {
      const okType = allowedMime.has(file.type) || allowedExt.test(file.name);
      if (!okType) {
        rejected.push(`${file.name} (unsupported format)`);
      } else if (file.size > maxBytes) {
        rejected.push(`${file.name} (over 10 MB limit)`);
      } else {
        validFiles.push(file);
      }
    }

    if (rejected.length > 0) {
      setAttachmentError(`Skipped: ${rejected.join(', ')}. Allowed: PDF, JPG, PNG, WEBP up to 10 MB.`);
    }

    if (validFiles.length === 0) return;

    Promise.all(
      validFiles.map(
        (file, idx) =>
          new Promise<DocumentAttachment>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const inferredType =
                file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : 'image/jpeg');
              resolve({
                id: `att-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
                name: file.name,
                url: typeof reader.result === 'string' ? reader.result : '',
                capturedAt: new Date().toISOString(),
                sizeBytes: file.size,
                fileType: inferredType,
              });
            };
            reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
            reader.readAsDataURL(file);
          })
      )
    )
      .then((loaded) => {
        const usable = loaded.filter((a) => Boolean(a.url));
        if (usable.length > 0) {
          setAttachments((prev) => [...prev, ...usable]);
        }
      })
      .catch((err) => {
        setAttachmentError(err?.message || 'Unable to attach one or more files.');
      });
  };

  // Draft Auto-Save & Restore State
  const DRAFT_KEY = 'jainam_bill_draft';
  const SESSION_AUTOSAVE_KEY = 'bill_form_session_autosave';
  const [hasDraftAvailable, setHasDraftAvailable] = useState<boolean>(false);
  const [draftTimestamp, setDraftTimestamp] = useState<string>('');
  const [savedDraftData, setSavedDraftData] = useState<any>(null);
  const [draftSavedNotice, setDraftSavedNotice] = useState<boolean>(false);
  const [sessionAutosavedNotice, setSessionAutosavedNotice] = useState<boolean>(false);
  const [customerAutofillFeedback, setCustomerAutofillFeedback] = useState<string | null>(null);
  const [itemValidationErrors, setItemValidationErrors] = useState<string[]>([]);
  const [isExtractorModalOpen, setIsExtractorModalOpen] = useState<boolean>(false);

  // Apply auto-extracted bill data to form
  const handleApplyExtractedBill = (extractedBill: Bill | any) => {
    if (!extractedBill) return;

    if (extractedBill.billNumber) setBillNumber(extractedBill.billNumber);
    if (extractedBill.masterRefNo) setMasterRefNo(extractedBill.masterRefNo);
    if (extractedBill.date) setDate(extractedBill.date);
    if (extractedBill.dueDate) setDueDate(extractedBill.dueDate);
    if (extractedBill.transportName) setTransportName(extractedBill.transportName);
    if (extractedBill.lrNumber) setLrNumber(extractedBill.lrNumber);

    // Customer matching
    if (extractedBill.customerId && customers.some((c) => c.id === extractedBill.customerId)) {
      setCustMode('saved');
      setSelectedCustId(extractedBill.customerId);
    } else if (extractedBill.customerName) {
      const match = customers.find((c) => c.name.toLowerCase() === extractedBill.customerName.toLowerCase());
      if (match) {
        setCustMode('saved');
        setSelectedCustId(match.id);
      } else {
        setCustMode('new');
        setSelectedCustId('new');
        setCustomCustName(extractedBill.customerName);
        if (extractedBill.customerCity) setCustCityInput(extractedBill.customerCity);
        if (extractedBill.customerAddress) setCustAddressInput(extractedBill.customerAddress);
        if (extractedBill.customerGstin) setCustGstinInput(extractedBill.customerGstin);
      }
    }

    // Manufacturer matching
    if (extractedBill.manufacturerId && manufacturers.some((m) => m.id === extractedBill.manufacturerId)) {
      setMfgMode('saved');
      setSelectedMfgId(extractedBill.manufacturerId);
    } else if (extractedBill.manufacturerName) {
      const match = manufacturers.find((m) => m.name.toLowerCase() === extractedBill.manufacturerName.toLowerCase());
      if (match) {
        setMfgMode('saved');
        setSelectedMfgId(match.id);
      } else {
        setMfgMode('new');
        setSelectedMfgId('new');
        setCustomMfgName(extractedBill.manufacturerName);
        if (extractedBill.manufacturerCity) setMfgCityInput(extractedBill.manufacturerCity);
      }
    }

    // Tax type
    if (extractedBill.customerTaxType) {
      setCustTaxType(extractedBill.customerTaxType);
    } else if (extractedBill.taxType) {
      setCustTaxType(extractedBill.taxType);
    }

    // Items
    if (extractedBill.items && extractedBill.items.length > 0) {
      const formattedItems = extractedBill.items.map((i: any, idx: number) => ({
        id: i.id || `item-ext-${Date.now()}-${idx}`,
        description: i.description || 'Packaging Bags',
        bagSize: i.bagSize,
        micronGauge: i.micronGauge,
        materialType: i.materialType,
        buyUnit: i.buyUnit || 'kg',
        sellUnit: i.sellUnit || 'kg',
        buyQty: i.buyQty || 0,
        sellQty: i.sellQty || 0,
        conversionFactor: i.conversionFactor || 20,
        buyRate: i.buyRate || 0,
        buyAmount: i.buyAmount || 0,
        sellRate: i.sellRate || 0,
        sellAmount: i.sellAmount || 0,
        isFromOldStock: !!i.isFromOldStock,
      }));
      setItems(formattedItems);
    }

    if (extractedBill.attachments && extractedBill.attachments.length > 0) {
      setAttachments((prev) => [...prev, ...extractedBill.attachments]);
    }

    if (extractedBill.notes) {
      setNotes(extractedBill.notes);
    }

    setCustomerAutofillFeedback(`✨ Auto-Filled from Scanned Document (${extractedBill.billNumber || 'Invoice'})`);
    setTimeout(() => setCustomerAutofillFeedback(null), 4000);
    setIsExtractorModalOpen(false);
  };

  // Function to completely reset and clear form inputs for fresh entry
  const handleClearForm = () => {
    const hasUnsavedData =
      (selectedCustId !== '' && selectedCustId !== 'new') ||
      customCustName.trim() !== '' ||
      custAddressInput.trim() !== '' ||
      custGstinInput.trim() !== '' ||
      items.some((i) => i.description.trim() !== '' || i.buyQty > 0 || i.sellQty > 0) ||
      notes.trim() !== '' ||
      attachments.length > 0;

    if (hasUnsavedData) {
      const confirmClear = window.confirm(
        '⚠️ Clear All Form Inputs?\n\n' +
        'Are you sure you want to reset all inputs to blank defaults for a new entry?\n' +
        'Any unsaved work in this form will be cleared.'
      );
      if (!confirmClear) return;
    }

    try {
      sessionStorage.removeItem(SESSION_AUTOSAVE_KEY);
      localStorage.removeItem(DRAFT_KEY);
    } catch (e) {
      console.error('Error clearing storage', e);
    }

    const nextNumbers = calculateNextBillNumbers(existingBills);
    setMasterRefNo(nextNumbers.masterRefNo);
    setBillNumber(nextNumbers.gstBillNo);
    setDate(new Date().toISOString().split('T')[0]);
    setDueDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);

    setCustMode('saved');
    setSelectedCustId('');
    setCustomCustName('');
    setCustCityInput('');
    setCustAddressInput('');
    setCustEmailInput('');
    setCustWhatsappInput('');
    setCustGstinInput('');
    setCustCreditLimitInput('');
    setCustTaxType('gst');

    setMfgMode('saved');
    setSelectedMfgId('');
    setCustomMfgName('');
    setMfgCityInput('');
    setMfgShortNameInput('');
    setMfgGstinInput('');
    setMfgPhoneInput('');
    setMfgTaxType('gst');
    setMfgPaymentModeType('gst_bank');
    setMfgBankAccountInput('');
    setMfgIfscInput('');
    setMfgQrDetailInput('');

    setTransportName('');
    setLrNumber('');
    setStereoDyeCost(0);
    setStereoDyeSale(0);
    setDyeCode('');
    setCategoryTag('');
    setUserModifiedCategory(false);

    setItems([
      {
        id: `item-${Date.now()}`,
        description: '',
        buyUnit: 'kg',
        sellUnit: 'pcs',
        buyQty: 0,
        sellQty: 0,
        conversionFactor: 1,
        buyRate: 0,
        buyAmount: 0,
        sellRate: 0,
        sellAmount: 0,
      },
    ]);

    setCustAdvance(0);
    setMfgAdvance(0);
    setOrderStatus('pending');
    setNotes('');
    setAttachments([]);
    setItemValidationErrors([]);
    setCustomerAutofillFeedback(null);
    setHasDraftAvailable(false);
    setSavedDraftData(null);
  };

  // Alias for selectedCustomerId to match naming conventions
  const selectedCustomerId = selectedCustId;

  // Watch selectedCustomerId / selectedCustId and automatically retrieve address, gstin, and party profile from parties array
  useEffect(() => {
    if (!selectedCustomerId || selectedCustomerId === 'new') return;
    
    // Retrieve matching party from parties array
    const matchingParty = parties.find(
      (p) => p.id === selectedCustomerId && (p.type === 'customer' || p.type === 'both')
    );

    if (matchingParty) {
      // Pre-populate address and GSTIN fields from the party record
      if (matchingParty.address !== undefined) {
        setCustAddressInput(matchingParty.address || '');
      }
      if (matchingParty.gstin !== undefined) {
        setCustGstinInput(matchingParty.gstin || '');
      }
      if (matchingParty.city !== undefined) {
        setCustCityInput(matchingParty.city || '');
      }
      if (matchingParty.phone || (matchingParty.whatsappNumbers && matchingParty.whatsappNumbers.length > 0)) {
        setCustWhatsappInput(matchingParty.whatsappNumbers?.[0] || matchingParty.phone || '');
      }
      if (matchingParty.email !== undefined) {
        setCustEmailInput(matchingParty.email || '');
      }
      if (matchingParty.creditLimit !== undefined) {
        setCustCreditLimitInput(matchingParty.creditLimit.toString());
      }
      if (matchingParty.taxPreference) {
        setCustTaxType(matchingParty.taxPreference);
      }
      
      setCustomerAutofillFeedback(
        `Auto-populated address (${matchingParty.address || 'Default/Blank'}) & GSTIN (${matchingParty.gstin || 'None'}) for ${matchingParty.name}`
      );
    }
  }, [selectedCustomerId, parties]);

  // Recover / Hydrate from sessionStorage on mount (if page refreshed)
  React.useEffect(() => {
    if (isEditing) return;
    try {
      const savedSession = sessionStorage.getItem(SESSION_AUTOSAVE_KEY);
      if (savedSession) {
        const parsed = JSON.parse(savedSession);
        if (parsed && typeof parsed === 'object') {
          if (parsed.masterRefNo !== undefined) setMasterRefNo(parsed.masterRefNo);
          if (parsed.billNumber !== undefined) setBillNumber(parsed.billNumber);
          if (parsed.date !== undefined) setDate(parsed.date);
          if (parsed.dueDate !== undefined) setDueDate(parsed.dueDate);
          if (parsed.transportName !== undefined) setTransportName(parsed.transportName);
          if (parsed.lrNumber !== undefined) setLrNumber(parsed.lrNumber);
          if (parsed.stereoDyeCost !== undefined) setStereoDyeCost(parsed.stereoDyeCost);
          if (parsed.stereoDyeSale !== undefined) setStereoDyeSale(parsed.stereoDyeSale);
          if (parsed.dyeCode !== undefined) setDyeCode(parsed.dyeCode);

          if (parsed.custMode !== undefined) setCustMode(parsed.custMode);
          if (parsed.selectedCustId !== undefined) setSelectedCustId(parsed.selectedCustId);
          if (parsed.customCustName !== undefined) setCustomCustName(parsed.customCustName);
          if (parsed.custCityInput !== undefined) setCustCityInput(parsed.custCityInput);
          if (parsed.custAddressInput !== undefined) setCustAddressInput(parsed.custAddressInput);
          if (parsed.custEmailInput !== undefined) setCustEmailInput(parsed.custEmailInput);
          if (parsed.custWhatsappInput !== undefined) setCustWhatsappInput(parsed.custWhatsappInput);
          if (parsed.custGstinInput !== undefined) setCustGstinInput(parsed.custGstinInput);
          if (parsed.custTaxType !== undefined) setCustTaxType(parsed.custTaxType);

          if (parsed.mfgMode !== undefined) setMfgMode(parsed.mfgMode);
          if (parsed.selectedMfgId !== undefined) setSelectedMfgId(parsed.selectedMfgId);
          if (parsed.customMfgName !== undefined) setCustomMfgName(parsed.customMfgName);
          if (parsed.mfgCityInput !== undefined) setMfgCityInput(parsed.mfgCityInput);
          if (parsed.mfgShortNameInput !== undefined) setMfgShortNameInput(parsed.mfgShortNameInput);
          if (parsed.mfgGstinInput !== undefined) setMfgGstinInput(parsed.mfgGstinInput);
          if (parsed.mfgTaxType !== undefined) setMfgTaxType(parsed.mfgTaxType);
          if (parsed.mfgPaymentModeType !== undefined) setMfgPaymentModeType(parsed.mfgPaymentModeType);
          if (parsed.mfgBankAccountInput !== undefined) setMfgBankAccountInput(parsed.mfgBankAccountInput);
          if (parsed.mfgIfscInput !== undefined) setMfgIfscInput(parsed.mfgIfscInput);
          if (parsed.mfgQrDetailInput !== undefined) setMfgQrDetailInput(parsed.mfgQrDetailInput);

          if (parsed.items && Array.isArray(parsed.items) && parsed.items.length > 0) setItems(parsed.items);
          if (parsed.custAdvance !== undefined) setCustAdvance(parsed.custAdvance);
          if (parsed.mfgAdvance !== undefined) setMfgAdvance(parsed.mfgAdvance);
          if (parsed.orderStatus !== undefined) setOrderStatus(parsed.orderStatus);
          if (parsed.notes !== undefined) setNotes(parsed.notes);
        }
      }
    } catch (e) {
      console.error('Error recovering autosave from sessionStorage', e);
    }
  }, [isEditing]);

  // Detect unsaved draft from localStorage on mount
  React.useEffect(() => {
    if (isEditing) return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setSavedDraftData(parsed);
          setHasDraftAvailable(true);
          if (parsed.timestamp) {
            setDraftTimestamp(
              new Date(parsed.timestamp).toLocaleString('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })
            );
          }
        }
      }
    } catch (e) {
      console.error('Error reading draft from localStorage', e);
    }
  }, [isEditing]);

  // Restore Draft
  const handleRestoreDraft = () => {
    if (!savedDraftData) return;
    try {
      if (savedDraftData.masterRefNo !== undefined) setMasterRefNo(savedDraftData.masterRefNo);
      if (savedDraftData.billNumber !== undefined) setBillNumber(savedDraftData.billNumber);
      if (savedDraftData.date !== undefined) setDate(savedDraftData.date);
      if (savedDraftData.dueDate !== undefined) setDueDate(savedDraftData.dueDate);
      if (savedDraftData.transportName !== undefined) setTransportName(savedDraftData.transportName);
      if (savedDraftData.lrNumber !== undefined) setLrNumber(savedDraftData.lrNumber);
      if (savedDraftData.stereoDyeCost !== undefined) setStereoDyeCost(savedDraftData.stereoDyeCost);
      if (savedDraftData.stereoDyeSale !== undefined) setStereoDyeSale(savedDraftData.stereoDyeSale);
      if (savedDraftData.dyeCode !== undefined) setDyeCode(savedDraftData.dyeCode);

      if (savedDraftData.custMode !== undefined) setCustMode(savedDraftData.custMode);
      if (savedDraftData.selectedCustId !== undefined) setSelectedCustId(savedDraftData.selectedCustId);
      if (savedDraftData.customCustName !== undefined) setCustomCustName(savedDraftData.customCustName);
      if (savedDraftData.custCityInput !== undefined) setCustCityInput(savedDraftData.custCityInput);
      if (savedDraftData.custAddressInput !== undefined) setCustAddressInput(savedDraftData.custAddressInput);
      if (savedDraftData.custEmailInput !== undefined) setCustEmailInput(savedDraftData.custEmailInput);
      if (savedDraftData.custWhatsappInput !== undefined) setCustWhatsappInput(savedDraftData.custWhatsappInput);
      if (savedDraftData.custGstinInput !== undefined) setCustGstinInput(savedDraftData.custGstinInput);
      if (savedDraftData.custTaxType !== undefined) setCustTaxType(savedDraftData.custTaxType);

      if (savedDraftData.mfgMode !== undefined) setMfgMode(savedDraftData.mfgMode);
      if (savedDraftData.selectedMfgId !== undefined) setSelectedMfgId(savedDraftData.selectedMfgId);
      if (savedDraftData.customMfgName !== undefined) setCustomMfgName(savedDraftData.customMfgName);
      if (savedDraftData.mfgCityInput !== undefined) setMfgCityInput(savedDraftData.mfgCityInput);
      if (savedDraftData.mfgShortNameInput !== undefined) setMfgShortNameInput(savedDraftData.mfgShortNameInput);
      if (savedDraftData.mfgGstinInput !== undefined) setMfgGstinInput(savedDraftData.mfgGstinInput);
      if (savedDraftData.mfgTaxType !== undefined) setMfgTaxType(savedDraftData.mfgTaxType);
      if (savedDraftData.mfgPaymentModeType !== undefined) setMfgPaymentModeType(savedDraftData.mfgPaymentModeType);
      if (savedDraftData.mfgBankAccountInput !== undefined) setMfgBankAccountInput(savedDraftData.mfgBankAccountInput);
      if (savedDraftData.mfgIfscInput !== undefined) setMfgIfscInput(savedDraftData.mfgIfscInput);
      if (savedDraftData.mfgQrDetailInput !== undefined) setMfgQrDetailInput(savedDraftData.mfgQrDetailInput);

      if (savedDraftData.items && Array.isArray(savedDraftData.items)) setItems(savedDraftData.items);
      if (savedDraftData.custAdvance !== undefined) setCustAdvance(savedDraftData.custAdvance);
      if (savedDraftData.mfgAdvance !== undefined) setMfgAdvance(savedDraftData.mfgAdvance);
      if (savedDraftData.orderStatus !== undefined) setOrderStatus(savedDraftData.orderStatus);
      if (savedDraftData.notes !== undefined) setNotes(savedDraftData.notes);

      setHasDraftAvailable(false);
      setDraftSavedNotice(true);
      setTimeout(() => setDraftSavedNotice(false), 3000);
    } catch (err) {
      console.error('Failed to restore draft', err);
    }
  };

  // Discard Draft
  const handleDiscardDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    sessionStorage.removeItem(SESSION_AUTOSAVE_KEY);
    setHasDraftAvailable(false);
    setSavedDraftData(null);
  };

  // Continuous Autosave to sessionStorage on input change
  React.useEffect(() => {
    if (isEditing) return;

    const timer = setTimeout(() => {
      try {
        const sessionState = {
          timestamp: new Date().toISOString(),
          masterRefNo,
          billNumber,
          date,
          dueDate,
          transportName,
          lrNumber,
          stereoDyeCost,
          stereoDyeSale,
          dyeCode,
          custMode,
          selectedCustId,
          customCustName,
          custCityInput,
          custAddressInput,
          custEmailInput,
          custWhatsappInput,
          custGstinInput,
          custTaxType,
          mfgMode,
          selectedMfgId,
          customMfgName,
          mfgCityInput,
          mfgShortNameInput,
          mfgGstinInput,
          mfgTaxType,
          mfgPaymentModeType,
          mfgBankAccountInput,
          mfgIfscInput,
          mfgQrDetailInput,
          items,
          custAdvance,
          mfgAdvance,
          orderStatus,
          notes,
        };

        sessionStorage.setItem(SESSION_AUTOSAVE_KEY, JSON.stringify(sessionState));
        setSessionAutosavedNotice(true);
        const hideTimer = setTimeout(() => setSessionAutosavedNotice(false), 1500);
        return () => clearTimeout(hideTimer);
      } catch (e) {
        console.error('Error auto-saving draft to sessionStorage', e);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [
    isEditing,
    masterRefNo,
    billNumber,
    date,
    dueDate,
    transportName,
    lrNumber,
    stereoDyeCost,
    stereoDyeSale,
    dyeCode,
    custMode,
    selectedCustId,
    customCustName,
    custCityInput,
    custAddressInput,
    custEmailInput,
    custWhatsappInput,
    custGstinInput,
    custTaxType,
    mfgMode,
    selectedMfgId,
    customMfgName,
    mfgCityInput,
    mfgShortNameInput,
    mfgGstinInput,
    mfgTaxType,
    mfgPaymentModeType,
    mfgBankAccountInput,
    mfgIfscInput,
    mfgQrDetailInput,
    items,
    custAdvance,
    mfgAdvance,
    orderStatus,
    notes,
  ]);

  // Helper to compute next available bill number for any prefix
  const getNextAvailableNumberForPrefix = (prefix: string) => {
    if (!prefix) return autoNumbers.gstBillNo;
    let maxSeq = 0;
    (existingBills || []).forEach((b) => {
      if (b.billNumber && b.billNumber.startsWith(prefix)) {
        const remainder = b.billNumber.slice(prefix.length);
        const num = parseInt(remainder.replace(/\D/g, ''), 10);
        if (!isNaN(num) && num > maxSeq) {
          maxSeq = num;
        }
      }
    });
    const nextSeq = maxSeq + 1;
    return `${prefix}${String(nextSeq).padStart(3, '0')}`;
  };

  const PREFIX_PRESETS: { label: string; prefix: string; taxType: TaxType; description: string }[] = [
    { label: 'JP-2627-', prefix: 'JP-2627-', taxType: 'gst', description: 'GST Standard' },
    { label: 'NGST-', prefix: 'NGST-', taxType: 'non_gst', description: 'Non-GST' },
    { label: 'INV-', prefix: 'INV-', taxType: 'gst', description: 'Invoice' },
    { label: 'EST-', prefix: 'EST-', taxType: 'non_gst', description: 'Estimate' },
  ];

  // Handle Customer Selection
  const activeCustomer = customers.find((c) => c.id === selectedCustId);
  const custName =
    custMode === 'new' || customers.length === 0 || !activeCustomer
      ? customCustName.trim() || 'General Customer'
      : activeCustomer.name;
  
  const custCity =
    custMode === 'new' || customers.length === 0 || !activeCustomer
      ? custCityInput.trim()
      : custCityInput.trim() || activeCustomer.city || '';

  // Handle Manufacturer Selection
  const activeMfg = manufacturers.find((m) => m.id === selectedMfgId);
  const mfgName =
    mfgMode === 'new' || manufacturers.length === 0 || !activeMfg
      ? customMfgName.trim() || 'Direct Manufacturer'
      : activeMfg.name;

  const mfgCity =
    mfgMode === 'new' || manufacturers.length === 0 || !activeMfg
      ? mfgCityInput.trim()
      : mfgCityInput.trim() || activeMfg.city || '';

  const mfgShortName =
    mfgMode === 'new' || manufacturers.length === 0 || !activeMfg
      ? mfgShortNameInput.trim()
      : mfgShortNameInput.trim() || activeMfg?.shortName || '';

  // Item change handler
  const updateItem = (index: number, fields: Partial<LineItem>) => {
    const newItems = [...items];
    const item = { ...newItems[index], ...fields };

    // Auto recalculations
    if (fields.buyQty !== undefined || fields.sellQty !== undefined) {
      if (item.buyQty > 0 && item.sellQty > 0) {
        item.conversionFactor = item.sellQty / item.buyQty;
      }
    } else if (fields.conversionFactor !== undefined && item.buyQty > 0) {
      item.sellQty = item.buyQty * fields.conversionFactor;
    }

    item.buyAmount = item.buyQty * item.buyRate;
    item.sellAmount = item.sellQty * item.sellRate;

    newItems[index] = item;
    setItems(newItems);

    // If validation errors were active, revalidate items dynamically
    if (itemValidationErrors.length > 0) {
      const revalidation = validateBillLineItems(newItems);
      setItemValidationErrors(revalidation.errors);
    }
  };

  const addItem = () => {
    const updated = [
      ...items,
      {
        id: `item-${Date.now()}-${items.length}`,
        description: '',
        buyUnit: 'kg',
        sellUnit: 'pcs',
        buyQty: 50,
        sellQty: 1000,
        conversionFactor: 20,
        buyRate: 400,
        buyAmount: 20000,
        sellRate: 25,
        sellAmount: 25000,
      },
    ];
    setItems(updated);
    if (itemValidationErrors.length > 0) {
      const revalidation = validateBillLineItems(updated);
      setItemValidationErrors(revalidation.errors);
    }
  };

  const handleApplyCatalogToItem = (catalogProdId: string, itemIdx?: number | null) => {
    const prod = catalogProducts.find((p) => p.id === catalogProdId);
    if (!prod) return;

    const desc = `${prod.productName}${prod.bagSize ? ` (${prod.bagSize})` : ''}${prod.micronGauge ? ` - ${prod.micronGauge}` : ''}`;
    
    const targetItem = itemIdx !== undefined && itemIdx !== null && itemIdx < items.length ? items[itemIdx] : null;
    const currentBuyQty = targetItem && targetItem.buyQty > 0 ? targetItem.buyQty : 100;
    const convFactor = prod.defaultConversionFactor || 1;
    const currentSellQty = currentBuyQty * convFactor;
    const buyAmt = currentBuyQty * (prod.baseBuyRate || 0);
    const sellAmt = currentSellQty * (prod.baseSellRate || 0);

    const newFields: Partial<LineItem> = {
      description: desc,
      bagSize: prod.bagSize || '',
      micronGauge: prod.micronGauge || '',
      buyUnit: prod.defaultBuyUnit || 'kg',
      sellUnit: prod.defaultSellUnit || 'pcs',
      conversionFactor: convFactor,
      buyRate: prod.baseBuyRate || 0,
      sellRate: prod.baseSellRate || 0,
      buyQty: currentBuyQty,
      sellQty: currentSellQty,
      buyAmount: buyAmt,
      sellAmount: sellAmt,
    };

    if (itemIdx !== undefined && itemIdx !== null && itemIdx < items.length) {
      updateItem(itemIdx, newFields);
    } else {
      setItems((prev) => [
        ...prev,
        {
          id: `item-${Date.now()}-${prev.length}`,
          ...newFields,
        } as LineItem,
      ]);
    }
  };

  const removeItem = (index: number) => {
    if (items.length <= 1) return;
    const updated = items.filter((_, i) => i !== index);
    setItems(updated);
    if (itemValidationErrors.length > 0) {
      const revalidation = validateBillLineItems(updated);
      setItemValidationErrors(revalidation.errors);
    }
  };

  // Compute Totals (including Stereo / Printing Cylinder Cost & Sale Billing)
  const itemsSaleTotal = items.reduce((sum, i) => sum + i.sellAmount, 0);
  const itemsCostTotal = items.reduce((sum, i) => sum + i.buyAmount, 0);

  const subtotalSale = itemsSaleTotal + (Number(stereoDyeSale) || 0);
  const gstAmountSale = custTaxType === 'gst' ? subtotalSale * 0.18 : 0;
  const totalSaleAmount = subtotalSale + gstAmountSale;

  const subtotalCost = itemsCostTotal + (Number(stereoDyeCost) || 0);
  const gstAmountCost = mfgTaxType === 'gst' ? subtotalCost * 0.18 : 0;
  const totalCostAmount = subtotalCost + gstAmountCost;

  const netProfit = subtotalSale - subtotalCost;
  const profitMarginPercent = subtotalSale > 0 ? Math.round((netProfit / subtotalSale) * 10000) / 100 : 0;

  const custBalDue = Math.max(0, totalSaleAmount - custAdvance);
  const mfgBalDue = Math.max(0, totalCostAmount - mfgAdvance);

  // Customer Credit Limit Calculation
  const activeCustomerCreditLimit =
    custCreditLimitInput.trim() !== ''
      ? parseFloat(custCreditLimitInput) || 0
      : custMode === 'saved' && activeCustomer
      ? activeCustomer.creditLimit || 0
      : 0;

  const activeCustomerExistingOutstanding = React.useMemo(() => {
    const targetCustId = custMode === 'saved' && activeCustomer ? activeCustomer.id : undefined;
    const targetCustName = custName.toLowerCase().trim();

    const custBills = existingBills.filter(
      (b) =>
        ((targetCustId && b.customerId === targetCustId) ||
          (targetCustName && b.customerName.toLowerCase().trim() === targetCustName)) &&
        b.id !== initialBillToEdit?.id
    );
    const totalBilled = custBills.reduce((sum, b) => sum + b.totalSaleAmount, 0);
    const totalPaid = custBills.reduce((sum, b) => sum + b.customerPaidAmount, 0);
    const opening = activeCustomer?.openingBalance
      ? (activeCustomer.openingBalanceType === 'debit' ? activeCustomer.openingBalance : -activeCustomer.openingBalance)
      : 0;
    return opening + totalBilled - totalPaid;
  }, [custMode, activeCustomer, custName, existingBills, initialBillToEdit]);

  const currentBillCustBalanceDue = custBalDue;
  const projectedCustomerBalance = activeCustomerExistingOutstanding + currentBillCustBalanceDue;
  
  const isCreditLimitExceeded = activeCustomerCreditLimit > 0 && projectedCustomerBalance > activeCustomerCreditLimit;
  const creditLimitExceededBy = isCreditLimitExceeded ? projectedCustomerBalance - activeCustomerCreditLimit : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate Credit Limit Breach Prompt
    if (isCreditLimitExceeded) {
      const confirmSave = window.confirm(
        `⚠️ CREDIT LIMIT EXCEEDED WARNING!\n\n` +
        `Customer: ${custName}\n` +
        `Assigned Credit Limit: ${formatCurrency(activeCustomerCreditLimit)}\n` +
        `Current Outstanding: ${formatCurrency(activeCustomerExistingOutstanding)}\n` +
        `This Invoice Unpaid Balance: ${formatCurrency(currentBillCustBalanceDue)}\n` +
        `Projected Total Balance: ${formatCurrency(projectedCustomerBalance)}\n` +
        `Exceeded Amount: ${formatCurrency(creditLimitExceededBy)}\n\n` +
        `Saving this invoice will exceed the customer's credit limit.\n` +
        `Do you still want to approve and save this bill?`
      );
      if (!confirmSave) {
        return;
      }
    }

    // Loophole Guardrail #1: Line Item Validation & Sanitization
    const lineValidation = validateBillLineItems(items);
    if (!lineValidation.isValid) {
      setItemValidationErrors(lineValidation.errors);
      alert(`⚠️ Cannot Save Invoice — Please check your line items:\n\n` + lineValidation.errors.join('\n'));
      return;
    } else {
      setItemValidationErrors([]);
    }

    // Loophole Guardrail #2: Duplicate Invoice Reference Check
    const isDuplicateRef = checkDuplicateBillRef(billNumber, existingBills, initialBillToEdit?.id);
    if (isDuplicateRef) {
      const proceedDuplicate = window.confirm(
        `⚠️ DUPLICATE INVOICE NUMBER DETECTED!\n\n` +
        `Invoice #${billNumber} already exists in your billing records.\n` +
        `Are you sure you want to save with a duplicate invoice number?`
      );
      if (!proceedDuplicate) {
        return;
      }
    }

    // Preserve payments array if editing an existing bill
    const existingCustPayments = initialBillToEdit?.customerPayments || [];
    const existingMfgPayments = initialBillToEdit?.manufacturerPayments || [];

    // Calculate total paid amounts
    const updatedCustPaid = isEditing
      ? existingCustPayments.length > 0
        ? existingCustPayments.reduce((s, p) => s + p.amount, 0)
        : custAdvance
      : custAdvance;

    const updatedMfgPaid = isEditing
      ? existingMfgPayments.length > 0
        ? existingMfgPayments.reduce((s, p) => s + p.amount, 0)
        : mfgAdvance
      : mfgAdvance;

    const finalCustBalDue = Math.max(0, totalSaleAmount - updatedCustPaid);
    const finalMfgBalDue = Math.max(0, totalCostAmount - updatedMfgPaid);

    const isPurchaseOnly = totalSaleAmount <= 0 && totalCostAmount > 0;
    const savedBillObj: Bill = {
      id: initialBillToEdit?.id || `bill-${Date.now()}`,
      masterRefNo: isPurchaseOnly ? billNumber.trim() : masterRefNo,
      billNumber: isPurchaseOnly ? billNumber.trim() : billNumber,
      date,
      dueDate,
      transportName,
      lrNumber,
      stereoDyeCost,
      stereoDyeSale,
      dyeCode,
      category: categoryTag.trim() || undefined,
      customerId:
        custMode === 'new' || customers.length === 0 || !selectedCustId
          ? (initialBillToEdit?.customerId || `cust-${Date.now()}`)
          : selectedCustId,
      customerName: custName,
      customerCity: custCity,
      customerAddress: custAddressInput.trim(),
      customerEmail: custEmailInput.trim(),
      customerWhatsapp: custWhatsappInput.trim(),
      customerGstin: custGstinInput.trim(),
      customerTaxType: custTaxType,
      customerCreditLimit: activeCustomerCreditLimit > 0 ? activeCustomerCreditLimit : undefined,
      manufacturerId:
        mfgMode === 'new' || manufacturers.length === 0 || !selectedMfgId
          ? (initialBillToEdit?.manufacturerId || `mfg-${Date.now() + 1}`)
          : selectedMfgId,
      manufacturerName: mfgName,
      manufacturerShortName: mfgShortName,
      manufacturerCity: mfgCity,
      manufacturerGstin: mfgGstinInput.trim().toUpperCase() || undefined,
      manufacturerTaxType: mfgTaxType,
      manufacturerPaymentModeType: mfgPaymentModeType,
      manufacturerBankAccount: mfgBankAccountInput.trim() || undefined,
      manufacturerIfscCode: mfgIfscInput.trim().toUpperCase() || undefined,
      manufacturerQrDetail: mfgQrDetailInput.trim() || undefined,
      items: items.map((i) => ({
        ...i,
        description: i.description.trim() || 'Packaging Material Item',
      })),
      subtotalSale,
      gstAmountSale,
      totalSaleAmount,
      subtotalCost,
      gstAmountCost,
      totalCostAmount,
      netProfit,
      profitMarginPercent,
      orderStatus,
      isHistorical,
      customerPaidAmount: updatedCustPaid,
      customerBalanceDue: isHistorical ? 0 : finalCustBalDue,
      customerPaymentStatus:
        isHistorical || finalCustBalDue === 0
          ? 'fully_paid'
          : updatedCustPaid > 0
          ? 'partially_paid'
          : 'unpaid',
      customerPayments:
        existingCustPayments.length > 0
          ? existingCustPayments
          : custAdvance > 0
          ? [
              {
                id: `cp-new-${Date.now()}`,
                date,
                amount: custAdvance,
                mode: 'bank_transfer',
                notes: 'Advance Received',
              },
            ]
          : [],
      manufacturerPaidAmount: updatedMfgPaid,
      manufacturerBalanceDue: isHistorical ? 0 : finalMfgBalDue,
      manufacturerPaymentStatus:
        isHistorical || finalMfgBalDue === 0
          ? 'fully_paid'
          : updatedMfgPaid > 0
          ? 'partially_paid'
          : 'unpaid',
      manufacturerPayments:
        existingMfgPayments.length > 0
          ? existingMfgPayments
          : mfgAdvance > 0
          ? [
              {
                id: `mp-new-${Date.now()}`,
                date,
                amount: mfgAdvance,
                mode: mfgTaxType === 'non_gst' ? 'qr_code' : 'bank_transfer',
                notes: 'Advance Paid to Mfg',
              },
            ]
          : [],
      notes,
      attachments: attachments.length > 0 ? attachments : undefined,
      auditTrail: [
        {
          id: `audit-${Date.now()}`,
          timestamp: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
          user: 'Admin',
          action: isEditing ? 'Bill Modified' : 'Bill Created',
          changes: isEditing && initialBillToEdit
            ? (() => {
                const diffs: string[] = [];
                if (initialBillToEdit.billNumber !== billNumber) {
                  diffs.push(`Bill # changed: #${initialBillToEdit.billNumber} → #${billNumber}`);
                }
                if (initialBillToEdit.customerName !== custName) {
                  diffs.push(`Customer changed: "${initialBillToEdit.customerName}" → "${custName}"`);
                }
                if (initialBillToEdit.date !== date) {
                  diffs.push(`Bill Date changed: ${initialBillToEdit.date} → ${date}`);
                }

                // Item rate and quantity differences
                const itemDiffs: string[] = [];
                items.forEach((newItem, idx) => {
                  const oldItem = initialBillToEdit.items.find((i) => i.id === newItem.id) || initialBillToEdit.items[idx];
                  if (oldItem) {
                    const itemChanges: string[] = [];
                    if (oldItem.sellRate !== newItem.sellRate) {
                      itemChanges.push(`Sell Rate: ${formatCurrency(oldItem.sellRate)} → ${formatCurrency(newItem.sellRate)}`);
                    }
                    if (oldItem.buyRate !== newItem.buyRate) {
                      itemChanges.push(`Buy Rate: ${formatCurrency(oldItem.buyRate)} → ${formatCurrency(newItem.buyRate)}`);
                    }
                    if (oldItem.sellQty !== newItem.sellQty) {
                      itemChanges.push(`Sell Qty: ${oldItem.sellQty} ${oldItem.sellUnit} → ${newItem.sellQty} ${newItem.sellUnit}`);
                    }
                    if (oldItem.buyQty !== newItem.buyQty) {
                      itemChanges.push(`Buy Qty: ${oldItem.buyQty} ${oldItem.buyUnit} → ${newItem.buyQty} ${newItem.buyUnit}`);
                    }
                    if (itemChanges.length > 0) {
                      itemDiffs.push(`Item "${newItem.description}": ${itemChanges.join(', ')}`);
                    }
                  } else {
                    itemDiffs.push(`Added Item: "${newItem.description}" (${newItem.sellQty} ${newItem.sellUnit} @ ${formatCurrency(newItem.sellRate)})`);
                  }
                });

                if (initialBillToEdit.totalSaleAmount !== totalSaleAmount) {
                  diffs.push(`Total Sale Amount: ${formatCurrency(initialBillToEdit.totalSaleAmount)} → ${formatCurrency(totalSaleAmount)}`);
                }
                if (initialBillToEdit.totalCostAmount !== totalCostAmount) {
                  diffs.push(`Total Cost Amount: ${formatCurrency(initialBillToEdit.totalCostAmount)} → ${formatCurrency(totalCostAmount)}`);
                }

                let result = diffs.join(' • ');
                if (itemDiffs.length > 0) {
                  result = (result ? `${result} • ` : '') + itemDiffs.join(' • ');
                }

                return result || `Edited Bill #${billNumber} for ${custName}. Items: ${items.length}, Sale: ${formatCurrency(totalSaleAmount)}, Cost: ${formatCurrency(totalCostAmount)}`;
              })()
            : `Created Bill #${billNumber} for ${custName}. Sale: ${formatCurrency(totalSaleAmount)}, Cost: ${formatCurrency(totalCostAmount)}`,
        },
        ...(initialBillToEdit?.auditTrail || []),
      ],
    };

    try {
      localStorage.removeItem(DRAFT_KEY);
      sessionStorage.removeItem(SESSION_AUTOSAVE_KEY);
    } catch (err) {
      console.error('Error removing draft on save', err);
    }

    recordAuditLog(
      isEditing ? 'UPDATE_BILL' : 'CREATE_BILL',
      'Bill',
      isEditing
        ? `Updated Invoice #${savedBillObj.billNumber} for ${savedBillObj.customerName} (${formatCurrency(savedBillObj.totalSaleAmount)})`
        : `Created Invoice #${savedBillObj.billNumber} for ${savedBillObj.customerName} (${formatCurrency(savedBillObj.totalSaleAmount)})`,
      savedBillObj.id,
      { billNumber: savedBillObj.billNumber, totalSale: savedBillObj.totalSaleAmount }
    );

    if (custCity) rememberCity(custCity);
    if (mfgCity) rememberCity(mfgCity);

    onSaveBill(savedBillObj);

    // Automatically email PDF invoice to customer if enabled
    if (autoEmailInvoice && savedBillObj.customerEmail && savedBillObj.customerEmail.includes('@')) {
      autoDispatchInvoiceEmail(savedBillObj, matchedCustomer || undefined, {
        customNote: 'Auto-dispatched upon bill creation in Jainam ERP',
      })
        .then((res) => {
          console.log('[Auto-Email] Invoice PDF dispatched successfully:', res);
        })
        .catch((err) => {
          console.warn('[Auto-Email] Dispatch encountered an issue:', err);
        });
    }

    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-start justify-center bg-stone-900/40 backdrop-blur-xs px-4 py-6 sm:py-8 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-4xl w-full p-6 text-stone-800 border border-[#DFD8CC] mb-8"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#DFD8CC]">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-stone-900">
                {isEditing ? `✏️ Edit Bill Details (#${billNumber})` : '+ Create Bill & Manufacturer Costing'}
              </h2>
              {(draftSavedNotice || sessionAutosavedNotice) && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 animate-fade-in">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Autosaved (sessionStorage)</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEditing
                ? 'Modify date, bill number, items, quantities, rates, customer & costing details'
                : 'Sales bill to client + Manufacturer costing + Live P&L calculator'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!isEditing && (
              <button
                type="button"
                id="auto-extract-bill-btn-header"
                onClick={() => setIsExtractorModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-all cursor-pointer border border-indigo-200 shadow-2xs"
                title="Auto-extract line items, GST math, and party details from Bill Photo or PDF"
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                <span>Auto-Extract (AI)</span>
              </button>
            )}
            {!isEditing && (
              <button
                type="button"
                id="clear-bill-form-btn-header"
                onClick={handleClearForm}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer border border-slate-200/80 shadow-2xs"
                title="Reset all form inputs for a new entry"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                <span>Clear Form</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="py-4 space-y-6">
          {/* Draft Restoration Offer Banner */}
          {hasDraftAvailable && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3.5 rounded-xl flex items-center justify-between gap-3 text-xs shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-100 text-amber-800 rounded-lg shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-amber-950">
                    Unsaved Bill Draft Found!
                  </p>
                  <p className="text-amber-800 text-[11px] mt-0.5">
                    You have an auto-saved draft from{' '}
                    <strong className="font-semibold">{draftTimestamp || 'a recent session'}</strong>.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleRestoreDraft}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg shadow-2xs transition-colors cursor-pointer text-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore Draft</span>
                </button>
                <button
                  type="button"
                  onClick={handleDiscardDraft}
                  className="px-2.5 py-1.5 bg-white hover:bg-amber-100/80 text-amber-900 border border-amber-300 font-semibold rounded-lg transition-colors cursor-pointer text-xs"
                >
                  Discard
                </button>
              </div>
            </div>
          )}
          {/* Group 0: Invoice Reference & Logistics Card Section */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-slate-100 text-slate-700 rounded-xl border border-slate-200">
                  <ReceiptText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 tracking-tight">Invoice Reference & Logistics</h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Master serial reference, invoice numbering, dates, stereo dye codes, and transport details
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-[10px] font-extrabold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-full">
                  {custTaxType === 'non_gst' ? 'Non-GST Sequence' : 'GST 18% Sequence'}
                </span>
              </div>
            </div>

            {/* Bill Info Grid */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-xs">
            <div className="md:col-span-1">
              <label className="block font-bold text-indigo-700 mb-1">
                {totalSaleAmount <= 0 && totalCostAmount > 0
                  ? 'Vendor Invoice Ref # (Series 3)'
                  : 'Master Serial Ref # (Sales Master)'}
              </label>
              <input
                type="text"
                value={totalSaleAmount <= 0 && totalCostAmount > 0 ? billNumber : masterRefNo}
                onChange={(e) => {
                  if (totalSaleAmount <= 0 && totalCostAmount > 0) {
                    setBillNumber(e.target.value);
                  } else {
                    setMasterRefNo(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 bg-indigo-50/50 border border-indigo-200 rounded-lg font-extrabold text-indigo-900"
                placeholder={totalSaleAmount <= 0 && totalCostAmount > 0 ? 'e.g. RI/2026-27/369' : 'e.g. JP-2627-001'}
              />
            </div>

            <div className="md:col-span-2 bg-white p-2.5 rounded-lg border border-slate-200/90 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <label className="block font-bold text-slate-800 text-xs">
                  {totalSaleAmount <= 0 && totalCostAmount > 0
                    ? 'Vendor Invoice #'
                    : 'Tax Invoice / Bill #'}
                </label>
                {!(totalSaleAmount <= 0 && totalCostAmount > 0) && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-extrabold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                      Next {custTaxType === 'non_gst' ? 'Non-GST' : 'GST'}:{' '}
                      <strong className="text-indigo-950 font-black">
                        {custTaxType === 'non_gst' ? autoNumbers.nonGstBillNo : autoNumbers.gstBillNo}
                      </strong>
                    </span>
                    {billNumber !== (custTaxType === 'non_gst' ? autoNumbers.nonGstBillNo : autoNumbers.gstBillNo) && (
                      <button
                        type="button"
                        onClick={() =>
                          setBillNumber(custTaxType === 'non_gst' ? autoNumbers.nonGstBillNo : autoNumbers.gstBillNo)
                        }
                        className="text-[10px] font-bold text-slate-600 hover:text-indigo-600 bg-slate-100 hover:bg-indigo-50 px-1.5 py-0.5 rounded border border-slate-200 transition-colors cursor-pointer"
                        title="Reset to next sequential bill number"
                      >
                        ↺ Use Next
                      </button>
                    )}
                  </div>
                )}
              </div>

              <input
                type="text"
                value={billNumber}
                onChange={(e) => setBillNumber(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 focus:bg-white border border-slate-300 focus:border-indigo-500 rounded-lg font-black text-slate-900 text-sm tracking-wide"
                placeholder={totalSaleAmount <= 0 && totalCostAmount > 0 ? 'e.g. RI/2026-27/369' : 'e.g. JP-2627-001'}
              />

              {/* Dynamic Prefix Selector & Live Previews (Sales Bills only) */}
              {!(totalSaleAmount <= 0 && totalCostAmount > 0) && (
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  <span className="text-[10px] font-bold text-slate-500 shrink-0">Prefix Previews:</span>
                  {PREFIX_PRESETS.map((item) => {
                    const nextNo = getNextAvailableNumberForPrefix(item.prefix);
                    const isActive = billNumber.startsWith(item.prefix);
                    return (
                      <button
                        key={item.prefix}
                        type="button"
                        onClick={() => {
                          setCustTaxType(item.taxType);
                          setBillNumber(nextNo);
                        }}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md border transition-all cursor-pointer flex items-center gap-1 ${
                          isActive
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                            : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200 hover:border-slate-300'
                        }`}
                        title={`Select ${item.description} prefix (${item.prefix}). Next sequence #: ${nextNo}`}
                      >
                        <span>{item.label}</span>
                        <span
                          className={`text-[9px] px-1 rounded font-black ${
                            isActive ? 'bg-indigo-800 text-indigo-100' : 'bg-slate-200 text-slate-800'
                          }`}
                        >
                          {nextNo}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="md:col-span-1">
              <label className="block font-bold text-slate-700 mb-1">Bill Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  setDate(nextDate);
                  setIsHistorical(isDateBeforeGoLive(nextDate, effectiveGoLiveDate));
                }}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 font-medium"
              />
            </div>

            <div className="md:col-span-1">
              <label className="block font-bold text-slate-700 mb-1">Client Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 font-medium"
              />
            </div>
          </div>

          {/* Historical Backfill Toggle */}
          <label className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100/80 transition-colors text-xs">
            <input
              type="checkbox"
              checked={isHistorical}
              onChange={(e) => setIsHistorical(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-[#C87D4B] focus:ring-[#C87D4B]"
            />
            <div>
              <div className="font-bold text-slate-900">
                Historical Record (Before Go-Live Date)
              </div>
              <div className="text-[11px] text-slate-500">
                Go-Live Date: <span className="font-mono font-semibold">{formatIsoToDDMMYYYY(effectiveGoLiveDate)}</span> · Stored for search, specs, dye codes &amp; PDF preview only. Excluded from live party balances &amp; stock adjustments.
              </div>
            </div>
          </label>

          {/* Transport & Stereo Dye Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-[#F4F6F6] p-3.5 rounded-xl border border-[#D8DCDD] text-xs">
            <div>
              <label className="block font-bold text-[#243333] mb-1">Stereo Dye Code</label>
              <input
                type="text"
                value={dyeCode}
                onChange={(e) => setDyeCode(e.target.value)}
                placeholder="e.g. P-1, P-21"
                className="w-full px-2.5 py-1.5 bg-white border border-[#D8DCDD] rounded-lg font-bold text-[#243333]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#243333] mb-1">Stereo / Cylinder Cost Paid (₹)</label>
              <input
                type="number"
                value={stereoDyeCost}
                onChange={(e) => setStereoDyeCost(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-2.5 py-1.5 bg-white border border-[#D8DCDD] rounded-lg font-bold text-rose-700 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-bold text-[#243333] mb-1">Stereo Charge Billed (₹)</label>
              <input
                type="number"
                value={stereoDyeSale}
                onChange={(e) => setStereoDyeSale(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-2.5 py-1.5 bg-white border border-[#D8DCDD] rounded-lg font-bold text-[#C87D4B] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-bold text-[#243333] mb-1">Transport Name</label>
              <input
                type="text"
                value={transportName}
                onChange={(e) => setTransportName(e.target.value)}
                placeholder="e.g. Shreeji Transport"
                className="w-full px-2.5 py-1.5 bg-white border border-[#D8DCDD] rounded-lg font-medium text-[#1A2626]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#243333] mb-1">LR / Bilty Number</label>
              <input
                type="text"
                value={lrNumber}
                onChange={(e) => setLrNumber(e.target.value)}
                placeholder="e.g. LR-9981"
                className="w-full px-2.5 py-1.5 bg-white border border-[#D8DCDD] rounded-lg font-medium text-[#1A2626]"
              />
            </div>
          </div>

          {/* Product Category Tag Section (Keyword Auto-Suggestion) */}
          <div className="bg-gradient-to-r from-indigo-50/80 via-purple-50/50 to-indigo-50/80 border border-indigo-200/90 p-3.5 rounded-xl text-xs space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label className="font-extrabold text-indigo-950 flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-indigo-600" />
                <span>Product Category Tag:</span>
              </label>

              {suggestedCategoryInfo && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] text-indigo-900 font-bold flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-500 animate-pulse" />
                    <span>Auto-Detected ({suggestedCategoryInfo.matchedKeyword}):</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryTag(suggestedCategoryInfo.category);
                      setUserModifiedCategory(true);
                    }}
                    className={`text-[11px] font-black px-3 py-1 rounded-full border transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                      categoryTag === suggestedCategoryInfo.category
                        ? 'bg-indigo-600 text-white border-indigo-600 ring-2 ring-indigo-200'
                        : 'bg-white text-indigo-950 border-indigo-300 hover:bg-indigo-100 hover:border-indigo-400'
                    }`}
                    title="Click to apply keyword auto-suggested category"
                  >
                    <span>{suggestedCategoryInfo.category}</span>
                    {categoryTag === suggestedCategoryInfo.category && (
                      <span className="text-[9px] bg-indigo-800 text-indigo-100 px-1.5 py-0.2 rounded-full font-bold">
                        Active
                      </span>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={categoryTag}
                  onChange={(e) => {
                    setCategoryTag(e.target.value);
                    setUserModifiedCategory(true);
                  }}
                  placeholder="e.g. HM-HDPE, Printed Poly, Laminated Pouch..."
                  className="w-full px-3 py-1.5 bg-white border border-indigo-200 focus:border-indigo-500 rounded-lg font-bold text-indigo-950 text-xs shadow-2xs outline-none"
                />
                {categoryTag && (
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryTag('');
                      setUserModifiedCategory(true);
                    }}
                    className="absolute right-2 top-1.5 text-slate-400 hover:text-slate-600 text-xs font-bold px-1"
                    title="Clear Category"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Quick Preset Category Pills */}
              <div className="flex flex-wrap items-center gap-1">
                {STANDARD_PRODUCT_CATEGORIES.map((cat) => {
                  const isSelected = categoryTag === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setCategoryTag(cat);
                        setUserModifiedCategory(true);
                      }}
                      className={`text-[10px] font-extrabold px-2 py-1 rounded-md border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-700 text-white border-indigo-700 shadow-2xs'
                          : 'bg-white/90 text-slate-700 border-slate-200 hover:bg-indigo-50 hover:border-indigo-300'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

          {/* Group 1: Customer Details Card Section */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100/80">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 tracking-tight">Customer Details</h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Client selection, delivery & billing address, GSTIN verification, credit risk, and factory routing
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 self-start sm:self-auto">
                <span className="text-[10px] font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2.5 py-1 rounded-full uppercase tracking-wider">
                  {custName ? custName : 'Client Setup'}
                </span>
                {activeCustomerCreditLimit > 0 && (
                  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                    isCreditLimitExceeded
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}>
                    Limit: {formatCurrency(activeCustomerCreditLimit)}
                  </span>
                )}
              </div>
            </div>

            {/* Party Selection: Customer vs Manufacturer Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch pt-1">
            {/* Customer Selector */}
            <div className="px-4 pb-4 pt-5 bg-white rounded-xl border border-slate-200 space-y-3 flex flex-col">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-indigo-600 tracking-wider leading-normal">
                  Client / Customer
                </span>
                {customers.length > 0 && (
                  <div className="flex gap-1 bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setCustMode('saved')}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                        custMode === 'saved'
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Saved
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustMode('new')}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                        custMode === 'new'
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      + New
                    </button>
                  </div>
                )}
              </div>

              {custMode === 'saved' && customers.length > 0 ? (
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Select Customer
                  </label>
                  <select
                    value={selectedCustId}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'new') {
                        setCustMode('new');
                        setSelectedCustId('');
                        setCustomCustName('');
                        setCustCityInput('');
                        setCustAddressInput('');
                        setCustEmailInput('');
                        setCustWhatsappInput('');
                        setCustGstinInput('');
                        setCustCreditLimitInput('');
                        setCustomerAutofillFeedback(null);
                        return;
                      }
                      setSelectedCustId(val);
                      if (!val) {
                        setCustCityInput('');
                        setCustAddressInput('');
                        setCustEmailInput('');
                        setCustWhatsappInput('');
                        setCustGstinInput('');
                        setCustCreditLimitInput('');
                        setCustomerAutofillFeedback(null);
                      } else {
                        const cust = customers.find((c) => c.id === val);
                        if (cust) {
                          setCustTaxType(cust.taxPreference);
                          setCustCityInput(cust.city || '');
                          setCustAddressInput(cust.address || '');
                          setCustEmailInput(cust.email || '');
                          setCustWhatsappInput(cust.whatsappNumbers || cust.phone || '');
                          setCustGstinInput(cust.gstin || '');
                          setCustCreditLimitInput(cust.creditLimit !== undefined ? cust.creditLimit.toString() : '');
                          if (billNumber.startsWith('JP-') || billNumber.startsWith('NGST-') || billNumber === '') {
                            setBillNumber(cust.taxPreference === 'non_gst' ? autoNumbers.nonGstBillNo : autoNumbers.gstBillNo);
                          }
                          setCustomerAutofillFeedback(
                            `Auto-filled Address (${cust.address ? 'Found' : 'Default'}) & GSTIN (${cust.gstin || 'None'}) from saved profile for ${cust.name}`
                          );
                        }
                      }
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold cursor-pointer text-slate-900"
                  >
                    <option value="">-- Select Customer --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.city ? `(${c.city})` : ''} — {c.taxPreference === 'gst' ? 'GST' : 'Non-GST'}
                      </option>
                    ))}
                    <option value="new">+ Type New Customer Name...</option>
                  </select>

                  {customerAutofillFeedback && selectedCustId && (
                    <div className="mt-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-lg text-[11px] font-bold text-emerald-800 flex items-center justify-between animate-in fade-in">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{customerAutofillFeedback}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setCustomerAutofillFeedback(null)}
                        className="text-emerald-500 hover:text-emerald-700 font-bold ml-2 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-800">
                      Customer / Client Name
                    </label>
                    <VoiceMicButton
                      onTranscript={(spokenText) =>
                        setCustomCustName((prev) => (prev ? `${prev} ${spokenText}` : spokenText))
                      }
                      title="Dictate customer name using voice speech-to-text"
                      size="sm"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Enter or dictate customer name (e.g. Kohinoor Farsan)"
                    value={customCustName}
                    onChange={(e) => setCustomCustName(e.target.value)}
                    className="w-full px-3 py-2 bg-indigo-50/40 border border-indigo-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none transition-all"
                    autoFocus
                  />
                  <p className="text-[10px] text-indigo-600 font-medium mt-1">
                    ✨ Will be automatically added to your Customer Ledger.
                  </p>
                </div>
              )}

              {/* Customer Location / City Field (Blank Smart Combobox) */}
              <div className="pt-1">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-800">
                    Location / City
                  </label>
                  <span className="text-[10px] text-slate-500 font-medium">
                    {savedCityOptions.length > 0 ? 'Smart Autocomplete' : 'Remembered after saving'}
                  </span>
                </div>
                <input
                  type="text"
                  list="billform-cust-city-suggestions"
                  placeholder="Enter city (e.g., Surat, Mumbai, Delhi)"
                  value={custCityInput}
                  onChange={(e) => setCustCityInput(e.target.value)}
                  autoComplete="off"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none"
                />
                <datalist id="billform-cust-city-suggestions">
                  {savedCityOptions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              {/* Customer Full Address */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Full Dispatch / Billing Address
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Shop No. 4, Main Road, Industrial Area"
                  value={custAddressInput}
                  onChange={(e) => setCustAddressInput(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none transition-all resize-none"
                />
              </div>

              {/* Email ID & WhatsApp Numbers (Multiple allowed) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Official Email ID
                  </label>
                  <input
                    type="email"
                    placeholder="e.g. billing@company.com"
                    value={custEmailInput}
                    onChange={(e) => setCustEmailInput(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center justify-between">
                    <span>WhatsApp Number(s)</span>
                    <span className="text-[9px] text-emerald-600 font-extrabold">📱 Direct Chat Enabled</span>
                  </label>
                  <input
                    type="text"
                    placeholder="+91 98250 12345, +91 94261 11223"
                    value={custWhatsappInput}
                    onChange={(e) => setCustWhatsappInput(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none"
                  />
                  {custWhatsappInput.trim().length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {getWhatsAppDirectLink(custWhatsappInput, `Hello ${customCustName || 'Customer'}, regarding invoice ${initialBillNumber || ''} from Jainam ERP.`).map((item, idx) => (
                        <a
                          key={idx}
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200 cursor-pointer"
                        >
                          <MessageSquare className="w-3 h-3 text-emerald-600" />
                          <span>Chat ({item.number})</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* GSTIN Number with Auto-Verification */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center justify-between">
                  <span>Customer GSTIN (15 Digits)</span>
                  <span className="text-[9px] text-indigo-600 font-extrabold">Auto-Cross Checked</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    maxLength={15}
                    placeholder="Enter 15-character GSTIN"
                    value={custGstinInput}
                    onChange={(e) => setCustGstinInput(e.target.value.toUpperCase())}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-extrabold tracking-wider uppercase text-slate-900 outline-none"
                  />
                  {custGstinInput.trim().length === 15 && (
                    <div className="absolute right-2 top-1.5 flex items-center gap-1">
                      {validateGSTIN(custGstinInput).isValid ? (
                        <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Valid GST
                        </span>
                      ) : (
                        <span className="text-[10px] font-extrabold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 text-rose-600" /> Invalid Structure
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {custGstinInput.trim().length > 0 && (
                  <div className="mt-1 flex items-center justify-between text-[11px]">
                    {(() => {
                      const res = validateGSTIN(custGstinInput);
                      if (res.isValid) {
                        return (
                          <span className="text-emerald-700 font-bold">
                            📍 State: {res.stateName} | Entity: {res.entityType} | PAN: {res.panNumber}
                          </span>
                        );
                      } else {
                        return <span className="text-rose-600 font-medium">{res.errorMessage}</span>;
                      }
                    })()}
                    <button
                      type="button"
                      onClick={() => openGSTPortalVerification(custGstinInput)}
                      className="text-indigo-600 hover:text-indigo-800 font-bold inline-flex items-center gap-1 shrink-0 ml-2 cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" /> Govt Portal Cross-Check
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center justify-between">
                  <span>Customer Tax Invoice Type</span>
                  <span className="text-[10px] text-indigo-600 font-bold">Auto Continuous Sequences</span>
                </label>
                <div className="flex gap-2 items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setCustTaxType('gst');
                      setBillNumber(autoNumbers.gstBillNo);
                    }}
                    className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                      custTaxType === 'gst'
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>GST (18%) Continuous</span>
                    <span
                      className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded ${
                        custTaxType === 'gst' ? 'bg-indigo-700 text-indigo-100' : 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                      }`}
                    >
                      Next #: {autoNumbers.gstBillNo}
                    </span>
                  </button>
                  {isNonGstUnlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustTaxType('non_gst');
                        setBillNumber(autoNumbers.nonGstBillNo);
                      }}
                      className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                        custTaxType === 'non_gst'
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span>Non-GST / Bill Continuous</span>
                      <span
                        className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded ${
                          custTaxType === 'non_gst' ? 'bg-indigo-700 text-indigo-100' : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        Next #: {autoNumbers.nonGstBillNo}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center justify-between">
                  <span>Assigned Credit Limit (₹)</span>
                  <span className="text-[10px] text-indigo-600 font-extrabold">💳 Credit Risk Limit</span>
                </label>
                <input
                  type="number"
                  step="1000"
                  placeholder="e.g. 100000 (0 or blank for no limit)"
                  value={custCreditLimitInput}
                  onChange={(e) => setCustCreditLimitInput(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-lg text-xs font-extrabold text-indigo-950 outline-none"
                />
              </div>

              {/* Customer Credit Limit & Exposure Indicator */}
              {activeCustomerCreditLimit > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 flex items-center gap-1">
                      <span>Assigned Credit Limit:</span>
                      <strong className="text-slate-900 font-extrabold">
                        {formatCurrency(activeCustomerCreditLimit)}
                      </strong>
                    </span>
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                      isCreditLimitExceeded
                        ? 'bg-rose-100 text-rose-700 border border-rose-200'
                        : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                    }`}>
                      {isCreditLimitExceeded ? '⚠️ Limit Exceeded' : '✓ Within Credit Limit'}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 space-y-1.5 text-[11px]">
                    <div className="flex justify-between font-semibold text-slate-600">
                      <span>Current Account Balance:</span>
                      <span className="text-slate-900 font-bold">{formatCurrency(activeCustomerExistingOutstanding)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-slate-600">
                      <span>This Bill Unpaid Balance:</span>
                      <span className="text-indigo-700 font-bold">{formatCurrency(currentBillCustBalanceDue)}</span>
                    </div>
                    <div className="flex justify-between font-extrabold text-slate-800 pt-1 border-t border-slate-200">
                      <span>Projected Total Exposure:</span>
                      <span className={isCreditLimitExceeded ? 'text-rose-600 font-black' : 'text-slate-900 font-black'}>
                        {formatCurrency(projectedCustomerBalance)}
                      </span>
                    </div>

                    {/* Visual Limit Progress Meter */}
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mt-1">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isCreditLimitExceeded
                            ? 'bg-rose-500'
                            : (projectedCustomerBalance / activeCustomerCreditLimit) > 0.8
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.round((projectedCustomerBalance / activeCustomerCreditLimit) * 100))}%`
                        }}
                      />
                    </div>

                    {isCreditLimitExceeded && (
                      <div className="p-2 bg-rose-50 border border-rose-300 rounded-lg text-rose-900 text-[11px] font-bold space-y-0.5 mt-1">
                        <div className="flex items-center gap-1 text-rose-800 font-black">
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>⚠️ CREDIT RISK WARNING</span>
                        </div>
                        <p className="font-medium leading-relaxed text-[10.5px]">
                          {custName || 'Customer'}'s assigned credit limit is {formatCurrency(activeCustomerCreditLimit)}.
                          This bill will breach their limit by <strong>{formatCurrency(creditLimitExceededBy)}</strong>.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Manufacturer Selector */}
            <div className="px-4 pb-4 pt-5 bg-white rounded-xl border border-slate-200 space-y-3 flex flex-col">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-purple-700 tracking-wider leading-normal">
                  Manufacturer / Factory
                </span>
                {manufacturers.length > 0 && (
                  <div className="flex gap-1 bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setMfgMode('saved')}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                        mfgMode === 'saved'
                          ? 'bg-white text-purple-700 shadow-xs'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Saved
                    </button>
                    <button
                      type="button"
                      onClick={() => setMfgMode('new')}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                        mfgMode === 'new'
                          ? 'bg-white text-purple-700 shadow-xs'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      + New
                    </button>
                  </div>
                )}
              </div>

              {mfgMode === 'saved' && manufacturers.length > 0 ? (
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Select Manufacturer
                  </label>
                  <select
                    value={selectedMfgId}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'new') {
                        setMfgMode('new');
                        setSelectedMfgId('');
                        setCustomMfgName('');
                        setMfgCityInput('');
                        setMfgShortNameInput('');
                        setMfgGstinInput('');
                        setMfgPhoneInput('');
                        setMfgPaymentModeType('gst_bank');
                        setMfgBankAccountInput('');
                        setMfgIfscInput('');
                        setMfgQrDetailInput('');
                        return;
                      }
                      setSelectedMfgId(val);
                      if (!val) {
                        setMfgCityInput('');
                        setMfgShortNameInput('');
                        setMfgGstinInput('');
                        setMfgPhoneInput('');
                        setMfgBankAccountInput('');
                        setMfgIfscInput('');
                        setMfgQrDetailInput('');
                      } else {
                        const mfg = manufacturers.find((m) => m.id === val);
                        if (mfg) {
                          const modeType: ManufacturerPaymentModeType =
                            mfg.paymentModeType || (mfg.taxPreference === 'non_gst' ? 'direct_qr' : 'gst_bank');
                          setMfgPaymentModeType(modeType);
                          setMfgTaxType(
                            modeType === 'direct_qr' ? 'non_gst' : modeType === 'gst_bank' ? 'gst' : mfg.taxPreference
                          );
                          setMfgCityInput(mfg.city || '');
                          setMfgShortNameInput(mfg.shortName || '');
                          setMfgGstinInput(mfg.gstin || '');
                          setMfgPhoneInput(mfg.phone || '');
                          setMfgBankAccountInput(mfg.bankAccount || '');
                          setMfgIfscInput(mfg.ifscCode || '');
                          setMfgQrDetailInput(mfg.qrCodeDetail || '');
                        }
                      }
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold cursor-pointer text-slate-900"
                  >
                    <option value="">-- Select Manufacturer --</option>
                    {manufacturers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} {m.shortName ? `[${m.shortName}]` : ''} (
                        {m.paymentModeType === 'both'
                          ? 'Hybrid: GST + QR'
                          : m.taxPreference === 'gst'
                          ? 'GST Bank'
                          : 'Direct QR / Cash'}
                        )
                      </option>
                    ))}
                    <option value="new">+ Type New Manufacturer Name...</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Manufacturer / Factory Name
                  </label>
                  <input
                    type="text"
                    placeholder="Enter manufacturer / vendor name"
                    value={customMfgName}
                    onChange={(e) => setCustomMfgName(e.target.value)}
                    className="w-full px-3 py-2 bg-purple-50/40 border border-purple-200 focus:border-purple-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none transition-all"
                  />
                </div>
              )}

              {/* City (Blank Smart Combobox) & Short Code */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Location / City
                  </label>
                  <input
                    type="text"
                    list="billform-mfg-city-suggestions"
                    placeholder="Enter city (e.g., Surat, Mumbai, Delhi)"
                    value={mfgCityInput}
                    onChange={(e) => setMfgCityInput(e.target.value)}
                    autoComplete="off"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-purple-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none"
                  />
                  <datalist id="billform-mfg-city-suggestions">
                    {savedCityOptions.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-purple-900 mb-1">
                    Short Name / Ledger Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. BLJ, JP, SHREE"
                    value={mfgShortNameInput}
                    onChange={(e) => setMfgShortNameInput(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 bg-purple-50/50 border border-purple-200 focus:border-purple-500 focus:bg-white rounded-lg text-xs font-bold text-purple-950 outline-none uppercase tracking-wider"
                  />
                </div>
              </div>

              {/* Vendor GSTIN & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Vendor GSTIN
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    placeholder="15-character GSTIN"
                    value={mfgGstinInput}
                    onChange={(e) => setMfgGstinInput(e.target.value.toUpperCase())}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 focus:border-purple-500 focus:bg-white rounded-lg text-xs font-mono font-bold uppercase text-slate-900 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Vendor Phone
                  </label>
                  <input
                    type="text"
                    placeholder="+91 98250 12345"
                    value={mfgPhoneInput}
                    onChange={(e) => setMfgPhoneInput(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 focus:border-purple-500 focus:bg-white rounded-lg text-xs font-bold text-slate-900 outline-none"
                  />
                </div>
              </div>

              {/* Manufacturer Payment Type (Supports Single-Ledger Hybrid Vendors) */}
              <div className="space-y-2.5 pt-1">
                <label className="block text-xs font-bold text-slate-800">
                  Manufacturer Payment Type
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMfgPaymentModeType('gst_bank');
                      setMfgTaxType('gst');
                    }}
                    className={`py-2 px-1.5 text-[11px] font-bold rounded-lg border transition-all cursor-pointer flex items-center justify-center gap-1 text-center ${
                      mfgPaymentModeType === 'gst_bank'
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">GST Bank</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMfgPaymentModeType('direct_qr');
                      setMfgTaxType('non_gst');
                    }}
                    className={`py-2 px-1.5 text-[11px] font-bold rounded-lg border transition-all cursor-pointer flex items-center justify-center gap-1 text-center ${
                      mfgPaymentModeType === 'direct_qr'
                        ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Direct QR / Cash</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMfgPaymentModeType('both');
                    }}
                    className={`py-2 px-1.5 text-[11px] font-bold rounded-lg border transition-all cursor-pointer flex items-center justify-center gap-1 text-center ${
                      mfgPaymentModeType === 'both'
                        ? 'bg-[#243333] text-white border-[#243333] shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span className="truncate">Both (Hybrid / Mixed)</span>
                  </button>
                </div>

                {/* Hybrid mode bill-level tax series toggle (keeps vendor in one single ledger) */}
                {mfgPaymentModeType === 'both' && (
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-700">
                        This Bill Series:
                      </span>
                      <div className="inline-flex rounded-md border border-slate-200 overflow-hidden bg-white">
                        <button
                          type="button"
                          onClick={() => setMfgTaxType('gst')}
                          className={`px-2.5 py-1 text-[10px] font-bold cursor-pointer ${
                            mfgTaxType === 'gst'
                              ? 'bg-emerald-700 text-white'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          GST (18%)
                        </button>
                        {isNonGstUnlocked && (
                          <button
                            type="button"
                            onClick={() => setMfgTaxType('non_gst')}
                            className={`px-2.5 py-1 text-[10px] font-bold cursor-pointer ${
                              mfgTaxType === 'non_gst'
                                ? 'bg-purple-700 text-white'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            Non-GST / Cash
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500">
                      Single ledger stores both GST Bank & Direct QR/Cash details without duplicate vendor accounts.
                    </p>
                  </div>
                )}

                {/* Conditional / Dual Payment Detail Fields */}
                <div className="space-y-2 pt-0.5">
                  {(mfgPaymentModeType === 'gst_bank' || mfgPaymentModeType === 'both') && (
                    <div className="p-2.5 bg-emerald-50/50 border border-emerald-200/80 rounded-lg space-y-2">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                        GST Bank Account (NEFT / RTGS Reconciliation)
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Account Number"
                          value={mfgBankAccountInput}
                          onChange={(e) => setMfgBankAccountInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-emerald-200 focus:border-emerald-500 rounded-md text-xs font-mono font-semibold text-slate-900 outline-none"
                        />
                        <input
                          type="text"
                          placeholder="IFSC Code"
                          value={mfgIfscInput}
                          onChange={(e) => setMfgIfscInput(e.target.value.toUpperCase())}
                          className="w-full px-2.5 py-1.5 bg-white border border-emerald-200 focus:border-emerald-500 rounded-md text-xs font-mono font-semibold uppercase text-slate-900 outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {(mfgPaymentModeType === 'direct_qr' || mfgPaymentModeType === 'both') && (
                    <div className="p-2.5 bg-purple-50/50 border border-purple-200/80 rounded-lg space-y-1.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-purple-800">
                        UPI / Direct QR ID (Cash / QR Payments)
                      </span>
                      <input
                        type="text"
                        placeholder="e.g. vendor@upi or mobile number"
                        value={mfgQrDetailInput}
                        onChange={(e) => setMfgQrDetailInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-purple-200 focus:border-purple-500 rounded-md text-xs font-semibold text-slate-900 outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

          {/* Group 2: Billing Items Card Section */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-50 text-amber-700 rounded-xl border border-amber-100/80">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 tracking-tight">Billing Items</h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Line items, dual-unit conversion (Kg ↔ Pcs), opening stock vs mfg order, and rate histories
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-extrabold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-full">
                  {items.length} {items.length === 1 ? 'Item' : 'Items'}
                </span>
                {catalogProducts.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setCatalogModalTargetIdx(null);
                        setIsCatalogModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300/80 px-3 py-1 rounded-lg transition-colors cursor-pointer shadow-2xs"
                      title="Open full product catalog specs picker modal"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-amber-700" />
                      <span>Browse Catalog ({catalogProducts.length})</span>
                    </button>

                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          handleApplyCatalogToItem(e.target.value, null);
                          e.target.value = '';
                        }
                      }}
                      className="px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs font-bold focus:outline-none cursor-pointer max-w-[200px] truncate"
                    >
                      <option value="">+ Add Catalog Product...</option>
                      {catalogProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.productName} ({p.bagSize || 'Std'}) — ₹{p.baseSellRate}/{p.defaultSellUnit}
                        </option>
                      ))}
                    </select>
                  </>
                )}
                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer bg-indigo-50/70 hover:bg-indigo-100/80 px-2.5 py-1 rounded-lg border border-indigo-200 shadow-2xs transition-colors"
                >
                  <Plus className="w-4 h-4" /> Blank Item
                </button>
              </div>
            </div>

            {/* Line Items Validation Error Alert Banner */}
            {itemValidationErrors.length > 0 && (
              <div className="bg-rose-50 border border-rose-200 text-rose-900 p-3 rounded-xl text-xs space-y-1.5 animate-fade-in shadow-2xs">
                <div className="flex items-center gap-1.5 font-black text-rose-950">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Item Validation Alert ({itemValidationErrors.length} issues need attention):</span>
                </div>
                <ul className="list-disc list-inside text-rose-800 text-[11px] font-semibold space-y-0.5 pl-1">
                  {itemValidationErrors.map((err, errIdx) => (
                    <li key={errIdx}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-3">
              {items.map((item, idx) => {
                const itemDescLower = (item.description || '').toLowerCase().trim();
                const matchedCatalog = catalogProducts.find((p) => {
                  const pName = p.productName.toLowerCase().trim();
                  return pName && (itemDescLower.includes(pName) || pName.includes(itemDescLower));
                }) || (item.bagSize ? catalogProducts.find((p) => p.bagSize && p.bagSize.toLowerCase().trim() === item.bagSize?.toLowerCase().trim()) : null);

                return (
                  <div key={item.id} className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 flex items-center gap-1.5">
                        <input
                          type="text"
                          placeholder="Item Description & Size (e.g. Poly Bag 12x18 200g)"
                          value={item.description}
                          onChange={(e) => updateItem(idx, { description: e.target.value })}
                          className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900"
                        />
                        <VoiceMicButton
                          onTranscript={(spokenText) =>
                            updateItem(idx, {
                              description: item.description ? `${item.description} ${spokenText}` : spokenText,
                            })
                          }
                          title="Dictate item description & size using voice"
                          size="sm"
                        />
                        {catalogProducts.length > 0 && (
                          <div className="flex items-center gap-1">
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  handleApplyCatalogToItem(e.target.value, idx);
                                  e.target.value = '';
                                }
                              }}
                              className="px-2 py-1 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-[11px] font-bold cursor-pointer max-w-[140px] truncate"
                              title="Auto-fill this line item with selected Catalog Product specs & rates"
                            >
                              <option value="">📖 Pick Catalog...</option>
                              {catalogProducts.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.productName} ({p.bagSize || 'Size'})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                setCatalogModalTargetIdx(idx);
                                setIsCatalogModalOpen(true);
                              }}
                              className="p-1.5 text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg border border-amber-300 cursor-pointer shrink-0"
                              title="Browse Catalog Products Modal for Line Item"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/80">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-slate-500">Source:</span>
                        <button
                          type="button"
                          onClick={() => updateItem(idx, { isFromOldStock: !item.isFromOldStock })}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                            item.isFromOldStock
                              ? 'bg-amber-100 text-amber-900 border-amber-300 shadow-xs'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                          title="Toggle between New Mfg Production Order and Old Opening Stock Fulfillment"
                        >
                          {item.isFromOldStock ? (
                            <>
                              <Package className="w-3.5 h-3.5 text-amber-700" />
                              <span>📦 Old / Opening Stock</span>
                            </>
                          ) : (
                            <>
                              <Building2 className="w-3.5 h-3.5 text-slate-500" />
                              <span>🏭 New Mfg Order</span>
                            </>
                          )}
                        </button>
                      </div>

                      {item.isFromOldStock ? (
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          ⚡ Auto-deducts from Warehouse Opening Inventory
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-500">
                          Creates new Mfg Production Job
                        </span>
                      )}
                    </div>

                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {matchedCatalog && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 bg-amber-50/80 rounded-lg border border-amber-200/80 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5 font-medium text-amber-950">
                        <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>
                          Catalog Match: <strong className="font-bold">{matchedCatalog.productName}</strong>
                          {matchedCatalog.category ? ` (${matchedCatalog.category})` : ''}
                        </span>
                        <span className="text-amber-300">|</span>
                        <span className="text-slate-700">
                          Mfg Rate: <strong className="font-bold">₹{matchedCatalog.baseBuyRate}/{matchedCatalog.defaultBuyUnit}</strong>
                        </span>
                        <span className="text-amber-300">|</span>
                        <span className="text-indigo-700">
                          Client Rate: <strong className="font-bold">₹{matchedCatalog.baseSellRate}/{matchedCatalog.defaultSellUnit}</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleApplyCatalogToItem(matchedCatalog.id, idx)}
                        className="text-[10px] font-bold text-amber-900 hover:text-amber-950 bg-amber-200/80 hover:bg-amber-300/80 px-2 py-0.5 rounded border border-amber-400/60 transition-colors cursor-pointer"
                        title="Reset rates, units, and conversion factor to Catalog defaults"
                      >
                        Apply Catalog Specs
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {/* Buy Quantity & Unit */}
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase">Buy Qty (Mfg)</label>
                        <VoiceMicButton
                          onTranscript={(spokenText) => {
                            const nums = spokenText.match(/\d+(\.\d+)?/g);
                            if (nums && nums[0]) {
                              updateItem(idx, { buyQty: parseFloat(nums[0]) });
                            }
                          }}
                          title="Dictate Buy Quantity number"
                          size="sm"
                        />
                      </div>
                      <div className="flex gap-1 mt-0.5">
                        <input
                          type="number"
                          value={item.buyQty}
                          onChange={(e) => updateItem(idx, { buyQty: parseFloat(e.target.value) || 0 })}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-800"
                        />
                        <select
                          value={item.buyUnit}
                          onChange={(e) => updateItem(idx, { buyUnit: e.target.value as UnitType })}
                          className="px-1.5 py-1 bg-slate-100 border border-slate-200 rounded-lg font-bold text-slate-800"
                        >
                          <option value="kg">kg</option>
                          <option value="pcs">pcs</option>
                        </select>
                      </div>
                    </div>

                    {/* Sell Quantity & Unit */}
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase">Sell Qty (Client)</label>
                        <VoiceMicButton
                          onTranscript={(spokenText) => {
                            const nums = spokenText.match(/\d+(\.\d+)?/g);
                            if (nums && nums[0]) {
                              updateItem(idx, { sellQty: parseFloat(nums[0]) });
                            }
                          }}
                          title="Dictate Sell Quantity number"
                          size="sm"
                        />
                      </div>
                      <div className="flex gap-1 mt-0.5">
                        <input
                          type="number"
                          value={item.sellQty}
                          onChange={(e) => updateItem(idx, { sellQty: parseFloat(e.target.value) || 0 })}
                          className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold text-indigo-700"
                        />
                        <select
                          value={item.sellUnit}
                          onChange={(e) => updateItem(idx, { sellUnit: e.target.value as UnitType })}
                          className="px-1.5 py-1 bg-slate-100 border border-slate-200 rounded-lg font-bold text-indigo-700"
                        >
                          <option value="pcs">pcs</option>
                          <option value="kg">kg</option>
                        </select>
                      </div>
                    </div>

                    {/* Buy Rate */}
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase">Mfg Rate (₹/{item.buyUnit})</label>
                        <VoiceMicButton
                          onTranscript={(spokenText) => {
                            const nums = spokenText.match(/\d+(\.\d+)?/g);
                            if (nums && nums[0]) {
                              updateItem(idx, { buyRate: parseFloat(nums[0]) });
                            }
                          }}
                          title="Dictate Mfg Buy Rate"
                          size="sm"
                        />
                      </div>
                      <input
                        type="number"
                        value={item.buyRate}
                        onChange={(e) => updateItem(idx, { buyRate: parseFloat(e.target.value) || 0 })}
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold mt-0.5 text-slate-800"
                      />
                    </div>

                    {/* Sell Rate */}
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase truncate">
                            Client Rate (₹/{item.sellUnit})
                          </label>
                          <ItemPriceHistoryTooltip
                            item={item}
                            catalogProducts={catalogProducts}
                            existingBills={existingBills}
                            onSelectRate={(rate) => updateItem(idx, { sellRate: rate })}
                          />
                        </div>
                        <VoiceMicButton
                          onTranscript={(spokenText) => {
                            const nums = spokenText.match(/\d+(\.\d+)?/g);
                            if (nums && nums[0]) {
                              updateItem(idx, { sellRate: parseFloat(nums[0]) });
                            }
                          }}
                          title="Dictate Client Sell Rate"
                          size="sm"
                        />
                      </div>
                      <input
                        type="number"
                        value={item.sellRate}
                        onChange={(e) => updateItem(idx, { sellRate: parseFloat(e.target.value) || 0 })}
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold text-indigo-700"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                    <span>Conversion: 1 {item.buyUnit} = {item.conversionFactor.toFixed(2)} {item.sellUnit}</span>
                    <div className="flex gap-4 font-bold">
                      <span>Cost: {formatCurrency(item.buyAmount)}</span>
                      <span className="text-indigo-700">Sale: {formatCurrency(item.sellAmount)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
            </div>
          </div>

          {/* Group 3: Summary Totals Card Section */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-100/80">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 tracking-tight">Summary Totals</h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Calculated financial totals, live P&L margin, advances, order lifecycle, remarks, and receipt attachments
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-[11px] font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                  Net Profit: {formatCurrency(netProfit)} ({profitMarginPercent}%)
                </span>
              </div>
            </div>

            {/* Live P&L and Totals Summary Card */}
            <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white p-4 rounded-xl shadow-md space-y-3">
              <div className="flex items-center justify-between border-b border-indigo-900 pb-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-400" />
                  <span className="font-bold text-sm">Calculated Bill P&L</span>
                </div>
                <span className="text-xs font-bold text-emerald-400 bg-emerald-500/20 px-3 py-1 rounded-full">
                  Margin: {profitMarginPercent}%
                </span>
              </div>

              <div className="grid grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Total Customer Sale</span>
                  <p className="text-lg font-extrabold text-white">{formatCurrency(totalSaleAmount)}</p>
                  <p className="text-[10px] text-slate-400">Excl GST: {formatCurrency(subtotalSale)}</p>
                </div>

                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Total Mfg Cost</span>
                  <p className="text-lg font-extrabold text-slate-200">{formatCurrency(totalCostAmount)}</p>
                  <p className="text-[10px] text-slate-400">Excl GST: {formatCurrency(subtotalCost)}</p>
                </div>

                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Net Profit</span>
                  <p className="text-lg font-extrabold text-emerald-400">{formatCurrency(netProfit)}</p>
                </div>
              </div>
            </div>

            {/* Advances & Order Status */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Customer Advance Paid (₹)</label>
                <input
                  type="number"
                  value={custAdvance}
                  onChange={(e) => setCustAdvance(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Advance Paid to Mfg (₹)</label>
                <input
                  type="number"
                  value={mfgAdvance}
                  onChange={(e) => setMfgAdvance(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Order Status</label>
                <select
                  value={orderStatus}
                  onChange={(e) => setOrderStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold cursor-pointer"
                >
                  <option value="pending">Pending Client Order</option>
                  <option value="in_production">In Production at Mfg</option>
                  <option value="delivered">Delivered to Client</option>
                  <option value="completed">Completed & Settled</option>
                </select>
              </div>
            </div>

            {/* Additional Notes & Voice Dictation */}
            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Internal Remarks & Delivery Notes</span>
                </label>
                <VoiceMicButton
                  onTranscript={(spokenText) => setNotes((prev) => (prev ? `${prev} ${spokenText}` : spokenText))}
                  title="Dictate internal bill notes via Speech-to-Text"
                  size="sm"
                />
              </div>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add special instructions, PO references, or dictate notes via voice..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
              />
            </div>

            {/* Scanned Receipts & Physical Document Attachments */}
            <div
              className={`bg-slate-50 p-3.5 rounded-2xl border transition-colors space-y-3 text-xs ${
                isDraggingAttachments
                  ? 'border-indigo-500 bg-indigo-50/40 ring-2 ring-indigo-200'
                  : 'border-slate-200/80'
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!isDraggingAttachments) setIsDraggingAttachments(true);
              }}
              onDragEnter={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDraggingAttachments(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.currentTarget === e.target) setIsDraggingAttachments(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDraggingAttachments(false);
                handleAttachmentFiles(e.dataTransfer.files);
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-emerald-600 text-white rounded-lg shadow-2xs">
                    <Paperclip className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <span>Physical Receipts & Document Scans</span>
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 font-extrabold px-2 py-0.5 rounded-full border border-emerald-200">
                        {attachments.length} Attached
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Upload PDF/image files or scan physical bills, transporter Bilty, and signed LR receipts
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={attachmentInputRef}
                    type="file"
                    multiple
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      handleAttachmentFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => attachmentInputRef.current?.click()}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsScanModalOpen(true)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Scan with Camera</span>
                  </button>
                </div>
              </div>

              {attachmentError && (
                <div className="px-3 py-2 bg-rose-50 border border-rose-200 rounded-xl text-[11px] font-semibold text-rose-700 flex items-center justify-between gap-2">
                  <span>{attachmentError}</span>
                  <button
                    type="button"
                    onClick={() => setAttachmentError(null)}
                    className="text-rose-500 hover:text-rose-800 cursor-pointer shrink-0"
                    title="Dismiss"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {attachments.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  {attachments.map((att, idx) => {
                    const isPdf = isPdfAttachment(att);
                    return (
                      <div
                        key={att.id}
                        className="relative group bg-white border border-[#DFD8CC] rounded-xl p-1.5 shadow-2xs flex flex-col justify-between"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAttachments((prev) => prev.filter((a) => a.id !== att.id));
                          }}
                          className="absolute -top-1.5 -right-1.5 z-10 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-sm flex items-center justify-center cursor-pointer transition-colors"
                          title={`Remove ${att.name}`}
                          aria-label={`Remove ${att.name}`}
                        >
                          <X className="w-3 h-3" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setViewingAttachment(att)}
                          className="relative aspect-4/3 w-full rounded-lg overflow-hidden bg-stone-100 mb-1 cursor-pointer text-left block"
                          title={`Click to preview ${att.name}`}
                        >
                          {isPdf ? (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-rose-50 text-rose-700 gap-1 p-2">
                              <FileText className="w-7 h-7" />
                              <span className="text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-rose-100 border border-rose-200">
                                PDF
                              </span>
                            </div>
                          ) : (
                            <img
                              src={att.url}
                              alt={att.name}
                              className="w-full h-full object-cover"
                            />
                          )}
                          <div className="absolute inset-0 bg-stone-900/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <span className="px-2 py-1 bg-white text-slate-900 rounded-lg shadow-xs text-[10px] font-bold flex items-center gap-1">
                              <Eye className="w-3 h-3" />
                              Preview
                            </span>
                          </div>
                        </button>

                        <div className="px-1 flex items-center justify-between gap-1 text-[10px]">
                          <span className="font-bold text-slate-700 truncate" title={att.name}>
                            {att.name}
                          </span>
                          <span className="text-slate-400 font-mono shrink-0">
                            {formatFileSize(att.sizeBytes) || `P${idx + 1}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div
                  onClick={() => attachmentInputRef.current?.click()}
                  className={`p-4 border border-dashed rounded-xl text-center transition-colors cursor-pointer ${
                    isDraggingAttachments
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-700 font-semibold'
                      : 'bg-white/70 border-slate-300 text-slate-500 hover:border-indigo-400 hover:bg-indigo-50/30'
                  } text-[11px]`}
                >
                  <p className="italic">
                    No document scans or receipt photos attached yet. Click 'Upload File' to attach PDF/images from your computer, or 'Scan with Camera' to snap a picture.
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1 not-italic">
                    Supports drag &amp; drop · PDF, JPG, PNG, WEBP (multiple files allowed)
                  </p>
                </div>
              )}
            </div>

            {isCreditLimitExceeded && (
              <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-2xl flex items-center justify-between text-xs text-rose-950 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  <div>
                    <span className="font-black text-rose-800 uppercase tracking-wide">⚠️ Credit Risk Warning: </span>
                    <span className="font-medium text-slate-800">
                      This bill will breach <strong>{custName}</strong>'s credit limit of <strong>{formatCurrency(activeCustomerCreditLimit)}</strong> by <strong className="text-rose-700">{formatCurrency(creditLimitExceededBy)}</strong> (Projected total balance: {formatCurrency(projectedCustomerBalance)}).
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-black uppercase bg-rose-200 text-rose-900 px-2.5 py-1 rounded-lg shrink-0 border border-rose-300">
                  Warning Active
                </span>
              </div>
            )}
          </div>

          {/* Footer Save & Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-3">
              {!isEditing && (
                <button
                  type="button"
                  id="clear-bill-form-btn-footer"
                  onClick={handleClearForm}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 hover:border-rose-300 rounded-xl transition-all cursor-pointer shadow-2xs"
                  title="Reset all form inputs for a new entry"
                >
                  <RotateCcw className="w-4 h-4 text-slate-400" />
                  <span>Clear Form</span>
                </button>
              )}

              {/* Auto-Email Invoice on Save Toggle */}
              <div className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50/70 border border-indigo-200/80 rounded-xl shadow-2xs">
                <input
                  type="checkbox"
                  id="auto-email-invoice-checkbox"
                  checked={autoEmailInvoice}
                  onChange={(e) => {
                    setAutoEmailInvoice(e.target.checked);
                    setAutoEmailOnSaveEnabled(e.target.checked);
                  }}
                  className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500 border-slate-300 cursor-pointer"
                />
                <label
                  htmlFor="auto-email-invoice-checkbox"
                  className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer select-none"
                >
                  <Mail className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Auto-email PDF on save</span>
                  {custEmailInput.trim() ? (
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/80 px-1.5 py-0.5 rounded border border-emerald-200">
                      {custEmailInput.trim()}
                    </span>
                  ) : (
                    <span className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                      No email
                    </span>
                  )}
                </label>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 text-sm font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                id="save-bill-record-btn"
                className="inline-flex items-center gap-2 px-6 py-2 text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors shadow-md cursor-pointer"
              >
                <Save className="w-4 h-4" /> {isEditing ? 'Save & Update Bill' : 'Save Bill Record'}
              </button>
            </div>
          </div>
        </form>

        {/* Document Camera Scanner Modal */}
        <DocumentCameraModal
          isOpen={isScanModalOpen}
          onClose={() => setIsScanModalOpen(false)}
          onCaptureAttachments={(newScans) => {
            setAttachments((prev) => [...prev, ...newScans]);
          }}
          title="Scan Physical Receipt / Invoice Document"
          targetName={billNumber ? `Bill #${billNumber}` : 'New Bill Record'}
          existingAttachments={attachments}
        />

        {/* Viewing Attachment Zoom Modal */}
        {viewingAttachment && (
          <div className="fixed inset-0 z-60 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-[#FAF8F5] border border-[#DFD8CC] rounded-2xl max-w-3xl w-full p-4 space-y-3 text-stone-900 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#DFD8CC] pb-2 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {isPdfAttachment(viewingAttachment) && (
                    <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span className="font-extrabold text-sm text-stone-900 truncate">
                    {viewingAttachment.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingAttachment(null)}
                  className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 cursor-pointer border border-[#DFD8CC]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="max-h-[72vh] overflow-auto flex items-center justify-center bg-white rounded-xl p-2 border border-[#DFD8CC]">
                {isPdfAttachment(viewingAttachment) ? (
                  <iframe
                    src={viewingAttachment.url}
                    title={viewingAttachment.name}
                    className="w-full h-[65vh] rounded-lg border-0 bg-slate-50"
                  />
                ) : (
                  <img
                    src={viewingAttachment.url}
                    alt={viewingAttachment.name}
                    className="max-w-full max-h-[65vh] object-contain rounded-lg"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                <span>
                  Added: {new Date(viewingAttachment.capturedAt).toLocaleString()}
                  {viewingAttachment.sizeBytes ? ` · ${formatFileSize(viewingAttachment.sizeBytes)}` : ''}
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href={viewingAttachment.url}
                    download={viewingAttachment.name}
                    className="px-3.5 py-1.5 bg-white hover:bg-stone-100 text-stone-800 border border-[#DFD8CC] font-bold rounded-xl cursor-pointer"
                  >
                    Download
                  </a>
                  <button
                    type="button"
                    onClick={() => setViewingAttachment(null)}
                    className="px-4 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-50 font-bold rounded-xl cursor-pointer border border-stone-700"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Product Catalog Specs Picker Modal */}
        <CatalogProductPickerModal
          isOpen={isCatalogModalOpen}
          onClose={() => setIsCatalogModalOpen(false)}
          catalogProducts={catalogProducts}
          targetItemIdx={catalogModalTargetIdx}
          onSelectProduct={(catalogProdId, targetIdx) => {
            handleApplyCatalogToItem(catalogProdId, targetIdx);
          }}
        />

        {/* Automated AI Bill Extractor Modal */}
        <AutomatedBillExtractorModal
          isOpen={isExtractorModalOpen}
          onClose={() => setIsExtractorModalOpen(false)}
          onSaveBill={handleApplyExtractedBill}
          onOpenInFullEditor={handleApplyExtractedBill}
          existingBills={existingBills}
          existingParties={parties}
          existingCatalog={catalogProducts}
          initialDocTypeHint="sales_bill"
        />
      </motion.div>
    </motion.div>
  );
};
