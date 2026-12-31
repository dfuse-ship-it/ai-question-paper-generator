"use client";

import React, { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type {
  Chapter,
  CompetencyLevel,
  DifficultyLevel,
  EducationBoard,
  ExtractedQuestion,
  LicenseType,
  PyqPaper,
  PyqPaperDetail,
  SchoolClass,
  Subject,
  SyllabusSummary,
} from "@/lib/types";

const QUESTION_TYPES = [
  "MCQ",
  "Fill in the Blanks",
  "Very Short Answer",
  "Short Answer",
  "Long Answer",
  "Numerical",
  "Case-Based",
  "Application-Based",
  "Diagram-Based",
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function PyqAdminClient() {
  const [boards, setBoards] = useState<EducationBoard[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [syllabuses, setSyllabuses] = useState<SyllabusSummary[]>([]);
  const [papers, setPapers] = useState<PyqPaper[]>([]);
  const [selectedPaper, setSelectedPaper] = useState<PyqPaperDetail | null>(null);
  const [syllabusChapters, setSyllabusChapters] = useState<Chapter[]>([]);

  // Upload form state
  const [boardId, setBoardId] = useState<number | "">("");
  const [classId, setClassId] = useState<number | "">("");
  const [subjectId, setSubjectId] = useState<number | "">("");
  const [syllabusId, setSyllabusId] = useState<number | "">("");
  const [title, setTitle] = useState("");
  const [academicYear, setAcademicYear] = useState("2024");
  const [examType, setExamType] = useState("public_exam");
  const [documentKind, setDocumentKind] = useState<"question_paper" | "marking_scheme">(
    "question_paper"
  );
  const [sourceName, setSourceName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [licenseType, setLicenseType] = useState<LicenseType>("official_public");
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  // Manual question add state
  const [mNum, setMNum] = useState("1");
  const [mSection, setMSection] = useState("Part I");
  const [mText, setMText] = useState("");
  const [mType, setMType] = useState("Short Answer");
  const [mMarks, setMMarks] = useState(2);
  const [mPage, setMPage] = useState(1);

  // Inline editing state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<ExtractedQuestion>>({});

  const [busyId, setBusyId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reloadPapers = async () => {
    const data = await api.admin.listPyqPapers();
    setPapers(data);
  };

  const openReviewQueue = async (paperId: number) => {
    setError(null);
    setEditingId(null);
    try {
      const detail = await api.admin.getPyqPaperDetail(paperId);
      setSelectedPaper(detail);

      // Load chapters for this paper's syllabus (or latest verified for board/class/subject)
      const matchingSyl =
        syllabuses.find((s) => s.id === detail.syllabus_id) ||
        syllabuses.find(
          (s) =>
            s.board_id === detail.board_id &&
            s.class_id === detail.class_id &&
            s.subject_id === detail.subject_id &&
            s.verification_status === "verified"
        );
      if (matchingSyl) {
        const sylDetail = await api.admin.getSyllabusDetail(matchingSyl.id);
        setSyllabusChapters(
          sylDetail.chapters.filter((ch) => !ch.is_deleted_from_syllabus)
        );
      } else {
        setSyllabusChapters([]);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load paper.");
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.admin.listBoards(),
      api.admin.listClasses(),
      api.admin.listSubjects(),
      api.admin.listSyllabuses(),
      api.admin.listPyqPapers(),
    ])
      .then(([bData, cData, sData, sylData, pData]) => {
        if (!active) return;
        setBoards(bData);
        setClasses(cData);
        setSubjects(sData);
        setSyllabuses(sylData);
        setPapers(pData);

        const defBoard = bData.find((b) => b.is_prototype_default) || bData[0];
        if (defBoard) {
          setBoardId(defBoard.id);
          const firstClass = cData.find((c) => c.board_id === defBoard.id);
          if (firstClass) {
            setClassId(firstClass.id);
            const firstSub = sData.find(
              (s) =>
                s.board_id === defBoard.id && s.class_id === firstClass.id
            );
            if (firstSub) setSubjectId(firstSub.id);
          }
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : "Failed to load data.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredClasses = classes.filter((c) => c.board_id === Number(boardId));
  const filteredSubjects = subjects.filter(
    (s) => s.board_id === Number(boardId) && s.class_id === Number(classId)
  );
  const filteredSyllabuses = syllabuses.filter(
    (s) =>
      s.board_id === Number(boardId) &&
      s.class_id === Number(classId) &&
      s.subject_id === Number(subjectId)
  );

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfFile || !boardId || !classId || !subjectId) {
      setError("Please select a PDF file and board/class/subject.");
      return;
    }
    setUploading(true);
    setMessage(null);
    setWarning(null);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", pdfFile);
      fd.append("board_id", String(boardId));
      fd.append("class_id", String(classId));
      fd.append("subject_id", String(subjectId));
      if (syllabusId) fd.append("syllabus_id", String(syllabusId));
      fd.append("title", title);
      fd.append("academic_year", academicYear);
      fd.append("exam_type", examType);
      fd.append("document_kind", documentKind);
      fd.append("source_name", sourceName);
      if (sourceUrl) fd.append("source_url", sourceUrl);
      fd.append("license_type", licenseType);

      const created = await api.admin.uploadPyqPdf(fd);
      setTitle("");
      setSourceName("");
      setSourceUrl("");
      setPdfFile(null);
      await reloadPapers();
      setMessage(
        `Uploaded "${created.title}" (${created.page_count} page(s)). Click "Analyze PDF" to extract and classify questions.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleAnalyze = async (paperId: number) => {
    setBusyId(paperId);
    setMessage(null);
    setWarning(null);
    setError(null);
    try {
      const res = await api.admin.analyzePyqPaper(paperId, true);
      await reloadPapers();
      await openReviewQueue(paperId);
      if (res.warning) setWarning(res.warning);
      setMessage(
        `Analysis complete (${res.extraction_method} / ${res.classification_engine}): extracted ${res.extracted_count} question(s) for review.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Analysis failed.");
    } finally {
      setBusyId(null);
    }
  };

  const startEdit = (q: ExtractedQuestion) => {
    setEditingId(q.id);
    setEditDraft({
      section_code: q.section_code ?? "",
      question_number: q.question_number,
      question_text: q.question_text,
      question_type: q.question_type,
      marks: q.marks,
      chapter_id: q.chapter_id,
      topic: q.topic ?? "",
      sub_topic: q.sub_topic ?? "",
      difficulty: q.difficulty,
      competency: q.competency,
      answer_text: q.answer_text ?? "",
      source_page: q.source_page ?? 1,
    });
  };

  const saveEdit = async (questionId: number) => {
    if (!selectedPaper) return;
    setError(null);
    try {
      await api.admin.updateExtractedQuestion(questionId, editDraft);
      setEditingId(null);
      await reloadPapers();
      await openReviewQueue(selectedPaper.id);
      setMessage("Question updated and marked as human_edited.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save edits.");
    }
  };

  const handleBulkApprovePending = async () => {
    if (!selectedPaper) return;
    const pendingIds = selectedPaper.extracted_questions
      .filter((q) => q.verification_status === "pending_review")
      .map((q) => q.id);
    if (pendingIds.length === 0) return;

    setError(null);
    try {
      const res = await api.admin.bulkReviewQuestions(pendingIds, "approved");
      await reloadPapers();
      await openReviewQueue(selectedPaper.id);
      setMessage(`Approved ${res.updated_count} pending question(s).`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Bulk approval failed.");
    }
  };

  const handleAddManualQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPaper) return;
    setError(null);
    try {
      await api.admin.addManualQuestion(selectedPaper.id, {
        section_code: mSection || null,
        question_number: mNum,
        question_text: mText,
        question_type: mType,
        marks: Number(mMarks),
        source_page: Number(mPage),
      });
      setMText("");
      setMNum(String(Number(mNum) + 1 || 1));
      await reloadPapers();
      await openReviewQueue(selectedPaper.id);
      setMessage("Manual question added to review queue.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to add question.");
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <span className="inline-flex items-center rounded-md border border-accent/20 bg-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-accent">
          PDF extraction &amp; human review queue
        </span>
        <h1 className="mt-2 text-[22px] font-semibold tracking-tight text-text-primary">
          PYQ upload &amp; question review
        </h1>
        <p className="mt-1 text-[13px] text-text-secondary">
          Upload official question papers or marking schemes (PDF), extract text
          with PyMuPDF, detect scanned pages, classify questions, and approve
          them before they appear in the student library.
        </p>
      </div>

      {message && (
        <div className="rounded-lg border border-success/25 bg-success-soft px-3.5 py-2.5 text-[13px] text-success">
          {message}
        </div>
      )}
      {warning && (
        <div className="rounded-lg border border-warning/25 bg-warning-soft px-3.5 py-2.5 text-[13px] text-warning">
          {warning}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger">
          {error}
        </div>
      )}

      {/* Upload Form */}
      <form
        onSubmit={handleUpload}
        className="space-y-4 rounded-xl border border-border-subtle bg-surface p-5"
      >
        <h2 className="text-[14px] font-medium text-text-primary">
          Upload question paper / marking scheme PDF
        </h2>

        <div className="grid gap-3 sm:grid-cols-3">
          <select
            required
            value={boardId}
            onChange={(e) => {
              const nextBoard = Number(e.target.value);
              setBoardId(nextBoard);
              const firstClass = classes.find((c) => c.board_id === nextBoard);
              setClassId(firstClass?.id ?? "");
              const firstSub = firstClass
                ? subjects.find(
                    (s) => s.board_id === nextBoard && s.class_id === firstClass.id
                  )
                : undefined;
              setSubjectId(firstSub?.id ?? "");
              setSyllabusId("");
            }}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
          >
            {boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            required
            value={classId}
            onChange={(e) => {
              const nextClass = Number(e.target.value);
              setClassId(nextClass);
              const firstSub = subjects.find(
                (s) => s.board_id === Number(boardId) && s.class_id === nextClass
              );
              setSubjectId(firstSub?.id ?? "");
              setSyllabusId("");
            }}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
          >
            {filteredClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            required
            value={subjectId}
            onChange={(e) => {
              setSubjectId(Number(e.target.value));
              setSyllabusId("");
            }}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
          >
            {filteredSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <input
            required
            placeholder="Paper title (e.g., TN 10th Science Public Exam 2024)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:col-span-2"
          />
          <input
            required
            placeholder="Year (e.g., 2024)"
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <select
            value={examType}
            onChange={(e) => setExamType(e.target.value)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
          >
            <option value="public_exam">Public exam</option>
            <option value="half_yearly">Half yearly</option>
            <option value="quarterly">Quarterly</option>
            <option value="revision_test">Revision test</option>
            <option value="model_paper">Model paper</option>
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <select
            value={documentKind}
            onChange={(e) =>
              setDocumentKind(e.target.value as "question_paper" | "marking_scheme")
            }
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
          >
            <option value="question_paper">Question paper</option>
            <option value="marking_scheme">Marking scheme</option>
          </select>
          <select
            value={licenseType}
            onChange={(e) => setLicenseType(e.target.value as LicenseType)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
          >
            <option value="official_public">Official public</option>
            <option value="open_license">Open license</option>
            <option value="licensed">Licensed</option>
            <option value="private_upload">Private (admin/owner only)</option>
          </select>
          <input
            required
            placeholder="Source name (e.g., DGE Tamil Nadu)"
            value={sourceName}
            onChange={(e) => setSourceName(e.target.value)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <select
            value={syllabusId}
            onChange={(e) =>
              setSyllabusId(e.target.value ? Number(e.target.value) : "")
            }
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
          >
            <option value="">Auto-match verified syllabus</option>
            {filteredSyllabuses.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-dashed border-border-subtle bg-bg-secondary p-4">
          <input
            required
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
            className="text-[13px] text-text-secondary file:mr-4 file:rounded-md file:border-0 file:bg-accent-soft file:px-3 file:py-1.5 file:text-[12px] file:font-medium file:text-accent hover:file:opacity-90"
          />
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex h-8 items-center rounded-md bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.99] disabled:opacity-50"
          >
            {uploading ? "Uploading..." : "Upload PDF"}
          </button>
        </div>
      </form>

      {/* Uploaded Papers List */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <h2 className="text-[14px] font-medium text-text-primary">
          Uploaded papers ({papers.length})
        </h2>
        {papers.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-border-subtle bg-bg-secondary p-6 text-center text-[13px] text-text-secondary">
            No previous-year question papers uploaded yet. Upload a PDF above to start.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {papers.map((p) => (
              <div
                key={p.id}
                className="rounded-lg border border-border-subtle bg-bg-secondary p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13px] font-medium text-text-primary">{p.title}</p>
                      <span className="inline-flex rounded-md bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                        {p.academic_year}
                      </span>
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          p.is_scanned
                            ? "bg-warning-soft text-warning"
                            : "bg-accent-soft text-accent"
                        }`}
                      >
                        {p.is_scanned
                          ? "Scanned / OCR needed"
                          : p.extraction_method === "pending"
                          ? "Not analyzed"
                          : p.extraction_method}
                      </span>
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          p.verification_status === "verified"
                            ? "bg-success-soft text-success"
                            : "bg-warning-soft text-warning"
                        }`}
                      >
                        {p.verification_status}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-text-secondary">
                      {p.board_name} &middot; {p.class_name} &middot;{" "}
                      {p.subject_name} &middot; {p.page_count} pg &middot;{" "}
                      {formatBytes(p.file_size_bytes)} &middot;{" "}
                      {p.license_type}
                    </p>
                    <p className="mt-1 text-[12px] text-text-muted">
                      Questions: {p.question_count} total ({p.approved_question_count}{" "}
                      approved, {p.pending_question_count} pending review)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleAnalyze(p.id)}
                      className="inline-flex h-7 items-center rounded-md bg-accent px-2.5 font-medium text-white hover:bg-accent-hover disabled:opacity-50"
                    >
                      {busyId === p.id ? "Analyzing..." : "Analyze PDF"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openReviewQueue(p.id)}
                      className="inline-flex h-7 items-center rounded-md border border-border-subtle bg-transparent px-2.5 font-medium text-text-secondary hover:border-border-strong hover:bg-surface-hover hover:text-text-primary"
                    >
                      Review queue
                    </button>
                    <button
                      type="button"
                      onClick={() => api.openPyqPdfInNewTab(p.id)}
                      className="inline-flex h-7 items-center rounded-md border border-border-subtle bg-transparent px-2.5 font-medium text-text-secondary hover:border-border-strong hover:bg-surface-hover hover:text-text-primary"
                    >
                      PDF
                    </button>
                    {p.verification_status !== "verified" ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.admin.verifyPyqPaper(p.id, "verified");
                          await reloadPapers();
                          setMessage(`Verified "${p.title}".`);
                        }}
                        className="inline-flex h-7 items-center rounded-md border border-success/25 bg-success-soft px-2.5 font-medium text-success hover:opacity-90"
                      >
                        Verify paper
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.admin.verifyPyqPaper(p.id, "draft");
                          await reloadPapers();
                        }}
                        className="inline-flex h-7 items-center rounded-md border border-warning/25 bg-warning-soft px-2.5 font-medium text-warning hover:opacity-90"
                      >
                        Unverify
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await api.admin.deletePyqPaper(p.id);
                        if (selectedPaper?.id === p.id) setSelectedPaper(null);
                        await reloadPapers();
                      }}
                      className="px-2 py-1 font-medium text-danger hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Review & Approval Queue Drawer/Section */}
      {selectedPaper && (
        <section className="space-y-4 rounded-xl border border-border-strong bg-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[14px] font-medium text-text-primary">
                Review queue: {selectedPaper.title}
              </h2>
              <p className="mt-1 text-[12px] text-text-secondary">
                {selectedPaper.extraction_notes || "Inspect and approve extracted questions."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedPaper.pending_question_count > 0 && (
                <button
                  type="button"
                  onClick={handleBulkApprovePending}
                  className="inline-flex h-7 items-center rounded-md border border-success/25 bg-success-soft px-2.5 text-[12px] font-medium text-success hover:opacity-90"
                >
                  Approve all pending ({selectedPaper.pending_question_count})
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedPaper(null)}
                className="inline-flex h-7 items-center rounded-md border border-border-subtle bg-transparent px-2.5 text-[12px] font-medium text-text-secondary hover:bg-surface-hover hover:text-text-primary"
              >
                Close
              </button>
            </div>
          </div>

          {/* Manual Question Entry (useful for scanned PDFs) */}
          <form
            onSubmit={handleAddManualQuestion}
            className="grid gap-2.5 rounded-lg border border-border-subtle bg-bg-secondary p-3.5 sm:grid-cols-6"
          >
            <input
              value={mSection}
              onChange={(e) => setMSection(e.target.value)}
              placeholder="Part I"
              className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
            <input
              required
              value={mNum}
              onChange={(e) => setMNum(e.target.value)}
              placeholder="Q#"
              className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
            <select
              value={mType}
              onChange={(e) => setMType(e.target.value)}
              className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary focus:border-accent focus:outline-none"
            >
              {QUESTION_TYPES.map((qt) => (
                <option key={qt} value={qt}>
                  {qt}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={mMarks}
              onChange={(e) => setMMarks(Number(e.target.value))}
              placeholder="Marks"
              className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary focus:border-accent focus:outline-none"
            />
            <input
              type="number"
              min={1}
              value={mPage}
              onChange={(e) => setMPage(Number(e.target.value))}
              placeholder="Page"
              className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-8 items-center justify-center rounded-md bg-accent px-3 text-[12px] font-medium text-white hover:bg-accent-hover"
            >
              + Add question
            </button>
            <textarea
              required
              rows={2}
              value={mText}
              onChange={(e) => setMText(e.target.value)}
              placeholder="Manually add a question (e.g., from a scanned PDF page)..."
              className="rounded-md border border-border-subtle bg-surface px-3 py-2 text-[12px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:col-span-6"
            />
          </form>

          {selectedPaper.extracted_questions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border-subtle p-6 text-center text-[13px] text-text-muted">
              No extracted questions yet. Click &quot;Analyze PDF&quot; or add questions manually above.
            </p>
          ) : (
            <div className="space-y-2.5">
              {selectedPaper.extracted_questions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-lg border border-border-subtle bg-bg-secondary p-4"
                >
                  {editingId === q.id ? (
                    <div className="space-y-3">
                      <div className="grid gap-2 sm:grid-cols-4">
                        <input
                          value={editDraft.section_code ?? ""}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, section_code: e.target.value })
                          }
                          placeholder="Section"
                          className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                        />
                        <input
                          value={editDraft.question_number ?? ""}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, question_number: e.target.value })
                          }
                          placeholder="Q#"
                          className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                        />
                        <select
                          value={editDraft.question_type ?? "Short Answer"}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, question_type: e.target.value })
                          }
                          className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary focus:border-accent focus:outline-none"
                        >
                          {QUESTION_TYPES.map((qt) => (
                            <option key={qt} value={qt}>
                              {qt}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={1}
                          value={editDraft.marks ?? 1}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, marks: Number(e.target.value) })
                          }
                          className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary focus:border-accent focus:outline-none"
                        />
                      </div>
                      <textarea
                        rows={3}
                        value={editDraft.question_text ?? ""}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, question_text: e.target.value })
                        }
                        className="w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-[12px] text-text-primary focus:border-accent focus:outline-none"
                      />
                      <div className="grid gap-2 sm:grid-cols-4">
                        <select
                          value={editDraft.chapter_id ?? ""}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              chapter_id: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                          className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary focus:border-accent focus:outline-none"
                        >
                          <option value="">Select chapter...</option>
                          {syllabusChapters.map((ch) => (
                            <option key={ch.id} value={ch.id}>
                              Ch {ch.chapter_number}: {ch.name}
                            </option>
                          ))}
                        </select>
                        <input
                          value={editDraft.topic ?? ""}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, topic: e.target.value })
                          }
                          placeholder="Topic / concept"
                          className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                        />
                        <select
                          value={editDraft.difficulty ?? "medium"}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              difficulty: e.target.value as DifficultyLevel,
                            })
                          }
                          className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary focus:border-accent focus:outline-none"
                        >
                          <option value="easy">Easy</option>
                          <option value="medium">Medium</option>
                          <option value="hard">Hard</option>
                        </select>
                        <select
                          value={editDraft.competency ?? "understanding"}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              competency: e.target.value as CompetencyLevel,
                            })
                          }
                          className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary focus:border-accent focus:outline-none"
                        >
                          <option value="knowledge">Knowledge</option>
                          <option value="understanding">Understanding</option>
                          <option value="application">Application</option>
                          <option value="analysis">Analysis</option>
                          <option value="evaluation">Evaluation</option>
                        </select>
                      </div>
                      <textarea
                        rows={2}
                        value={editDraft.answer_text ?? ""}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, answer_text: e.target.value })
                        }
                        placeholder="Answer / marking key (optional)"
                        className="w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-[12px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                      />
                      <div className="flex justify-end gap-2 text-[12px]">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex h-7 items-center rounded-md border border-border-subtle bg-transparent px-2.5 text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEdit(q.id)}
                          className="inline-flex h-7 items-center rounded-md bg-accent px-3 font-medium text-white hover:bg-accent-hover"
                        >
                          Save changes
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-text-primary">
                            {q.section_code ? `${q.section_code} · ` : ""}Q
                            {q.question_number}
                          </span>
                          <span className="inline-flex rounded-md bg-surface-elevated px-2 py-0.5 text-[11px] text-text-secondary">
                            {q.question_type} &middot; {q.marks}m
                          </span>
                          <span className="inline-flex rounded-md bg-accent-soft px-2 py-0.5 text-[11px] text-accent">
                            {q.chapter_name || "Unmapped chapter"}
                          </span>
                          <span className="inline-flex rounded-md bg-surface-elevated px-2 py-0.5 text-[11px] text-text-secondary">
                            {q.difficulty} &middot; {q.competency}
                          </span>
                          <span className="inline-flex rounded-md bg-surface-elevated px-2 py-0.5 text-[10px] text-text-muted">
                            {q.classification_source}
                          </span>
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${
                              q.verification_status === "approved"
                                ? "bg-success-soft text-success"
                                : q.verification_status === "rejected"
                                ? "bg-danger-soft text-danger"
                                : "bg-warning-soft text-warning"
                            }`}
                          >
                            {q.verification_status}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => startEdit(q)}
                            className="font-medium text-accent hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.admin.updateExtractedQuestion(q.id, {
                                verification_status: "approved",
                              });
                              await reloadPapers();
                              await openReviewQueue(selectedPaper.id);
                            }}
                            className="font-medium text-success hover:underline"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.admin.updateExtractedQuestion(q.id, {
                                verification_status: "rejected",
                              });
                              await reloadPapers();
                              await openReviewQueue(selectedPaper.id);
                            }}
                            className="font-medium text-warning hover:underline"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.admin.deleteExtractedQuestion(q.id);
                              await reloadPapers();
                              await openReviewQueue(selectedPaper.id);
                            }}
                            className="font-medium text-danger hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      <p className="text-[13px] text-text-primary">{q.question_text}</p>
                      {q.options_json && q.options_json.length > 0 && (
                        <ul className="grid gap-1 pl-4 text-[12px] text-text-secondary sm:grid-cols-2">
                          {q.options_json.map((opt, idx) => (
                            <li key={idx}>{opt}</li>
                          ))}
                        </ul>
                      )}
                      {q.topic && (
                        <p className="text-[12px] text-text-muted">
                          Concept: {q.topic}
                          {q.sub_topic ? ` — ${q.sub_topic}` : ""}
                          {q.source_page ? ` · Page ${q.source_page}` : ""}
                        </p>
                      )}
                    </div>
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
