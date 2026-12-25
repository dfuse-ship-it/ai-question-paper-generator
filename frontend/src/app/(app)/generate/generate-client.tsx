"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import type {
  Blueprint,
  EducationBoard,
  SchoolClass,
  Subject,
  SyllabusDetail,
  SyllabusSummary,
} from "@/lib/types";
import {
  BookOpenIcon,
  DocumentIcon,
  InfoIcon,
  SparklesIcon,
} from "@/components/Icons";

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
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          Phase 2 Active &middot; Syllabus &amp; Blueprint Loader
        </span>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Generate Question Paper
        </h1>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Inspect verified syllabuses, active chapters, and configured examination
          blueprints for your selected board, class, and subject. Full AI selection
          and paper assembly arrive in Phases 3–5.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Board / Class / Subject selectors */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-900">
          1. Select Board, Class &amp; Subject
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="gen-board"
              className="block text-xs font-medium text-slate-600"
            >
              Education Board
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
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
              className="block text-xs font-medium text-slate-600"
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
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
              className="block text-xs font-medium text-slate-600"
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
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Verified Syllabus card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2">
            <BookOpenIcon className="h-5 w-5 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              2. Verified Syllabus &amp; Active Chapters
            </h2>
          </div>

          {syllabuses.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
              <p className="font-semibold">No verified syllabus uploaded yet</p>
              <p className="mt-1 text-amber-800">
                Official syllabus documents must be uploaded and verified by an
                administrator before questions can be selected for this subject.
              </p>
              {user?.role === "admin" && (
                <Link
                  href="/admin/syllabuses"
                  className="mt-3 inline-flex rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                >
                  Upload &amp; Verify Syllabus
                </Link>
              )}
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <select
                value={selectedSyllabusId}
                onChange={(e) =>
                  setSelectedSyllabusId(
                    e.target.value ? Number(e.target.value) : ""
                  )
                }
                className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {syllabuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.academic_year}, v{s.version})
                  </option>
                ))}
              </select>

              {syllabusDetail && (
                <>
                  <p className="text-xs text-slate-500">
                    Source: {syllabusDetail.source_name} &middot;{" "}
                    {activeChapters.length} active chapter(s)
                  </p>
                  <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
                    {activeChapters.map((ch) => (
                      <li
                        key={ch.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-900">
                            Ch {ch.chapter_number}: {ch.name}
                          </span>
                          <span className="shrink-0 text-xs text-slate-500">
                            {ch.concepts.length} topic(s)
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </section>

        {/* Verified Blueprint card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2">
            <DocumentIcon className="h-5 w-5 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              3. Examination Blueprint
            </h2>
          </div>

          {blueprints.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
              <p className="font-semibold">No verified blueprint available yet</p>
              <p className="mt-1 text-amber-800">
                We never invent official examination patterns. Upload and verify an
                official blueprint or a clearly labeled custom practice config.
              </p>
              {user?.role === "admin" && (
                <Link
                  href="/admin/blueprints"
                  className="mt-3 inline-flex rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                >
                  Configure Blueprint
                </Link>
              )}
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <select
                value={selectedBlueprintId}
                onChange={(e) =>
                  setSelectedBlueprintId(
                    e.target.value ? Number(e.target.value) : ""
                  )
                }
                className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {blueprints.map((bp) => (
                  <option key={bp.id} value={bp.id}>
                    {bp.name} — {bp.total_marks} marks ({bp.is_official ? "Official" : "Custom Practice"})
                  </option>
                ))}
              </select>

              {selectedBlueprint && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        selectedBlueprint.is_official
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      {selectedBlueprint.is_official
                        ? "Official Verified Blueprint"
                        : "Custom Practice Configuration"}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                      {selectedBlueprint.total_marks} marks
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                      {selectedBlueprint.duration_minutes} mins
                    </span>
                  </div>

                  <div className="space-y-2">
                    {selectedBlueprint.sections.map((sec) => (
                      <div
                        key={sec.id ?? sec.section_code}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                      >
                        <div>
                          <p className="font-medium text-slate-900">
                            {sec.section_code}: {sec.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {sec.question_type} &middot; Answer{" "}
                            {sec.questions_to_answer} of {sec.total_questions}
                            {sec.has_internal_choice ? " · Internal choice" : ""}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-indigo-700">
                          {sec.questions_to_answer} &times; {sec.marks_per_question} ={" "}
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

      {/* Upcoming phases notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          {syllabuses.length > 0 && blueprints.length > 0 ? (
            <SparklesIcon className="h-5 w-5" />
          ) : (
            <InfoIcon className="h-5 w-5" />
          )}
        </div>
        <div className="text-sm leading-6 text-slate-600">
          <p className="font-semibold text-slate-900">
            Next step: PYQ Upload &amp; Question Selection Engine (Phases 3–5)
          </p>
          <p>
            Once verified PYQs are uploaded in Phase 3 and the Python trend &amp;
            selection engine is built in Phase 4, the full question paper generation
            button will be enabled here using the syllabus and blueprint shown above.
          </p>
        </div>
      </div>
    </div>
  );
}
