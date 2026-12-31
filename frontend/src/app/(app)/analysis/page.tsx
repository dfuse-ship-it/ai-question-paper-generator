"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { paperRequest } from "@/components/PaperWorkspace";
import { EmptyState } from "@/components/ui";
import { ChartIcon } from "@/components/Icons";
import type { SyllabusSummary } from "@/lib/types";

type Trends = {
  paper_count: number;
  papers_per_year: Record<string, number>;
  topics: {
    topic: string;
    appearances: number;
    marks: number;
    normalized_frequency: number;
    years: string[];
  }[];
  chapters: Record<string, { questions: number; marks: number }>;
  types: Record<string, number>;
  difficulties: Record<string, number>;
  competencies: Record<string, number>;
};

export default function AnalysisPage() {
  const [syllabuses, setSyllabuses] = useState<SyllabusSummary[]>([]);
  const [id, setId] = useState("");
  const [data, setData] = useState<Trends | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getVerifiedSyllabuses()
      .then(setSyllabuses)
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    let active = true;
    if (id) {
      paperRequest("/analytics/" + id)
        .then((d) => {
          if (active) setData(d);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    }
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <main className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-[22px] font-semibold text-text-primary">
          Historical analysis
        </h1>
        <p className="mt-1 text-[13px] text-text-secondary">
          Trends describe available reviewed papers and do not predict future exams.
        </p>
      </div>

      <select
        className="h-9 rounded-md border border-border-subtle bg-surface px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
        value={id}
        onChange={(e) => {
          setId(e.target.value);
          setData(null);
          setError("");
        }}
      >
        <option value="">Select a verified syllabus</option>
        {syllabuses.map((s) => (
          <option key={s.id} value={s.id}>
            {s.title} · {s.academic_year}
          </option>
        ))}
      </select>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger"
        >
          {error}
        </p>
      )}

      {!id && !error && (
        <EmptyState
          icon={<ChartIcon className="h-4 w-4" />}
          title="Select a verified syllabus"
          description="Choose a syllabus above to view year-normalized chapter and topic trends."
        />
      )}

      {data && (
        <section className="space-y-4 rounded-xl border border-border-subtle bg-surface p-5">
          <p className="text-[13px] text-text-secondary">
            <span className="font-medium text-text-primary">
              {data.paper_count} verified papers
            </span>{" "}
            ·{" "}
            {Object.entries(data.papers_per_year)
              .map(([y, n]) => `${y}: ${n}`)
              .join(" · ")}
          </p>

          {!data.topics.length ? (
            <p className="text-[13px] text-text-muted">
              No approved questions mapped to this syllabus.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border-subtle">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-border-subtle bg-bg-secondary text-[12px] text-text-muted">
                  <tr>
                    <th className="px-3.5 py-2 font-medium">Topic</th>
                    <th className="px-3.5 py-2 font-medium">Appearances</th>
                    <th className="px-3.5 py-2 font-medium">Marks</th>
                    <th className="px-3.5 py-2 font-medium">Year-normalized freq.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {data.topics.map((t) => (
                    <tr key={t.topic} className="hover:bg-surface-hover">
                      <td className="px-3.5 py-2 text-text-primary">{t.topic}</td>
                      <td className="px-3.5 py-2 text-text-secondary">{t.appearances}</td>
                      <td className="px-3.5 py-2 text-text-secondary">{t.marks}</td>
                      <td className="px-3.5 py-2 text-text-secondary">{t.normalized_frequency}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {Object.entries({
              Chapters: data.chapters,
              Types: data.types,
              Difficulty: data.difficulties,
              Competencies: data.competencies,
            }).map(([label, values]) => (
              <details
                key={label}
                className="rounded-lg border border-border-subtle bg-bg-secondary p-3 text-[13px]"
              >
                <summary className="cursor-pointer font-medium text-text-primary">
                  {label}
                </summary>
                <div className="mt-2 space-y-1 text-[12px] text-text-secondary">
                  {Object.entries(values).map(([key, value]) => (
                    <p key={key}>
                      {key} ·{" "}
                      {typeof value === "number"
                        ? value
                        : `${value.questions} questions, ${value.marks} marks`}
                    </p>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
