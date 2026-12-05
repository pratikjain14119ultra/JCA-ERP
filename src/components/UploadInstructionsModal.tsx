import React from 'react';
import { motion } from 'motion/react';
import { X, Upload, FileSpreadsheet, Image as ImageIcon, CheckCircle, HelpCircle, ArrowRight } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onOpenImporter: () => void;
}

export const UploadInstructionsModal: React.FC<Props> = ({ isOpen, onClose, onOpenImporter }) => {
  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-2xl w-full p-6 text-stone-800 border border-[#DFD8CC] my-8"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#DFD8CC]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl">
              <HelpCircle className="w-6 h-6 text-amber-700" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-stone-900">How to Upload Excel Sheets & Screenshots</h3>
              <p className="text-xs text-stone-500">Easily share your existing bill sheets, ledgers, or bill photos</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-200 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="py-5 space-y-6">
          {/* Method 1: Uploading inside the Chat */}
          <div className="bg-indigo-50/70 rounded-xl p-4 border border-indigo-100">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-indigo-600 text-white rounded-lg shrink-0 mt-0.5">
                <Upload className="w-5 h-5" />
              </div>
              <div className="space-y-2">
                <h4 className="font-semibold text-indigo-950 text-base">Method 1: Attach directly in AI Studio Chat</h4>
                <p className="text-sm text-slate-600 leading-relaxed">
                  You can upload your <strong>Excel files (.xlsx, .xls, .csv)</strong> or <strong>Screenshots / Photos of bills</strong> directly in the chat panel on the side:
                </p>
                <ul className="text-xs text-slate-700 space-y-1.5 pl-2">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Click the <strong>Paperclip (+) / Attach button</strong> inside the chat input box at the bottom.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Or <strong>Drag & Drop</strong> your Excel files / bill images directly onto the chat window.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>I will analyze the structure, column headers, and sample data to refine your database!</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Method 2: In-App Excel Drag & Drop Importer */}
          <div className="bg-emerald-50/70 rounded-xl p-4 border border-emerald-100">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-emerald-600 text-white rounded-lg shrink-0 mt-0.5">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="space-y-2">
                <h4 className="font-semibold text-emerald-950 text-base">Method 2: Use the In-App Excel Importer Tab</h4>
                <p className="text-sm text-slate-600 leading-relaxed">
                  You can also drop your bill sheets straight into this web application to automatically parse bills, customer ledgers, and manufacturer costings:
                </p>
                <div className="pt-1">
                  <button
                    onClick={() => {
                      onClose();
                      onOpenImporter();
                    }}
                    className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors shadow-xs"
                  >
                    <span>Open Excel Importer Tool</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Tips for Excel Format */}
          <div className="border-t border-slate-100 pt-4">
            <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Supported Columns for Excel Parsing</h5>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
              <div className="p-2.5 bg-slate-50 rounded-lg">
                <span className="font-semibold text-slate-800">Sales Columns:</span>
                <p className="text-slate-500 mt-0.5">Customer, Bill No, Item, Sell Qty, Sell Rate, Sell Unit (pcs/kg), Tax Type</p>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg">
                <span className="font-semibold text-slate-800">Manufacturer Columns:</span>
                <p className="text-slate-500 mt-0.5">Manufacturer Name, Buy Qty, Buy Rate, Buy Unit (kg/pcs), Mfg Payment Mode (GST Bank / QR)</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-3 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-5 py-2 text-sm font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors"
          >
            Got it, thanks
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
