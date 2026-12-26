import React, { useState } from 'react';
import { Party, Bill } from '../types';
import {
  Folder,
  FolderOpen,
  FileCode,
  Copy,
  Check,
  Search,
  Plus,
  Tag,
  ExternalLink,
  Layers,
  Sparkles,
  Printer,
  ShoppingBag,
  ArrowRight,
  Info
} from 'lucide-react';

interface Props {
  parties: Party[];
  bills: Bill[];
  onNewBillWithArtwork?: (customerName: string, itemDesc: string, bagSize: string, gauge: string, dyeCode: string) => void;
}

export interface ArtworkRecord {
  id: string;
  customerId: string;
  customerName: string;
  designName: string; // e.g. "Kohinoor Farsan Mix Namkeen Pouch"
  cdrFileName: string; // e.g. "Kohinoor_7x9_HM_Printing.cdr"
  localFolderPath: string; // e.g. "E:\J Pack\Artworks\Kohinoor Farsan\"
  bagSize: string; // e.g. "7x9", "16x24x300"
  micronGauge: string; // e.g. "235", "300"
  materialType: string; // e.g. "HM", "LD", "2L - Pouch"
  dyeCode: string; // e.g. "P-1", "P-9", "P-21", "Master"
  inkColors: string; // e.g. "2 Color (Red & Gold)"
  lastUpdatedDate: string;
  thumbnailUrl?: string;
  notes?: string;
}

const INITIAL_ARTWORKS: ArtworkRecord[] = [];

export const ArtworkManager: React.FC<Props> = ({
  parties,
  bills,
  onNewBillWithArtwork,
}) => {
  const [artworks, setArtworks] = useState<ArtworkRecord[]>(() => {
    const saved = localStorage.getItem('jainam_artworks_data');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form State
  const [newCustId, setNewCustId] = useState(parties[0]?.id || '');
  const [newDesignName, setNewDesignName] = useState('');
  const [newCdrFile, setNewCdrFile] = useState('');
  const [newFolderPath, setNewFolderPath] = useState('E:\\J Pack\\Artworks\\');
  const [newBagSize, setNewBagSize] = useState('16x24x300');
  const [newGauge, setNewGauge] = useState('235');
  const [newMatType, setNewMatType] = useState('HM');
  const [newDyeCode, setNewDyeCode] = useState('P-1');
  const [newColors, setNewColors] = useState('2 Colors');
  const [newNotes, setNewNotes] = useState('');

  const handleCopyPath = (path: string, id: string) => {
    navigator.clipboard.writeText(path);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleAddArtwork = (e: React.FormEvent) => {
    e.preventDefault();
    const cust = parties.find((p) => p.id === newCustId);
    const newRecord: ArtworkRecord = {
      id: `art-${Date.now()}`,
      customerId: newCustId || parties[0]?.id || 'cust-general',
      customerName: cust?.name || 'General Customer',
      designName: newDesignName.trim() || 'Custom Bag Design',
      cdrFileName: newCdrFile.trim() || 'Design.cdr',
      localFolderPath: newFolderPath.trim() || 'C:\\Artworks\\',
      bagSize: newBagSize || '7 x 9',
      micronGauge: newGauge || '235',
      materialType: newMatType || 'HM',
      dyeCode: newDyeCode.trim() || 'P-1',
      inkColors: newColors || '2 Colors',
      lastUpdatedDate: new Date().toISOString().split('T')[0],
      notes: newNotes,
    };

    const updated = [newRecord, ...artworks];
    setArtworks(updated);
    localStorage.setItem('jainam_artworks_data', JSON.stringify(updated));
    setIsAddModalOpen(false);
    
    // Reset form
    setNewDesignName('');
    setNewCdrFile('');
    setNewNotes('');
  };

  const customers = parties.filter((p) => p.type === 'customer');

  // Filtered artworks
  const filteredArtworks = artworks.filter((art) => {
    const matchesCust = selectedCustomerId === 'all' || art.customerId === selectedCustomerId;
    const matchesSearch =
      art.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      art.designName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      art.cdrFileName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      art.dyeCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      art.bagSize.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCust && matchesSearch;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner & Computer File Folder Note */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white p-6 rounded-2xl shadow-lg border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 bg-indigo-500/20 text-indigo-300 rounded-xl border border-indigo-500/30">
                <FolderOpen className="w-6 h-6" />
              </span>
              <div>
                <h2 className="text-xl font-bold tracking-tight">Design Files &amp; Assets</h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Organize client design files, CAD/CDR folders, spec codes, brand assets &amp; local directory links
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs shadow-md transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Register New Artwork / CDR</span>
            </button>
          </div>
        </div>

        {/* Browser Limitation & Folder Solution Note */}
        <div className="mt-4 pt-4 border-t border-slate-700/80 flex items-start gap-3 bg-indigo-950/40 p-3.5 rounded-xl text-xs text-indigo-200 border border-indigo-800/50">
          <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-white">How local computer folders work in this web app:</span> Web browsers cannot silently delete or move folders directly on your Windows hard drive (`C:`/`E:`). Instead, save your local folder directory paths here (e.g. <code className="bg-slate-900 px-1.5 py-0.5 rounded text-indigo-300">E:\J Pack\Artworks\Kohinoor\</code>). Use the <strong className="text-white">1-Click Copy</strong> button to instantly paste into CorelDRAW or Windows File Explorer (<kbd className="bg-slate-800 px-1 rounded text-[10px]">Win + R</kbd>).
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by customer, CDR name, Die Code (P-1, P-21), Size..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <label className="text-xs font-bold text-slate-600 whitespace-nowrap">Filter Customer:</label>
          <select
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
            className="w-full sm:w-64 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold cursor-pointer"
          >
            <option value="all">All Customers ({artworks.length} Artworks)</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Artworks Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredArtworks.map((art) => (
          <div
            key={art.id}
            className="bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col justify-between"
          >
            <div className="p-5 space-y-4">
              {/* Header Badge & Die Code */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                    {art.customerName}
                  </span>
                  <h3 className="font-bold text-slate-900 text-sm mt-1.5 leading-snug">
                    {art.designName}
                  </h3>
                </div>

                <div className="text-right shrink-0">
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-800 bg-amber-50 border border-amber-300/80 px-2.5 py-1 rounded-lg">
                    <Tag className="w-3 h-3 text-amber-600" />
                    Dye {art.dyeCode}
                  </span>
                </div>
              </div>

              {/* CDR File Name & Path Card */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-2">
                <div className="flex items-center gap-2 text-slate-800 font-bold">
                  <FileCode className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="truncate">{art.cdrFileName}</span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 text-[11px]">
                  <span className="text-slate-500 truncate font-mono text-[10px]">
                    {art.localFolderPath}
                  </span>
                  <button
                    onClick={() => handleCopyPath(art.localFolderPath + art.cdrFileName, art.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2 py-1 rounded-md transition-colors shrink-0 cursor-pointer"
                    title="Copy local folder path to clipboard"
                  >
                    {copiedId === art.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span className="text-emerald-700">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Path</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Specs Grid */}
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Bag Size</span>
                  <span className="font-extrabold text-slate-800">{art.bagSize}</span>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Micron Gauge</span>
                  <span className="font-extrabold text-slate-800">{art.micronGauge} Gauge</span>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Material</span>
                  <span className="font-extrabold text-slate-800">{art.materialType}</span>
                </div>
              </div>

              {/* Printing Color & Notes */}
              <div className="text-xs space-y-1">
                <div className="flex items-center gap-1.5 text-slate-700">
                  <Printer className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-semibold">Printing:</span> {art.inkColors}
                </div>
                {art.notes && (
                  <p className="text-[11px] text-slate-500 italic bg-amber-50/50 border border-amber-200/50 p-2 rounded-lg mt-1">
                    "{art.notes}"
                  </p>
                )}
              </div>
            </div>

            {/* Footer Action */}
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[10px] text-slate-400 font-medium">
                Updated: {art.lastUpdatedDate}
              </span>

              {onNewBillWithArtwork && (
                <button
                  onClick={() =>
                    onNewBillWithArtwork(
                      art.customerName,
                      `${art.designName} (${art.materialType})`,
                      art.bagSize,
                      art.micronGauge,
                      art.dyeCode
                    )
                  }
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  <span>Create Bill with Spec</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}

        {filteredArtworks.length === 0 && (
          <div className="col-span-full bg-white p-12 text-center rounded-2xl border border-slate-200 space-y-3">
            <Folder className="w-12 h-12 text-slate-300 mx-auto" />
            <h4 className="font-bold text-slate-800 text-sm">No artwork records found</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Try adjusting your search query or click below to register a new artwork CDR file design.
            </p>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Register Artwork
            </button>
          </div>
        )}
      </div>

      {/* Add Artwork Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 text-slate-800 border border-slate-100 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-indigo-600" />
                Register Artwork & CDR Specs
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddArtwork} className="py-4 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Customer / Party</label>
                <select
                  value={newCustId}
                  onChange={(e) => setNewCustId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold cursor-pointer"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Design Title / Product Name</label>
                <input
                  type="text"
                  placeholder="e.g. Special Namkeen 500g Bag"
                  value={newDesignName}
                  onChange={(e) => setNewDesignName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">CDR File Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Kohinoor_7x9_HM.cdr"
                    value={newCdrFile}
                    onChange={(e) => setNewCdrFile(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-[11px]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Stereo Die Code</label>
                  <input
                    type="text"
                    placeholder="e.g. P-1, P-21"
                    value={newDyeCode}
                    onChange={(e) => setNewDyeCode(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-amber-700"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Local Computer Folder Path</label>
                <input
                  type="text"
                  placeholder="e.g. E:\J Pack\Artworks\Kohinoor Farsan\"
                  value={newFolderPath}
                  onChange={(e) => setNewFolderPath(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-[11px]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bag Size</label>
                  <input
                    type="text"
                    value={newBagSize}
                    onChange={(e) => setNewBagSize(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                    placeholder="16x24x300"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Micron Gauge</label>
                  <input
                    type="text"
                    value={newGauge}
                    onChange={(e) => setNewGauge(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                    placeholder="235"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Material</label>
                  <select
                    value={newMatType}
                    onChange={(e) => setNewMatType(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                  >
                    <option value="HM">HM</option>
                    <option value="LD">LD</option>
                    <option value="2L - Pouch">2L - Pouch</option>
                    <option value="Lamination">Lamination</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Ink / Printing Color Details</label>
                <input
                  type="text"
                  placeholder="e.g. 2 Colors (Red & Gold)"
                  value={newColors}
                  onChange={(e) => setNewColors(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Notes / Stereo Storage Location</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Dye kept with Balaji Extrusions factory."
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 text-white rounded-xl font-bold cursor-pointer"
                >
                  Save Artwork Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
