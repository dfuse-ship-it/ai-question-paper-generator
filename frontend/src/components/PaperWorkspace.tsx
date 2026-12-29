"use client";

import { useState } from "react";
import { getStoredToken } from "@/lib/api";

export type Paper = {
  id: number;
  title: string;
  content: {
    total_marks: number;
    duration_minutes: number;
    instructions?: string;
    official: boolean;
    sections: { code: string; title: string; answer_count: number; questions: {
      text: string; marks: number; chapter?: string; answer?: string; explanation: string;
      options?: string[];
    }[] }[];
  };
};

const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

export async function paperRequest(path: string, body?: unknown) {
  const response = await fetch(base + "/api/papers" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + getStoredToken(), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(typeof data.detail === "string" ? data.detail : "Request failed.");
  }
  return response.json();
}

export function PaperView({ paper }: { paper: Paper }) {
  const [error, setError] = useState("");
  async function download() {
    const response = await fetch(base + "/api/papers/" + paper.id + "/pdf", {
      headers: { Authorization: "Bearer " + getStoredToken() },
    });
    if (!response.ok) { setError("PDF download failed."); return; }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = "paper-" + paper.id + ".pdf";
    link.click();
    URL.revokeObjectURL(url);
  }
  return <section className="rounded-2xl border bg-white p-6 text-slate-900 space-y-4">
    <h2 className="text-xl font-semibold">{paper.title}</h2>
    <p>{paper.content.total_marks} marks · {paper.content.duration_minutes} minutes</p>
    <p>{paper.content.instructions}</p>
    <button className="rounded-lg bg-indigo-600 px-4 py-2 text-white" onClick={download}>Download PDF</button>
    {error && <p role="alert">{error}</p>}
    {paper.content.sections.map(s => <div key={s.code} className="space-y-3">
      <h3 className="font-semibold">{s.code} · {s.title} — answer {s.answer_count}</h3>
      {s.questions.map((q, i) => <div key={i} className="border-t pt-3">
        <p>{i + 1}. {q.text} [{q.marks}]</p>
        {q.options?.map((o, j) => <p key={j}>{o}</p>)}
        <details><summary className="cursor-pointer text-indigo-700">Answer and selection reason</summary>
          <p>{q.answer || "Answer unavailable in source."}</p><p>{q.chapter} · {q.explanation}</p>
        </details>
      </div>)}
    </div>)}
  </section>;
}

export function GeneratePaper({ syllabusId, blueprintId, chapters }: {
  syllabusId: number; blueprintId: number; chapters: { id: number; name: string }[];
}) {
  const [selected, setSelected] = useState<number[] | null>(null);
  const [trends, setTrends] = useState(true);
  const [paper, setPaper] = useState<Paper | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function generate() {
    setBusy(true); setError(""); setPaper(null);
    try {
      setPaper(await paperRequest("", { syllabus_id: syllabusId, blueprint_id: blueprintId,
        chapter_ids: selected, use_trends: trends }));
    } catch (e) { setError(e instanceof Error ? e.message : "Generation failed."); }
    finally { setBusy(false); }
  }
  return <div className="space-y-4">
    <section className="rounded-2xl border bg-white p-6 space-y-3">
      <h2 className="font-semibold">Generate from reviewed questions</h2>
      <p className="text-sm text-slate-600">All active chapters are included by default.</p>
      {chapters.map(c => <label key={c.id} className="flex gap-2">
        <input type="checkbox" checked={(selected ?? chapters.map(x => x.id)).includes(c.id)}
          onChange={e => {
            const current = selected ?? chapters.map(x => x.id);
            setSelected(e.target.checked ? [...current, c.id] : current.filter(id => id !== c.id));
          }} />{c.name}
      </label>)}
      <label className="flex gap-2"><input type="checkbox" checked={trends}
        onChange={e => setTrends(e.target.checked)} /> Use historical frequency</label>
      <button disabled={busy} onClick={generate} className="rounded-lg bg-indigo-600 px-4 py-2 text-white disabled:opacity-50">
        {busy ? "Selecting and validating…" : "Generate question paper"}
      </button>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </section>
    {paper && <PaperView paper={paper} />}
  </div>;
}
