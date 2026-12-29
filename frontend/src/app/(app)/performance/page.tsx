"use client";
import { useEffect, useState } from "react";
import { paperRequest } from "@/components/PaperWorkspace";

type Attempt = { paper_id: number; score: number; total: number; created_at: string;
  chapters: Record<string, { name: string; score: number; total: number }> };

export default function PerformancePage() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [error, setError] = useState("");
  useEffect(() => { paperRequest("/progress/summary").then(setAttempts).catch(e => setError(e.message)); }, []);
  const total = attempts.reduce((n, a) => n + a.total, 0);
  const score = attempts.reduce((n, a) => n + a.score, 0);
  const chapters: Record<string, { name: string; score: number; total: number }> = {};
  for (const a of attempts) for (const [id, c] of Object.entries(a.chapters)) {
    chapters[id] ??= { name: c.name, score: 0, total: 0 };
    chapters[id].score += c.score; chapters[id].total += c.total;
  }
  return <main className="space-y-4"><h1 className="text-2xl font-semibold">Performance overview</h1>
    {error && <p role="alert">{error}</p>}
    {!attempts.length ? <p>Complete a saved paper and record its self-assessment to track progress.</p> :
      <section className="rounded-xl bg-white p-5 space-y-3">
        <p>{attempts.length} attempts · {score}/{total} marks · {Math.round(score / total * 100)}%</p>
        <h2 className="font-semibold">Chapter results</h2>
        {Object.entries(chapters).map(([id,c]) => <p key={id}>{c.name} · {c.score}/{c.total}</p>)}
        <h2 className="font-semibold">Attempt history</h2>
        {attempts.map((a,i) => <p key={i}>{new Date(a.created_at).toLocaleDateString()} · Paper #{a.paper_id} · {a.score}/{a.total}</p>)}
      </section>}
  </main>;
}
