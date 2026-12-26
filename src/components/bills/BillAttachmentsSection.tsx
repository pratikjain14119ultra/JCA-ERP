import React from 'react';
import { Camera, Eye, FileText, Paperclip, Upload, X } from 'lucide-react';

export interface BillAttachmentsSectionProps {
  attachmentError: any;
  attachmentInputRef: any;
  attachments: any;
  formatFileSize: any;
  handleAttachmentFiles: any;
  isDraggingAttachments: any;
  isPdfAttachment: any;
  setAttachmentError: any;
  setAttachments: any;
  setIsDraggingAttachments: any;
  setIsScanModalOpen: any;
  setViewingAttachment: any;
}

export const BillAttachmentsSection: React.FC<BillAttachmentsSectionProps> = ({ attachmentError, attachmentInputRef, attachments, formatFileSize, handleAttachmentFiles, isDraggingAttachments, isPdfAttachment, setAttachmentError, setAttachments, setIsDraggingAttachments, setIsScanModalOpen, setViewingAttachment }) => {
  return (
    <>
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
    </>
  );
};
