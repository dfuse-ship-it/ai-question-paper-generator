"use client";
import { useEffect, useState } from "react";
import { api, getStoredToken } from "@/lib/api";
import type { SyllabusSummary, Chapter } from "@/lib/types";

type Template = { id?: number; chapter_id: number; text: string; answer: string; question_type: string;
  marks: number; topic: string; difficulty: string; competency: string; options: string[] | null; status: string };
const empty: Template = { chapter_id: 0, text: "", answer: "", question_type: "Short Answer",
  marks: 2, topic: "", difficulty: "medium", competency: "understanding", options: null, status: "draft" };
const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";
async function templates(method = "GET", data?: Template, id?: number) {
  const res = await fetch(base + "/api/admin/templates" + (id ? "/" + id : ""), {
    method, headers: { Authorization: "Bearer " + getStoredToken(), "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(typeof e.detail === "string" ? e.detail : "Template request failed."); }
  return res.json();
}

export default function TemplatesPage() {
  const [syllabuses, setSyllabuses] = useState<SyllabusSummary[]>([]);
  const [syllabus, setSyllabus] = useState("");
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [items, setItems] = useState<Template[]>([]);
  const [form, setForm] = useState<Template>(empty);
  const [options, setOptions] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    api.getVerifiedSyllabuses().then(setSyllabuses).catch(e => setMessage(e.message));
    templates().then(setItems).catch(e => setMessage(e.message));
  }, []);
  useEffect(() => {
    let active = true;
    if (syllabus) api.getVerifiedSyllabusDetail(Number(syllabus)).then(s => {
      if (active) setChapters(s.chapters.filter(c => !c.is_deleted_from_syllabus));
    }).catch(e => setMessage(e.message));
    return () => { active = false; };
  }, [syllabus]);
  async function save() {
    try {
      await templates(form.id ? "PUT" : "POST", { ...form, options: options ? options.split("\n").filter(Boolean) : null }, form.id);
      setItems(await templates()); setForm(empty); setOptions(""); setMessage("Template saved.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Save failed."); }
  }
  async function remove(id: number) {
    if (!window.confirm("Delete this template?")) return;
    try { await templates("DELETE", undefined, id); setItems(await templates()); setMessage("Template deleted."); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Delete failed."); }
  }
  return (
    <main className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-[22px] font-semibold text-text-primary">
          Practice question templates
        </h1>
        <p className="mt-1 text-[13px] text-text-secondary">
          Write original practice questions and approve them for selection. Templates remain separate from PYQs.
        </p>
      </div>

      <section className="space-y-3 rounded-xl border border-border-subtle bg-surface p-5 text-[13px]">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-[12px] font-medium text-text-secondary">
            <span>Verified syllabus</span>
            <select
              className="block h-8 w-full rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
              value={syllabus}
              onChange={(e) => {
                setSyllabus(e.target.value);
                setChapters([]);
                setForm((f) => ({ ...f, chapter_id: 0 }));
              }}
            >
              <option value="">Select syllabus</option>
              {syllabuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-[12px] font-medium text-text-secondary">
            <span>Chapter</span>
            <select
              className="block h-8 w-full rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
              value={form.chapter_id}
              onChange={(e) => setForm({ ...form, chapter_id: Number(e.target.value) })}
            >
              <option value={0}>Select chapter</option>
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {(["text", "answer", "topic", "question_type", "competency"] as const).map((k) => (
          <label key={k} className="block space-y-1 text-[12px] font-medium capitalize text-text-secondary">
            <span>{k.replace("_", " ")}</span>
            <textarea
              className="block w-full rounded-md border border-border-subtle bg-bg-secondary p-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
              value={form[k]}
              onChange={(e) => setForm({ ...form, [k]: e.target.value })}
            />
          </label>
        ))}

        <label className="block space-y-1 text-[12px] font-medium text-text-secondary">
          <span>Options, one per line</span>
          <textarea
            className="block w-full rounded-md border border-border-subtle bg-bg-secondary p-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
            value={options}
            onChange={(e) => setOptions(e.target.value)}
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1 text-[12px] font-medium text-text-secondary">
            <span>Marks</span>
            <input
              type="number"
              min={1}
              className="block h-8 w-full rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
              value={form.marks}
              onChange={(e) => setForm({ ...form, marks: Number(e.target.value) })}
            />
          </label>
          <label className="block space-y-1 text-[12px] font-medium text-text-secondary">
            <span>Difficulty</span>
            <select
              className="block h-8 w-full rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
              value={form.difficulty}
              onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
            >
              {["easy", "medium", "hard"].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-[12px] font-medium text-text-secondary">
            <span>Review status</span>
            <select
              className="block h-8 w-full rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {["draft", "approved", "rejected"].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
        </div>

        <button
          disabled={!form.chapter_id}
          className="h-8 rounded-md bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover disabled:opacity-40"
          onClick={save}
        >
          Save template
        </button>
      </section>

      {message && (
        <p role="status" className="text-[12px] text-accent">
          {message}
        </p>
      )}

      <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface">
        {items.map((t) => (
          <article key={t.id} className="flex items-center justify-between gap-4 p-4">
            <p className="text-[13px] text-text-primary">
              {t.text}{" "}
              <span className="ml-1.5 rounded bg-surface-elevated px-2 py-0.5 text-[11px] text-text-muted">
                {t.status}
              </span>
            </p>
            <div className="flex shrink-0 items-center gap-3 text-[12px]">
              <button
                className="font-medium text-accent hover:text-accent-hover"
                onClick={() => {
                  setForm(t);
                  setOptions((t.options ?? []).join("\n"));
                  api
                    .getVerifiedSyllabuses()
                    .then(async (list) => {
                      for (const s of list) {
                        const d = await api.getVerifiedSyllabusDetail(s.id);
                        if (d.chapters.some((c) => c.id === t.chapter_id)) {
                          setSyllabus(String(s.id));
                          break;
                        }
                      }
                    })
                    .catch((e) => setMessage(e.message));
                }}
              >
                Edit
              </button>
              <button
                className="font-medium text-danger hover:opacity-80"
                onClick={() => t.id && remove(t.id)}
              >
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
