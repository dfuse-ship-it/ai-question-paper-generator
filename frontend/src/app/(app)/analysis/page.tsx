"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { paperRequest } from "@/components/PaperWorkspace";
import type { SyllabusSummary } from "@/lib/types";

type Trends = {
  paper_count: number; papers_per_year: Record<string, number>;
  topics: { topic: string; appearances: number; marks: number; normalized_frequency: number; years: string[] }[];
  chapters: Record<string, { questions: number; marks: number }>;
  types: Record<string, number>; difficulties: Record<string, number>; competencies: Record<string, number>;
};

export default function AnalysisPage() {
  const [syllabuses, setSyllabuses] = useState<SyllabusSummary[]>([]);
  const [id, setId] = useState("");
  const [data, setData] = useState<Trends | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api.getVerifiedSyllabuses().then(setSyllabuses).catch(e => setError(e.message)); }, []);
  useEffect(() => {
    let active = true;
    if (id) paperRequest("/analytics/" + id).then(d => { if (active) setData(d); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [id]);
  return <main className="space-y-5">
    <h1 className="text-2xl font-semibold">Historical analysis</h1>
    <p>Trends describe available reviewed papers and do not predict future exams.</p>
    <select className="rounded border p-2" value={id} onChange={e => { setId(e.target.value); setData(null); setError(""); }}>
      <option value="">Select a verified syllabus</option>
      {syllabuses.map(s => <option key={s.id} value={s.id}>{s.title} · {s.academic_year}</option>)}
    </select>
    {error && <p role="alert">{error}</p>}
    {data && <section className="space-y-4 rounded-xl bg-white p-5">
      <p>{data.paper_count} verified papers · {Object.entries(data.papers_per_year).map(([y,n]) => y + ": " + n).join(" · ")}</p>
      {!data.topics.length && <p>No approved questions mapped to this syllabus.</p>}
      <table className="w-full text-left"><thead><tr><th>Topic</th><th>Appearances</th><th>Marks</th><th>Year-normalized frequency</th></tr></thead>
        <tbody>{data.topics.map(t => <tr key={t.topic}><td>{t.topic}</td><td>{t.appearances}</td><td>{t.marks}</td><td>{t.normalized_frequency}</td></tr>)}</tbody>
      </table>
      {Object.entries({ Chapters: data.chapters, Types: data.types, Difficulty: data.difficulties, Competencies: data.competencies }).map(([label, values]) =>
        <details key={label}><summary className="cursor-pointer font-medium">{label}</summary>
          {Object.entries(values).map(([key, value]) => <p key={key}>{key} · {typeof value === "number" ? value : value.questions + " questions, " + value.marks + " marks"}</p>)}
        </details>)}
    </section>}
  </main>;
}
