import React, { createContext, useContext, useState, useCallback } from 'react';
import { bulkService, foldersService } from '@/services';

export type ClipboardItemType = 'document' | 'folder';
export type ClipboardMode = 'copy' | 'cut';

interface ClipboardState {
  type: ClipboardItemType;
  ids: string[];
  mode: ClipboardMode;
}

interface PasteResult {
  ok: boolean;
  error?: string;
}

interface ClipboardContextType {
  clipboard: ClipboardState | null;
  copy: (type: ClipboardItemType, ids: string[]) => void;
  cut: (type: ClipboardItemType, ids: string[]) => void;
  clear: () => void;
  paste: (destFolderId: string | null) => Promise<PasteResult>;
}

const ClipboardContext = createContext<ClipboardContextType | undefined>(undefined);

export const ClipboardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [clipboard, setClipboard] = useState<ClipboardState | null>(null);

  const copy = useCallback((type: ClipboardItemType, ids: string[]) => {
    if (ids.length === 0) return;
    setClipboard({ type, ids, mode: 'copy' });
  }, []);

  const cut = useCallback((type: ClipboardItemType, ids: string[]) => {
    if (ids.length === 0) return;
    setClipboard({ type, ids, mode: 'cut' });
  }, []);

  const clear = useCallback(() => setClipboard(null), []);

  const paste = useCallback(async (destFolderId: string | null): Promise<PasteResult> => {
    if (!clipboard) return { ok: false, error: 'Nothing to paste' };

    try {
      if (clipboard.type === 'document') {
        if (clipboard.mode === 'copy') {
          await bulkService.copyDocuments(clipboard.ids, destFolderId);
        } else {
          await bulkService.moveDocuments(clipboard.ids, destFolderId);
        }
      } else {
        // No bulk folder endpoint — folders are moved/copied one at a time.
        await Promise.all(clipboard.ids.map(id =>
          clipboard.mode === 'copy'
            ? foldersService.copy(id, destFolderId)
            : foldersService.update(id, { parent_id: destFolderId }),
        ));
      }

      // A cut is consumed on paste; a copy can be pasted again elsewhere.
      if (clipboard.mode === 'cut') setClipboard(null);

      window.dispatchEvent(new Event('folders-updated'));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Paste failed' };
    }
  }, [clipboard]);

  return (
    <ClipboardContext.Provider value={{ clipboard, copy, cut, clear, paste }}>
      {children}
    </ClipboardContext.Provider>
  );
};

export const useClipboard = () => {
  const ctx = useContext(ClipboardContext);
  if (!ctx) throw new Error('useClipboard must be used within ClipboardProvider');
  return ctx;
};
