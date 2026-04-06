"use client";

import { useEffect } from "react";
import { useDesignHistory, type DesignSession } from "@/stores/useDesignHistory";
import { useGalleryStore } from "@/stores/useBlobStore";

// ---------------------------------------------------------------------------
// DesignHistory — slide-out panel showing saved designs.
// Each card shows prompt + timestamp with Load / Remix / Delete actions.
// ---------------------------------------------------------------------------

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function SessionCard({
  session,
  onLoad,
  onRemix,
  onDelete,
}: {
  session: DesignSession;
  onLoad: () => void;
  onRemix: () => void;
  onDelete: () => void;
}) {
  const bi = session.baseIntent;
  return (
    <div
      className="group rounded-lg p-3 transition-colors"
      style={{
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.06)",
      }}
    >
      {/* Prompt */}
      <p className="text-white/70 text-xs leading-relaxed line-clamp-2 mb-1.5">
        &ldquo;{session.prompt}&rdquo;
      </p>

      {/* Intent tags */}
      <div className="flex flex-wrap gap-1 mb-2">
        {[bi.mood, bi.material, bi.surface, bi.colorScheme].map((tag) => (
          <span
            key={tag}
            className="text-[9px] uppercase tracking-wider text-white/25 bg-white/5 rounded px-1.5 py-0.5"
          >
            {tag}
          </span>
        ))}
      </div>

      {/* Timestamp + remixed badge */}
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[9px] text-white/20">{timeAgo(session.createdAt)}</span>
        {session.remixedFrom && (
          <span className="text-[9px] text-white/15 italic">remixed</span>
        )}
      </div>

      {/* Color preview dots */}
      <div className="flex gap-1 mb-3">
        {session.configs.slice(0, 6).map((cfg, i) => (
          <div
            key={i}
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: cfg.color, opacity: 0.7 }}
          />
        ))}
      </div>

      {/* Actions */}
      <div className="flex gap-2 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
        <button
          onClick={onLoad}
          className="text-[10px] uppercase tracking-wider text-white/40 hover:text-white/80 transition-colors px-2 py-1 rounded bg-white/5 hover:bg-white/10"
        >
          Load
        </button>
        <button
          onClick={onRemix}
          className="text-[10px] uppercase tracking-wider text-white/40 hover:text-white/80 transition-colors px-2 py-1 rounded bg-white/5 hover:bg-white/10"
        >
          Remix
        </button>
        <button
          onClick={onDelete}
          className="text-[10px] uppercase tracking-wider text-white/25 hover:text-red-400/60 transition-colors px-2 py-1 rounded"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

export default function DesignHistory({
  onRemix,
}: {
  onRemix: (session: DesignSession) => void;
}) {
  const { sessions, isOpen, toggle, hydrate, remove } = useDesignHistory();

  // Hydrate from localStorage on mount
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const handleLoad = (session: DesignSession) => {
    useGalleryStore.getState().setConfigs(session.configs);
  };

  const handleDelete = (id: string) => {
    remove(id);
  };

  return (
    <>
      {/* Toggle button — top right */}
      <button
        onClick={toggle}
        className="absolute top-7 right-8 md:right-14 z-40 flex items-center gap-1.5
                   text-[10px] tracking-[0.15em] uppercase text-white/25 hover:text-white/50
                   transition-colors select-none"
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M12 8v4l3 3" />
          <circle cx="12" cy="12" r="10" />
        </svg>
        History
        {sessions.length > 0 && (
          <span className="ml-1 text-white/15">{sessions.length}</span>
        )}
      </button>

      {/* Panel */}
      <div
        className="fixed top-0 right-0 z-50 h-full w-[85vw] sm:w-72 max-w-80 flex flex-col transition-transform duration-300 ease-out"
        style={{
          transform: isOpen ? "translateX(0)" : "translateX(100%)",
          background: "rgba(8,8,24,0.92)",
          borderLeft: "1px solid rgba(255,255,255,0.06)",
          backdropFilter: "blur(24px)",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-white/5">
          <span className="text-[11px] uppercase tracking-[0.2em] text-white/40 font-medium">
            Saved Designs
          </span>
          <button
            onClick={toggle}
            className="text-white/25 hover:text-white/50 transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2 scrollbar-thin">
          {sessions.length === 0 ? (
            <p className="text-white/15 text-xs text-center mt-8">
              No saved designs yet.<br />
              Enter a prompt to create one.
            </p>
          ) : (
            sessions.map((s) => (
              <SessionCard
                key={s.id}
                session={s}
                onLoad={() => handleLoad(s)}
                onRemix={() => onRemix(s)}
                onDelete={() => handleDelete(s.id)}
              />
            ))
          )}
        </div>

        {/* Footer */}
        {sessions.length > 0 && (
          <div className="px-4 py-3 border-t border-white/5">
            <button
              onClick={() => {
                if (confirm("Clear all saved designs?")) {
                  useDesignHistory.getState().clear();
                }
              }}
              className="text-[9px] uppercase tracking-wider text-white/15 hover:text-red-400/40 transition-colors"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30"
          onClick={toggle}
        />
      )}
    </>
  );
}
