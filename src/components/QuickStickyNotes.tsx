import React, { useState, useEffect } from 'react';
import {
  StickyNote,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Copy,
  Check,
  Edit2,
  Pin,
  Sparkles,
  Tag,
  Clock,
  X,
  Search,
  Mic,
  MicOff,
  Volume2,
} from 'lucide-react';
import { VoiceMicButton } from './VoiceMicButton';

export interface StickyNoteItem {
  id: string;
  title: string;
  content: string;
  color: 'yellow' | 'emerald' | 'sky' | 'purple' | 'amber' | 'rose';
  isPinned?: boolean;
  isCompleted?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export const STICKY_NOTES_STORAGE_KEY = 'jainam_erp_quick_sticky_notes_v1';
const STORAGE_KEY = STICKY_NOTES_STORAGE_KEY;

export function getExpiredStickyNotesCount(daysOld: number = 30): { expiredCount: number; totalCount: number } {
  try {
    const saved = localStorage.getItem(STICKY_NOTES_STORAGE_KEY);
    if (!saved) return { expiredCount: 0, totalCount: 0 };
    const notes: StickyNoteItem[] = JSON.parse(saved);
    if (!Array.isArray(notes)) return { expiredCount: 0, totalCount: 0 };

    const cutoff = Date.now() - daysOld * 24 * 60 * 60 * 1000;
    const expired = notes.filter((n) => {
      if (n.isPinned) return false;
      const dateVal = n.updatedAt ? new Date(n.updatedAt).getTime() : new Date(n.createdAt).getTime();
      return !isNaN(dateVal) && dateVal < cutoff;
    });

    return { expiredCount: expired.length, totalCount: notes.length };
  } catch (err) {
    return { expiredCount: 0, totalCount: 0 };
  }
}

export function clearExpiredStickyNotes(daysOld: number = 30): { removedCount: number; remainingCount: number } {
  try {
    const saved = localStorage.getItem(STICKY_NOTES_STORAGE_KEY);
    if (!saved) return { removedCount: 0, remainingCount: 0 };
    const notes: StickyNoteItem[] = JSON.parse(saved);
    if (!Array.isArray(notes)) return { removedCount: 0, remainingCount: 0 };

    const cutoff = Date.now() - daysOld * 24 * 60 * 60 * 1000;
    const filtered = notes.filter((n) => {
      if (n.isPinned) return true; // Keep pinned notes
      const dateVal = n.updatedAt ? new Date(n.updatedAt).getTime() : new Date(n.createdAt).getTime();
      if (isNaN(dateVal)) return true;
      return dateVal >= cutoff;
    });

    const removedCount = notes.length - filtered.length;
    localStorage.setItem(STICKY_NOTES_STORAGE_KEY, JSON.stringify(filtered));
    window.dispatchEvent(new CustomEvent('jainam_sticky_notes_updated'));
    return { removedCount, remainingCount: filtered.length };
  } catch (err) {
    console.error('Error clearing expired sticky notes:', err);
    return { removedCount: 0, remainingCount: 0 };
  }
}

const DEFAULT_COLOR_THEMES: Record<
  StickyNoteItem['color'],
  { bg: string; border: string; text: string; badge: string; pinBg: string }
> = {
  yellow: {
    bg: 'bg-amber-50/90',
    border: 'border-amber-200/90',
    text: 'text-amber-950',
    badge: 'bg-amber-100 text-amber-800',
    pinBg: 'bg-amber-500',
  },
  emerald: {
    bg: 'bg-emerald-50/90',
    border: 'border-emerald-200/90',
    text: 'text-emerald-950',
    badge: 'bg-emerald-100 text-emerald-800',
    pinBg: 'bg-emerald-500',
  },
  sky: {
    bg: 'bg-sky-50/90',
    border: 'border-sky-200/90',
    text: 'text-sky-950',
    badge: 'bg-sky-100 text-sky-800',
    pinBg: 'bg-sky-500',
  },
  purple: {
    bg: 'bg-purple-50/90',
    border: 'border-purple-200/90',
    text: 'text-purple-950',
    badge: 'bg-purple-100 text-purple-800',
    pinBg: 'bg-purple-500',
  },
  amber: {
    bg: 'bg-orange-50/90',
    border: 'border-orange-200/90',
    text: 'text-orange-950',
    badge: 'bg-orange-100 text-orange-800',
    pinBg: 'bg-orange-500',
  },
  rose: {
    bg: 'bg-rose-50/90',
    border: 'border-rose-200/90',
    text: 'text-rose-950',
    badge: 'bg-rose-100 text-rose-800',
    pinBg: 'bg-rose-500',
  },
};

const INITIAL_DEMO_NOTES: StickyNoteItem[] = [
  {
    id: 'note-1',
    title: 'Call Vyara Factory',
    content: 'Follow up on 5,000 Pcs LDPE Bag dispatch before 4:00 PM today.',
    color: 'yellow',
    isPinned: true,
    isCompleted: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'note-2',
    title: 'GST Tax Voucher Sync',
    content: 'Verify monthly GSTR-1 ledger entries with CA before 10th of this month.',
    color: 'emerald',
    isPinned: false,
    isCompleted: false,
    createdAt: new Date().toISOString(),
  },
];

export const QuickStickyNotes: React.FC = () => {
  const [notes, setNotes] = useState<StickyNoteItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to parse sticky notes from localStorage:', e);
    }
    return INITIAL_DEMO_NOTES;
  });

  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [selectedColor, setSelectedColor] = useState<StickyNoteItem['color']>('yellow');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'all' | 'active' | 'pinned' | 'completed'>('all');

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (e) {
      console.error('Failed to save sticky notes to localStorage:', e);
    }
  }, [notes]);

  // Listen for external updates (e.g. from Settings modal when clearing expired notes)
  useEffect(() => {
    const handleExternalUpdate = () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setNotes(parsed);
          }
        }
      } catch (e) {}
    };

    window.addEventListener('jainam_sticky_notes_updated', handleExternalUpdate);
    return () => {
      window.removeEventListener('jainam_sticky_notes_updated', handleExternalUpdate);
    };
  }, []);

  const handleCreateNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim() && !newTitle.trim()) return;

    const newNote: StickyNoteItem = {
      id: `note-${Date.now()}`,
      title: newTitle.trim() || 'Untitled Reminder',
      content: newContent.trim(),
      color: selectedColor,
      isPinned: false,
      isCompleted: false,
      createdAt: new Date().toISOString(),
    };

    setNotes((prev) => [newNote, ...prev]);
    setNewTitle('');
    setNewContent('');
    setIsCreating(false);
  };

  const handleUpdateNote = (id: string, updatedTitle: string, updatedContent: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id
          ? {
              ...n,
              title: updatedTitle,
              content: updatedContent,
              updatedAt: new Date().toISOString(),
            }
          : n
      )
    );
    setEditingNoteId(null);
  };

  const handleTogglePin = (id: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isPinned: !n.isPinned } : n))
    );
  };

  const handleToggleCompleted = (id: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isCompleted: !n.isCompleted } : n))
    );
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const handleCopyNote = (n: StickyNoteItem) => {
    const text = `${n.title ? n.title + '\n' : ''}${n.content}`;
    navigator.clipboard.writeText(text);
    setCopiedNoteId(n.id);
    setTimeout(() => setCopiedNoteId(null), 2000);
  };

  const handleQuickAddPreset = (title: string, content: string, color: StickyNoteItem['color']) => {
    const newNote: StickyNoteItem = {
      id: `note-${Date.now()}`,
      title,
      content,
      color,
      isPinned: false,
      isCompleted: false,
      createdAt: new Date().toISOString(),
    };
    setNotes((prev) => [newNote, ...prev]);
  };

  // Filter notes
  const filteredNotes = notes.filter((n) => {
    const matchesSearch =
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.content.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (filterTab === 'pinned') return n.isPinned;
    if (filterTab === 'active') return !n.isCompleted;
    if (filterTab === 'completed') return n.isCompleted;
    return true;
  });

  // Sort: Pinned first, then newest
  const sortedNotes = [...filteredNotes].sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-amber-500/15 text-amber-600 rounded-xl">
            <StickyNote className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
              <span>Quick Sticky Notes & Reminders</span>
              <span className="text-[10px] font-extrabold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full border border-amber-200">
                {notes.length} saved
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              Short-term tasks and reminders saved locally in your browser
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={() => {
              setIsCreating(true);
            }}
            className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold rounded-xl transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Sticky Note</span>
          </button>
        </div>
      </div>

      {/* Quick Add Form Modal / Inline Box */}
      {isCreating && (
        <form
          onSubmit={handleCreateNote}
          className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-3 animate-fade-in shadow-2xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-amber-900 tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              Add Short-Term Note
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-extrabold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full border border-amber-200">
                🎙️ Mic Enabled
              </span>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Title Input with Voice Mic Dictation */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Note Title (e.g. Call Factory, Check Payment)"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full text-xs font-bold px-3 py-2 bg-white rounded-xl border border-amber-200 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-400"
              autoFocus
            />
            <VoiceMicButton
              onTranscript={(text) => {
                setNewTitle((prev) => (prev ? `${prev} ${text}` : text));
              }}
              title="Dictate Title using Microphone"
              size="sm"
            />
          </div>

          {/* Textarea Content with Voice Mic Dictation */}
          <div className="space-y-1.5">
            <div className="relative">
              <textarea
                rows={2}
                placeholder="Type or dictate reminder detail..."
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                className="w-full text-xs px-3 py-2 pr-20 bg-white rounded-xl border border-amber-200 text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-400"
              />
              <div className="absolute right-2 top-2">
                <VoiceMicButton
                  onTranscript={(text) => {
                    setNewContent((prev) => (prev ? `${prev} ${text}` : text));
                    if (!newTitle.trim()) {
                      const words = text.split(' ').slice(0, 4).join(' ');
                      setNewTitle(words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Voice Reminder');
                    }
                  }}
                  title="Dictate Note Content via Speech-to-Text"
                  size="sm"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-500 mr-1">Color:</span>
              {(['yellow', 'emerald', 'sky', 'purple', 'rose'] as StickyNoteItem['color'][]).map(
                (color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={`w-5 h-5 rounded-full border-2 transition-all cursor-pointer ${
                      color === 'yellow'
                        ? 'bg-amber-300 border-amber-500'
                        : color === 'emerald'
                        ? 'bg-emerald-300 border-emerald-500'
                        : color === 'sky'
                        ? 'bg-sky-300 border-sky-500'
                        : color === 'purple'
                        ? 'bg-purple-300 border-purple-500'
                        : 'bg-rose-300 border-rose-500'
                    } ${selectedColor === color ? 'scale-125 ring-2 ring-offset-1 ring-amber-400' : 'opacity-70'}`}
                  />
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-amber-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold rounded-xl shadow-2xs cursor-pointer"
              >
                Save Note
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter Tabs and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-full sm:w-auto">
          {(
            [
              { id: 'all', label: 'All Notes' },
              { id: 'active', label: 'Active' },
              { id: 'pinned', label: 'Pinned' },
              { id: 'completed', label: 'Completed' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer text-xs ${
                filterTab === tab.id
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:bg-white focus:border-amber-400"
          />
        </div>
      </div>

      {/* Sticky Notes Grid */}
      {sortedNotes.length === 0 ? (
        <div className="py-8 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-2xl space-y-2">
          <StickyNote className="w-8 h-8 mx-auto text-slate-300" />
          <p className="font-semibold text-slate-600">No notes found in this view</p>
          <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
            <span className="text-[11px] text-slate-400">Quick Presets:</span>
            <button
              type="button"
              onClick={() =>
                handleQuickAddPreset(
                  'Call Supplier',
                  'Confirm raw material delivery schedule for upcoming batch',
                  'yellow'
                )
              }
              className="px-2.5 py-1 bg-amber-50 text-amber-800 rounded-lg text-[10px] font-bold border border-amber-200 hover:bg-amber-100 cursor-pointer"
            >
              + Call Supplier
            </button>
            <button
              type="button"
              onClick={() =>
                handleQuickAddPreset(
                  'Collect Pending Payment',
                  'Follow up on outstanding customer bills',
                  'emerald'
                )
              }
              className="px-2.5 py-1 bg-emerald-50 text-emerald-800 rounded-lg text-[10px] font-bold border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
            >
              + Collect Payment
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sortedNotes.map((note) => {
            const theme = DEFAULT_COLOR_THEMES[note.color] || DEFAULT_COLOR_THEMES.yellow;
            const isEditing = editingNoteId === note.id;

            return (
              <div
                key={note.id}
                className={`p-3.5 rounded-2xl border transition-all relative flex flex-col justify-between gap-3 ${
                  theme.bg
                } ${theme.border} ${note.isCompleted ? 'opacity-60 grayscale-[0.2]' : 'shadow-2xs'}`}
              >
                {/* Note Header */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleCompleted(note.id)}
                      className="flex items-center gap-1.5 text-left cursor-pointer group"
                    >
                      {note.isCompleted ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-400 group-hover:text-amber-600 shrink-0" />
                      )}
                      <span
                        className={`font-extrabold text-xs ${theme.text} ${
                          note.isCompleted ? 'line-through text-slate-500' : ''
                        }`}
                      >
                        {note.title}
                      </span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(note.id)}
                        className={`p-1 rounded-lg transition-colors cursor-pointer ${
                          note.isPinned
                            ? 'text-amber-700 bg-amber-200/80 font-bold'
                            : 'text-slate-400 hover:text-slate-700'
                        }`}
                        title={note.isPinned ? 'Unpin note' : 'Pin note to top'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyNote(note)}
                        className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                        title="Copy text"
                      >
                        {copiedNoteId === note.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                        title="Delete note"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Body Content */}
                  {isEditing ? (
                    <div className="space-y-2 pt-1">
                      <div className="relative">
                        <textarea
                          defaultValue={note.content}
                          id={`edit-content-${note.id}`}
                          rows={2}
                          className="w-full text-xs p-2 pr-16 bg-white rounded-lg border border-slate-300 focus:outline-hidden"
                        />
                        <div className="absolute right-1 top-1">
                          <VoiceMicButton
                            onTranscript={(text) => {
                              const el = document.getElementById(
                                `edit-content-${note.id}`
                              ) as HTMLTextAreaElement;
                              if (el) {
                                el.value = el.value ? `${el.value} ${text}` : text;
                              }
                            }}
                            title="Dictate into note"
                            size="sm"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingNoteId(null)}
                          className="text-[10px] font-bold px-2 py-1 text-slate-600 hover:bg-slate-200 rounded cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const val = (
                              document.getElementById(
                                `edit-content-${note.id}`
                              ) as HTMLTextAreaElement
                            )?.value;
                            handleUpdateNote(note.id, note.title, val || '');
                          }}
                          className="text-[10px] font-extrabold px-2 py-1 bg-stone-800 hover:bg-stone-700 text-stone-50 rounded cursor-pointer border border-stone-700"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p
                      onClick={() => setEditingNoteId(note.id)}
                      className={`text-xs whitespace-pre-wrap leading-relaxed cursor-pointer hover:bg-stone-900/5 p-1 rounded transition-colors ${
                        theme.text
                      } ${note.isCompleted ? 'text-stone-400 line-through' : ''}`}
                    >
                      {note.content || <span className="italic text-slate-400">Click to edit note...</span>}
                    </p>
                  )}
                </div>

                {/* Footer timestamp & status */}
                <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-black/5">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(note.createdAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  {note.isPinned && (
                    <span className="font-extrabold text-amber-800 bg-amber-200/60 px-1.5 py-0.5 rounded text-[9px]">
                      PINNED
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
