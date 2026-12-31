"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { GeneratePaper } from "@/components/PaperWorkspace";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import { Skeleton } from "@/components/ui";
import type {
  Blueprint,
  EducationBoard,
  SchoolClass,
  Subject,
  SyllabusDetail,
  SyllabusSummary,
} from "@/lib/types";
import { BookOpenIcon, DocumentIcon } from "@/components/Icons";

export default function GenerateClient() {
  const { user } = useAuth();

  const [boards, setBoards] = useState<EducationBoard[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const [boardId, setBoardId] = useState<number | "">("");
  const [classId, setClassId] = useState<number | "">("");
  const [subjectId, setSubjectId] = useState<number | "">("");

  const [syllabuses, setSyllabuses] = useState<SyllabusSummary[]>([]);
  const [selectedSyllabusId, setSelectedSyllabusId] = useState<number | "">("");
  const [syllabusDetail, setSyllabusDetail] = useState<SyllabusDetail | null>(null);

  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [selectedBlueprintId, setSelectedBlueprintId] = useState<number | "">("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getBoards()
      .then((data) => {
        if (!active) return;
        setBoards(data);
        const preferred =
          data.find((b) => b.id === user?.preferred_board_id) ||
          data.find((b) => b.is_prototype_default) ||
          data[0];
        if (preferred) setBoardId(preferred.id);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Could not load boards.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.preferred_board_id]);

  useEffect(() => {
    if (!boardId) return;
    let active = true;
    api
      .getClasses(Number(boardId))
      .then((data) => {
        if (!active) return;
        setClasses(data);
        const preferred = data.find((c) => c.id === user?.preferred_class_id);
        setClassId(preferred?.id ?? data[0]?.id ?? "");
      })
      .catch(() => {
        if (active) setClasses([]);
      });
    return () => {
      active = false;
    };
  }, [boardId, user?.preferred_class_id]);

  useEffect(() => {
    if (!boardId || !classId) return;
    let active = true;
    api
      .getSubjects(Number(boardId), Number(classId))
      .then((data) => {
        if (!active) return;
        setSubjects(data);
        const preferred = data.find((s) => s.id === user?.preferred_subject_id);
        setSubjectId(preferred?.id ?? data[0]?.id ?? "");
      })
      .catch(() => {
        if (active) setSubjects([]);
      });
    return () => {
      active = false;
    };
  }, [boardId, classId, user?.preferred_subject_id]);

  useEffect(() => {
    if (!boardId || !classId || !subjectId) return;
    let active = true;
    const params = {
      board_id: Number(boardId),
      class_id: Number(classId),
      subject_id: Number(subjectId),
    };
    Promise.all([
      api.getVerifiedSyllabuses(params),
      api.getVerifiedBlueprints(params),
    ])
      .then(([sylData, bpData]) => {
        if (!active) return;
        setSyllabuses(sylData);
        setSelectedSyllabusId(sylData[0]?.id ?? "");
        if (!sylData[0]) setSyllabusDetail(null);
        setBlueprints(bpData);
        setSelectedBlueprintId(bpData[0]?.id ?? "");
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not load curriculum configuration."
        );
      });
    return () => {
      active = false;
    };
  }, [boardId, classId, subjectId]);

  useEffect(() => {
    if (!selectedSyllabusId) return;
    let active = true;
    api
      .getVerifiedSyllabusDetail(Number(selectedSyllabusId))
      .then((detail) => {
        if (active) setSyllabusDetail(detail);
      })
      .catch(() => {
        if (active) setSyllabusDetail(null);
      });
    return () => {
      active = false;
    };
  }, [selectedSyllabusId]);

  const selectedBlueprint = blueprints.find(
    (bp) => bp.id === Number(selectedBlueprintId)
  );
  const activeChapters =
    syllabusDetail?.chapters.filter((ch) => !ch.is_deleted_from_syllabus) ?? [];

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-44 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-[22px] font-semibold text-text-primary">
          Generate question paper
        </h1>
        <p className="mt-1 text-[13px] text-text-secondary">
          Select a verified syllabus, active chapters, and examination blueprint.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
          {error}
        </div>
      )}

      {/* Selectors */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <h2 className="text-[13px] font-semibold text-text-primary">
          1. Board, class &amp; subject
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="gen-board"
              className="block text-[12px] font-medium text-text-secondary"
            >
              Education board
            </label>
            <select
              id="gen-board"
              value={boardId}
              onChange={(e) => {
                const next = e.target.value ? Number(e.target.value) : "";
                setBoardId(next);
                setSyllabuses([]);
                setSyllabusDetail(null);
                setBlueprints([]);
                setSelectedSyllabusId("");
                setSelectedBlueprintId("");
              }}
              className="mt-1 block h-8 w-full rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="gen-class"
              className="block text-[12px] font-medium text-text-secondary"
            >
              Class
            </label>
            <select
              id="gen-class"
              value={classId}
              onChange={(e) => {
                const next = e.target.value ? Number(e.target.value) : "";
                setClassId(next);
                setSyllabuses([]);
                setSyllabusDetail(null);
                setBlueprints([]);
                setSelectedSyllabusId("");
                setSelectedBlueprintId("");
              }}
              className="mt-1 block h-8 w-full rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="gen-subject"
              className="block text-[12px] font-medium text-text-secondary"
            >
              Subject
            </label>
            <select
              id="gen-subject"
              value={subjectId}
              onChange={(e) => {
                const next = e.target.value ? Number(e.target.value) : "";
                setSubjectId(next);
                setSyllabuses([]);
                setSyllabusDetail(null);
                setBlueprints([]);
                setSelectedSyllabusId("");
                setSelectedBlueprintId("");
              }}
              className="mt-1 block h-8 w-full rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Verified Syllabus card */}
        <section className="rounded-xl border border-border-subtle bg-surface p-5">
          <div className="flex items-center gap-2">
            <BookOpenIcon className="h-4 w-4 text-accent" />
            <h2 className="text-[13px] font-semibold text-text-primary">
              2. Verified syllabus &amp; active chapters
            </h2>
          </div>

          {syllabuses.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-warning/40 bg-warning-soft p-4 text-[13px] text-warning">
              <p className="font-medium">No verified syllabus uploaded yet</p>
              <p className="mt-1 text-[12px] text-text-secondary">
                Official syllabus documents must be uploaded and verified by an
                administrator before questions can be selected.
              </p>
              {user?.role === "admin" && (
                <Link
                  href="/admin/syllabuses"
                  className="mt-3 inline-flex h-7 items-center rounded-md bg-accent px-3 text-[12px] font-medium text-white"
                >
                  Upload &amp; verify syllabus
                </Link>
              )}
            </div>
          ) : (
            <div className="mt-3.5 space-y-3">
              <select
                value={selectedSyllabusId}
                onChange={(e) =>
                  setSelectedSyllabusId(
                    e.target.value ? Number(e.target.value) : ""
                  )
                }
                className="block h-8 w-full rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
              >
                {syllabuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.academic_year}, v{s.version})
                  </option>
                ))}
              </select>

              {syllabusDetail && (
                <>
                  <p className="text-[12px] text-text-muted">
                    Source: {syllabusDetail.source_name} · {activeChapters.length} active chapter(s)
                  </p>
                  <ul className="max-h-60 divide-y divide-border-subtle overflow-y-auto rounded-lg border border-border-subtle bg-bg-secondary">
                    {activeChapters.map((ch) => (
                      <li
                        key={ch.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-[13px]"
                      >
                        <span className="text-text-primary">
                          Ch {ch.chapter_number}: {ch.name}
                        </span>
                        <span className="shrink-0 text-[11px] text-text-muted">
                          {ch.concepts.length} topic(s)
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </section>

        {/* Verified Blueprint card */}
        <section className="rounded-xl border border-border-subtle bg-surface p-5">
          <div className="flex items-center gap-2">
            <DocumentIcon className="h-4 w-4 text-accent" />
            <h2 className="text-[13px] font-semibold text-text-primary">
              3. Examination blueprint
            </h2>
          </div>

          {blueprints.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-warning/40 bg-warning-soft p-4 text-[13px] text-warning">
              <p className="font-medium">No verified blueprint available yet</p>
              <p className="mt-1 text-[12px] text-text-secondary">
                Upload and verify an official blueprint or a custom practice
                configuration.
              </p>
              {user?.role === "admin" && (
                <Link
                  href="/admin/blueprints"
                  className="mt-3 inline-flex h-7 items-center rounded-md bg-accent px-3 text-[12px] font-medium text-white"
                >
                  Configure blueprint
                </Link>
              )}
            </div>
          ) : (
            <div className="mt-3.5 space-y-3">
              <select
                value={selectedBlueprintId}
                onChange={(e) =>
                  setSelectedBlueprintId(
                    e.target.value ? Number(e.target.value) : ""
                  )
                }
                className="block h-8 w-full rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
              >
                {blueprints.map((bp) => (
                  <option key={bp.id} value={bp.id}>
                    {bp.name} — {bp.total_marks} marks (
                    {bp.is_official ? "Official" : "Custom Practice"})
                  </option>
                ))}
              </select>

              {selectedBlueprint && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`rounded-md px-2 py-0.5 font-medium ${
                        selectedBlueprint.is_official
                          ? "bg-success-soft text-success"
                          : "bg-warning-soft text-warning"
                      }`}
                    >
                      {selectedBlueprint.is_official
                        ? "Official verified"
                        : "Custom practice"}
                    </span>
                    <span className="rounded-md bg-surface-elevated px-2 py-0.5 text-text-secondary">
                      {selectedBlueprint.total_marks} marks
                    </span>
                    <span className="rounded-md bg-surface-elevated px-2 py-0.5 text-text-secondary">
                      {selectedBlueprint.duration_minutes} mins
                    </span>
                  </div>

                  <div className="divide-y divide-border-subtle rounded-lg border border-border-subtle bg-bg-secondary">
                    {selectedBlueprint.sections.map((sec) => (
                      <div
                        key={sec.id ?? sec.section_code}
                        className="flex items-center justify-between px-3 py-2 text-[13px]"
                      >
                        <div>
                          <p className="font-medium text-text-primary">
                            {sec.section_code}: {sec.title}
                          </p>
                          <p className="text-[11px] text-text-muted">
                            {sec.question_type} · Answer {sec.questions_to_answer} of{" "}
                            {sec.total_questions}
                            {sec.has_internal_choice ? " · Internal choice" : ""}
                          </p>
                        </div>
                        <span className="text-[12px] font-medium text-accent">
                          {sec.questions_to_answer} × {sec.marks_per_question} ={" "}
                          {sec.questions_to_answer * sec.marks_per_question}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {selectedSyllabusId && selectedBlueprintId && syllabusDetail && (
        <GeneratePaper
          key={String(selectedSyllabusId) + "-" + String(selectedBlueprintId)}
          syllabusId={Number(selectedSyllabusId)}
          blueprintId={Number(selectedBlueprintId)}
          chapters={activeChapters}
        />
      )}
    </div>
  );
}
