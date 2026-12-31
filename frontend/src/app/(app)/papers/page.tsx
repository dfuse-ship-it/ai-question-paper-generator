"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PaperView, paperRequest, type Paper } from "@/components/PaperWorkspace";
import { EmptyState } from "@/components/ui";
import { DocumentIcon } from "@/components/Icons";

export default function PapersPage() {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    paperRequest("")
      .then(setPapers)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <main className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-[22px] font-semibold text-text-primary">
          My question papers
        </h1>
        <p className="mt-1 text-[13px] text-text-secondary">
          Review saved papers, download PDFs, or record self-assessment scores.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger"
        >
          {error}
        </p>
      )}

      {!papers.length ? (
        <EmptyState
          icon={<DocumentIcon className="h-4 w-4" />}
          title="No saved papers yet"
          description="Generate your first question paper to view, export, and practice it here."
          action={
            <Link
              href="/generate"
              className="inline-flex h-8 items-center rounded-md bg-accent px-3.5 text-[13px] font-medium text-white hover:bg-accent-hover"
            >
              Generate paper
            </Link>
          }
        />
      ) : (
        <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface">
          {papers.map((p) => (
            <div key={p.id} className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <button
                  onClick={() => setSelected(selected === p.id ? null : p.id)}
                  className="text-left text-[14px] font-medium text-text-primary hover:text-accent"
                >
                  {p.title}{" "}
                  <span className="text-[12px] text-text-muted">#{p.id}</span>
                </button>
                <span className="text-[12px] text-text-muted">
                  {p.content.total_marks} marks
                </span>
              </div>
              {selected === p.id && (
                <PaperView
                  paper={p}
                  onDeleted={(paperId) =>
                    setPapers((current) =>
                      current.filter((item) => item.id !== paperId)
                    )
                  }
                />
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
