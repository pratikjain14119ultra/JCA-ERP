import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  X,
  MessageSquare,
  Copy,
  Download,
  Check,
  Send,
  Search,
  Filter,
  CheckSquare,
  Square,
  Phone,
  Building2,
  Calendar,
  AlertTriangle,
  Clock,
  Sparkles,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileSpreadsheet,
  Layers,
  Users,
  Paperclip,
  FileText,
  Eye,
  Share2,
  CalendarPlus,
  Trash2,
  Zap,
} from 'lucide-react';
import { Bill, Party, QueuedWhatsAppReminder } from '../types';
import { getGlobalBankDetails } from '../hooks/usePrintSettings';
import { formatCurrency, formatDate, getDaysOverdue } from '../utils/formatters';
import { normalizePhoneNumber, formatPhoneDisplay } from '../utils/phoneUtils';
import { createBillInvoicePdfDoc } from '../utils/pdfGenerator';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bills: Bill[];
  parties: Party[];
  preselectedBillIds?: string[];
  whatsapp_reminders_queue?: QueuedWhatsAppReminder[];
  onScheduleReminders?: (newReminders: QueuedWhatsAppReminder[]) => void;
  onUpdateQueue?: React.Dispatch<React.SetStateAction<QueuedWhatsAppReminder[]>>;
}

export interface PartyGroupedSummary {
  partyId: string;
  partyName: string;
  partyCity: string;
  phone: string;
  bills: Bill[];
  totalSaleAmount: number;
  totalPaidAmount: number;
  totalBalanceDue: number;
  maxDaysOverdue: number;
}

export const BulkWhatsAppModal: React.FC<Props> = ({
  isOpen,
  onClose,
  bills,
  parties,
  preselectedBillIds = [],
  whatsapp_reminders_queue = [],
  onScheduleReminders,
  onUpdateQueue,
}) => {
  // Filter all bills with customer pending balance due
  const pendingBills = useMemo(() => {
    return bills.filter((b) => b.customerBalanceDue > 0);
  }, [bills]);

  // Selection State: default to preselectedBillIds or all pending bills
  const [selectedBillIds, setSelectedBillIds] = useState<string[]>(() => {
    if (preselectedBillIds.length > 0) {
      return preselectedBillIds.filter((id) =>
        pendingBills.some((b) => b.id === id)
      );
    }
    return pendingBills.map((b) => b.id);
  });

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('all');
  const [agingFilter, setAgingFilter] = useState('all');

  // Custom party phone overrides & custom notes per party
  const [customPhones, setCustomPhones] = useState<Record<string, string>>({});
  const [customNotes, setCustomNotes] = useState<Record<string, string>>({});
  const [expandedParties, setExpandedParties] = useState<Record<string, boolean>>({});

  // UI state
  const [copiedPartyId, setCopiedPartyId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [sentPartyIds, setSentPartyIds] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<'party_grouped' | 'bill_selection' | 'scheduled_queue'>('party_grouped');

  // Scheduling Reminders State
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState<boolean>(false);
  const [schedulingTarget, setSchedulingTarget] = useState<'all_selected' | PartyGroupedSummary | null>(null);
  const [scheduleTargetDate, setScheduleTargetDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [scheduleTargetTime, setScheduleTargetTime] = useState<string>('09:30');
  const [scheduleNote, setScheduleNote] = useState<string>('');
  const [scheduleSuccessToast, setScheduleSuccessToast] = useState<string | null>(null);

  // Scheduled Queue Tab Filter & Rescheduling State
  const [queueStatusFilter, setQueueStatusFilter] = useState<'all' | 'pending' | 'sent' | 'cancelled'>('pending');
  const [queueSearchQuery, setQueueSearchQuery] = useState<string>('');
  const [reschedulingItemId, setReschedulingItemId] = useState<string | null>(null);
  const [rescheduleNewDate, setRescheduleNewDate] = useState<string>('');
  const [rescheduleNewTime, setRescheduleNewTime] = useState<string>('09:30');

  // Date helper utilities
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const getFutureDateString = (daysAhead: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    return d.toISOString().split('T')[0];
  };

  const getNextMondayString = () => {
    const d = new Date();
    const day = d.getDay();
    const daysUntilMonday = ((1 + 7 - day) % 7) || 7;
    d.setDate(d.getDate() + daysUntilMonday);
    return d.toISOString().split('T')[0];
  };

  const pendingQueueCount = useMemo(() => {
    return (whatsapp_reminders_queue || []).filter((q) => q.status === 'pending').length;
  }, [whatsapp_reminders_queue]);

  const dueTodayQueueCount = useMemo(() => {
    return (whatsapp_reminders_queue || []).filter(
      (q) => q.status === 'pending' && q.scheduledDate <= todayStr
    ).length;
  }, [whatsapp_reminders_queue, todayStr]);

  if (!isOpen) return null;

  // Available locations
  const availableLocations = Array.from(
    new Set([
      ...pendingBills.map((b) => b.customerCity).filter(Boolean),
      'Valsad',
      'Vyara',
      'Chikhli',
      'Navsari',
      'Silvassa',
      'Bilimora',
    ])
  ) as string[];

  // Filter pending bills based on user inputs
  const filteredPendingBills = pendingBills.filter((b) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      b.customerName.toLowerCase().includes(q) ||
      b.billNumber.toLowerCase().includes(q) ||
      (b.customerCity || '').toLowerCase().includes(q);

    const matchesLocation =
      locationFilter === 'all' ||
      (b.customerCity || '').toLowerCase() === locationFilter.toLowerCase();

    const days = getDaysOverdue(b.dueDate);
    let matchesAging = true;
    if (agingFilter === 'due_today') matchesAging = days === 0;
    if (agingFilter === 'overdue_15') matchesAging = days >= 1 && days <= 15;
    if (agingFilter === 'overdue_30') matchesAging = days > 15;

    return matchesSearch && matchesLocation && matchesAging;
  });

  // Selected Bills object array
  const selectedBills = pendingBills.filter((b) => selectedBillIds.includes(b.id));

  // PDF Blob URL generation state & copy notification
  const [attachPdfBlobUrls, setAttachPdfBlobUrls] = useState(true);
  const [copiedPdfUrlBillId, setCopiedPdfUrlBillId] = useState<string | null>(null);

  // Automatically generate PDF Blob URLs for selected bills
  const pdfBlobMap = useMemo(() => {
    const map: Record<string, { blobUrl: string; blob: Blob; fileName: string }> = {};
    selectedBills.forEach((bill) => {
      try {
        const party = parties.find(
          (p) => p.id === bill.customerId || p.name.toLowerCase() === bill.customerName.toLowerCase()
        );
        const doc = createBillInvoicePdfDoc(bill, party);
        const blob = doc.output('blob');
        const blobUrl = URL.createObjectURL(blob);
        const fileName = `Invoice_${bill.billNumber}_${bill.customerName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
        map[bill.id] = { blobUrl, blob, fileName };
      } catch (err) {
        console.error('Error generating PDF Blob for bill:', bill.id, err);
      }
    });
    return map;
  }, [selectedBills, parties]);

  // Clean up Object URLs when pdfBlobMap changes or component unmounts
  useEffect(() => {
    return () => {
      (Object.values(pdfBlobMap) as { blobUrl: string; blob: Blob; fileName: string }[]).forEach((item) => {
        try {
          if (item?.blobUrl) {
            URL.revokeObjectURL(item.blobUrl);
          }
        } catch (e) {
          // ignore cleanup errors
        }
      });
    };
  }, [pdfBlobMap]);

  // Helper to find phone for party
  const getPartyPhone = (partyName: string, billPhone?: string) => {
    const p = parties.find(
      (party) => party.name.toLowerCase() === partyName.toLowerCase()
    );
    return p?.phone || billPhone || '+919825012345';
  };

  // Group selected bills by party
  const partyGroupedSummaries = useMemo<PartyGroupedSummary[]>(() => {
    const groups: Record<string, PartyGroupedSummary> = {};

    selectedBills.forEach((b) => {
      const partyKey = b.customerName.toLowerCase().trim();
      if (!groups[partyKey]) {
        const matchedParty = parties.find(
          (p) => p.name.toLowerCase() === partyKey
        );
        const partyPhone =
          customPhones[partyKey] ||
          matchedParty?.phone ||
          b.customerWhatsapp ||
          '';

        groups[partyKey] = {
          partyId: matchedParty?.id || partyKey,
          partyName: b.customerName,
          partyCity: b.customerCity || matchedParty?.city || '',
          phone: partyPhone,
          bills: [],
          totalSaleAmount: 0,
          totalPaidAmount: 0,
          totalBalanceDue: 0,
          maxDaysOverdue: 0,
        };
      }

      const group = groups[partyKey];
      group.bills.push(b);
      group.totalSaleAmount += b.totalSaleAmount || 0;
      group.totalPaidAmount += b.customerPaidAmount || 0;
      group.totalBalanceDue += b.customerBalanceDue || 0;

      const overdueDays = getDaysOverdue(b.dueDate);
      if (overdueDays > group.maxDaysOverdue) {
        group.maxDaysOverdue = overdueDays;
      }
    });

    return Object.values(groups);
  }, [selectedBills, parties, customPhones]);

  // Total summary metrics
  const totalSelectedReceivables = selectedBills.reduce(
    (acc, b) => acc + (b.customerBalanceDue || 0),
    0
  );

  // Toggle selection
  const handleToggleBill = (id: string) => {
    setSelectedBillIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredPendingBills.map((b) => b.id);
    const allFilteredSelected = filteredIds.every((id) =>
      selectedBillIds.includes(id)
    );

    if (allFilteredSelected) {
      setSelectedBillIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedBillIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  // Generate SINGLE summary reminder message for a party
  const generateSinglePartySummaryText = (group: PartyGroupedSummary) => {
    const phone = customPhones[group.partyName.toLowerCase()] || group.phone;
    const note = customNotes[group.partyName.toLowerCase()] || '';

    const companyName = localStorage.getItem('jainam_company_header_title') || 'Jainam ERP';
    let msg = `*============================*\n`;
    msg += `   *${companyName.toUpperCase()} - PAYMENT REMINDER*\n`;
    msg += `*============================*\n\n`;
    msg += `Dear *${group.partyName.toUpperCase()}*${
      group.partyCity ? ` (${group.partyCity})` : ''
    },\n\n`;
    msg += `Greetings! Below is the summary of your pending invoices with ${companyName}:\n\n`;
    msg += `📌 *PENDING INVOICES SUMMARY (${group.bills.length} Invoices):*\n`;
    msg += `-------------------------------------------------\n`;

    group.bills.forEach((b) => {
      const days = getDaysOverdue(b.dueDate);
      const daysStr = days > 0 ? ` | 🔴 ${days}d overdue` : days === 0 ? ' | 🟡 Due Today' : '';
      msg += `• Inv *#${b.billNumber}* (${formatDate(b.date)}): Total ${formatCurrency(b.totalSaleAmount)} | *Bal: ${formatCurrency(b.customerBalanceDue)}*${daysStr}\n`;
      if (attachPdfBlobUrls && pdfBlobMap[b.id]) {
        msg += `  📄 Invoice PDF Link: ${pdfBlobMap[b.id].blobUrl}\n`;
      }
    });

    msg += `-------------------------------------------------\n`;
    msg += `*NET TOTAL OUTSTANDING: ${formatCurrency(group.totalBalanceDue)}*\n`;
    msg += `-------------------------------------------------\n\n`;

    if (attachPdfBlobUrls) {
      const partyPdfs = group.bills.map((b) => pdfBlobMap[b.id]).filter(Boolean);
      if (partyPdfs.length > 0) {
        msg += `📎 *ATTACHED INVOICE PDF BLOB URLS (${partyPdfs.length}):*\n`;
        group.bills.forEach((b) => {
          if (pdfBlobMap[b.id]) {
            msg += `• Inv #${b.billNumber}: ${pdfBlobMap[b.id].blobUrl}\n`;
          }
        });
        msg += `\n`;
      }
    }

    if (note.trim()) {
      msg += `📝 *NOTE / PAYMENT INSTRUCTION:*\n${note.trim()}\n\n`;
    }

    const bank = getGlobalBankDetails();
    const bankLines = [
      bank.accountHolderName ? `• Account Name: ${bank.accountHolderName}` : '',
      bank.bankName ? `• Bank: ${bank.bankName}` : '',
      bank.accountNumber ? `• A/C No: ${bank.accountNumber}` : '',
      bank.ifscCode ? `• IFSC Code: ${bank.ifscCode}` : '',
      bank.upiId ? `• UPI ID: ${bank.upiId}` : '',
    ].filter(Boolean);
    if (bankLines.length > 0) {
      msg += `💳 *BANK & UPI PAYMENT DETAILS:*\n${bankLines.join('\n')}\n\n`;
    }
    msg += `Kindly arrange for payment at your earliest convenience.\n`;
    msg += `_Thank you for your continued business!_\n`;
    msg += `_${companyName}_`;

    return msg;
  };

  // Trigger WhatsApp for single party
  const handleSendSinglePartyWhatsApp = async (group: PartyGroupedSummary) => {
    const rawPhone = customPhones[group.partyName.toLowerCase()] || group.phone;
    const normalizedPhone = normalizePhoneNumber(rawPhone);
    const message = generateSinglePartySummaryText(group);

    // If Web Share API with files is available, attempt sharing attached PDF files directly
    if (attachPdfBlobUrls) {
      const pdfFiles: File[] = [];
      group.bills.forEach((b) => {
        const item = pdfBlobMap[b.id];
        if (item) {
          pdfFiles.push(new File([item.blob], item.fileName, { type: 'application/pdf' }));
        }
      });

      if (
        pdfFiles.length > 0 &&
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: pdfFiles })
      ) {
        try {
          await navigator.share({
            files: pdfFiles,
            title: `Invoice Payment Reminder - ${group.partyName}`,
            text: message,
          });

          if (!sentPartyIds.includes(group.partyId)) {
            setSentPartyIds((prev) => [...prev, group.partyId]);
          }
          return;
        } catch (e) {
          console.warn('Native Web Share cancelled or error, opening wa.me URL:', e);
        }
      }
    }

    const waUrl = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(
      message
    )}`;

    window.open(waUrl, '_blank');

    if (!sentPartyIds.includes(group.partyId)) {
      setSentPartyIds((prev) => [...prev, group.partyId]);
    }
  };

  // Open WhatsApp tabs for all parties sequentially
  const handleOpenAllWhatsAppTabs = () => {
    if (partyGroupedSummaries.length === 0) return;

    partyGroupedSummaries.forEach((group, index) => {
      setTimeout(() => {
        handleSendSinglePartyWhatsApp(group);
      }, index * 400);
    });
  };

  // Copy text for single party
  const handleCopyPartyText = (group: PartyGroupedSummary) => {
    const text = generateSinglePartySummaryText(group);
    navigator.clipboard.writeText(text);
    setCopiedPartyId(group.partyId);
    setTimeout(() => setCopiedPartyId(null), 2000);
  };

  // Copy all party summaries
  const handleCopyAllSummaries = () => {
    const combined = partyGroupedSummaries
      .map((g) => generateSinglePartySummaryText(g))
      .join('\n\n=========================================\n\n');
    navigator.clipboard.writeText(combined);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  // Export summary report
  const handleDownloadSummaryReport = () => {
    const rows = partyGroupedSummaries.flatMap((g) =>
      g.bills.map((b) => ({
        'Party Name': g.partyName,
        City: g.partyCity,
        Phone: g.phone,
        'Bill Number': b.billNumber,
        'Bill Date': b.date,
        'Due Date': b.dueDate,
        'Overdue Days': getDaysOverdue(b.dueDate),
        'Total Sale Amount': b.totalSaleAmount,
        'Paid Amount': b.customerPaidAmount,
        'Balance Due': b.customerBalanceDue,
      }))
    );

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [
        Object.keys(rows[0] || {}).join(','),
        ...rows.map((r) => Object.values(r).map((v) => `"${v}"`).join(',')),
      ].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Jainam_ERP_Bulk_WhatsApp_Summary_${new Date()
        .toISOString()
        .substring(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Open schedule dialog for single party
  const handleOpenScheduleForSingle = (group: PartyGroupedSummary) => {
    setSchedulingTarget(group);
    setScheduleNote(customNotes[group.partyName.toLowerCase()] || '');
    setIsScheduleModalOpen(true);
  };

  // Open schedule dialog for all selected parties
  const handleOpenScheduleForAllSelected = () => {
    if (partyGroupedSummaries.length === 0) return;
    setSchedulingTarget('all_selected');
    setScheduleNote('');
    setIsScheduleModalOpen(true);
  };

  // Confirm schedule creation & store in whatsapp_reminders_queue
  const handleConfirmSchedule = () => {
    if (!scheduleTargetDate) return;

    let targetGroups: PartyGroupedSummary[] = [];
    if (schedulingTarget === 'all_selected') {
      targetGroups = partyGroupedSummaries;
    } else if (schedulingTarget) {
      targetGroups = [schedulingTarget];
    }

    if (targetGroups.length === 0) return;

    const newTasks: QueuedWhatsAppReminder[] = targetGroups.map((group) => {
      const message = generateSinglePartySummaryText(group);
      const phone = customPhones[group.partyName.toLowerCase()] || group.phone;
      return {
        id: `wa-queue-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
        partyId: group.partyId,
        partyName: group.partyName,
        partyCity: group.partyCity,
        phone,
        scheduledDate: scheduleTargetDate,
        scheduledTime: scheduleTargetTime,
        billIds: group.bills.map((b) => b.id),
        billNumbers: group.bills.map((b) => b.billNumber),
        totalAmountDue: group.totalBalanceDue,
        message,
        createdAt: new Date().toISOString(),
        status: 'pending',
        notes: scheduleNote.trim() || undefined,
      };
    });

    if (onScheduleReminders) {
      onScheduleReminders(newTasks);
    } else if (onUpdateQueue) {
      onUpdateQueue((prev) => [...prev, ...newTasks]);
    }

    setScheduleSuccessToast(
      `✓ Successfully scheduled ${newTasks.length} WhatsApp reminder${
        newTasks.length > 1 ? 's' : ''
      } for ${formatDate(scheduleTargetDate)} at ${scheduleTargetTime} in queue!`
    );
    setTimeout(() => setScheduleSuccessToast(null), 5000);
    setIsScheduleModalOpen(false);
  };

  // Trigger individual queue item to launch WhatsApp Web
  const handleTriggerQueueItem = (item: QueuedWhatsAppReminder) => {
    const normalizedPhone = normalizePhoneNumber(item.phone);
    const waUrl = `https://web.whatsapp.com/send?phone=${normalizedPhone}&text=${encodeURIComponent(
      item.message
    )}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');

    // Update item status in queue
    if (onUpdateQueue) {
      onUpdateQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? { ...q, status: 'sent', sentAt: new Date().toISOString() }
            : q
        )
      );
    }
  };

  // Cancel queue reminder
  const handleCancelQueueItem = (itemId: string) => {
    if (onUpdateQueue) {
      onUpdateQueue((prev) =>
        prev.map((q) => (q.id === itemId ? { ...q, status: 'cancelled' } : q))
      );
    }
  };

  // Delete item from queue permanently
  const handleDeleteQueueItem = (itemId: string) => {
    if (onUpdateQueue) {
      onUpdateQueue((prev) => prev.filter((q) => q.id !== itemId));
    }
  };

  // Reschedule queue item date/time
  const handleRescheduleQueueItem = (itemId: string, newDate: string, newTime?: string) => {
    if (!newDate) return;
    if (onUpdateQueue) {
      onUpdateQueue((prev) =>
        prev.map((q) =>
          q.id === itemId
            ? {
                ...q,
                scheduledDate: newDate,
                scheduledTime: newTime || q.scheduledTime || '09:30',
                status: 'pending',
              }
            : q
        )
      );
    }
    setReschedulingItemId(null);
  };

  // Trigger all due today
  const handleTriggerAllDueToday = () => {
    const dueItems = (whatsapp_reminders_queue || []).filter(
      (q) => q.status === 'pending' && q.scheduledDate <= todayStr
    );
    if (dueItems.length === 0) return;

    dueItems.forEach((item, index) => {
      setTimeout(() => {
        handleTriggerQueueItem(item);
      }, index * 400);
    });
  };

  // Filtered queue items
  const filteredQueue = useMemo(() => {
    return (whatsapp_reminders_queue || []).filter((item) => {
      if (queueStatusFilter === 'pending' && item.status !== 'pending') return false;
      if (queueStatusFilter === 'sent' && item.status !== 'sent') return false;
      if (queueStatusFilter === 'cancelled' && item.status !== 'cancelled') return false;

      if (queueSearchQuery.trim()) {
        const q = queueSearchQuery.toLowerCase();
        const matchName = item.partyName.toLowerCase().includes(q);
        const matchPhone = item.phone.includes(q);
        const matchBills = item.billNumbers?.some((bn) => bn.toLowerCase().includes(q));
        const matchNotes = item.notes?.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchBills && !matchNotes) return false;
      }
      return true;
    });
  }, [whatsapp_reminders_queue, queueStatusFilter, queueSearchQuery]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-5xl w-full p-5 sm:p-6 text-stone-800 border border-[#DFD8CC] my-auto relative flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b border-[#DFD8CC] gap-3">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-600 text-white rounded-2xl shadow-md">
              <MessageSquare className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-slate-900">
                  Bulk WhatsApp Payment Reminders
                </h2>
                <span className="px-2.5 py-0.5 text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-full uppercase tracking-wider">
                  Single Party Summary Mode
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Consolidate multiple pending bills for each customer into one clear, professional summary WhatsApp reminder message.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {/* View Mode Toggle */}
            <div className="inline-flex p-1 bg-slate-100 rounded-xl text-xs font-bold border border-slate-200 flex-wrap gap-1">
              <button
                onClick={() => setViewMode('party_grouped')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'party_grouped'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Grouped Parties ({partyGroupedSummaries.length})</span>
              </button>

              <button
                onClick={() => setViewMode('bill_selection')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'bill_selection'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Select Bills ({selectedBillIds.length})</span>
              </button>

              <button
                onClick={() => setViewMode('scheduled_queue')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                  viewMode === 'scheduled_queue'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Scheduled Queue ({pendingQueueCount})</span>
                {dueTodayQueueCount > 0 && (
                  <span className="px-1.5 py-0.2 bg-rose-500 text-white text-[10px] font-black rounded-full animate-pulse">
                    {dueTodayQueueCount} Due
                  </span>
                )}
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Schedule Success Toast */}
        {scheduleSuccessToast && (
          <div className="mt-3 p-3 bg-emerald-600 text-white rounded-xl shadow-md text-xs font-bold flex items-center justify-between gap-2 animate-in fade-in">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-200 shrink-0" />
              <span>{scheduleSuccessToast}</span>
            </div>
            <button
              onClick={() => setScheduleSuccessToast(null)}
              className="p-1 hover:bg-emerald-700 rounded-lg text-emerald-200 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Top Summary Stats Bar */}
        <div className="py-3 px-4 bg-gradient-to-r from-emerald-900 via-slate-900 to-indigo-950 text-white rounded-xl my-4 border border-emerald-800/80 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4 flex-wrap">
            <div>
              <span className="text-emerald-300 font-bold block text-[10px] uppercase tracking-wider">
                Total Pending Parties
              </span>
              <span className="text-base font-black text-white">
                {partyGroupedSummaries.length} Parties
              </span>
            </div>

            <div className="h-8 w-px bg-slate-700/80 hidden sm:block"></div>

            <div>
              <span className="text-emerald-300 font-bold block text-[10px] uppercase tracking-wider">
                Selected Bills Count
              </span>
              <span className="text-base font-black text-white">
                {selectedBills.length} Pending Invoices
              </span>
            </div>

            <div className="h-8 w-px bg-slate-700/80 hidden sm:block"></div>

            <div>
              <span className="text-emerald-300 font-bold block text-[10px] uppercase tracking-wider">
                Total Consolidated Receivables
              </span>
              <span className="text-base font-black text-emerald-400">
                {formatCurrency(totalSelectedReceivables)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleOpenScheduleForAllSelected}
              disabled={partyGroupedSummaries.length === 0}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white border border-amber-400/80 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 text-xs shadow-2xs"
              title="Schedule WhatsApp reminders for a future date"
            >
              <CalendarPlus className="w-3.5 h-3.5 text-amber-200" />
              <span>Schedule Reminders</span>
            </button>

            <button
              onClick={handleCopyAllSummaries}
              className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-700 text-emerald-100 border border-emerald-600/80 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 text-xs shadow-2xs"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedAll ? 'All Copied!' : 'Copy All'}</span>
            </button>

            <button
              onClick={handleDownloadSummaryReport}
              className="px-3 py-1.5 bg-indigo-700 hover:bg-indigo-600 text-white border border-indigo-500/80 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 text-xs shadow-2xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Filters & Search Control Panel */}
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 mb-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Filter by party name, bill #, or city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium text-slate-900"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            {/* City Dropdown */}
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold cursor-pointer"
            >
              <option value="all">📍 All Cities</option>
              {availableLocations.map((loc) => (
                <option key={loc} value={loc}>
                  📍 {loc}
                </option>
              ))}
            </select>

            {/* Aging Filter */}
            <select
              value={agingFilter}
              onChange={(e) => setAgingFilter(e.target.value)}
              className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold cursor-pointer"
            >
              <option value="all">All Overdue Days</option>
              <option value="due_today">Due Today</option>
              <option value="overdue_15">1-15 Days Overdue</option>
              <option value="overdue_30">15+ Days Overdue</option>
            </select>

            <button
              type="button"
              onClick={() => setAttachPdfBlobUrls((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 text-xs ${
                attachPdfBlobUrls
                  ? 'bg-emerald-600 text-white shadow-xs border border-emerald-700'
                  : 'bg-slate-200 text-slate-600 border border-slate-300'
              }`}
              title="Toggle auto-attaching PDF Blob URLs to WhatsApp messages"
            >
              <Paperclip className="w-3.5 h-3.5" />
              <span>{attachPdfBlobUrls ? 'PDF Auto-Attach: ON' : 'PDF Auto-Attach: OFF'}</span>
            </button>

            <button
              onClick={handleSelectAllFiltered}
              className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <CheckSquare className="w-3.5 h-3.5 text-slate-600" />
              <span>
                {filteredPendingBills.every((b) => selectedBillIds.includes(b.id))
                  ? 'Deselect Filtered'
                  : 'Select All Filtered'}
              </span>
            </button>
          </div>
        </div>

        {/* Content Body: Grouped Party Summary View vs Bill Selection List */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {viewMode === 'party_grouped' ? (
            /* PARTY GROUPED VIEW */
            partyGroupedSummaries.length === 0 ? (
              <div className="bg-slate-50 border-2 border-dashed border-slate-200 p-8 rounded-2xl text-center space-y-3">
                <Users className="w-10 h-10 text-slate-400 mx-auto" />
                <h3 className="text-sm font-bold text-slate-800">
                  No Pending Parties Selected
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Switch to the &quot;Select Bills&quot; tab above to choose pending invoices for WhatsApp summary reminders.
                </p>
                <button
                  onClick={() => setViewMode('bill_selection')}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer inline-flex items-center gap-2"
                >
                  <Layers className="w-4 h-4" />
                  <span>Select Pending Invoices Now</span>
                </button>
              </div>
            ) : (
              partyGroupedSummaries.map((group, idx) => {
                const partyKey = group.partyName.toLowerCase();
                const isSent = sentPartyIds.includes(group.partyId);
                const isExpanded = expandedParties[partyKey] ?? true;
                const summaryText = generateSinglePartySummaryText(group);
                const currentPhone = customPhones[partyKey] || group.phone;
                const pendingReminder = (whatsapp_reminders_queue || []).find(
                  (q) => q.status === 'pending' && (q.partyName.toLowerCase() === partyKey || q.partyId === group.partyId)
                );

                return (
                  <div
                    key={group.partyId}
                    className={`border rounded-2xl p-4.5 space-y-3 transition-all ${
                      isSent
                        ? 'bg-emerald-50/40 border-emerald-300'
                        : pendingReminder
                        ? 'bg-amber-50/30 border-amber-300 shadow-xs'
                        : 'bg-white border-slate-200 shadow-xs hover:border-slate-300'
                    }`}
                  >
                    {/* Party Card Top Bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="flex items-start gap-3">
                        <span className="w-7 h-7 rounded-xl bg-emerald-600 text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                          #{idx + 1}
                        </span>

                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-extrabold text-slate-900 text-base">
                              {group.partyName}
                            </h3>
                            {group.partyCity && (
                              <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                                📍 {group.partyCity}
                              </span>
                            )}
                            <span className="text-xs font-extrabold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-100">
                              {group.bills.length} Invoice{group.bills.length > 1 ? 's' : ''} Selected
                            </span>
                            {group.maxDaysOverdue > 0 && (
                              <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full flex items-center gap-1 border border-rose-200">
                                <Clock className="w-3 h-3" /> Max {group.maxDaysOverdue}d Overdue
                              </span>
                            )}
                            {pendingReminder && (
                              <span className="text-xs font-black text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full flex items-center gap-1 border border-amber-300">
                                <Clock className="w-3 h-3 text-amber-700" />
                                <span>Scheduled: {formatDate(pendingReminder.scheduledDate)} ({pendingReminder.scheduledTime || '09:30'})</span>
                              </span>
                            )}
                          </div>

                          {/* Editable Phone Input */}
                          <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-600">
                            <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="font-semibold text-slate-500">Phone / WhatsApp:</span>
                            <input
                              type="text"
                              value={currentPhone}
                              onChange={(e) =>
                                setCustomPhones((prev) => ({
                                   ...prev,
                                   [partyKey]: e.target.value,
                                }))
                              }
                              placeholder="Enter 10-digit mobile no..."
                              className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-md font-mono text-xs text-slate-800 font-bold focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500 w-36"
                            />
                            <span className="text-[11px] text-slate-400 font-mono">
                              ({formatPhoneDisplay(currentPhone)})
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right Totals & Quick Action */}
                      <div className="flex items-center gap-2.5 self-end sm:self-center flex-wrap">
                        <div className="text-right mr-1">
                          <span className="text-[11px] text-slate-500 font-semibold block">
                            Consolidated Balance
                          </span>
                          <span className="text-lg font-black text-rose-600">
                            {formatCurrency(group.totalBalanceDue)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenScheduleForSingle(group)}
                          className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
                          title="Schedule this reminder for a future date"
                        >
                          <CalendarPlus className="w-3.5 h-3.5 text-amber-700" />
                          <span>Schedule</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSendSinglePartyWhatsApp(group)}
                          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs ${
                            isSent
                              ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{isSent ? 'Sent (Re-open)' : 'Send WhatsApp'}</span>
                          <ExternalLink className="w-3 h-3 opacity-70" />
                        </button>
                      </div>
                    </div>

                    {/* Pending Bills Breakdown Table */}
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/80 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-bold text-slate-700">
                        <span className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-slate-500">
                          <Layers className="w-3.5 h-3.5 text-indigo-600" />
                          Included Pending Invoices ({group.bills.length}):
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedParties((prev) => ({
                              ...prev,
                              [partyKey]: !isExpanded,
                            }))
                          }
                          className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
                        >
                          {isExpanded ? 'Hide List' : 'Show List'}
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="space-y-1.5 pt-1">
                          {group.bills.map((b) => {
                            const overdue = getDaysOverdue(b.dueDate);
                            const pdfItem = pdfBlobMap[b.id];
                            return (
                              <div
                                key={b.id}
                                className="bg-white p-2.5 rounded-lg border border-slate-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                              >
                                <div className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={selectedBillIds.includes(b.id)}
                                    onChange={() => handleToggleBill(b.id)}
                                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
                                  />
                                  <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="font-extrabold text-slate-900">
                                        Bill #{b.billNumber}
                                      </span>
                                      <span className="text-slate-500 text-[11px]">
                                        ({formatDate(b.date)})
                                      </span>
                                      {pdfItem && attachPdfBlobUrls && (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                          <Paperclip className="w-3 h-3 text-emerald-600" /> PDF Blob Attached
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2.5 flex-wrap justify-between sm:justify-end">
                                  <span className="text-slate-500 text-[11px]">
                                    Total: {formatCurrency(b.totalSaleAmount)}
                                  </span>
                                  <span className="font-extrabold text-rose-600">
                                    Balance: {formatCurrency(b.customerBalanceDue)}
                                  </span>
                                  {overdue > 0 && (
                                    <span className="px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded text-[10px] font-bold">
                                      🔴 {overdue}d Overdue
                                    </span>
                                  )}

                                  {/* PDF Blob Action Buttons */}
                                  {pdfItem && (
                                    <div className="flex items-center gap-1 pl-2 border-l border-slate-200">
                                      <a
                                        href={pdfItem.blobUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="p-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] flex items-center gap-1 transition-colors px-2"
                                        title="Preview Invoice PDF in new tab"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <Eye className="w-3.5 h-3.5 text-indigo-600" />
                                        <span>PDF</span>
                                      </a>

                                      <a
                                        href={pdfItem.blobUrl}
                                        download={pdfItem.fileName}
                                        className="p-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] flex items-center gap-1 transition-colors px-2"
                                        title="Download Invoice PDF Blob"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <Download className="w-3.5 h-3.5 text-emerald-600" />
                                      </a>

                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          navigator.clipboard.writeText(pdfItem.blobUrl);
                                          setCopiedPdfUrlBillId(b.id);
                                          setTimeout(() => setCopiedPdfUrlBillId(null), 2000);
                                        }}
                                        className="p-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer px-2"
                                        title="Copy PDF Blob URL"
                                      >
                                        <Copy className="w-3.5 h-3.5 text-amber-600" />
                                        <span className="text-[10px]">
                                          {copiedPdfUrlBillId === b.id ? 'Copied!' : 'URL'}
                                        </span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Custom Note Input */}
                    <div className="flex items-center gap-2">
                      <Edit3 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        placeholder="Add optional custom note for this party (e.g. Please share payment UTR receipt)..."
                        value={customNotes[partyKey] || ''}
                        onChange={(e) =>
                          setCustomNotes((prev) => ({
                            ...prev,
                            [partyKey]: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>

                    {/* Pre-written Summary Message Box */}
                    <div className="bg-emerald-50/50 border border-emerald-200 p-3 rounded-xl space-y-2 text-xs">
                      <div className="flex items-center justify-between text-emerald-900 font-bold">
                        <span className="flex items-center gap-1.5 text-xs">
                          <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                          Generated Single Summary WhatsApp Reminder Draft:
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyPartyText(group)}
                          className="px-2.5 py-1 bg-white hover:bg-slate-50 border border-emerald-200 text-emerald-800 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                        >
                          <Copy className="w-3 h-3 text-emerald-600" />
                          <span>
                            {copiedPartyId === group.partyId ? 'Copied!' : 'Copy Text'}
                          </span>
                        </button>
                      </div>

                      <pre className="text-xs font-sans text-slate-800 whitespace-pre-wrap bg-white p-3 rounded-lg border border-emerald-100 shadow-2xs leading-relaxed max-h-36 overflow-y-auto">
                        {summaryText}
                      </pre>
                    </div>
                  </div>
                );
              })
            )
          ) : viewMode === 'bill_selection' ? (
            /* BILL SELECTION VIEW */
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-600 px-1 flex items-center justify-between">
                <span>Pending Invoices Selection List ({filteredPendingBills.length}):</span>
                <span>{selectedBillIds.length} Selected</span>
              </div>

              {filteredPendingBills.map((b) => {
                const isSelected = selectedBillIds.includes(b.id);
                const overdue = getDaysOverdue(b.dueDate);
                const pdfItem = pdfBlobMap[b.id];

                return (
                  <div
                    key={b.id}
                    onClick={() => handleToggleBill(b.id)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 text-xs ${
                      isSelected
                        ? 'bg-indigo-50/60 border-indigo-300 ring-1 ring-indigo-300'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleBill(b.id)}
                        className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                      />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-slate-900">
                            {b.customerName}
                          </span>
                          <span className="font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 text-[11px]">
                            Bill #{b.billNumber}
                          </span>
                          {b.customerCity && (
                            <span className="text-slate-500 text-[11px]">
                              📍 {b.customerCity}
                            </span>
                          )}
                          {pdfItem && attachPdfBlobUrls && isSelected && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              <Paperclip className="w-3 h-3 text-emerald-600" /> PDF Blob
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500 text-[11px] mt-0.5">
                          Date: {formatDate(b.date)} • Due: {formatDate(b.dueDate)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {pdfItem && isSelected && (
                        <div className="flex items-center gap-1">
                          <a
                            href={pdfItem.blobUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg font-bold text-[11px] flex items-center gap-1 transition-colors"
                            title="Preview Invoice PDF"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Eye className="w-3.5 h-3.5 text-indigo-600" />
                          </a>
                          <a
                            href={pdfItem.blobUrl}
                            download={pdfItem.fileName}
                            className="p-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg font-bold text-[11px] flex items-center gap-1 transition-colors"
                            title="Download Invoice PDF"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Download className="w-3.5 h-3.5 text-emerald-600" />
                          </a>
                        </div>
                      )}

                      <div className="text-right">
                        <span className="font-black text-rose-600 block text-sm">
                          {formatCurrency(b.customerBalanceDue)}
                        </span>
                        {overdue > 0 && (
                          <span className="text-[10px] text-rose-700 font-bold">
                            🔴 {overdue} days overdue
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* SCHEDULED QUEUE VIEW */
            <div className="space-y-4">
              {/* Queue Control Bar */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search queued party, phone, or bill..."
                    value={queueSearchQuery}
                    onChange={(e) => setQueueSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium text-slate-900"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  {/* Status Filter */}
                  <div className="inline-flex p-0.5 bg-white border border-slate-200 rounded-xl text-xs font-bold">
                    <button
                      onClick={() => setQueueStatusFilter('pending')}
                      className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                        queueStatusFilter === 'pending'
                          ? 'bg-amber-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Pending ({pendingQueueCount})
                    </button>
                    <button
                      onClick={() => setQueueStatusFilter('sent')}
                      className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                        queueStatusFilter === 'sent'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Sent ({(whatsapp_reminders_queue || []).filter((q) => q.status === 'sent').length})
                    </button>
                    <button
                      onClick={() => setQueueStatusFilter('all')}
                      className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                        queueStatusFilter === 'all'
                          ? 'bg-slate-800 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      All ({(whatsapp_reminders_queue || []).length})
                    </button>
                  </div>

                  {dueTodayQueueCount > 0 && (
                    <button
                      type="button"
                      onClick={handleTriggerAllDueToday}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
                      title="Single-click trigger for all reminders due today"
                    >
                      <Zap className="w-3.5 h-3.5 fill-white text-white" />
                      <span>Send Due Today ({dueTodayQueueCount})</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Queue Items List */}
              {filteredQueue.length === 0 ? (
                <div className="bg-slate-50 border-2 border-dashed border-slate-200 p-8 rounded-2xl text-center space-y-3">
                  <Clock className="w-10 h-10 text-slate-400 mx-auto" />
                  <h3 className="text-sm font-bold text-slate-800">
                    No Scheduled Reminders Found
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    {queueStatusFilter === 'pending'
                      ? 'No pending reminders scheduled. Use the "Grouped Parties" tab to schedule future WhatsApp payment reminders for your customers.'
                      : 'No reminders match your filter criteria.'}
                  </p>
                  <button
                    onClick={() => setViewMode('party_grouped')}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer inline-flex items-center gap-2"
                  >
                    <Users className="w-4 h-4" />
                    <span>Go to Grouped Parties to Schedule</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredQueue.map((item) => {
                    const isDueToday = item.status === 'pending' && item.scheduledDate === todayStr;
                    const isOverdueDispatch = item.status === 'pending' && item.scheduledDate < todayStr;
                    const isFuture = item.status === 'pending' && item.scheduledDate > todayStr;
                    const isRescheduling = reschedulingItemId === item.id;

                    return (
                      <div
                        key={item.id}
                        className={`border rounded-2xl p-4 space-y-3 transition-all ${
                          item.status === 'sent'
                            ? 'bg-slate-50/70 border-slate-200 opacity-80'
                            : item.status === 'cancelled'
                            ? 'bg-slate-50/50 border-slate-200 opacity-60'
                            : isDueToday
                            ? 'bg-amber-50/50 border-amber-300 ring-1 ring-amber-300'
                            : isOverdueDispatch
                            ? 'bg-rose-50/40 border-rose-300'
                            : 'bg-white border-slate-200 shadow-2xs'
                        }`}
                      >
                        {/* Item Top Bar */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-extrabold text-slate-900 text-base">
                                {item.partyName}
                              </h4>
                              {item.partyCity && (
                                <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                                  📍 {item.partyCity}
                                </span>
                              )}

                              {/* Status Badge */}
                              {item.status === 'sent' && (
                                <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full flex items-center gap-1 border border-emerald-200">
                                  <Check className="w-3 h-3 text-emerald-600" /> Sent {item.sentAt ? `(${formatDate(item.sentAt)})` : ''}
                                </span>
                              )}
                              {item.status === 'cancelled' && (
                                <span className="text-xs font-bold text-slate-600 bg-slate-200 px-2.5 py-0.5 rounded-full border border-slate-300">
                                  Cancelled
                                </span>
                              )}
                              {isDueToday && (
                                <span className="text-xs font-black text-amber-900 bg-amber-200/90 px-2.5 py-0.5 rounded-full flex items-center gap-1 animate-pulse border border-amber-400">
                                  <Clock className="w-3 h-3 text-amber-800" /> Due Today ({item.scheduledTime || '09:30'})
                                </span>
                              )}
                              {isOverdueDispatch && (
                                <span className="text-xs font-black text-rose-800 bg-rose-100 px-2.5 py-0.5 rounded-full flex items-center gap-1 border border-rose-300">
                                  <AlertTriangle className="w-3 h-3 text-rose-600" /> Overdue Dispatch ({formatDate(item.scheduledDate)})
                                </span>
                              )}
                              {isFuture && (
                                <span className="text-xs font-bold text-indigo-800 bg-indigo-50 px-2.5 py-0.5 rounded-full flex items-center gap-1 border border-indigo-200">
                                  <Calendar className="w-3 h-3 text-indigo-600" /> Due {formatDate(item.scheduledDate)} at {item.scheduledTime || '09:30'}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 flex-wrap">
                              <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span className="font-mono font-bold text-slate-700">
                                {formatPhoneDisplay(item.phone)}
                              </span>
                              <span>•</span>
                              <span>
                                {item.billNumbers?.length || 0} Invoices ({item.billNumbers?.map((n) => `#${n}`).join(', ')})
                              </span>
                            </div>
                          </div>

                          {/* Right Balance & Action Buttons */}
                          <div className="flex items-center gap-3 self-end sm:self-center">
                            <div className="text-right">
                              <span className="text-[10px] text-slate-500 font-semibold block uppercase">
                                Scheduled Balance
                              </span>
                              <span className="text-base font-black text-rose-600">
                                {formatCurrency(item.totalAmountDue)}
                              </span>
                            </div>

                            {item.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => handleTriggerQueueItem(item)}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl text-xs transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                                title="Open WhatsApp Web immediately with this reminder"
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>Send Now</span>
                                <ExternalLink className="w-3 h-3 opacity-70" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Note if present */}
                        {item.notes && (
                          <div className="p-2 bg-slate-50 rounded-lg text-xs text-slate-700 flex items-start gap-1.5 border border-slate-100">
                            <span className="font-bold text-slate-500 shrink-0">📝 Note:</span>
                            <span className="italic">{item.notes}</span>
                          </div>
                        )}

                        {/* Reschedule inline editor */}
                        {isRescheduling && (
                          <div className="p-3 bg-amber-50/80 rounded-xl border border-amber-300 flex flex-wrap items-center gap-3 text-xs">
                            <span className="font-bold text-amber-900">Reschedule To:</span>
                            <input
                              type="date"
                              min={todayStr}
                              value={rescheduleNewDate}
                              onChange={(e) => setRescheduleNewDate(e.target.value)}
                              className="px-2 py-1 bg-white border border-amber-300 rounded-lg font-bold text-slate-800"
                            />
                            <input
                              type="time"
                              value={rescheduleNewTime}
                              onChange={(e) => setRescheduleNewTime(e.target.value)}
                              className="px-2 py-1 bg-white border border-amber-300 rounded-lg font-mono font-bold text-slate-800"
                            />
                            <button
                              type="button"
                              onClick={() => handleRescheduleQueueItem(item.id, rescheduleNewDate, rescheduleNewTime)}
                              className="px-3 py-1 bg-amber-600 text-white font-bold rounded-lg hover:bg-amber-700 cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setReschedulingItemId(null)}
                              className="px-2 py-1 bg-slate-200 text-slate-700 font-semibold rounded-lg hover:bg-slate-300 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}

                        {/* Footer controls */}
                        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                          <span className="text-[11px]">
                            Created: {formatDate(item.createdAt)}
                          </span>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(item.message);
                                setCopiedPartyId(item.id);
                                setTimeout(() => setCopiedPartyId(null), 2000);
                              }}
                              className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5 text-slate-500" />
                              <span>{copiedPartyId === item.id ? 'Copied!' : 'Copy'}</span>
                            </button>

                            {item.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReschedulingItemId(item.id);
                                    setRescheduleNewDate(item.scheduledDate);
                                    setRescheduleNewTime(item.scheduledTime || '09:30');
                                  }}
                                  className="text-xs font-semibold text-amber-700 hover:text-amber-900 flex items-center gap-1 cursor-pointer"
                                >
                                  <Calendar className="w-3.5 h-3.5" />
                                  <span>Reschedule</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleCancelQueueItem(item.id)}
                                  className="text-xs font-semibold text-slate-500 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Cancel</span>
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => handleDeleteQueueItem(item.id)}
                              className="text-xs font-semibold text-slate-400 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
                              title="Delete reminder task"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="pt-4 mt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-slate-500 font-medium text-center sm:text-left">
            <span>
              <strong>{partyGroupedSummaries.length} Parties</strong> ready for bulk WhatsApp reminders.
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
            <button
              type="button"
              onClick={handleOpenScheduleForAllSelected}
              disabled={partyGroupedSummaries.length === 0}
              className={`px-4 py-2 rounded-xl font-black transition-all cursor-pointer flex items-center justify-center gap-2 shadow-xs ${
                partyGroupedSummaries.length > 0
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
              title="Schedule WhatsApp reminders for all selected parties for a future date"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Schedule Selected ({partyGroupedSummaries.length})</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAllWhatsAppTabs}
              disabled={partyGroupedSummaries.length === 0}
              className={`px-4 py-2 rounded-xl font-black transition-all cursor-pointer flex items-center justify-center gap-2 shadow-xs ${
                partyGroupedSummaries.length > 0
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Send className="w-4 h-4" />
              <span>Open All Party WhatsApp Tabs ({partyGroupedSummaries.length})</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {/* Schedule Reminders Modal Dialog */}
        {isScheduleModalOpen && (
          <div
            className="fixed inset-0 z-60 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 animate-in fade-in"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsScheduleModalOpen(false);
            }}
          >
            <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-6 border border-[#DFD8CC] text-stone-800 space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-[#DFD8CC]">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl">
                    <CalendarPlus className="w-5 h-5 text-amber-700" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900">
                      Schedule WhatsApp Payment Reminder
                    </h3>
                    <p className="text-xs text-slate-500">
                      Queue automatic reminder task in WhatsApp Queue
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsScheduleModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Target Party / Selection Preview */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between font-bold text-slate-600">
                  <span className="uppercase tracking-wider text-[10px]">Reminder Target:</span>
                  {schedulingTarget === 'all_selected' ? (
                    <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded-full font-black">
                      {partyGroupedSummaries.length} Selected Parties
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full font-black">
                      Single Customer
                    </span>
                  )}
                </div>
                {schedulingTarget === 'all_selected' ? (
                  <div>
                    <p className="font-extrabold text-slate-900 text-sm">
                      All {partyGroupedSummaries.length} Selected Customer Accounts
                    </p>
                    <p className="text-slate-500 mt-0.5">
                      Total Invoices: {selectedBills.length} • Total Consolidated Balance:{' '}
                      <span className="font-black text-rose-600">
                        {formatCurrency(totalSelectedReceivables)}
                      </span>
                    </p>
                  </div>
                ) : (
                  schedulingTarget && (
                    <div>
                      <p className="font-extrabold text-slate-900 text-sm">
                        {schedulingTarget.partyName}{' '}
                        {schedulingTarget.partyCity ? `(${schedulingTarget.partyCity})` : ''}
                      </p>
                      <p className="text-slate-500 mt-0.5">
                        Phone:{' '}
                        <span className="font-mono font-bold text-slate-700">
                          {formatPhoneDisplay(
                            customPhones[schedulingTarget.partyName.toLowerCase()] ||
                              schedulingTarget.phone
                          )}
                        </span>{' '}
                        • Invoices: {schedulingTarget.bills.length} • Balance:{' '}
                        <span className="font-black text-rose-600">
                          {formatCurrency(schedulingTarget.totalBalanceDue)}
                        </span>
                      </p>
                    </div>
                  )
                )}
              </div>

              {/* Target Date Picker & Presets */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span>Target Dispatch Date:</span>
                  <span className="text-amber-700 text-[11px] font-semibold">
                    {scheduleTargetDate ? formatDate(scheduleTargetDate) : 'Select date'}
                  </span>
                </label>

                {/* Quick Date Chips */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setScheduleTargetDate(getFutureDateString(1))}
                    className={`py-1.5 px-2 rounded-lg font-bold border transition-all cursor-pointer ${
                      scheduleTargetDate === getFutureDateString(1)
                        ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    ⚡ Tomorrow
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleTargetDate(getFutureDateString(3))}
                    className={`py-1.5 px-2 rounded-lg font-bold border transition-all cursor-pointer ${
                      scheduleTargetDate === getFutureDateString(3)
                        ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    In 3 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleTargetDate(getFutureDateString(7))}
                    className={`py-1.5 px-2 rounded-lg font-bold border transition-all cursor-pointer ${
                      scheduleTargetDate === getFutureDateString(7)
                        ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    In 7 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleTargetDate(getNextMondayString())}
                    className={`py-1.5 px-2 rounded-lg font-bold border transition-all cursor-pointer ${
                      scheduleTargetDate === getNextMondayString()
                        ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    Next Monday
                  </button>
                </div>

                {/* Custom Date Input */}
                <input
                  type="date"
                  min={todayStr}
                  value={scheduleTargetDate}
                  onChange={(e) => setScheduleTargetDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* Target Time Picker */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span>Preferred Dispatch Time:</span>
                  <span className="text-slate-500 text-[11px] font-mono">{scheduleTargetTime}</span>
                </label>

                {/* Quick Time Chips */}
                <div className="grid grid-cols-4 gap-1.5 text-xs">
                  {[
                    { label: '09:30 AM', val: '09:30' },
                    { label: '11:30 AM', val: '11:30' },
                    { label: '02:30 PM', val: '14:30' },
                    { label: '05:00 PM', val: '17:00' },
                  ].map((t) => (
                    <button
                      key={t.val}
                      type="button"
                      onClick={() => setScheduleTargetTime(t.val)}
                      className={`py-1.5 px-1 text-center rounded-lg font-bold border text-[11px] transition-all cursor-pointer ${
                        scheduleTargetTime === t.val
                          ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <input
                  type="time"
                  value={scheduleTargetTime}
                  onChange={(e) => setScheduleTargetTime(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* Note / Follow-up Remarks */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Internal Follow-Up Note (Optional):
                </label>
                <input
                  type="text"
                  placeholder="e.g. Follow-up after second delivery / Customer promised payment by Friday..."
                  value={scheduleNote}
                  onChange={(e) => setScheduleNote(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* Confirmation Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setIsScheduleModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleConfirmSchedule}
                  disabled={!scheduleTargetDate}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl text-xs transition-all shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>Confirm & Add to Schedule Queue</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
