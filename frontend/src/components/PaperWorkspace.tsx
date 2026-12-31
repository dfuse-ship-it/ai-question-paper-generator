"use client";

import { useState } from "react";
import { Download, Trash2 } from "lucide-react";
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

  return (
    <section className="rounded-xl border border-border-subtle bg-surface p-5 text-text-primary space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle pb-4">
        <div>
          <h2 className="text-[18px] font-semibold text-text-primary">{paper.title}</h2>
          <p className="mt-1 text-[13px] text-text-secondary">
            {paper.content.total_marks} marks · {paper.content.duration_minutes} minutes
          </p>
          {paper.content.instructions && (
            <p className="mt-1 text-[12px] text-text-muted">{paper.content.instructions}</p>
          )}
        </div>
        <button
          onClick={deletePaper}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-danger/30 bg-transparent px-3 text-[12px] font-medium text-danger hover:bg-danger-soft"
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Delete</span>
        </button>
      </div>

      {paper.content.validation?.warnings.map((w) => (
        <div
          key={w}
          className="rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-[12px] text-warning"
        >
          {w}
        </div>
      ))}

      <div className="flex flex-wrap gap-2">
        {(["paper", "answers", "solutions", "analysis", "breakdown"] as const).map((mode) => (
          <button
            key={mode}
            onClick={() => download(mode)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-subtle bg-surface-elevated px-3 text-[12px] font-medium text-text-primary hover:border-border-strong hover:bg-surface-hover capitalize"
          >
            <Download className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.75} />
            <span>{mode} PDF</span>
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
          {error}
        </p>
      )}

      <div className="space-y-5">
        {paper.content.sections.map((s) => (
          <div key={s.code} className="space-y-2.5">
            <h3 className="text-[13px] font-semibold text-text-primary">
              {s.code} · {s.title} — answer {s.answer_count}
            </h3>
            <div className="divide-y divide-border-subtle rounded-lg border border-border-subtle bg-bg-secondary">
              {s.questions.map((q, i) => (
                <div key={i} className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[13px] text-text-primary">
                      {i + 1}. {q.text}
                    </p>
                    <span className="shrink-0 rounded bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                      {q.marks}m
                    </span>
                  </div>
                  {q.origin === "ai_generated" && (
                    <span className="inline-block rounded bg-warning-soft px-2 py-0.5 text-[11px] text-warning">
                      AI practice draft · review required
                    </span>
                  )}
                  {q.options && q.options.length > 0 && (
                    <div className="grid gap-1 pl-4 text-[12px] text-text-secondary sm:grid-cols-2">
                      {q.options.map((o, j) => <p key={j}>{o}</p>)}
                    </div>
                  )}
                  <details className="text-[12px]">
                    <summary className="cursor-pointer font-medium text-accent hover:text-accent-hover">
                      Answer &amp; selection reason
                    </summary>
                    <div className="mt-2 space-y-1 rounded-md border border-border-subtle bg-surface p-2.5 text-text-secondary">
                      <p className="text-text-primary">{q.answer || "Answer unavailable in source."}</p>
                      <p className="text-text-muted">{q.chapter} · {q.explanation}</p>
                    </div>
                  </details>
                  {q.alternative && (
                    <div className="mt-2 border-l-2 border-border-strong pl-3 space-y-1.5">
                      <p className="text-[11px] font-semibold text-text-muted">OR</p>
                      <p className="text-[13px] text-text-primary">
                        {q.alternative.text} <span className="text-text-muted">[{q.alternative.marks}m]</span>
                      </p>
                      {q.alternative.options?.map((o, j) => (
                        <p key={j} className="text-[12px] text-text-secondary">{o}</p>
                      ))}
                      <details className="text-[12px]">
                        <summary className="cursor-pointer font-medium text-accent hover:text-accent-hover">
                          Alternative answer
                        </summary>
                        <div className="mt-1.5 space-y-1 rounded-md border border-border-subtle bg-surface p-2.5 text-text-secondary">
                          <p className="text-text-primary">{q.alternative.answer || "Answer unavailable in source."}</p>
                          <p className="text-text-muted">{q.alternative.explanation}</p>
                        </div>
                      </details>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {compulsory && (
        <details className="rounded-lg border border-border-subtle bg-bg-secondary p-3.5 text-[13px]">
          <summary className="cursor-pointer font-medium text-text-primary">
            Record self-assessment
          </summary>
          <div className="mt-3 space-y-2.5">
            {all.map((q, i) => (
              <label key={i} className="flex items-center justify-between gap-3 text-[12px] text-text-secondary">
                <span>Question {i + 1} · out of {q.marks}</span>
                <input
                  className="h-8 w-20 rounded-md border border-border-subtle bg-surface px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
                  type="number"
                  min={0}
                  max={q.marks}
                  value={marks[i] ?? ""}
                  onChange={(e) => setMarks((m) => ({ ...m, [i]: e.target.value }))}
                />
              </label>
            ))}
            <button
              className="mt-2 h-8 rounded-md bg-accent px-3.5 text-[12px] font-medium text-white hover:bg-accent-hover"
              onClick={saveAttempt}
            >
              Save score
            </button>
            {message && <p role="status" className="text-[12px] text-success">{message}</p>}
          </div>
        </details>
      )}
    </section>
  );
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
      setPaper(await generateStream({
        syllabus_id: syllabusId, blueprint_id: blueprintId,
        chapter_ids: selected, use_trends: trends, generate_with_ai: ai, difficulty: difficulty || null,
      }, setStage));
    } catch (e) { setError(e instanceof Error ? e.message : "Generation failed."); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-border-subtle bg-surface p-5 space-y-4">
        <div>
          <h2 className="text-[15px] font-semibold text-text-primary">
            Generate from reviewed questions
          </h2>
          <p className="mt-0.5 text-[12px] text-text-secondary">
            All active chapters are included by default.
          </p>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {chapters.map((c) => (
            <label key={c.id} className="flex items-center gap-2 rounded-md border border-border-subtle bg-bg-secondary px-3 py-2 text-[13px] text-text-primary hover:border-border-strong cursor-pointer">
              <input
                type="checkbox"
                className="accent-accent"
                checked={(selected ?? chapters.map((x) => x.id)).includes(c.id)}
                onChange={(e) => {
                  const current = selected ?? chapters.map((x) => x.id);
                  setSelected(e.target.checked ? [...current, c.id] : current.filter((id) => id !== c.id));
                }}
              />
              <span className="truncate">{c.name}</span>
            </label>
          ))}
        </div>

        <div className="space-y-2 border-t border-border-subtle pt-3 text-[13px] text-text-secondary">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="accent-accent" checked={trends} onChange={(e) => setTrends(e.target.checked)} />
            <span>Use historical frequency</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="accent-accent" checked={ai} onChange={(e) => setAi(e.target.checked)} />
            <span>Fill shortages with AI drafts (requires configured Gemini API)</span>
          </label>
          <label className="flex items-center gap-2 pt-1">
            <span className="text-[12px] font-medium">Difficulty</span>
            <select
              className="h-8 rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
            >
              <option value="">Balanced / any</option>
              {["easy", "medium", "hard"].map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            disabled={busy}
            onClick={generate}
            className="h-9 rounded-md bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.99] disabled:opacity-50"
          >
            {busy ? stage || "Starting…" : "Generate question paper"}
          </button>
          {busy && <p role="status" className="text-[12px] text-accent">{stage || "Starting generation"}</p>}
        </div>

        {error && (
          <p role="alert" className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
            {error}
          </p>
        )}
      </section>
      {paper && <PaperView paper={paper} />}
    </div>
  );
}
