"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

/* ---------------- Toast System ---------------- */
type ToastKind = "info" | "success" | "error";
type ToastItem = { id: number; message: string; kind: ToastKind };

const ToastContext = createContext<{
  toast: (message: string, kind?: ToastKind) => void;
} | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const toast = useCallback((message: string, kind: ToastKind = "info") => {
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev, { id, message, kind }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={`pf-modal-in pf-glass pointer-events-auto flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-medium shadow-sm ${
              item.kind === "error"
                ? "border-danger/30 bg-surface-elevated text-danger"
                : item.kind === "success"
                  ? "border-success/30 bg-surface-elevated text-success"
                  : "border-border-subtle bg-surface-elevated text-text-primary"
            }`}
          >
            <span>{item.message}</span>
            <button
              type="button"
              onClick={() =>
                setItems((prev) => prev.filter((x) => x.id !== item.id))
              }
              className="text-text-muted hover:text-text-primary"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return { toast: () => {} };
  }
  return ctx;
}

/* ---------------- Skeleton Loader ---------------- */
export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-surface-elevated ${className}`}
      aria-hidden="true"
    />
  );
}

/* ---------------- Empty State ---------------- */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border-subtle bg-surface p-10 text-center">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface-elevated text-text-muted">
        {icon}
      </div>
      <p className="mt-3 text-[14px] font-medium text-text-primary">{title}</p>
      {description && (
        <p className="mt-1 max-w-md text-[13px] text-text-secondary">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ---------------- Command Menu (Cmd/Ctrl + K) ---------------- */
export type CommandItem = {
  label: string;
  href: string;
  section: string;
  shortcut?: string;
};

export function CommandMenu({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: CommandItem[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const filtered = items.filter((item) =>
    item.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-24 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="pf-modal-in pf-glass w-full max-w-lg overflow-hidden rounded-xl border border-border-strong bg-surface shadow-lg"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Quick command menu"
      >
        <div className="flex items-center gap-2.5 border-b border-border-subtle px-3.5 py-2.5">
          <Search className="h-4 w-4 text-text-muted" strokeWidth={1.75} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page or action..."
            className="w-full bg-transparent text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <kbd className="rounded border border-border-subtle bg-surface-elevated px-1.5 py-0.5 text-[11px] text-text-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-72 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-[13px] text-text-muted">
              No matching commands.
            </p>
          ) : (
            filtered.map((item) => (
              <button
                key={item.href}
                type="button"
                onClick={() => {
                  onClose();
                  setQuery("");
                  router.push(item.href);
                }}
                className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-[13px] text-text-secondary hover:bg-surface-hover hover:text-text-primary"
              >
                <span>{item.label}</span>
                <span className="text-[11px] text-text-muted">
                  {item.shortcut || item.section}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Mouse-Tracking Spotlight Card ---------------- */
export function SpotlightCard({
  children,
  className = "",
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "section" | "article";
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
  }, []);

  const handlePointerLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--mouse-x", "-999px");
    el.style.setProperty("--mouse-y", "-999px");
  }, []);

  return (
    <Tag
      ref={ref as React.RefObject<HTMLDivElement>}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`pf-spotlight rounded-xl border border-border-subtle bg-surface ${className}`}
    >
      {children}
    </Tag>
  );
}

/* ---------------- Staggered Fade-Up Reveal ---------------- */
export function Reveal({
  children,
  delay = 0,
  immediate = false,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  immediate?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(immediate);

  useEffect(() => {
    if (immediate) return;
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -24px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [immediate]);

  return (
    <div
      ref={ref}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
      className={`${visible ? "pf-reveal-in" : "pf-reveal"} ${className}`}
    >
      {children}
    </div>
  );
}
