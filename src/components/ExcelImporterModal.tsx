import React from 'react';
import { X, FileSpreadsheet, Sparkles } from 'lucide-react';
import { ExcelImporter } from './ExcelImporter';
import { Bill } from '../types';

interface ExcelImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingBills: Bill[];
  onImportBills: (importedBills: Bill[]) => void;
  onOpenUploadHelp: () => void;
}

export const ExcelImporterModal: React.FC<ExcelImporterModalProps> = ({
  isOpen,
  onClose,
  existingBills,
  onImportBills,
  onOpenUploadHelp,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-6xl max-h-[92vh] rounded-2xl flex flex-col overflow-hidden my-auto bg-slate-900 border border-amber-500/30 shadow-2xl text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-linear-to-r from-slate-950 via-slate-900 to-amber-950/40 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-linear-to-br from-amber-400 to-amber-600 rounded-xl text-slate-950 shadow-md">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-wide">
                  Universal Document & Spreadsheet Batch Importer
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30 flex items-center gap-1">
                  <Sparkles className="w-2.5 h-2.5" /> Full Open Access
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Jainam ERP — Import Excel, CSV spreadsheets or batch visual documents (.xlsx, .xls, .csv, .png, .jpg, .jpeg, .webp, .pdf)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-900/90 text-slate-800">
          <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-200">
            <ExcelImporter
              existingBills={existingBills}
              onImportBills={(bills) => {
                onImportBills(bills);
                onClose();
              }}
              onOpenUploadHelp={onOpenUploadHelp}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
