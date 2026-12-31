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
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
            Verified PYQ Library
          </span>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Previous-Year Question Paper Library
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse verified official question papers and approved extracted
            questions separated cleanly by board, class, subject, and year.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowUpload((prev) => !prev)}
            className="rounded-xl border border-indigo-300 bg-white px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
          >
            {showUpload ? "Close Upload" : "Upload Your QP (PDF / Photo)"}
          </button>
          {user?.role === "admin" && (
            <Link
              href="/admin/pyq"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Upload &amp; Review PYQs
            </Link>
          )}
        </div>
      </div>

      {showUpload && (
        <form
          onSubmit={handlePrivateUpload}
          className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Upload Your Question Paper (PDF or Photo)
            </h2>
            <p className="text-xs text-slate-600">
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
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={uploadYear}
              onChange={(e) => setUploadYear(e.target.value)}
              placeholder="Year (e.g. 2025)"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <input
              type="file"
              required
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={uploading}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {uploading ? "Analyzing with AI..." : "Upload & Classify"}
            </button>
            {uploadStatus && (
              <span className="text-xs font-medium text-indigo-700">
                {uploadStatus}
              </span>
            )}
          </div>
        </form>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Search & Filters */}
      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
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
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Boards</option>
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
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
        >
          <option value="">All Classes</option>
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
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
        >
          <option value="">All Subjects</option>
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
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
      </section>

      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70" />
      ) : papers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <LibraryIcon className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            PYQ dataset is currently empty
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
            No verified previous-year question papers match your current filters.
            We never invent previous-year papers — an administrator must upload
            and verify official PDFs first.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {papers.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <DocumentIcon className="h-5 w-5 shrink-0 text-indigo-600" />
                    <h2 className="text-sm font-semibold text-slate-900">
                      {p.title}
                    </h2>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {p.academic_year}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  {p.board_name} &middot; {p.class_name} &middot; {p.subject_name}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Source: {p.source_name} &middot; {p.page_count} page(s) &middot;{" "}
                  {p.approved_question_count} approved question(s)
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenDetail(p.id)}
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  View Questions
                </button>
                <button
                  type="button"
                  onClick={() => api.openPyqPdfInNewTab(p.id)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Open PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedDetail && (
        <section className="space-y-4 rounded-2xl border border-indigo-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {selectedDetail.title} — Approved Questions
              </h2>
              <p className="text-xs text-slate-500">
                {selectedDetail.board_name} &middot; {selectedDetail.class_name}{" "}
                &middot; {selectedDetail.subject_name} ({selectedDetail.academic_year})
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDetail(null)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>
          {selectedDetail.extracted_questions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              No questions have been approved for this paper yet.
            </p>
          ) : (
            <div className="space-y-3">
              {selectedDetail.extracted_questions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900">
                      {q.section_code ? `${q.section_code} · ` : ""}Q
                      {q.question_number}
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-slate-700">
                      {q.question_type} &middot; {q.marks}m
                    </span>
                    {q.chapter_name && (
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">
                        {q.chapter_name}
                      </span>
                    )}
                    <span className="rounded-full bg-white px-2 py-0.5 text-slate-600">
                      {q.difficulty} &middot; {q.competency}
                    </span>
                    {q.is_out_of_syllabus && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 font-medium text-red-700">
                        Out of Syllabus
                      </span>
                    )}
                  </div>
                  {q.syllabus_match_note && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      {q.syllabus_match_note}
                    </p>
                  )}
                  <p className="mt-2 text-sm text-slate-800">{q.question_text}</p>
                  {q.options_json && q.options_json.length > 0 && (
                    <ul className="mt-2 grid gap-1 pl-4 text-xs text-slate-600 sm:grid-cols-2">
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
