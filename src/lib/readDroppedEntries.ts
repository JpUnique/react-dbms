// Walks a DataTransferItemList looking for dropped folders and rebuilds
// their contents as {file, relativePath} pairs, mirroring what
// File.webkitRelativePath gives you from a <input webkitdirectory> picker.

export interface DroppedFile {
  file: File;
  relativePath: string;
}

function readEntryAsFile(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => entry.file(resolve, reject));
}

function readDirectoryEntries(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  return new Promise((resolve, reject) => reader.readEntries(resolve, reject));
}

async function walkEntry(entry: FileSystemEntry, pathPrefix: string, out: DroppedFile[]): Promise<void> {
  if (entry.isFile) {
    const file = await readEntryAsFile(entry as FileSystemFileEntry);
    out.push({ file, relativePath: `${pathPrefix}${entry.name}` });
    return;
  }

  if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    // readEntries() isn't guaranteed to return every child in one call
    // (a long-standing Chrome quirk) — keep calling until it comes back empty.
    let batch: FileSystemEntry[];
    do {
      batch = await readDirectoryEntries(reader);
      for (const child of batch) {
        await walkEntry(child, `${pathPrefix}${entry.name}/`, out);
      }
    } while (batch.length > 0);
  }
}

export function hasDirectoryEntry(items: DataTransferItemList): boolean {
  for (let i = 0; i < items.length; i++) {
    const entry = items[i].webkitGetAsEntry?.();
    if (entry?.isDirectory) return true;
  }
  return false;
}

export async function readDroppedEntries(items: DataTransferItemList): Promise<DroppedFile[]> {
  const topLevel: FileSystemEntry[] = [];

  for (let i = 0; i < items.length; i++) {
    const entry = items[i].webkitGetAsEntry?.();
    if (entry) topLevel.push(entry);
  }

  const out: DroppedFile[] = [];
  for (const entry of topLevel) {
    await walkEntry(entry, '', out);
  }
  return out;
}
