"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import { EmptyState, Reveal, Skeleton, SpotlightCard } from "@/components/ui";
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
      <div className="mx-auto max-w-5xl space-y-5">
        <Skeleton className="h-24 rounded-xl" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Welcome header */}
      <Reveal immediate>
        <SpotlightCard
          as="section"
          className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h1 className="text-[22px] font-semibold text-text-primary">
              Welcome back, {summary?.user_name || user?.full_name}
            </h1>
            <p className="mt-1 text-[13px] text-text-secondary">
              Isolated board configurations with live syllabus and PYQ storage.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="pf-glass inline-flex items-center rounded-md border border-border-subtle bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-text-secondary">
              {summary?.database_engine?.toUpperCase() || "SQLITE"}
            </span>
            <span className="inline-flex items-center rounded-md bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent">
              Phase {summary?.current_phase ?? 1}
            </span>
          </div>
        </SpotlightCard>
      </Reveal>

      {error && (
        <div className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
          {error}
        </div>
      )}

      {/* Dataset status notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-[13px] text-warning">
        <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <span className="font-medium">Dataset status: </span>
          <span className="text-text-secondary">
            {summary?.data_status_notice ||
              "No official syllabuses, examination blueprints, or previous-year question papers have been uploaded yet."}
          </span>
        </div>
      </div>

      {/* Metrics */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Supported boards",
            value: summary?.supported_boards_count ?? 0,
            sub: "TN State, CBSE, ICSE",
            icon: BookOpenIcon,
          },
          {
            label: "Verified syllabuses",
            value: summary?.verified_syllabuses_count ?? 0,
            sub: `${summary?.verified_blueprints_count ?? 0} verified blueprint(s)`,
            icon: SparklesIcon,
          },
          {
            label: "PYQ papers",
            value: summary?.pyq_papers_uploaded ?? 0,
            sub: "Verified & private uploads",
            icon: LibraryIcon,
          },
          {
            label: "Generated papers",
            value: summary?.generated_papers_count ?? 0,
            sub: "Saved to history",
            icon: DocumentIcon,
          },
        ].map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <Reveal key={stat.label} immediate delay={60 + idx * 45}>
              <SpotlightCard className="p-4">
                <div className="flex items-center justify-between">
                  <p className="text-[12px] font-medium text-text-secondary">
                    {stat.label}
                  </p>
                  <Icon className="h-4 w-4 text-text-muted" />
                </div>
                <p className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-text-primary">
                  {stat.value}
                </p>
                <p className="mt-0.5 text-[11px] text-text-muted">{stat.sub}</p>
              </SpotlightCard>
            </Reveal>
          );
        })}
      </section>

      {/* Main 2-column grid */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Board / Class / Subject Selector */}
        <section className="rounded-xl border border-border-subtle bg-surface p-5 lg:col-span-2">
          <h2 className="text-[15px] font-semibold text-text-primary">
            Board &amp; subject selection
          </h2>
          <p className="mt-0.5 text-[12px] text-text-secondary">
            Each board keeps its own classes, subjects, syllabus, and exam pattern.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="dash-board"
                className="block text-[12px] font-medium text-text-secondary"
              >
                Education board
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
                htmlFor="dash-class"
                className="block text-[12px] font-medium text-text-secondary"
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
                htmlFor="dash-subject"
                className="block text-[12px] font-medium text-text-secondary"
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

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-subtle bg-bg-secondary px-3.5 py-2.5">
            <div className="text-[12px] text-text-secondary">
              <span className="font-medium text-text-primary">Active: </span>
              {selectedBoard?.short_name || "—"} · {selectedClass?.name || "—"} ·{" "}
              {selectedSubject?.name || "—"}
            </div>
            <button
              type="button"
              onClick={handleSaveSelection}
              disabled={savingSelection || !hasUnsavedChanges}
              className="h-8 rounded-md bg-accent px-3 text-[12px] font-medium text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              {savingSelection
                ? "Saving..."
                : hasUnsavedChanges
                  ? "Save selection"
                  : "Saved"}
            </button>
          </div>

          {statusMessage && (
            <p className="mt-2.5 text-[12px] font-medium text-success">
              {statusMessage}
            </p>
          )}

          {selectedSubject && (
            <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
              <div className="rounded-lg border border-border-subtle bg-bg-secondary p-3">
                <p className="text-[11px] text-text-muted">Official syllabus</p>
                <p className="mt-1 text-[13px] font-medium text-text-primary">
                  {selectedSubject.has_verified_syllabus
                    ? "Verified"
                    : "Pending upload"}
                </p>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-secondary p-3">
                <p className="text-[11px] text-text-muted">Exam blueprint</p>
                <p className="mt-1 text-[13px] font-medium text-text-primary">
                  {selectedSubject.has_verified_blueprint
                    ? "Verified"
                    : "Pending upload"}
                </p>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-secondary p-3">
                <p className="text-[11px] text-text-muted">Verified PYQs</p>
                <p className="mt-1 text-[13px] font-medium text-text-primary">
                  {selectedSubject.pyq_count} papers
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Quick Generation panel */}
        <SpotlightCard
          as="section"
          className="flex flex-col justify-between p-5"
        >
          <div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <SparklesIcon className="h-4 w-4" />
            </div>
            <h2 className="mt-3.5 text-[15px] font-semibold text-text-primary">
              Question paper generation
            </h2>
            <p className="mt-1 text-[13px] text-text-secondary">
              Generate a paper using a verified syllabus, blueprint, and approved
              questions.
            </p>
          </div>
          <div className="mt-5 space-y-2">
            <Link
              href="/generate"
              className="flex h-9 w-full items-center justify-center rounded-md bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover"
            >
              Generate question paper
            </Link>
            <Link
              href="/pyq-library"
              className="flex h-9 w-full items-center justify-center rounded-md border border-border-subtle bg-transparent px-4 text-[13px] font-medium text-text-primary hover:bg-surface-hover"
            >
              Open PYQ library
            </Link>
          </div>
        </SpotlightCard>
      </div>

      {/* Bottom 2-column panels */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-border-subtle bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold text-text-primary">
              Recently generated papers
            </h2>
            <Link
              href="/papers"
              className="text-[12px] font-medium text-accent hover:text-accent-hover"
            >
              View all
            </Link>
          </div>
          {summary?.recent_papers.length ? (
            <div className="mt-3 divide-y divide-border-subtle rounded-lg border border-border-subtle bg-bg-secondary">
              {summary.recent_papers.map((p) => (
                <Link
                  key={p.id}
                  href="/papers"
                  className="flex items-center justify-between px-3.5 py-2.5 text-[13px] text-text-primary hover:bg-surface-hover"
                >
                  <span>{p.title}</span>
                  <span className="text-[12px] text-text-muted">#{p.id}</span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-4">
              <EmptyState
                icon={<DocumentIcon className="h-4 w-4" />}
                title="No question papers yet"
                description="Your saved papers and answer keys will appear here."
              />
            </div>
          )}
        </section>

        <section className="rounded-xl border border-border-subtle bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold text-text-primary">
              PYQ analysis &amp; performance
            </h2>
            <Link
              href="/analysis"
              className="text-[12px] font-medium text-accent hover:text-accent-hover"
            >
              Details
            </Link>
          </div>
          <div className="mt-4">
            <EmptyState
              icon={<ChartIcon className="h-4 w-4" />}
              title="View syllabus trend analysis"
              description="Explore year-normalized frequency and marks from verified papers."
              action={
                <Link
                  href="/analysis"
                  className="inline-flex h-8 items-center rounded-md border border-border-subtle bg-surface-elevated px-3 text-[12px] font-medium text-text-primary hover:border-border-strong"
                >
                  Open analysis
                </Link>
              }
            />
          </div>
        </section>
      </div>
    </div>
  );
}
