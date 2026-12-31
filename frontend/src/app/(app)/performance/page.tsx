"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { paperRequest } from "@/components/PaperWorkspace";
import { EmptyState } from "@/components/ui";
import { TrendingUpIcon } from "@/components/Icons";

type Attempt = {
  paper_id: number;
  score: number;
  total: number;
  created_at: string;
  chapters: Record<string, { name: string; score: number; total: number }>;
};

export default function PerformancePage() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    paperRequest("/progress/summary")
      .then(setAttempts)
      .catch((e) => setError(e.message));
  }, []);

  const total = attempts.reduce((n, a) => n + a.total, 0);
  const score = attempts.reduce((n, a) => n + a.score, 0);
  const chapters: Record<string, { name: string; score: number; total: number }> = {};
  for (const a of attempts) {
    for (const [id, c] of Object.entries(a.chapters)) {
      chapters[id] ??= { name: c.name, score: 0, total: 0 };
      chapters[id].score += c.score;
      chapters[id].total += c.total;
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-[22px] font-semibold text-text-primary">
          Performance overview
        </h1>
        <p className="mt-1 text-[13px] text-text-secondary">
          Track self-assessed scores across chapters and practice attempts.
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

      {!attempts.length ? (
        <EmptyState
          icon={<TrendingUpIcon className="h-4 w-4" />}
          title="No practice attempts yet"
          description="Complete a saved paper and record its self-assessment to track progress."
          action={
            <Link
              href="/papers"
              className="inline-flex h-8 items-center rounded-md bg-accent px-3.5 text-[13px] font-medium text-white hover:bg-accent-hover"
            >
              Open my papers
            </Link>
          }
        />
      ) : (
        <section className="space-y-5 rounded-xl border border-border-subtle bg-surface p-5">
          <div className="flex flex-wrap items-center gap-4 border-b border-border-subtle pb-4">
            <div>
              <p className="text-[12px] text-text-muted">Overall score</p>
              <p className="text-[20px] font-semibold text-text-primary">
                {score}/{total} marks · {Math.round((score / Math.max(total, 1)) * 100)}%
              </p>
            </div>
            <div>
              <p className="text-[12px] text-text-muted">Attempts</p>
              <p className="text-[20px] font-semibold text-text-primary">
                {attempts.length}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-[13px] font-semibold text-text-primary">
              Chapter results
            </h2>
            <div className="divide-y divide-border-subtle rounded-lg border border-border-subtle bg-bg-secondary">
              {Object.entries(chapters).map(([id, c]) => (
                <div key={id} className="flex items-center justify-between px-3.5 py-2 text-[13px]">
                  <span className="text-text-primary">{c.name}</span>
                  <span className="text-text-secondary">
                    {c.score}/{c.total}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-[13px] font-semibold text-text-primary">
              Attempt history
            </h2>
            <div className="divide-y divide-border-subtle rounded-lg border border-border-subtle bg-bg-secondary">
              {attempts.map((a, i) => (
                <div key={i} className="flex items-center justify-between px-3.5 py-2 text-[13px]">
                  <span className="text-text-secondary">
                    {new Date(a.created_at).toLocaleDateString()} · Paper #{a.paper_id}
                  </span>
                  <span className="font-medium text-text-primary">
                    {a.score}/{a.total}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
