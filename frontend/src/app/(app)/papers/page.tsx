"use client";
import { useEffect, useState } from "react";
import { PaperView, paperRequest, type Paper } from "@/components/PaperWorkspace";

export default function PapersPage() {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => { paperRequest("").then(setPapers).catch(e => setError(e.message)); }, []);
  return <main className="space-y-4"><h1 className="text-2xl font-semibold">My question papers</h1>
    {error && <p role="alert">{error}</p>}
    {!papers.length && <p>No saved papers yet.</p>}
    {papers.map(p => <div key={p.id}><button className="text-indigo-700" onClick={() => setSelected(p.id)}>{p.title} · #{p.id}</button>
      {selected === p.id && <PaperView paper={p} onDeleted={(paperId) =>
        setPapers(current => current.filter(item => item.id !== paperId))
      } />}</div>)}
  </main>;
}
