import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Camera,
  X,
  RotateCw,
  RotateCcw,
  Check,
  Upload,
  RefreshCw,
  Sun,
  Zap,
  Sliders,
  FileText,
  Trash2,
  Image as ImageIcon,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  HelpCircle,
  Plus,
  ArrowRight,
  Eye,
} from 'lucide-react';
import { DocumentAttachment } from '../types';
import { compressReceiptImage, getLocalStorageUsage } from '../utils/imageCompressor';

interface DocumentCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCaptureAttachments: (attachments: DocumentAttachment[]) => void;
  title?: string;
  targetName?: string;
  existingAttachments?: DocumentAttachment[];
}

type FilterMode = 'normal' | 'document_enhance' | 'grayscale';

export const DocumentCameraModal: React.FC<DocumentCameraModalProps> = ({
  isOpen,
  onClose,
  onCaptureAttachments,
  title = 'Scan Physical Receipt / Invoice Document',
  targetName = 'Document Attachment',
  existingAttachments = [],
}) => {
  // Camera & Video Elements
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // States
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasMultipleCameras, setHasMultipleCameras] = useState<boolean>(false);

  // Flash / Torch state
  const [isTorchSupported, setIsTorchSupported] = useState<boolean>(false);
  const [isTorchOn, setIsTorchOn] = useState<boolean>(false);

  // Captured Images in Current Session
  const [sessionScans, setSessionScans] = useState<DocumentAttachment[]>([]);
  
  // Active Preview / Editing Image state
  const [currentRawImage, setCurrentRawImage] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<FilterMode>('document_enhance');
  const [rotationAngle, setRotationAngle] = useState<number>(0);
  const [isShutterFlashing, setIsShutterFlashing] = useState<boolean>(false);

  // Full Screen Zoom Preview modal
  const [viewingAttachment, setViewingAttachment] = useState<DocumentAttachment | null>(null);

  // Check camera count on mount
  useEffect(() => {
    if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      navigator.mediaDevices.enumerateDevices().then((devices) => {
        const videoInputCount = devices.filter((d) => d.kind === 'videoinput').length;
        setHasMultipleCameras(videoInputCount > 1);
      }).catch(() => {});
    }
  }, []);

  // Stop camera stream utility
  const stopStream = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
    setIsCameraActive(false);
  }, [stream]);

  // Start Camera Stream
  const startCamera = useCallback(async () => {
    setCameraError(null);
    setIsCameraActive(false);

    try {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API is not supported in this browser environment. Please use file upload.');
      }

      const newStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facingMode,
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });

      setStream(newStream);
      setIsCameraActive(true);

      // Check torch capability
      const track = newStream.getVideoTracks()[0];
      if (track) {
        const capabilities = track.getCapabilities?.() as any;
        if (capabilities && 'torch' in capabilities) {
          setIsTorchSupported(true);
        } else {
          setIsTorchSupported(false);
        }
      }

      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
        videoRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      console.warn('Camera Access Failed:', err);
      let msg = 'Unable to access camera.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        msg = 'Camera permission denied. Please allow camera access in browser settings or upload a file.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        msg = 'No physical camera detected on this device. Please upload a receipt photo file instead.';
      } else if (err.message) {
        msg = err.message;
      }
      setCameraError(msg);
      setIsCameraActive(false);
    }
  }, [facingMode, stream]);

  // Start / Stop camera when modal opens/closes
  useEffect(() => {
    if (isOpen && !currentRawImage) {
      startCamera();
    } else {
      stopStream();
    }
    return () => {
      stopStream();
    };
  }, [isOpen, startCamera, stopStream, currentRawImage]);

  // Toggle Torch
  const toggleTorch = async () => {
    if (!stream || !isTorchSupported) return;
    const track = stream.getVideoTracks()[0];
    if (track) {
      try {
        const nextTorch = !isTorchOn;
        await (track as any).applyConstraints({
          advanced: [{ torch: nextTorch }],
        });
        setIsTorchOn(nextTorch);
      } catch (e) {
        console.warn('Torch constraint failed', e);
      }
    }
  };

  // Toggle Camera Facing Mode (Front / Back)
  const toggleFacingMode = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  // Process image with filter & rotation onto a canvas
  const processImageToDataUrl = (
    sourceUrl: string,
    filter: FilterMode,
    rotationDeg: number
  ): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const tempCanvas = document.createElement('canvas');
        const ctx = tempCanvas.getContext('2d');
        if (!ctx) {
          resolve(sourceUrl);
          return;
        }

        // Handle rotation dimensions
        const radians = (rotationDeg * Math.PI) / 180;
        const isLandscape = rotationDeg % 180 !== 0;
        const width = isLandscape ? img.height : img.width;
        const height = isLandscape ? img.width : img.height;

        tempCanvas.width = width;
        tempCanvas.height = height;

        ctx.translate(width / 2, height / 2);
        ctx.rotate(radians);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);

        // Apply Image Processing Filter
        if (filter !== 'normal') {
          const imageData = ctx.getImageData(0, 0, width, height);
          const data = imageData.data;

          for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];

            // Standard luminance formula
            let gray = 0.299 * r + 0.587 * g + 0.114 * b;

            if (filter === 'document_enhance') {
              // High contrast & document clarity boost for invoice text
              // S-curve contrast boost
              gray = (gray - 128) * 1.4 + 128; // Increased contrast
              gray = Math.max(0, Math.min(255, gray));

              // Threshold whitening for background & darkening for printed ink
              if (gray > 170) {
                gray = Math.min(255, gray + 30);
              } else if (gray < 90) {
                gray = Math.max(0, gray - 20);
              }

              data[i] = gray;
              data[i + 1] = gray;
              data[i + 2] = gray;
            } else if (filter === 'grayscale') {
              data[i] = gray;
              data[i + 1] = gray;
              data[i + 2] = gray;
            }
          }

          ctx.putImageData(imageData, 0, 0);
        }

        resolve(tempCanvas.toDataURL('image/jpeg', 0.88));
      };
      img.src = sourceUrl;
    });
  };

  // Capture Snapshot from Live Video
  const captureSnapshot = () => {
    if (!videoRef.current || !isCameraActive) return;

    // Trigger visual flash feedback
    setIsShutterFlashing(true);
    setTimeout(() => setIsShutterFlashing(false), 200);

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const rawDataUrl = canvas.toDataURL('image/jpeg', 0.92);
      setCurrentRawImage(rawDataUrl);
      setFilterMode('document_enhance');
      setRotationAngle(0);
      stopStream();
    }
  };

  // Handle File Upload Fallback with compression for localStorage optimization
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileList = Array.from(files);
    let processedCount = 0;
    const newAttachments: DocumentAttachment[] = [];

    fileList.forEach(async (file: File, index: number) => {
      try {
        const compressed = await compressReceiptImage(file);
        newAttachments.push({
          id: `doc-up-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 5)}`,
          name: file.name || `Scan_${new Date().toISOString().split('T')[0]}_${index + 1}.jpg`,
          url: compressed.dataUrl,
          capturedAt: new Date().toISOString(),
          sizeBytes: compressed.sizeBytes,
          fileType: file.type || 'image/jpeg',
          notes: `Auto-Compressed: ${(compressed.sizeBytes / 1024).toFixed(0)} KB`,
        });
      } catch (err) {
        console.warn('Compression failed for file upload:', err);
      } finally {
        processedCount++;
        if (processedCount === fileList.length) {
          setSessionScans((prev) => [...prev, ...newAttachments]);
        }
      }
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Save current preview scan to sessionScans list with adaptive compression
  const handleConfirmCurrentScan = async () => {
    if (!currentRawImage) return;

    const processedDataUrl = await processImageToDataUrl(
      currentRawImage,
      filterMode,
      rotationAngle
    );

    // Compress receipt image before storing in state/localStorage
    const compressed = await compressReceiptImage(processedDataUrl);

    const newAttachment: DocumentAttachment = {
      id: `doc-cam-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      name: `Scan_${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`,
      url: compressed.dataUrl,
      capturedAt: new Date().toISOString(),
      sizeBytes: compressed.sizeBytes,
      fileType: 'image/jpeg',
      notes: filterMode !== 'normal'
        ? `Filter: ${filterMode} • ${(compressed.sizeBytes / 1024).toFixed(0)} KB`
        : `Auto-Compressed: ${(compressed.sizeBytes / 1024).toFixed(0)} KB`,
    };

    setSessionScans((prev) => [...prev, newAttachment]);
    setCurrentRawImage(null);
    setFilterMode('document_enhance');
    setRotationAngle(0);

    // Re-open camera for another scan page if needed
    startCamera();
  };

  // Discard current raw preview
  const handleDiscardCurrentPreview = () => {
    setCurrentRawImage(null);
    setRotationAngle(0);
    startCamera();
  };

  // Remove a scan from session list
  const handleRemoveSessionScan = (id: string) => {
    setSessionScans((prev) => prev.filter((s) => s.id !== id));
  };

  // Complete and Submit All Scans
  const handleFinishAndSubmit = () => {
    if (sessionScans.length > 0) {
      onCaptureAttachments(sessionScans);
    }
    stopStream();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-[#FAF8F5] border border-[#DFD8CC] rounded-3xl max-w-3xl w-full text-stone-900 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
        
        {/* MODAL HEADER */}
        <div className="p-4 sm:p-5 border-b border-[#DFD8CC] flex items-center justify-between gap-3 bg-[#FAF7F2] shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-amber-600/10 text-amber-700 border border-amber-600/20 shrink-0">
              <Camera className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-stone-900 flex items-center gap-2 flex-wrap">
                <span>{title}</span>
                <span className="text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 px-2.5 py-0.5 rounded-full">
                  AI Optical Scanner
                </span>
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Target: <span className="text-stone-800 font-semibold">{targetName}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="p-2 text-stone-500 hover:text-stone-800 rounded-xl hover:bg-stone-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* MODAL BODY */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 bg-[#FAF8F5]">

          {/* SCREEN MODE 1: LIVE CAMERA VIEWPORT */}
          {!currentRawImage && (
            <div className="space-y-4">
              <div className="relative aspect-[4/3] sm:aspect-[16/10] bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-inner flex items-center justify-center group">
                
                {/* Visual Shutter Flash Overlay */}
                {isShutterFlashing && (
                  <div className="absolute inset-0 bg-white z-30 animate-out fade-out duration-200" />
                )}

                {/* Video Feed */}
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover transition-opacity duration-300 ${
                    isCameraActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />

                {/* Camera Overlay Bounding Target Box */}
                {isCameraActive && (
                  <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-6">
                    <div className="w-full h-full max-w-md max-h-[80%] border-2 border-dashed border-emerald-400/70 rounded-2xl relative shadow-[0_0_20px_rgba(16,185,129,0.15)] flex flex-col justify-between p-3">
                      {/* Corner Accents */}
                      <div className="absolute -top-1 -left-1 w-5 h-5 border-t-4 border-l-4 border-emerald-400 rounded-tl-lg" />
                      <div className="absolute -top-1 -right-1 w-5 h-5 border-t-4 border-r-4 border-emerald-400 rounded-tr-lg" />
                      <div className="absolute -bottom-1 -left-1 w-5 h-5 border-b-4 border-l-4 border-emerald-400 rounded-bl-lg" />
                      <div className="absolute -bottom-1 -right-1 w-5 h-5 border-b-4 border-r-4 border-emerald-400 rounded-br-lg" />

                      <div className="text-center bg-slate-950/70 backdrop-blur-xs py-1 px-3 rounded-full mx-auto border border-emerald-500/30">
                        <span className="text-[11px] font-extrabold text-emerald-300 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          Align Receipt or Invoice Inside Frame
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Camera Off / Permission Error Fallback Message */}
                {(!isCameraActive || cameraError) && (
                  <div className="absolute inset-0 bg-slate-950/95 p-6 flex flex-col items-center justify-center text-center space-y-3 z-10">
                    <div className="p-3.5 rounded-full bg-slate-900 border border-slate-800 text-amber-400">
                      <AlertCircle className="w-8 h-8" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-white">
                        {cameraError ? 'Camera Access Unavailable' : 'Initializing Camera...'}
                      </h4>
                      <p className="text-xs text-slate-400 max-w-md mt-1">
                        {cameraError || 'Please allow browser camera permissions when prompted.'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={startCamera}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
                      >
                        <RefreshCw className="w-4 h-4 text-emerald-400" />
                        <span>Try Reconnecting Camera</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 shadow transition-all cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Upload Receipt File Instead</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Top Video Feed Tools Bar (Torch, Switch Camera) */}
                {isCameraActive && (
                  <div className="absolute top-3 right-3 flex items-center gap-2 z-20">
                    {isTorchSupported && (
                      <button
                        type="button"
                        onClick={toggleTorch}
                        className={`p-2 rounded-xl backdrop-blur-md border transition-all cursor-pointer ${
                          isTorchOn
                            ? 'bg-amber-500 text-slate-950 border-amber-300 font-bold'
                            : 'bg-slate-900/80 text-white border-slate-700 hover:bg-slate-800'
                        }`}
                        title="Toggle Camera Flashlight"
                      >
                        <Zap className="w-4 h-4" />
                      </button>
                    )}

                    {hasMultipleCameras && (
                      <button
                        type="button"
                        onClick={toggleFacingMode}
                        className="p-2 rounded-xl bg-slate-900/80 text-white border border-slate-700 hover:bg-slate-800 backdrop-blur-md transition-all cursor-pointer"
                        title="Switch Camera (Front/Rear)"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Camera Action Bar */}
              <div className="flex items-center justify-between gap-3 bg-[#FAF7F2] p-3 rounded-2xl border border-[#DFD8CC]">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  multiple
                  onChange={handleFileUpload}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 bg-white hover:bg-stone-100 text-stone-800 font-bold rounded-xl text-xs flex items-center gap-2 border border-[#DFD8CC] transition-all cursor-pointer shadow-2xs"
                >
                  <Upload className="w-4 h-4 text-amber-700" />
                  <span className="hidden sm:inline">Upload File</span>
                </button>

                {/* Center Capture Shutter Button */}
                <button
                  type="button"
                  onClick={captureSnapshot}
                  disabled={!isCameraActive}
                  className={`px-6 py-2.5 rounded-2xl font-extrabold text-sm flex items-center gap-2 transition-all cursor-pointer shadow-lg ${
                    isCameraActive
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white ring-2 ring-emerald-500/50'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <div className="w-3 h-3 rounded-full bg-white animate-pulse" />
                  <span>Capture Photo</span>
                </button>

                <div className="text-xs text-slate-400 font-mono">
                  {sessionScans.length} Captured
                </div>
              </div>
            </div>
          )}

          {/* SCREEN MODE 2: CAPTURED IMAGE PREVIEW & ENHANCEMENT EDITING */}
          {currentRawImage && (
            <div className="space-y-4 animate-in fade-in zoom-in-95 duration-150">
              <div className="relative aspect-[4/3] sm:aspect-[16/10] bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 flex items-center justify-center p-2">
                <img
                  src={currentRawImage}
                  alt="Captured Receipt Preview"
                  style={{
                    transform: `rotate(${rotationAngle}deg)`,
                    filter:
                      filterMode === 'document_enhance'
                        ? 'contrast(130%) brightness(105%) grayscale(80%)'
                        : filterMode === 'grayscale'
                        ? 'grayscale(100%)'
                        : 'none',
                  }}
                  className="max-w-full max-h-full object-contain rounded-xl transition-all duration-200 shadow-md"
                />

                <div className="absolute top-3 left-3 bg-stone-900/80 backdrop-blur-md px-3 py-1 rounded-full border border-stone-700 text-[11px] font-extrabold text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Document Enhancement Active</span>
                </div>
              </div>

              {/* Editing Controls (Filters & Rotation) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#DFD8CC] text-xs">
                {/* Filter Mode Buttons */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-stone-500 block uppercase tracking-wider">
                    Clarity Filter Mode:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFilterMode('document_enhance')}
                      className={`px-3 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1 transition-all cursor-pointer ${
                        filterMode === 'document_enhance'
                          ? 'bg-amber-700 text-white shadow-xs'
                          : 'bg-stone-200 text-stone-700 hover:bg-stone-300 border border-stone-300'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                      <span>Document Crisp (B&W)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFilterMode('normal')}
                      className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition-all cursor-pointer ${
                        filterMode === 'normal'
                          ? 'bg-stone-800 text-white shadow-xs'
                          : 'bg-stone-200 text-stone-700 hover:bg-stone-300 border border-stone-300'
                      }`}
                    >
                      Original
                    </button>

                    <button
                      type="button"
                      onClick={() => setFilterMode('grayscale')}
                      className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition-all cursor-pointer ${
                        filterMode === 'grayscale'
                          ? 'bg-stone-800 text-white shadow-xs'
                          : 'bg-stone-200 text-stone-700 hover:bg-stone-300 border border-stone-300'
                      }`}
                    >
                      Grayscale
                    </button>
                  </div>
                </div>

                {/* Rotation & Retake Controls */}
                <div className="space-y-1.5 sm:text-right">
                  <span className="text-[11px] font-bold text-stone-500 block uppercase tracking-wider">
                    Rotate & Tools:
                  </span>
                  <div className="flex items-center sm:justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRotationAngle((prev) => (prev - 90 + 360) % 360)}
                      className="p-2 rounded-xl bg-white text-stone-800 hover:bg-stone-100 transition-all cursor-pointer border border-[#DFD8CC] shadow-2xs"
                      title="Rotate Counter-Clockwise"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setRotationAngle((prev) => (prev + 90) % 360)}
                      className="p-2 rounded-xl bg-white text-stone-800 hover:bg-stone-100 transition-all cursor-pointer border border-[#DFD8CC] shadow-2xs"
                      title="Rotate Clockwise"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={handleDiscardCurrentPreview}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-all cursor-pointer font-bold text-[11px] flex items-center gap-1 shadow-2xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Retake</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleConfirmCurrentScan}
                      className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>Save Scan Page</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CAPTURED SCANS THUMBNAILS BAR */}
          {(sessionScans.length > 0 || existingAttachments.length > 0) && (
            <div className="p-3.5 bg-[#FAF7F2] rounded-2xl border border-[#DFD8CC] space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-amber-700" />
                  Attached Scans ({sessionScans.length + existingAttachments.length})
                </span>

                <span className="text-[10px] text-stone-500">
                  Click thumbnail to preview full size
                </span>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {/* Existing Attachments */}
                {existingAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="relative group shrink-0 w-20 h-20 rounded-xl overflow-hidden border border-[#DFD8CC] bg-stone-100"
                  >
                    <img
                      src={att.url}
                      alt={att.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-stone-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => setViewingAttachment(att)}
                        className="p-1.5 rounded-lg bg-stone-800 text-white cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="absolute bottom-0 inset-x-0 bg-stone-900/80 text-[8px] text-stone-200 font-mono text-center truncate px-1">
                      Saved
                    </span>
                  </div>
                ))}

                {/* Newly Scanned Attachments */}
                {sessionScans.map((att, idx) => (
                  <div
                    key={att.id}
                    className="relative group shrink-0 w-20 h-20 rounded-xl overflow-hidden border-2 border-amber-600 bg-stone-100"
                  >
                    <img
                      src={att.url}
                      alt={att.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-stone-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => setViewingAttachment(att)}
                        className="p-1.5 rounded-lg bg-stone-800 text-white cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveSessionScan(att.id)}
                        className="p-1.5 rounded-lg bg-rose-600 text-white cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="absolute bottom-0 inset-x-0 bg-amber-800 text-[8px] text-amber-100 font-extrabold text-center truncate px-1">
                      Page {idx + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* MODAL FOOTER */}
        <div className="p-4 border-t border-[#DFD8CC] flex items-center justify-between flex-wrap gap-2 bg-[#FAF7F2] shrink-0 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-stone-600">
              {sessionScans.length === 0
                ? 'No new scans captured yet'
                : `${sessionScans.length} new scan(s) ready to attach`}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
              <Zap className="w-3 h-3 text-amber-700" />
              <span>Auto-Compressed ({getLocalStorageUsage().usedMb} MB used)</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                stopStream();
                onClose();
              }}
              className="px-4 py-2 bg-white hover:bg-stone-100 text-stone-700 border border-[#DFD8CC] font-bold rounded-xl cursor-pointer transition-all shadow-2xs"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleFinishAndSubmit}
              disabled={sessionScans.length === 0}
              className={`px-5 py-2 font-extrabold rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer ${
                sessionScans.length > 0
                  ? 'bg-amber-700 hover:bg-amber-800 text-white'
                  : 'bg-stone-200 text-stone-400 cursor-not-allowed border border-stone-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Attach {sessionScans.length} Scan(s)</span>
            </button>
          </div>
        </div>
      </div>

      {/* FULL SIZE ATTACHMENT VIEWING MODAL */}
      {viewingAttachment && (
        <div className="fixed inset-0 z-60 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF8F5] border border-[#DFD8CC] rounded-2xl max-w-2xl w-full p-4 space-y-3 text-stone-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#DFD8CC] pb-2">
              <span className="font-extrabold text-sm">{viewingAttachment.name}</span>
              <button
                type="button"
                onClick={() => setViewingAttachment(null)}
                className="p-1 rounded-lg text-stone-500 hover:text-stone-800 hover:bg-stone-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-auto flex items-center justify-center bg-stone-100 rounded-xl p-2 border border-[#DFD8CC]">
              <img
                src={viewingAttachment.url}
                alt={viewingAttachment.name}
                className="max-w-full max-h-[65vh] object-contain rounded-lg shadow-sm"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-stone-500">
              <span>Captured: {new Date(viewingAttachment.capturedAt).toLocaleString()}</span>
              <button
                type="button"
                onClick={() => setViewingAttachment(null)}
                className="px-4 py-1.5 bg-stone-800 text-white font-bold rounded-xl cursor-pointer hover:bg-stone-700"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
