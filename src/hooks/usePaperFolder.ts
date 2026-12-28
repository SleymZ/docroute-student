"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

import type { FilingQuery, PaperState } from "@/lib/paper-check";
import { emptyFolder, folderKey, PAPERS_STORAGE_KEY, readFolders, type StoredFolder } from "@/lib/paper-storage";

// What this tab shows. Kept here as well, so that the page also works when
// the browser refuses storage (private windows).
let current: string | null | undefined;
const listeners = new Set<() => void>();

function getSnapshot(): string | null {
  if (current === undefined) {
    try {
      current = window.localStorage.getItem(PAPERS_STORAGE_KEY);
    } catch {
      current = null;
    }
  }
  return current;
}

function subscribe(onChange: () => void) {
  // Another tab changed it.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== PAPERS_STORAGE_KEY) return;
    current = undefined;
    onChange();
  };
  listeners.add(onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function write(folders: Record<string, StoredFolder>) {
  const used = Object.entries(folders).filter(([, folder]) => folder.lived.length || Object.keys(folder.papers).length);
  current = used.length ? JSON.stringify(Object.fromEntries(used)) : null;
  try {
    if (current === null) window.localStorage.removeItem(PAPERS_STORAGE_KEY);
    else window.localStorage.setItem(PAPERS_STORAGE_KEY, current);
  } catch {
    // The answers then last until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

/** The ticks and dates of one case, and how to change them. */
export function usePaperFolder(query: Pick<FilingQuery, "to" | "purpose" | "who">) {
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const key = folderKey(query);
  const folder = useMemo(() => readFolders(raw)[key] ?? emptyFolder, [raw, key]);

  const save = useCallback(
    (change: (folder: StoredFolder) => StoredFolder) => {
      const folders = readFolders(getSnapshot());
      write({ ...folders, [key]: change(folders[key] ?? emptyFolder) });
    },
    [key],
  );

  const setPaper = useCallback(
    (id: string, patch: Partial<PaperState>) =>
      save((now) => ({ ...now, papers: { ...now.papers, [id]: { ...now.papers[id], ...patch } } })),
    [save],
  );
  const setLived = useCallback((lived: string[]) => save((now) => ({ ...now, lived })), [save]);
  const clear = useCallback(() => save(() => emptyFolder), [save]);

  return { folder, setPaper, setLived, clear };
}
