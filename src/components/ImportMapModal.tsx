import { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  FileText,
  FileUp,
  Globe,
  Link2,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { AppTheme } from '../hooks/useAppTheme';
import { createMindMapFromNodes } from '../lib/firestoreSync';
import { buildNodesFromImportedTree } from '../lib/mindmapLayout';
import type { ImportedMindMapPayload } from '../types/mindmap';

interface ImportMapModalProps {
  open: boolean;
  user: User;
  appTheme: AppTheme;
  workspaceId?: string | null;
  workspaceName?: string | null;
  onClose: () => void;
  onImported: (mapId: string) => void;
}

type ImportTab = 'link' | 'pdf';

const MAX_PDF_BYTES = 10 * 1024 * 1024;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected PDF file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected PDF file.'));
    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ImportMapModal({
  open,
  user,
  appTheme,
  workspaceId = null,
  workspaceName = null,
  onClose,
  onImported,
}: ImportMapModalProps) {
  const [tab, setTab] = useState<ImportTab>('link');
  const [url, setUrl] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [draggingOver, setDraggingOver] = useState(false);
  const [importing, setImporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetAndClose = () => {
    if (importing) return;
    setErrorMessage(null);
    setErrorCode(null);
    onClose();
  };

  const handleSelectPdfFile = (file: File | null) => {
    setErrorMessage(null);
    setErrorCode(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setErrorMessage('Please select a valid .pdf document.');
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setErrorMessage('PDF file exceeds the 10 MB limit.');
      return;
    }
    setSelectedFile(file);
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (importing) return;

    setErrorMessage(null);
    setErrorCode(null);

    if (tab === 'link' && !url.trim()) {
      setErrorMessage('Please paste a mind map or webpage URL.');
      return;
    }
    if (tab === 'pdf' && !selectedFile) {
      setErrorMessage('Please choose a PDF file to import.');
      return;
    }

    setImporting(true);
    try {
      const idToken = await user.getIdToken();
      let response: Response;

      if (tab === 'link') {
        response = await fetch('/api/import/link', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ url: url.trim() }),
        });
      } else {
        const dataUrl = await readFileAsBase64(selectedFile!);
        response = await fetch('/api/import/pdf', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            filename: selectedFile!.name,
            dataBase64: dataUrl,
            customTitle: customTitle.trim() || undefined,
          }),
        });
      }

      const data = (await response.json().catch(() => ({}))) as
        | ImportedMindMapPayload
        | { error?: string; code?: string };

      if (!response.ok) {
        const errPayload = data as { error?: string; code?: string };
        setErrorCode(errPayload.code || null);
        setErrorMessage(errPayload.error || 'Could not import this source.');
        return;
      }

      const importedPayload = data as ImportedMindMapPayload;
      if (customTitle.trim()) {
        importedPayload.title = customTitle.trim().slice(0, 120);
      }

      const nodes = buildNodesFromImportedTree(importedPayload, user.uid);
      const mapId = await createMindMapFromNodes(
        user,
        importedPayload.title,
        nodes,
        appTheme === 'light' ? 'paper' : 'slate',
        workspaceId
      );

      setUrl('');
      setCustomTitle('');
      setSelectedFile(null);
      setErrorMessage(null);
      setErrorCode(null);
      onImported(mapId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected import error.';
      setErrorMessage(msg);
    } finally {
      setImporting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={resetAndClose}
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200 dark:border-white/15 rounded-2xl max-w-lg w-full p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Import Mind Map
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {workspaceName
                    ? `Import into workspace “${workspaceName}” from a link or PDF document.`
                    : 'Duplicate a structure from a MindMeister link, webpage, or PDF document.'}
                </p>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                disabled={importing}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-md cursor-pointer disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/70 dark:border-white/10 mb-5">
              <button
                type="button"
                disabled={importing}
                onClick={() => {
                  setTab('link');
                  setErrorMessage(null);
                  setErrorCode(null);
                }}
                className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  tab === 'link'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>From Link</span>
              </button>

              <button
                type="button"
                disabled={importing}
                onClick={() => {
                  setTab('pdf');
                  setErrorMessage(null);
                  setErrorCode(null);
                }}
                className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  tab === 'pdf'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <FileUp className="w-3.5 h-3.5" />
                <span>From PDF</span>
              </button>
            </div>

            <form onSubmit={handleImport} className="space-y-4">
              {tab === 'link' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Source URL
                    </label>
                    <div className="relative">
                      <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="url"
                        autoFocus
                        disabled={importing}
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://www.mindmeister.com/..."
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-white/15 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/70 dark:border-white/10 p-3 text-xs text-slate-600 dark:text-slate-400 space-y-1">
                    <p className="font-medium text-slate-700 dark:text-slate-300">
                      Supported links:
                    </p>
                    <p>
                      Public MindMeister maps, articles/webpages, Markdown or OPML outlines, and direct PDF URLs.
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-500">
                      Private MindMeister links that require login must be published publicly in MindMeister or exported as PDF first.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => handleSelectPdfFile(e.target.files?.[0] || null)}
                  />

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!importing) setDraggingOver(true);
                    }}
                    onDragLeave={() => setDraggingOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDraggingOver(false);
                      if (!importing) {
                        handleSelectPdfFile(e.dataTransfer.files?.[0] || null);
                      }
                    }}
                    onClick={() => !importing && fileInputRef.current?.click()}
                    className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
                      draggingOver
                        ? 'border-blue-500 bg-blue-500/10'
                        : selectedFile
                        ? 'border-blue-500/50 bg-blue-500/5'
                        : 'border-slate-300 dark:border-white/15 hover:border-blue-400 dark:hover:border-blue-500/50 bg-slate-50/70 dark:bg-slate-950/40'
                    }`}
                  >
                    {selectedFile ? (
                      <div className="flex items-center justify-between gap-3 text-left">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {selectedFile.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {formatBytes(selectedFile.size)} · Ready to convert
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={importing}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedFile(null);
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div>
                        <div className="w-10 h-10 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center mx-auto mb-3">
                          <Upload className="w-5 h-5" />
                        </div>
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                          Drop a PDF here, or click to browse
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          Exported MindMeister PDFs, slides, reports, or documents up to 10 MB
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Custom Title (optional)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  disabled={importing}
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Auto-detected from source if left blank"
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-white/15 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500"
                />
              </div>

              {errorMessage && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-2">
                    <p>{errorMessage}</p>
                    {errorCode === 'MINDMEISTER_AUTH_REQUIRED' && tab === 'link' && (
                      <button
                        type="button"
                        onClick={() => {
                          setTab('pdf');
                          setErrorMessage(null);
                          setErrorCode(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-500 transition-colors cursor-pointer"
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        <span>Switch to PDF Upload</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={importing}
                  onClick={resetAndClose}
                  className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer disabled:opacity-40"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-500 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {importing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>
                        {tab === 'pdf' ? 'Extracting PDF...' : 'Importing Link...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Import Map</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
