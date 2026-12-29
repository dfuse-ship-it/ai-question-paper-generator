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
  return <main className="space-y-5"><h1 className="text-2xl font-semibold">Practice question templates</h1>
    <p>Write original practice questions and approve them for selection. Templates remain separate from PYQs.</p>
    <section className="space-y-3 rounded-xl bg-white p-5">
      <label className="block">Verified syllabus
        <select className="block border rounded p-2" value={syllabus} onChange={e => {
          setSyllabus(e.target.value); setChapters([]); setForm(f => ({ ...f, chapter_id: 0 }));
        }}><option value="">Select syllabus</option>
          {syllabuses.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </label>
      <label className="block">Chapter
        <select className="block border rounded p-2" value={form.chapter_id} onChange={e => setForm({ ...form, chapter_id: Number(e.target.value) })}>
          <option value={0}>Select chapter</option>{chapters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      {(["text", "answer", "topic", "question_type", "competency"] as const).map(k => <label key={k} className="block capitalize">{k.replace("_", " ")}
        <textarea className="block w-full border rounded p-2" value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} />
      </label>)}
      <label className="block">Options, one per line<textarea className="block w-full border rounded p-2" value={options} onChange={e => setOptions(e.target.value)} /></label>
      <label className="block">Marks <input type="number" min={1} className="border rounded p-1" value={form.marks} onChange={e => setForm({ ...form, marks: Number(e.target.value) })} /></label>
      <label className="block">Difficulty <select className="border rounded p-1" value={form.difficulty} onChange={e => setForm({ ...form, difficulty: e.target.value })}>
        {["easy","medium","hard"].map(d => <option key={d}>{d}</option>)}</select></label>
      <label className="block">Review status <select className="border rounded p-1" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
        {["draft","approved","rejected"].map(d => <option key={d}>{d}</option>)}</select></label>
      <button disabled={!form.chapter_id} className="rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-50" onClick={save}>Save template</button>
    </section>
    <p role="status">{message}</p>
    {items.map(t => <article key={t.id} className="rounded border bg-white p-4"><p>{t.text} · {t.status}</p>
      <button className="text-indigo-700 mr-4" onClick={() => { setForm(t); setOptions((t.options ?? []).join("\n"));
        api.getVerifiedSyllabuses().then(async list => {
          for (const s of list) { const d = await api.getVerifiedSyllabusDetail(s.id);
            if (d.chapters.some(c => c.id === t.chapter_id)) { setSyllabus(String(s.id)); break; } }
        }).catch(e => setMessage(e.message));
      }}>Edit</button>
      <button className="text-red-700" onClick={() => t.id && remove(t.id)}>Delete</button></article>)}
  </main>;
}
