"use client";

import { useState } from "react";
import { getStoredToken } from "@/lib/api";

type PaperQuestion = {
  text: string; marks: number; chapter?: string; answer?: string; explanation: string;
  options?: string[]; origin?: string; alternative?: PaperQuestion;
};

export type Paper = {
  id: number;
  title: string;
  content: {
    total_marks: number;
    duration_minutes: number;
    instructions?: string;
    official: boolean;
    validation?: { valid: boolean; warnings: string[] };
    sections: { code: string; title: string; answer_count: number; questions: PaperQuestion[] }[];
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

async function generateStream(body: unknown, onStage: (stage: string) => void): Promise<Paper> {
  const response = await fetch(base + "/api/papers/generate-stream", {
    method: "POST", headers: { Authorization: "Bearer " + getStoredToken(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok || !response.body) throw new Error("Could not start generation.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let paper: Paper | null = null;
  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (event.stage) onStage(event.stage);
      if (event.error) throw new Error(event.error);
      if (event.paper) paper = event.paper as Paper;
    }
    if (done) break;
  }
  if (!paper) throw new Error("Generation ended without a paper.");
  return paper;
}

export function PaperView({ paper, onDeleted }: { paper: Paper; onDeleted?: (paperId: number) => void }) {
  const [error, setError] = useState("");
  const [marks, setMarks] = useState<Record<number, string>>({});
  const [message, setMessage] = useState("");
  const all = paper.content.sections.flatMap(s => s.questions);
  const compulsory = paper.content.sections.every(s => s.answer_count === s.questions.length);
  async function saveAttempt() {
    try {
      const awarded = all.map((_, i) => marks[i] === undefined || marks[i] === "" ? -1 : Number(marks[i]));
      const result = await paperRequest("/" + paper.id + "/attempts", { awarded_marks: awarded });
      setMessage("Practice score saved: " + result.score + "/" + result.total);
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not save score."); }
  }
  async function deletePaper() {
    try {
      const response = await fetch(base + "/api/papers/" + paper.id, {
        method: "DELETE",
        headers: { Authorization: "Bearer " + getStoredToken() },
      });
      if (!response.ok) throw new Error("Could not delete the saved paper.");
      setMessage("Saved paper deleted.");
      onDeleted?.(paper.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete the saved paper.");
    }
  }

  async function download(mode: "paper" | "answers" | "solutions" | "analysis" | "breakdown") {
    const response = await fetch(base + "/api/papers/" + paper.id + "/pdf?mode=" + mode, {
      headers: { Authorization: "Bearer " + getStoredToken() },
    });
    if (!response.ok) { setError("PDF download failed."); return; }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = "paper-" + paper.id + "-" + mode + ".pdf";
    link.click();
    URL.revokeObjectURL(url);
  }
  return <section className="rounded-2xl border bg-white p-6 text-slate-900 space-y-4">
    <h2 className="text-xl font-semibold">{paper.title}</h2>
    <p>{paper.content.total_marks} marks · {paper.content.duration_minutes} minutes</p>
    <p>{paper.content.instructions}</p>
    {paper.content.validation?.warnings.map(w => <p key={w} className="text-amber-700">{w}</p>)}
    <div className="flex flex-wrap gap-2">{(["paper", "answers", "solutions", "analysis", "breakdown"] as const).map(mode =>
      <button key={mode} className="rounded-lg bg-indigo-600 px-4 py-2 text-white"
        onClick={() => download(mode)}>Download {mode} PDF</button>)}</div>
    <button className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700"
      onClick={deletePaper}>Delete saved paper</button>
    {error && <p role="alert">{error}</p>}
    {paper.content.sections.map(s => <div key={s.code} className="space-y-3">
      <h3 className="font-semibold">{s.code} · {s.title} — answer {s.answer_count}</h3>
      {s.questions.map((q, i) => <div key={i} className="border-t pt-3">
        <p>{i + 1}. {q.text} [{q.marks}]</p>
        {q.origin === "ai_generated" && <p className="text-xs text-amber-700">AI practice draft · review required</p>}
        {q.options?.map((o, j) => <p key={j}>{o}</p>)}
        <details><summary className="cursor-pointer text-indigo-700">Answer and selection reason</summary>
          <p>{q.answer || "Answer unavailable in source."}</p><p>{q.chapter} · {q.explanation}</p>
        </details>
        {q.alternative && <div className="mt-2 border-l-2 pl-3">
          <p className="font-medium">OR</p><p>{q.alternative.text} [{q.alternative.marks}]</p>
          {q.alternative.options?.map((o, j) => <p key={j}>{o}</p>)}
          <details><summary className="cursor-pointer text-indigo-700">Alternative answer</summary>
            <p>{q.alternative.answer || "Answer unavailable in source."}</p><p>{q.alternative.explanation}</p>
          </details>
        </div>}
      </div>)}
    </div>)}
    {compulsory && <details><summary className="cursor-pointer font-medium">Record self-assessment</summary>
      {all.map((q, i) => <label key={i} className="flex items-center gap-2">
        Question {i + 1} · out of {q.marks}
        <input className="w-20 border rounded p-1" type="number" min={0} max={q.marks}
          value={marks[i] ?? ""} onChange={e => setMarks(m => ({ ...m, [i]: e.target.value }))} />
      </label>)}
      <button className="rounded bg-indigo-600 text-white px-3 py-2" onClick={saveAttempt}>Save score</button>
      <p role="status">{message}</p>
    </details>}
  </section>;
}

export function GeneratePaper({ syllabusId, blueprintId, chapters }: {
  syllabusId: number; blueprintId: number; chapters: { id: number; name: string }[];
}) {
  const [selected, setSelected] = useState<number[] | null>(null);
  const [trends, setTrends] = useState(true);
  const [ai, setAi] = useState(false);
  const [difficulty, setDifficulty] = useState("");
  const [paper, setPaper] = useState<Paper | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  async function generate() {
    setBusy(true); setError(""); setPaper(null);
    try {
      setPaper(await generateStream({ syllabus_id: syllabusId, blueprint_id: blueprintId,
        chapter_ids: selected, use_trends: trends, generate_with_ai: ai, difficulty: difficulty || null }, setStage));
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
      <label className="flex gap-2"><input type="checkbox" checked={ai}
        onChange={e => setAi(e.target.checked)} /> Fill shortages with AI drafts (requires configured Gemini API)</label>
      <label className="flex gap-2">Difficulty
        <select className="border rounded px-2" value={difficulty} onChange={e => setDifficulty(e.target.value)}>
          <option value="">Balanced / any</option>
          {["easy", "medium", "hard"].map(d => <option key={d}>{d}</option>)}
        </select>
      </label>
      <button disabled={busy} onClick={generate} className="rounded-lg bg-indigo-600 px-4 py-2 text-white disabled:opacity-50">
        {busy ? stage || "Starting…" : "Generate question paper"}
      </button>
      {busy && <p role="status" className="text-sm text-indigo-700">{stage || "Starting generation"}</p>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </section>
    {paper && <PaperView paper={paper} />}
  </div>;
}
