import React, { useState } from 'react';
import { X, MessageSquare, Copy, Download, Check, Calendar, AlertTriangle, ShieldCheck } from 'lucide-react';
import { Bill, Party, CustomerPayment } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { normalizePhoneNumber } from '../utils/phoneUtils';
import { getGlobalBankDetails } from '../hooks/usePrintSettings';

interface WhatsAppStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  party: Party | null;
  partyBills: Bill[];
}

export const WhatsAppStatementModal: React.FC<WhatsAppStatementModalProps> = ({
  isOpen,
  onClose,
  party,
  partyBills,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen || !party) return null;

  // Filter pending/unpaid bills with balance due
  const unpaidBills = partyBills.filter((b) => b.customerBalanceDue > 0);

  // Calculate invoice subtotal
  const totalInvoicesAmount = unpaidBills.reduce((acc, b) => acc + b.totalSaleAmount, 0);

  // Collect all payments across all bills
  const allPayments: CustomerPayment[] = partyBills.flatMap((b) => b.customerPayments || []);
  const totalPaid = partyBills.reduce((acc, b) => acc + b.customerPaidAmount, 0);
  const totalBalanceDue = partyBills.reduce((acc, b) => acc + b.customerBalanceDue, 0);

  // Compute Delay Days relative to local current date
  const computeDelayDays = (dueDateStr: string): number => {
    if (!dueDateStr) return 0;
    const due = new Date(dueDateStr);
    const now = new Date();
    const diffTime = now.getTime() - due.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  };

  const formatDate = (d: string) => {
    if (!d) return '-';
    const dateObj = new Date(d);
    if (isNaN(dateObj.getTime())) return d;
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const year = dateObj.getFullYear();
    return `${day}-${month}-${year}`;
  };

  // Generate Copyable Text Format
  const generateFormattedText = () => {
    let msg = `*============================*\n`;
    msg += `   *${party.name.toUpperCase()} - ${party.city || party.address || 'STATEMENT'}*\n`;
    msg += `*============================*\n\n`;
    msg += `*PENDING INVOICES DETAILS:*\n`;
    msg += `-------------------------------------------------\n`;
    msg += `Inv Date | Inv No. | Amount | Due Date | Delay\n`;
    msg += `-------------------------------------------------\n`;

    unpaidBills.forEach((b) => {
      const delay = computeDelayDays(b.dueDate);
      msg += `${formatDate(b.date)} | #${b.billNumber} | ${formatCurrency(b.totalSaleAmount)} | ${formatDate(b.dueDate)} | 🔴 ${delay} Days\n`;
    });

    msg += `-------------------------------------------------\n`;
    msg += `*INVOICE TOTAL:* ${formatCurrency(totalInvoicesAmount)}\n\n`;

    if (allPayments.length > 0) {
      msg += `*PAYMENT HISTORY RECEIVED:*\n`;
      allPayments.forEach((p) => {
        msg += `• ${formatDate(p.date)}: ${formatCurrency(p.amount)} (${p.mode.replace('_', ' ').toUpperCase()})\n`;
      });
      msg += `*TOTAL PAID:* ${formatCurrency(totalPaid)}\n\n`;
    }

    msg += `-------------------------------------------------\n`;
    msg += `*NET OUTSTANDING BALANCE: ${formatCurrency(totalBalanceDue)}*\n`;
    msg += `-------------------------------------------------\n\n`;

    const companyName = localStorage.getItem('jainam_company_header_title') || 'Jainam ERP';
    const bank = getGlobalBankDetails();
    const bankLines = [
      bank.bankName ? `• Bank: ${bank.bankName}` : '',
      bank.accountHolderName ? `• Account Name: ${bank.accountHolderName}` : '',
      bank.accountNumber ? `• A/C No: ${bank.accountNumber}` : '',
      bank.ifscCode ? `• IFSC Code: ${bank.ifscCode}` : '',
      bank.upiId ? `• UPI ID: ${bank.upiId}` : '',
    ].filter(Boolean);
    if (bankLines.length > 0) {
      msg += `*BANK DETAILS FOR PAYMENT:*\n${bankLines.join('\n')}\n\n`;
    }
    msg += `Kindly arrange the payment at your earliest convenience.\n`;
    msg += `_Thank you, ${companyName}_`;

    return msg;
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(generateFormattedText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Extract list of WhatsApp numbers
  const rawNumbers = party.whatsappNumbers || party.phone || '';
  const parsedNumbers = rawNumbers
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean);

  const handleOpenWhatsAppForNumber = (numStr: string) => {
    const text = encodeURIComponent(generateFormattedText());
    const cleanDigits = normalizePhoneNumber(numStr);
    const url = cleanDigits ? `https://wa.me/${cleanDigits}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-[#FAF8F5] border border-[#DFD8CC] rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden text-stone-900 my-8">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#FAF7F2] border-b border-[#DFD8CC] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">WhatsApp Statement Reminder Format</h2>
              <p className="text-xs text-stone-500">Statement layout matching your exact template</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6">
          {/* Visual Statement Card matching input_file_0.png */}
          <div className="bg-white text-slate-900 rounded-xl overflow-hidden border-2 border-cyan-600 shadow-xl max-w-md mx-auto font-sans text-xs">
            {/* Header Bar */}
            <div className="bg-[#00a2e8] text-black font-extrabold text-center py-2 text-sm border-b-2 border-cyan-800">
              {party.name} {party.city ? `- ${party.city}` : ''}
            </div>

            {/* Table */}
            <div className="p-1 overflow-x-auto">
              <table className="w-full text-center border-collapse text-[11px]">
                <thead>
                  <tr className="border-b-2 border-black font-bold">
                    <th className="p-1.5 text-left border-r border-slate-300">Invoice Date</th>
                    <th className="p-1.5 border-r border-slate-300">Invoice No.</th>
                    <th className="p-1.5 border-r border-slate-300">Amount</th>
                    <th className="p-1.5 border-r border-slate-300">Due Date</th>
                    <th className="p-1.5">Delay Days</th>
                  </tr>
                </thead>
                <tbody>
                  {unpaidBills.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-4 text-center text-slate-500 font-medium">
                        No unpaid bills pending for this party!
                      </td>
                    </tr>
                  ) : (
                    unpaidBills.map((b) => {
                      const delay = computeDelayDays(b.dueDate);
                      return (
                        <tr key={b.id} className="border-b border-slate-300 font-semibold">
                          <td className="p-1.5 text-left border-r border-slate-300 font-mono">
                            {formatDate(b.date)}
                          </td>
                          <td className="p-1.5 border-r border-slate-300 font-mono">{b.billNumber}</td>
                          <td className="p-1.5 border-r border-slate-300 font-mono">
                            ₹{b.totalSaleAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="p-1.5 border-r border-slate-300 font-mono">{formatDate(b.dueDate)}</td>
                          <td className="p-1.5 bg-[#ff0000] text-black font-extrabold text-xs font-mono">
                            {delay}
                          </td>
                        </tr>
                      );
                    })
                  )}

                  {/* Invoice Total Row */}
                  <tr className="border-t-2 border-black font-extrabold text-xs">
                    <td colSpan={2} className="p-1.5 text-right border-r border-slate-300">
                      Total
                    </td>
                    <td className="p-1.5 border-r border-slate-300 font-mono">
                      ₹{totalInvoicesAmount.toLocaleString('en-IN')}
                    </td>
                    <td colSpan={2}></td>
                  </tr>

                  {/* Payment History Section */}
                  {allPayments.length > 0 && (
                    <>
                      <tr className="border-t-2 border-black font-bold">
                        <td colSpan={2} className="p-1.5 text-right border-r border-slate-300">
                          Old Paid
                        </td>
                        <td className="p-1.5 border-r border-slate-300 font-mono">
                          ₹{totalPaid.toLocaleString('en-IN')}
                        </td>
                        <td colSpan={2}></td>
                      </tr>
                      {allPayments.slice(-4).map((p) => (
                        <tr key={p.id} className="border-b border-slate-200 text-slate-700">
                          <td className="p-1 text-left font-mono">{formatDate(p.date)}</td>
                          <td colSpan={2} className="p-1 text-right font-mono font-bold">
                            ₹{p.amount.toLocaleString('en-IN')}
                          </td>
                          <td colSpan={2}></td>
                        </tr>
                      ))}
                    </>
                  )}

                  {/* Net Outstanding Balance Row */}
                  <tr className="border-t-2 border-black font-extrabold text-sm bg-amber-100">
                    <td colSpan={2} className="p-2 text-right border-r border-slate-400">
                      Total
                    </td>
                    <td colSpan={3} className="p-2 text-left font-mono font-black text-rose-700">
                      ₹{totalBalanceDue.toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Footer Bar */}
            <div className="bg-[#243333] text-[#D8DCDD] font-extrabold text-center py-2 text-xs border-t-2 border-[#C87D4B]">
              {(typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_title')) || 'Jainam ERP'}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <button
              onClick={handleCopyText}
              className="w-full sm:w-auto px-5 py-2.5 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold rounded-xl border border-[#DFD8CC] shadow-2xs flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-indigo-400" />}
              <span>{copied ? 'WhatsApp Format Copied!' : 'Copy WhatsApp Text'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
              {parsedNumbers.length > 0 ? (
                parsedNumbers.map((num, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleOpenWhatsAppForNumber(num)}
                    className="flex-1 sm:flex-none px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Send to {num}</span>
                  </button>
                ))
              ) : (
                <button
                  onClick={() => handleOpenWhatsAppForNumber('')}
                  className="w-full sm:w-auto px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Send Direct on WhatsApp</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
