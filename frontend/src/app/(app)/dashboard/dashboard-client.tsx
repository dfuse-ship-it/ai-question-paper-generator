"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import type {
  DashboardSummary,
  EducationBoard,
  SchoolClass,
  Subject,
} from "@/lib/types";
import {
  BookOpenIcon,
  ChartIcon,
  DocumentIcon,
  InfoIcon,
  LibraryIcon,
  SparklesIcon,
} from "@/components/Icons";

export default function DashboardPage() {
  const { user, setUser } = useAuth();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [boards, setBoards] = useState<EducationBoard[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const [boardId, setBoardId] = useState<number | "">("");
  const [classId, setClassId] = useState<number | "">("");
  const [subjectId, setSubjectId] = useState<number | "">("");

  const [loading, setLoading] = useState(true);
  const [savingSelection, setSavingSelection] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getDashboardSummary(), api.getBoards()])
      .then(([summaryData, boardsData]) => {
        if (cancelled) return;
        setSummary(summaryData);
        setBoards(boardsData);
        const initialBoardId =
          summaryData.selected_curriculum.board?.id ??
          boardsData.find((b) => b.is_prototype_default)?.id ??
          boardsData[0]?.id ??
          "";
        setBoardId(initialBoardId);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Failed to load dashboard data from the backend."
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load classes strictly for the selected board
  useEffect(() => {
    if (!boardId) return;

    let cancelled = false;
    api
      .getClasses(Number(boardId))
      .then((data) => {
        if (cancelled) return;
        setClasses(data);
        const preferred = data.find(
          (c) => c.id === user?.preferred_class_id
        );
        setClassId(preferred?.id ?? data[0]?.id ?? "");
      })
      .catch(() => {
        if (!cancelled) setClasses([]);
      });

    return () => {
      cancelled = true;
    };
  }, [boardId, user?.preferred_class_id]);

  // Load subjects strictly for the selected board and class
  useEffect(() => {
    if (!boardId || !classId) return;

    let cancelled = false;
    api
      .getSubjects(Number(boardId), Number(classId))
      .then((data) => {
        if (cancelled) return;
        setSubjects(data);
        const preferred = data.find(
          (s) => s.id === user?.preferred_subject_id
        );
        setSubjectId(preferred?.id ?? data[0]?.id ?? "");
      })
      .catch(() => {
        if (!cancelled) setSubjects([]);
      });

    return () => {
      cancelled = true;
    };
  }, [boardId, classId, user?.preferred_subject_id]);

  const handleSaveSelection = async () => {
    if (!boardId || !classId || !subjectId) return;
    setSavingSelection(true);
    setStatusMessage(null);
    setError(null);
    try {
      const updatedUser = await api.updatePreferences({
        preferred_board_id: Number(boardId),
        preferred_class_id: Number(classId),
        preferred_subject_id: Number(subjectId),
      });
      setUser(updatedUser);
      const updatedSummary = await api.getDashboardSummary();
      setSummary(updatedSummary);
      setStatusMessage("Study selection saved to your profile.");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not save your study selection."
      );
    } finally {
      setSavingSelection(false);
    }
  };

  const selectedBoard = boards.find((b) => b.id === Number(boardId));
  const selectedClass = classes.find((c) => c.id === Number(classId));
  const selectedSubject = subjects.find((s) => s.id === Number(subjectId));

  const hasUnsavedChanges =
    Boolean(boardId && classId && subjectId) &&
    (Number(boardId) !== user?.preferred_board_id ||
      Number(classId) !== user?.preferred_class_id ||
      Number(subjectId) !== user?.preferred_subject_id);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl bg-slate-200/70"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Welcome header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
              Student Dashboard
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Welcome back, {summary?.user_name || user?.full_name}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Your workspace is set up with live database storage and isolated
              board configurations. Select your education board, class, and
              subject below.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
              Database: {summary?.database_engine?.toUpperCase() || "SQLITE"}
            </span>
            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
              Phase {summary?.current_phase ?? 1} Active
            </span>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Honest dataset notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
        <InfoIcon className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div className="text-sm leading-6">
          <p className="font-semibold">Honest Dataset Status</p>
          <p className="text-amber-800">
            {summary?.data_status_notice ||
              "No official syllabuses, examination blueprints, or previous-year question papers have been uploaded yet."}
          </p>
        </div>
      </div>

      {/* Real statistics grounded in DB */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Supported Boards</p>
            <BookOpenIcon className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {summary?.supported_boards_count ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">TN State, CBSE, ICSE</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Verified Syllabuses</p>
            <SparklesIcon className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {summary?.verified_syllabuses_count ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary?.verified_blueprints_count ?? 0} verified blueprint(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">PYQ Papers Uploaded</p>
            <LibraryIcon className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {summary?.pyq_papers_uploaded ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Dataset currently empty</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Generated Papers</p>
            <DocumentIcon className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {summary?.generated_papers_count ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Saved to your paper history</p>
        </div>
      </section>

      {/* Main 2-column grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Board / Class / Subject Selector */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Board &amp; Subject Selection
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Each board keeps its own classes, subjects, syllabus, and exam pattern.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="dash-board"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Education Board
              </label>
              <select
                id="dash-board"
                value={boardId}
                onChange={(e) => {
                  const next = e.target.value ? Number(e.target.value) : "";
                  setStatusMessage(null);
                  setBoardId(next);
                  if (!next) {
                    setClasses([]);
                    setClassId("");
                    setSubjects([]);
                    setSubjectId("");
                  }
                }}
                className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
                htmlFor="dash-class"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Class
              </label>
              <select
                id="dash-class"
                value={classId}
                onChange={(e) => {
                  const next = e.target.value ? Number(e.target.value) : "";
                  setStatusMessage(null);
                  setClassId(next);
                  if (!next) {
                    setSubjects([]);
                    setSubjectId("");
                  }
                }}
                className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
                htmlFor="dash-subject"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Subject
              </label>
              <select
                id="dash-subject"
                value={subjectId}
                onChange={(e) => {
                  setStatusMessage(null);
                  setSubjectId(e.target.value ? Number(e.target.value) : "");
                }}
                className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-sm text-slate-700">
              <span className="font-medium text-slate-900">Active selection:</span>{" "}
              {selectedBoard?.short_name || "—"} &middot;{" "}
              {selectedClass?.name || "—"} &middot;{" "}
              {selectedSubject?.name || "—"}
            </div>
            <button
              type="button"
              onClick={handleSaveSelection}
              disabled={savingSelection || !hasUnsavedChanges}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {savingSelection
                ? "Saving..."
                : hasUnsavedChanges
                ? "Save Selection"
                : "Saved"}
            </button>
          </div>

          {statusMessage && (
            <p className="mt-3 text-sm font-medium text-emerald-700">
              {statusMessage}
            </p>
          )}

          {/* Subject readiness overview */}
          {selectedSubject && (
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-medium text-slate-500">Official Syllabus</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {selectedSubject.has_verified_syllabus
                    ? "Verified"
                    : "Pending upload"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-medium text-slate-500">Exam Blueprint</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {selectedSubject.has_verified_blueprint
                    ? "Verified"
                    : "Pending upload"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-medium text-slate-500">Verified PYQs</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {selectedSubject.pyq_count} papers
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Quick Generation panel */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <SparklesIcon className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Question Paper Generation
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Generate a paper using a verified syllabus, blueprint and approved questions.
            </p>
          </div>
          <div className="mt-6 space-y-2.5">
            <Link
              href="/generate"
              className="flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Generate Question Paper
            </Link>
            <Link
              href="/pyq-library"
              className="flex w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Open PYQ Library
            </Link>
          </div>
        </section>
      </div>

      {/* Bottom 2-column empty-state panels */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Recently Generated Papers
            </h2>
            <Link
              href="/papers"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View all
            </Link>
          </div>
          {summary?.recent_papers.length ? <div className="mt-5 space-y-2">
            {summary.recent_papers.map(p => <Link key={p.id} href="/papers"
              className="block rounded-lg bg-slate-50 p-3 text-indigo-700">{p.title} · #{p.id}</Link>)}
          </div> : <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center">
            <DocumentIcon className="mx-auto h-7 w-7 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No question papers generated yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Your saved papers and answer keys will appear here.
            </p>
          </div>}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              PYQ Analysis &amp; Performance
            </h2>
            <Link
              href="/analysis"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Details
            </Link>
          </div>
          <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center">
            <ChartIcon className="mx-auto h-7 w-7 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No historical analysis available yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              We never show fabricated statistics. Upload and verify real papers in Phase 3 to unlock trend analysis.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
