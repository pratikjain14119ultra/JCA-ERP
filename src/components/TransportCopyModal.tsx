import React, { useState } from 'react';
import { X, Truck, Download, Printer, ShieldAlert } from 'lucide-react';
import type { Bill } from '../types';
import { formatDateDDMMYYYY, getTodayIsoDate, parseDDMMYYYYToIso } from '../utils/seriesNumbering';
import { generateTransportCopyPdf } from '../utils/pdfGenerator';

export interface TransportCopyData {
  refNo: string;
  consigneeName: string;
  deliveryAddress: string;
  city: string;
  phone: string;
  parcelsCount: string;
  transporterName: string;
  vehicleNumber: string;
  lrNumber: string;
  dispatchDateIso: string;
  items: {
    description: string;
    qty: number;
    unit: string;
    weightKg: number;
  }[];
  totalWeightKg: number;
}

interface TransportCopyModalProps {
  bill: Bill;
  onClose: () => void;
}

/**
 * Standalone, 100% non-ledger Transport Copy / Delivery Challan Preview Modal
 * for Series 2 bills. NEVER modifies the underlying bill or any ledger/account,
 * and NEVER includes GSTIN or GST tax lines.
 */
export const TransportCopyModal: React.FC<TransportCopyModalProps> = ({ bill, onClose }) => {
  const initialWeight = (bill.items || []).reduce((acc, item) => {
    if (item.buyUnit === 'kg') return acc + (Number(item.buyQty) || 0);
    if (item.sellUnit === 'kg') return acc + (Number(item.sellQty) || 0);
    return acc;
  }, 0);

  const initialParcels = (bill.items || []).reduce(
    (acc, item) => acc + (Number(item.packetsCount) || 0),
    0
  );

  const [parcelsCount, setParcelsCount] = useState<string>(
    initialParcels > 0 ? String(initialParcels) : ''
  );
  const [transporterName, setTransporterName] = useState<string>(bill.transportName || '');
  const [vehicleNumber, setVehicleNumber] = useState<string>('');
  const [lrNumber, setLrNumber] = useState<string>(bill.lrNumber || '');

  const initDispatchIso = bill.dispatchDate || getTodayIsoDate();
  const [dispatchDateIso, setDispatchDateIso] = useState<string>(initDispatchIso);
  const [dispatchDateDisplay, setDispatchDateDisplay] = useState<string>(
    formatDateDDMMYYYY(initDispatchIso)
  );

  const buildPayload = (): TransportCopyData => ({
    refNo: bill.billNumber || bill.masterRefNo || 'EST',
    consigneeName: bill.customerName || '',
    deliveryAddress: bill.customerAddress || '',
    city: bill.customerCity || '',
    phone: bill.customerWhatsapp || (bill as any).customerPhone || '',
    parcelsCount: parcelsCount.trim(),
    transporterName: transporterName.trim(),
    vehicleNumber: vehicleNumber.trim().toUpperCase(),
    lrNumber: lrNumber.trim(),
    dispatchDateIso,
    items: (bill.items || []).map((item) => {
      const weightKg =
        item.buyUnit === 'kg'
          ? Number(item.buyQty) || 0
          : item.sellUnit === 'kg'
          ? Number(item.sellQty) || 0
          : 0;
      return {
        description: item.description || 'Material',
        qty: Number(item.sellQty) || Number(item.buyQty) || 0,
        unit: item.sellUnit || item.buyUnit || 'pcs',
        weightKg,
      };
    }),
    totalWeightKg: initialWeight,
  });

  const handleDownloadPdf = () => {
    generateTransportCopyPdf(buildPayload());
  };

  const handlePrint = () => {
    const styleId = 'transport-copy-print-style';
    document.getElementById(styleId)?.remove();
    const st = document.createElement('style');
    st.id = styleId;
    st.innerHTML = `
      @media print {
        body * { visibility: hidden !important; }
        #transport-copy-sheet, #transport-copy-sheet * { visibility: visible !important; }
        #transport-copy-sheet {
          position: fixed !important;
          left: 0 !important;
          top: 0 !important;
          width: 100% !important;
          padding: 16mm !important;
          margin: 0 !important;
          border: none !important;
          box-shadow: none !important;
          background: white !important;
        }
      }
    `;
    document.head.appendChild(st);
    window.print();
    setTimeout(() => st.remove(), 1000);
  };

  const payload = buildPayload();

  return (
    <div className="fixed inset-0 z-[9990] flex items-start justify-center bg-slate-900/60 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto">
      <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl border border-[#DFD8CC] max-w-4xl w-full overflow-hidden my-4">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-100 text-amber-800 rounded-xl border border-amber-200">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">
                Transport Copy Preview · #{payload.refNo}
              </h2>
              <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                <ShieldAlert className="w-3 h-3 text-amber-600" />
                <span>Non-ledger dispatch copy — does not alter Series 1, 2, or 3 accounts</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
            aria-label="Close Transport Copy Preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Editable Transport Fields */}
        <div className="p-5 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Parcels / Packets</label>
            <input
              type="text"
              value={parcelsCount}
              onChange={(e) => setParcelsCount(e.target.value)}
              placeholder="e.g. 12 Bags"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-bold text-slate-900"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Transporter Name</label>
            <input
              type="text"
              value={transporterName}
              onChange={(e) => setTransporterName(e.target.value)}
              placeholder="Enter transporter"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-bold text-slate-900"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Vehicle #</label>
            <input
              type="text"
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
              placeholder="GJ-XX-XX-0000"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono font-bold text-slate-900 uppercase"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">LR / Bilty #</label>
            <input
              type="text"
              value={lrNumber}
              onChange={(e) => setLrNumber(e.target.value)}
              placeholder="LR / Bilty No."
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono font-bold text-slate-900"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Dispatch Date</label>
            <div className="relative flex items-center">
              <input
                type="text"
                value={dispatchDateDisplay}
                onChange={(e) => {
                  const val = e.target.value;
                  setDispatchDateDisplay(val);
                  const iso = parseDDMMYYYYToIso(val);
                  if (iso) setDispatchDateIso(iso);
                }}
                onBlur={() => {
                  const iso = parseDDMMYYYYToIso(dispatchDateDisplay);
                  setDispatchDateDisplay(formatDateDDMMYYYY(iso || dispatchDateIso));
                }}
                placeholder="DD-MM-YYYY"
                className="w-full pl-3 pr-7 py-2 bg-white border border-slate-300 rounded-lg font-mono font-bold text-slate-900"
              />
              <input
                type="date"
                value={dispatchDateIso}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setDispatchDateIso(e.target.value);
                  setDispatchDateDisplay(formatDateDDMMYYYY(e.target.value));
                }}
                className="absolute right-0 w-7 h-full opacity-0 cursor-pointer"
                aria-label="Pick dispatch date"
              />
              <span className="pointer-events-none absolute right-2 text-[11px]">📅</span>
            </div>
          </div>
        </div>

        {/* Printable Clean Dispatch Copy Preview */}
        <div className="p-5 sm:p-6 bg-slate-100/70">
          <div
            id="transport-copy-sheet"
            className="bg-white border-2 border-slate-900 rounded-lg p-6 text-slate-900 space-y-5 shadow-xs"
          >
            {/* Header */}
            <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3 gap-4">
              <div>
                <h1 className="text-xl font-black uppercase tracking-wider text-slate-900">
                  DELIVERY CHALLAN / DISPATCH COPY
                </h1>
                <p className="text-xs font-semibold text-slate-600 mt-0.5">
                  Transport Copy · For Material Movement Only
                </p>
              </div>
              <div className="text-right text-xs space-y-0.5">
                <div>
                  <span className="text-slate-500 font-bold">Ref No: </span>
                  <span className="font-mono font-black text-slate-900">{payload.refNo}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold">Dispatch Date: </span>
                  <span className="font-mono font-bold text-slate-900">
                    {formatDateDDMMYYYY(payload.dispatchDateIso)}
                  </span>
                </div>
              </div>
            </div>

            {/* Consignee & Transport Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="border border-slate-300 rounded-md p-3 space-y-1">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Consignee / Delivery To
                </div>
                <div className="text-sm font-black text-slate-900">
                  {payload.consigneeName || '—'}
                </div>
                {payload.deliveryAddress && (
                  <div className="text-slate-700 whitespace-pre-line">{payload.deliveryAddress}</div>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-0.5 pt-1 text-slate-700 font-semibold">
                  {payload.city && <span>City: {payload.city}</span>}
                  {payload.phone && <span>Phone: {payload.phone}</span>}
                </div>
              </div>

              <div className="border border-slate-300 rounded-md p-3 space-y-1">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Transport & Dispatch Info
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-0.5">
                  <div>
                    <span className="text-slate-500 font-semibold">Parcels / Pkts: </span>
                    <strong className="text-slate-900">{payload.parcelsCount || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">Vehicle #: </span>
                    <strong className="font-mono text-slate-900">{payload.vehicleNumber || '—'}</strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500 font-semibold">Transporter: </span>
                    <strong className="text-slate-900">{payload.transporterName || '—'}</strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500 font-semibold">LR / Bilty #: </span>
                    <strong className="font-mono text-slate-900">{payload.lrNumber || '—'}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Items Table (Strictly NO Rates / NO GST / NO GSTIN) */}
            <div className="border-2 border-slate-900 rounded-sm overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 border-b-2 border-slate-900 uppercase text-[11px] font-black text-slate-900">
                  <tr>
                    <th className="p-2 border-r border-slate-400 text-center w-12">Sr.</th>
                    <th className="p-2 border-r border-slate-400">Item Description</th>
                    <th className="p-2 border-r border-slate-400 text-right w-28">Qty / Unit</th>
                    <th className="p-2 text-right w-28">Weight (Kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300">
                  {payload.items.map((item, idx) => (
                    <tr key={idx} className="font-semibold text-slate-900">
                      <td className="p-2 border-r border-slate-300 text-center">{idx + 1}</td>
                      <td className="p-2 border-r border-slate-300 font-bold">{item.description}</td>
                      <td className="p-2 border-r border-slate-300 text-right">
                        {item.qty} {item.unit}
                      </td>
                      <td className="p-2 text-right">
                        {item.weightKg > 0 ? `${item.weightKg} kg` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 border-t-2 border-slate-900 font-black text-slate-900">
                  <tr>
                    <td colSpan={2} className="p-2 border-r border-slate-400 text-right">
                      {payload.parcelsCount ? `Total Parcels: ${payload.parcelsCount}` : 'Total'}
                    </td>
                    <td className="p-2 border-r border-slate-400 text-right">
                      {payload.items.reduce((s, i) => s + i.qty, 0)} Units
                    </td>
                    <td className="p-2 text-right">
                      {payload.totalWeightKg > 0 ? `${payload.totalWeightKg} kg` : '—'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Plain Signature Block */}
            <div className="pt-8 flex items-end justify-between text-xs font-bold text-slate-700">
              <div className="w-44 border-t border-slate-600 pt-1 text-center">Received Goods</div>
              <div className="w-44 border-t border-slate-600 pt-1 text-center">Transporter / Driver</div>
              <div className="w-44 border-t border-slate-600 pt-1 text-center">Signature</div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-white border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl cursor-pointer"
          >
            Close
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white rounded-xl cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-black bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
