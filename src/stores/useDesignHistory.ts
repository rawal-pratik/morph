import { create } from "zustand";
import type { DesignIntent } from "@/ai/designIntent";
import type { BlobConfig } from "./useBlobStore";

// ---------------------------------------------------------------------------
// DesignSession — the persisted unit. Captures everything needed to
// reproduce a design: the prompt, resolved intent, generated configs,
// and metadata. Extensible via the `meta` bag.
// ---------------------------------------------------------------------------

export interface DesignSession {
  /** Unique ID (timestamp-based, deterministic ordering) */
  id: string;
  /** Original user prompt */
  prompt: string;
  /** Resolved base intent */
  baseIntent: DesignIntent;
  /** Generated blob configs (all variations) */
  configs: BlobConfig[];
  /** ISO timestamp of creation */
  createdAt: string;
  /** Optional — tracks which session this was remixed from */
  remixedFrom?: string;
  /** Extensible metadata bag for future features */
  meta: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Zustand store — in-memory + localStorage sync
// ---------------------------------------------------------------------------

const STORAGE_KEY = "blobmixer-designs";
const MAX_SESSIONS = 50;

interface DesignHistoryState {
  sessions: DesignSession[];
  isOpen: boolean;
}

interface DesignHistoryStore extends DesignHistoryState {
  save: (session: Omit<DesignSession, "id" | "createdAt" | "meta"> & { remixedFrom?: string; meta?: Record<string, unknown> }) => DesignSession;
  remove: (id: string) => void;
  clear: () => void;
  setOpen: (v: boolean) => void;
  toggle: () => void;
  hydrate: () => void;
}

function persistToStorage(sessions: DesignSession[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  } catch {
    // Storage full or unavailable — silently fail
  }
}

function loadFromStorage(): DesignSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export const useDesignHistory = create<DesignHistoryStore>((set, get) => ({
  sessions: [],
  isOpen: false,

  save: (input) => {
    const session: DesignSession = {
      id: `ds-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      prompt: input.prompt,
      baseIntent: input.baseIntent,
      configs: input.configs,
      createdAt: new Date().toISOString(),
      remixedFrom: input.remixedFrom,
      meta: input.meta ?? {},
    };

    const sessions = [session, ...get().sessions].slice(0, MAX_SESSIONS);
    set({ sessions });
    persistToStorage(sessions);
    return session;
  },

  remove: (id) => {
    const sessions = get().sessions.filter((s) => s.id !== id);
    set({ sessions });
    persistToStorage(sessions);
  },

  clear: () => {
    set({ sessions: [] });
    persistToStorage([]);
  },

  setOpen: (v) => set({ isOpen: v }),
  toggle: () => set((s) => ({ isOpen: !s.isOpen })),

  hydrate: () => {
    const sessions = loadFromStorage();
    set({ sessions });
  },
}));
