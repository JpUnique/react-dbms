import { useEffect } from 'react';
import { useClipboard, type ClipboardItemType } from '@/context/ClipboardContext';

interface Options {
  // The page's own current multi-select — reused as the clipboard source
  // rather than introducing a second selection concept.
  selection: { type: ClipboardItemType; ids: string[] } | null;
  // Where a paste lands — the folder currently being viewed/filtered on.
  currentFolderId: string | null;
  onPasted?: (ok: boolean, error?: string) => void;
  enabled?: boolean;
}

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
}

// Ctrl/Cmd+C, +X, +V for the current page's selection — mirrors the native
// file-manager convention. Guarded so it doesn't fire while the user is
// typing in a form field elsewhere on the page.
export function useClipboardShortcuts({ selection, currentFolderId, onPasted, enabled = true }: Options) {
  const { copy, cut, paste, clipboard } = useClipboard();

  useEffect(() => {
    if (!enabled) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (isTypingTarget(e.target)) return;
      if (!(e.ctrlKey || e.metaKey)) return;

      if (e.key === 'c' && selection && selection.ids.length > 0) {
        e.preventDefault();
        copy(selection.type, selection.ids);
      } else if (e.key === 'x' && selection && selection.ids.length > 0) {
        e.preventDefault();
        cut(selection.type, selection.ids);
      } else if (e.key === 'v' && clipboard) {
        e.preventDefault();
        paste(currentFolderId).then(res => onPasted?.(res.ok, res.error));
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, selection, currentFolderId, copy, cut, paste, clipboard, onPasted]);
}
