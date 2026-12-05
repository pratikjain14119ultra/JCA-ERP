import React, { useState } from 'react';
import { DeliveryChallan, DeliveryChallanItem, Party, Bill } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  Truck,
  Plus,
  Search,
  FileText,
  Printer,
  CheckCircle,
  Clock,
  ArrowRight,
  X,
  PackageCheck,
  Building,
  User,
  Trash2,
} from 'lucide-react';

interface Props {
  challans: DeliveryChallan[];
  customers: Party[];
  onAddChallan: (challan: DeliveryChallan) => void;
  onConvertChallanToBill: (challan: DeliveryChallan) => void;
  onDeleteChallan: (id: string) => void;
}

export const DeliveryChallanHub: React.FC<Props> = ({
  challans,
  customers,
  onAddChallan,
  onConvertChallanToBill,
  onDeleteChallan,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending_invoice' | 'invoiced'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedChallanForPrint, setSelectedChallanForPrint] = useState<DeliveryChallan | null>(null);
  const [dcPaperSize, setDcPaperSize] = useState<'A5' | 'A4'>('A5');

  const handlePrintChallan = () => {
    const existingStyle = document.getElementById('dynamic-print-paper-size');
    if (existingStyle) existingStyle.remove();
    const style = document.createElement('style');
    style.id = 'dynamic-print-paper-size';
    style.innerHTML = `@media print { @page { size: ${dcPaperSize.toLowerCase()} portrait; margin: 5mm; } }`;
    document.head.appendChild(style);
    window.print();
  };

  // Form State for new DC
  const [selectedCustId, setSelectedCustId] = useState(customers[0]?.id || '');
  const [custNameInput, setCustNameInput] = useState(customers[0]?.name || '');
  const [custCityInput, setCustCityInput] = useState(customers[0]?.city || 'Valsad');
  const [custPhoneInput, setCustPhoneInput] = useState(customers[0]?.phone || '');
  const [custGstinInput, setCustGstinInput] = useState(customers[0]?.gstin || '');

  const [vehicleNo, setVehicleNo] = useState('GJ-15-X-7788');
  const [transportName, setTransportName] = useState('Shreeji Roadways');
  const [driverMobile, setDriverMobile] = useState('');
  const [lrNumber, setLrNumber] = useState('');
  const [dispatchPurpose, setDispatchPurpose] = useState<'goods_sale' | 'job_work' | 'stock_transfer' | 'sample'>('goods_sale');
  const [notes, setNotes] = useState('');

  const [items, setItems] = useState<DeliveryChallanItem[]>([
    {
      id: '1',
      description: 'HM-HDPE Poly Bags (Transparent)',
      size: '12x15',
      gauge: '150 Micron',
      quantity: 250,
      unit: 'kg',
      bundlesCount: 10,
      grossWeightKg: 255,
      netWeightKg: 250,
      remarks: 'Packed in 10 woven sacks',
    },
  ]);

  const handleSelectCustomer = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const custId = e.target.value;
    setSelectedCustId(custId);
    const found = customers.find((c) => c.id === custId);
    if (found) {
      setCustNameInput(found.name);
      setCustCityInput(found.city || 'Valsad');
      setCustPhoneInput(found.phone || '');
      setCustGstinInput(found.gstin || '');
    }
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        description: 'LDPE Polythene Rolls',
        size: '18 Inch',
        gauge: '200 Micron',
        quantity: 100,
        unit: 'kg',
        bundlesCount: 4,
        grossWeightKg: 102,
        netWeightKg: 100,
      },
    ]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleItemChange = (id: string, field: keyof DeliveryChallanItem, value: any) => {
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, [field]: value } : i))
    );
  };

  const handleSubmitNewChallan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custNameInput.trim()) return;

    const totalBundles = items.reduce((sum, i) => sum + (Number(i.bundlesCount) || 0), 0);
    const totalQty = items.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);

    const newChallanNumber = `DC-2627-${String(challans.length + 101).padStart(3, '0')}`;

    const newDc: DeliveryChallan = {
      id: `dc_${Date.now()}`,
      challanNumber: newChallanNumber,
      date: new Date().toISOString().split('T')[0],
      customerId: selectedCustId,
      customerName: custNameInput,
      customerCity: custCityInput,
      customerPhone: custPhoneInput,
      customerGstin: custGstinInput,
      vehicleNumber: vehicleNo,
      transportName,
      driverMobile,
      lrNumber,
      dispatchPurpose,
      items,
      totalBundles,
      totalQuantity: totalQty,
      status: 'pending_invoice',
      notes,
    };

    onAddChallan(newDc);
    setIsModalOpen(false);
  };

  const filteredChallans = challans.filter((dc) => {
    const matchesSearch =
      dc.challanNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      dc.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (dc.vehicleNumber && dc.vehicleNumber.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = filterStatus === 'all' || dc.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Top Header Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border border-blue-800/40">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-400/30">
              DISPATCH & GATE PASS SYSTEM
            </span>
          </div>
          <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <Truck className="w-7 h-7 text-blue-400" />
            <span>Delivery Challans & Gate Passes</span>
          </h2>
          <p className="text-xs text-blue-200/80 mt-1 max-w-xl">
            Dispatch polythene bags, rolls, and cartons with official Transport Delivery Challans. Convert any Challan to a GST Invoice in 1-Click!
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-5 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-2 transform active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>New Delivery Challan</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row gap-3 justify-between items-center">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search Challan No, Customer, Vehicle..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-bold text-slate-500">Filter:</span>
          {(['all', 'pending_invoice', 'invoiced'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer capitalize ${
                filterStatus === st
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st === 'all' ? 'All DC' : st === 'pending_invoice' ? 'Pending Invoice' : 'Invoiced'}
            </button>
          ))}
        </div>
      </div>

      {/* Challan Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-900 text-white font-bold uppercase text-[10px] tracking-wider">
                <th className="p-3.5">Challan No & Date</th>
                <th className="p-3.5">Customer & Destination</th>
                <th className="p-3.5">Transport & Vehicle</th>
                <th className="p-3.5 text-center">Bundles & Qty</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredChallans.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400 font-medium">
                    No delivery challans found. Click "New Delivery Challan" to generate one.
                  </td>
                </tr>
              ) : (
                filteredChallans.map((dc) => (
                  <tr key={dc.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3.5">
                      <div className="font-extrabold text-blue-900 font-mono text-sm">{dc.challanNumber}</div>
                      <div className="text-[11px] text-slate-500 font-medium">{formatDate(dc.date)}</div>
                    </td>

                    <td className="p-3.5">
                      <div className="font-bold text-slate-900">{dc.customerName}</div>
                      <div className="text-[11px] text-slate-500">{dc.customerCity || 'Valsad'}</div>
                    </td>

                    <td className="p-3.5">
                      <div className="font-semibold text-slate-800 flex items-center gap-1">
                        <Truck className="w-3.5 h-3.5 text-slate-400" />
                        <span>{dc.transportName || 'Direct Pickup'}</span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">{dc.vehicleNumber || 'No Vehicle'}</div>
                    </td>

                    <td className="p-3.5 text-center font-mono">
                      <span className="font-bold text-slate-900">{dc.totalBundles} Bundles</span>
                      <div className="text-[11px] text-slate-500">{dc.totalQuantity} Total Qty</div>
                    </td>

                    <td className="p-3.5">
                      {dc.status === 'pending_invoice' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
                          <Clock className="w-3 h-3 text-amber-600" />
                          <span>Pending Invoice</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <CheckCircle className="w-3 h-3 text-emerald-600" />
                          <span>Invoiced</span>
                        </span>
                      )}
                    </td>

                    <td className="p-3.5 text-right space-x-2">
                      <button
                        onClick={() => setSelectedChallanForPrint(dc)}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1"
                        title="Print Gate Pass / Delivery Challan"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print</span>
                      </button>

                      {dc.status === 'pending_invoice' && (
                        <button
                          onClick={() => onConvertChallanToBill(dc)}
                          className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-[11px] transition-colors cursor-pointer inline-flex items-center gap-1 shadow-xs"
                          title="Convert to GST Tax Invoice"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                          <span>Convert to Bill</span>
                        </button>
                      )}

                      <button
                        onClick={() => onDeleteChallan(dc.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete Delivery Challan"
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

      {/* New Challan Creation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-3 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full text-slate-800 border border-slate-100 my-4 overflow-hidden">
            <div className="bg-slate-900 px-6 py-4 text-white flex justify-between items-center">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Truck className="w-5 h-5 text-blue-400" />
                <span>Create New Delivery Challan / Gate Pass</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitNewChallan} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Select Saved Customer</label>
                  <select
                    value={selectedCustId}
                    onChange={handleSelectCustomer}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.city || 'Valsad'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Customer Name (Display)</label>
                  <input
                    type="text"
                    required
                    value={custNameInput}
                    onChange={(e) => setCustNameInput(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Destination City</label>
                  <input
                    type="text"
                    value={custCityInput}
                    onChange={(e) => setCustCityInput(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Purpose of Dispatch</label>
                  <select
                    value={dispatchPurpose}
                    onChange={(e) => setDispatchPurpose(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold"
                  >
                    <option value="goods_sale">Goods Sale Dispatch</option>
                    <option value="job_work">Job Work / Processing</option>
                    <option value="stock_transfer">Stock Transfer</option>
                    <option value="sample">Sample Inspection</option>
                  </select>
                </div>
              </div>

              {/* Transport & Vehicle Info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-blue-50/50 p-4 rounded-xl border border-blue-100">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Vehicle Number</label>
                  <input
                    type="text"
                    value={vehicleNo}
                    onChange={(e) => setVehicleNo(e.target.value)}
                    placeholder="e.g. GJ-15-X-7788"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Transport Name</label>
                  <input
                    type="text"
                    value={transportName}
                    onChange={(e) => setTransportName(e.target.value)}
                    placeholder="e.g. Shreeji Roadways"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Driver Mobile / LR No</label>
                  <input
                    type="text"
                    value={driverMobile}
                    onChange={(e) => setDriverMobile(e.target.value)}
                    placeholder="e.g. 9879012345 / LR-88"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">Dispatched Items & Quantities</h4>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="text-xs text-blue-600 font-bold hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Row
                  </button>
                </div>

                {items.map((item, index) => (
                  <div key={item.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-12 gap-2 items-center text-xs">
                    <div className="col-span-4">
                      <label className="text-[10px] text-slate-400 font-bold block">Description</label>
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                        className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] text-slate-400 font-bold block">Size / Spec</label>
                      <input
                        type="text"
                        value={item.size || ''}
                        onChange={(e) => handleItemChange(item.id, 'size', e.target.value)}
                        className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] text-slate-400 font-bold block">Bundles / Bags</label>
                      <input
                        type="number"
                        value={item.bundlesCount || ''}
                        onChange={(e) => handleItemChange(item.id, 'bundlesCount', Number(e.target.value))}
                        className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-center"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="text-[10px] text-slate-400 font-bold block">Weight / Qty (Kg)</label>
                      <input
                        type="number"
                        value={item.quantity}
                        onChange={(e) => handleItemChange(item.id, 'quantity', Number(e.target.value))}
                        className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-right"
                      />
                    </div>
                    <div className="col-span-1 text-center pt-3">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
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
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer"
                >
                  Save & Generate Delivery Challan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delivery Challan Printable Sheet Modal */}
      {selectedChallanForPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-3 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full text-slate-800 border border-slate-100 my-4 flex flex-col max-h-[95vh] overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex justify-between items-center no-print">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Printer className="w-4 h-4 text-blue-400" />
                <span>Delivery Challan Gate Pass Preview ({dcPaperSize})</span>
              </h3>
              <div className="flex items-center gap-2">
                <div className="inline-flex p-1 bg-slate-800 rounded-xl text-xs font-bold border border-slate-700">
                  <button
                    type="button"
                    onClick={() => setDcPaperSize('A5')}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      dcPaperSize === 'A5' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    A5 (Half)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDcPaperSize('A4')}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      dcPaperSize === 'A4' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    A4 (Full)
                  </button>
                </div>

                <button
                  onClick={handlePrintChallan}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center gap-1 shadow-md cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print {dcPaperSize} Gate Pass
                </button>
                <button
                  onClick={() => setSelectedChallanForPrint(null)}
                  className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer ml-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto bg-slate-100 flex justify-center">
              <div className="printable-statement-sheet bg-white p-8 rounded-xl border border-slate-300 max-w-2xl w-full text-xs text-slate-900 space-y-4">
                <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
                  <div>
                    <h1 className="text-xl font-black text-blue-950 uppercase">
                      {typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP') : 'JAINAM ERP'}
                    </h1>
                    <p className="text-[10px] text-slate-600 font-semibold">Delivery Challan / Goods Gate Pass</p>
                    {typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_address') && (
                      <p className="text-[10px] text-slate-500">{localStorage.getItem('jainam_company_header_address')}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-mono font-black px-3 py-1 bg-blue-100 text-blue-950 rounded-lg">
                      {selectedChallanForPrint.challanNumber}
                    </span>
                    <p className="text-[10px] font-bold text-slate-500 mt-1">Date: {formatDate(selectedChallanForPrint.date)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase block">Consignee / Deliver To:</span>
                    <strong className="text-sm font-extrabold block text-slate-900">{selectedChallanForPrint.customerName}</strong>
                    {selectedChallanForPrint.customerCity && (
                      <p className="text-[11px] text-slate-600">{selectedChallanForPrint.customerCity}</p>
                    )}
                    <p className="text-[11px] text-slate-600">GSTIN: {selectedChallanForPrint.customerGstin || 'URP'}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] font-bold text-slate-400 uppercase block">Transport & Vehicle:</span>
                    <p className="text-xs font-bold text-slate-800">{selectedChallanForPrint.transportName || 'Direct'}</p>
                    <p className="text-xs font-mono font-black text-blue-900">{selectedChallanForPrint.vehicleNumber}</p>
                    <p className="text-[11px] text-slate-600">Purpose: {selectedChallanForPrint.dispatchPurpose.toUpperCase()}</p>
                  </div>
                </div>

                <table className="w-full border-collapse border border-slate-300 text-left text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white font-extrabold uppercase text-[10px]">
                      <th className="p-2 border border-slate-800">#</th>
                      <th className="p-2 border border-slate-800">Particulars</th>
                      <th className="p-2 border border-slate-800 text-center">Bundles</th>
                      <th className="p-2 border border-slate-800 text-right">Net Weight (Kg)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedChallanForPrint.items.map((i, idx) => (
                      <tr key={idx} className="border-b border-slate-200">
                        <td className="p-2 border border-slate-300 font-bold">{idx + 1}</td>
                        <td className="p-2 border border-slate-300">
                          <strong className="block">{i.description}</strong>
                          <span className="text-[10px] text-slate-500">{i.size} • {i.gauge}</span>
                        </td>
                        <td className="p-2 border border-slate-300 text-center font-bold">{i.bundlesCount || 1}</td>
                        <td className="p-2 border border-slate-300 text-right font-mono font-bold">{i.quantity} kg</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="pt-8 flex justify-between text-[10px] text-slate-600">
                  <div>
                    <p className="border-t border-slate-400 pt-1 font-bold">Driver / Transport Receiver Signature</p>
                  </div>
                  <div className="text-right">
                    <p className="border-t border-slate-400 pt-1 font-bold">
                      For {typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP') : 'JAINAM ERP'} (Gate Security)
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
