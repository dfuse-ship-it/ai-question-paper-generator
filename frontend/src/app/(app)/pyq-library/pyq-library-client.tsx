"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import type {
  EducationBoard,
  PyqPaper,
  PyqPaperDetail,
  SchoolClass,
  Subject,
} from "@/lib/types";
import { DocumentIcon, LibraryIcon } from "@/components/Icons";

export default function PyqLibraryClient() {
  const { user } = useAuth();

  const [boards, setBoards] = useState<EducationBoard[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const [boardId, setBoardId] = useState<number | "">("");
  const [classId, setClassId] = useState<number | "">("");
  const [subjectId, setSubjectId] = useState<number | "">("");
  const [search, setSearch] = useState("");

  const [papers, setPapers] = useState<PyqPaper[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<PyqPaperDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadYear, setUploadYear] = useState(String(new Date().getFullYear()));
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getBoards()
      .then((data) => {
        if (active) setBoards(data);
      })
      .catch(() => {
        if (active) setBoards([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!boardId) return;
    let active = true;
    api
      .getClasses(Number(boardId))
      .then((data) => {
        if (active) setClasses(data);
      })
      .catch(() => {
        if (active) setClasses([]);
      });
    return () => {
      active = false;
    };
  }, [boardId]);

  useEffect(() => {
    if (!boardId || !classId) return;
    let active = true;
    api
      .getSubjects(Number(boardId), Number(classId))
      .then((data) => {
        if (active) setSubjects(data);
      })
      .catch(() => {
        if (active) setSubjects([]);
      });
    return () => {
      active = false;
    };
  }, [boardId, classId]);

  useEffect(() => {
    let active = true;
    api
      .listPyqPapers({
        board_id: boardId ? Number(boardId) : undefined,
        class_id: classId ? Number(classId) : undefined,
        subject_id: subjectId ? Number(subjectId) : undefined,
        search: search.trim() || undefined,
      })
      .then((data) => {
        if (active) setPapers(data);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError ? err.message : "Could not load PYQ library."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [boardId, classId, subjectId, search]);

  const handleOpenDetail = async (paperId: number) => {
    setError(null);
    try {
      const detail = await api.getPyqPaperDetail(paperId);
      setSelectedDetail(detail);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load paper.");
    }
  };

  const handlePrivateUpload = async (event: React.FormEvent) => {
    event.preventDefault();
    const targetBoard = boardId || user?.preferred_board_id;
    const targetClass = classId || user?.preferred_class_id;
    const targetSubject = subjectId || user?.preferred_subject_id;
    if (!targetBoard || !targetClass || !targetSubject) {
      setError("Please select a board, class, and subject before uploading.");
      return;
    }
    if (!uploadFile || !uploadTitle.trim()) {
      setError("Please enter a paper title and choose a PDF or photo file.");
      return;
    }
    setError(null);
    setUploading(true);
    setUploadStatus("Uploading and classifying questions with AI...");
    try {
      const fd = new FormData();
      fd.append("file", uploadFile);
      fd.append("board_id", String(targetBoard));
      fd.append("class_id", String(targetClass));
      fd.append("subject_id", String(targetSubject));
      fd.append("title", uploadTitle.trim());
      fd.append("academic_year", uploadYear.trim() || "2025");
      const uploaded = await api.uploadPrivatePyq(fd);
      const analyzed = await api.analyzePrivatePyq(uploaded.id);
      setUploadStatus(
        `Extracted ${analyzed.extracted_count} question(s) using ${analyzed.classification_engine}.`
      );
      setUploadTitle("");
      setUploadFile(null);
      const refreshed = await api.listPyqPapers({
        board_id: boardId ? Number(boardId) : undefined,
        class_id: classId ? Number(classId) : undefined,
        subject_id: subjectId ? Number(subjectId) : undefined,
        search: search.trim() || undefined,
      });
      setPapers(refreshed);
      await handleOpenDetail(uploaded.id);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Upload or AI analysis failed."
      );
      setUploadStatus(null);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-text-primary">
            Previous-year question paper library
          </h1>
          <p className="mt-1 text-[13px] text-text-secondary">
            Browse verified papers or upload your own PDF or photo for AI classification.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowUpload((prev) => !prev)}
            className="h-8 rounded-md border border-border-subtle bg-surface px-3 text-[12px] font-medium text-text-primary hover:border-border-strong hover:bg-surface-elevated"
          >
            {showUpload ? "Close upload" : "Upload QP (PDF / photo)"}
          </button>
          {user?.role === "admin" && (
            <Link
              href="/admin/pyq"
              className="inline-flex h-8 items-center rounded-md bg-accent px-3 text-[12px] font-medium text-white hover:bg-accent-hover"
            >
              Upload &amp; review PYQs
            </Link>
          )}
        </div>
      </div>

      {showUpload && (
        <form
          onSubmit={handlePrivateUpload}
          className="space-y-3 rounded-xl border border-border-subtle bg-surface p-4"
        >
          <div>
            <h2 className="text-[13px] font-semibold text-text-primary">
              Upload your question paper (PDF or photo)
            </h2>
            <p className="text-[12px] text-text-secondary">
              Private to your account. AI opens the PDF or photo and classifies
              questions against your selected syllabus.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="Paper title (e.g. Half-Yearly 2025)"
              className="h-8 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
            <input
              type="text"
              required
              value={uploadYear}
              onChange={(e) => setUploadYear(e.target.value)}
              placeholder="Year (e.g. 2025)"
              className="h-8 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
            <input
              type="file"
              required
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
              className="h-8 rounded-md border border-border-subtle bg-bg-secondary px-2.5 py-1 text-[12px] text-text-secondary"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={uploading}
              className="h-8 rounded-md bg-accent px-3.5 text-[12px] font-medium text-white hover:bg-accent-hover disabled:opacity-50"
            >
              {uploading ? "Analyzing with AI..." : "Upload & classify"}
            </button>
            {uploadStatus && (
              <span className="text-[12px] font-medium text-accent">
                {uploadStatus}
              </span>
            )}
          </div>
        </form>
      )}

      {error && (
        <div className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
          {error}
        </div>
      )}

      {/* Search & Filters */}
      <section className="grid gap-3 rounded-xl border border-border-subtle bg-surface p-3.5 sm:grid-cols-4">
        <select
          value={boardId}
          onChange={(e) => {
            const next = e.target.value ? Number(e.target.value) : "";
            setBoardId(next);
            setClassId("");
            setSubjectId("");
            if (!next) {
              setClasses([]);
              setSubjects([]);
            }
          }}
          className="h-8 rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
        >
          <option value="">All boards</option>
          {boards.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={classId}
          disabled={!boardId}
          onChange={(e) => {
            const next = e.target.value ? Number(e.target.value) : "";
            setClassId(next);
            setSubjectId("");
            if (!next) setSubjects([]);
          }}
          className="h-8 rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary disabled:opacity-50 focus:border-accent focus:outline-none"
        >
          <option value="">All classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={subjectId}
          disabled={!classId}
          onChange={(e) =>
            setSubjectId(e.target.value ? Number(e.target.value) : "")
          }
          className="h-8 rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary disabled:opacity-50 focus:border-accent focus:outline-none"
        >
          <option value="">All subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title or source..."
          className="h-8 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
        />
      </section>

      {loading ? (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="h-32 animate-pulse rounded-xl bg-surface-elevated" />
          <div className="h-32 animate-pulse rounded-xl bg-surface-elevated" />
        </div>
      ) : papers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-subtle bg-surface p-10 text-center">
          <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface-elevated text-text-muted">
            <LibraryIcon className="h-4 w-4" />
          </div>
          <h2 className="mt-3 text-[14px] font-medium text-text-primary">
            PYQ dataset is empty
          </h2>
          <p className="mx-auto mt-1 max-w-md text-[13px] text-text-secondary">
            No verified previous-year question papers match your current filters.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {papers.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between rounded-xl border border-border-subtle bg-surface p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <DocumentIcon className="h-4 w-4 shrink-0 text-accent" />
                    <h2 className="text-[14px] font-medium text-text-primary">
                      {p.title}
                    </h2>
                  </div>
                  <span className="shrink-0 rounded-md bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                    {p.academic_year}
                  </span>
                </div>
                <p className="mt-1.5 text-[12px] text-text-secondary">
                  {p.board_name} · {p.class_name} · {p.subject_name}
                </p>
                <p className="mt-0.5 text-[11px] text-text-muted">
                  Source: {p.source_name} · {p.page_count} page(s) ·{" "}
                  {p.approved_question_count} approved question(s)
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenDetail(p.id)}
                  className="h-7 rounded-md bg-accent px-3 text-[12px] font-medium text-white hover:bg-accent-hover"
                >
                  View questions
                </button>
                <button
                  type="button"
                  onClick={() => api.openPyqPdfInNewTab(p.id)}
                  className="h-7 rounded-md border border-border-subtle bg-transparent px-3 text-[12px] font-medium text-text-secondary hover:border-border-strong hover:text-text-primary"
                >
                  Open PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedDetail && (
        <section className="space-y-4 rounded-xl border border-border-strong bg-surface p-5">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <div>
              <h2 className="text-[15px] font-semibold text-text-primary">
                {selectedDetail.title} — Extracted questions
              </h2>
              <p className="text-[12px] text-text-muted">
                {selectedDetail.board_name} · {selectedDetail.class_name} ·{" "}
                {selectedDetail.subject_name} ({selectedDetail.academic_year})
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDetail(null)}
              className="text-[12px] font-medium text-text-muted hover:text-text-primary"
            >
              Close
            </button>
          </div>
          {selectedDetail.extracted_questions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border-subtle p-6 text-center text-[13px] text-text-muted">
              No questions have been extracted or approved for this paper yet.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle rounded-lg border border-border-subtle bg-bg-secondary">
              {selectedDetail.extracted_questions.map((q) => (
                <div key={q.id} className="p-3.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-semibold text-text-primary">
                      {q.section_code ? `${q.section_code} · ` : ""}Q
                      {q.question_number}
                    </span>
                    <span className="rounded bg-surface-elevated px-2 py-0.5 text-text-secondary">
                      {q.question_type} · {q.marks}m
                    </span>
                    {q.chapter_name && (
                      <span className="rounded bg-accent-soft px-2 py-0.5 text-accent">
                        {q.chapter_name}
                      </span>
                    )}
                    <span className="rounded bg-surface-elevated px-2 py-0.5 text-text-muted">
                      {q.difficulty} · {q.competency}
                    </span>
                    {q.is_out_of_syllabus && (
                      <span className="rounded bg-danger-soft px-2 py-0.5 font-medium text-danger">
                        Out of syllabus
                      </span>
                    )}
                  </div>
                  {q.syllabus_match_note && (
                    <p className="mt-1 text-[11px] text-text-muted">
                      {q.syllabus_match_note}
                    </p>
                  )}
                  <p className="mt-2 text-[13px] text-text-primary">
                    {q.question_text}
                  </p>
                  {q.options_json && q.options_json.length > 0 && (
                    <ul className="mt-2 grid gap-1 pl-4 text-[12px] text-text-secondary sm:grid-cols-2">
                      {q.options_json.map((opt, idx) => (
                        <li key={idx}>{opt}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
