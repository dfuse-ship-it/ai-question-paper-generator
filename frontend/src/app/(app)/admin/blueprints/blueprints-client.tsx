"use client";

import React, { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type {
  Blueprint,
  BlueprintSection,
  EducationBoard,
  ExamType,
  LicenseType,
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

function emptySection(index: number): BlueprintSection {
  return {
    section_code: `Part ${index + 1}`,
    title: "Section Title",
    question_type: "Short Answer",
    total_questions: 5,
    questions_to_answer: 5,
    marks_per_question: 2,
    has_internal_choice: false,
    is_compulsory: true,
    order_index: index,
  };
}

export default function BlueprintsAdminClient() {
  const [boards, setBoards] = useState<EducationBoard[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [syllabuses, setSyllabuses] = useState<SyllabusSummary[]>([]);
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);

  const [boardId, setBoardId] = useState<number | "">("");
  const [classId, setClassId] = useState<number | "">("");
  const [subjectId, setSubjectId] = useState<number | "">("");
  const [syllabusId, setSyllabusId] = useState<number | "">("");

  const [name, setName] = useState("");
  const [examType, setExamType] = useState<ExamType>("custom_practice");
  const [academicYear, setAcademicYear] = useState("2025-2026");
  const [totalMarks, setTotalMarks] = useState(50);
  const [durationMinutes, setDurationMinutes] = useState(120);
  const [isOfficial, setIsOfficial] = useState(false);
  const [sourceName, setSourceName] = useState("");
  const [licenseType, setLicenseType] = useState<LicenseType>("official_public");

  const [easyPct, setEasyPct] = useState(30);
  const [mediumPct, setMediumPct] = useState(50);
  const [hardPct, setHardPct] = useState(20);

  const [sections, setSections] = useState<BlueprintSection[]>([
    {
      section_code: "Part I",
      title: "Multiple Choice Questions",
      question_type: "MCQ",
      total_questions: 10,
      questions_to_answer: 10,
      marks_per_question: 1,
      has_internal_choice: false,
      is_compulsory: true,
      order_index: 0,
    },
    {
      section_code: "Part II",
      title: "Short Answers",
      question_type: "Short Answer",
      total_questions: 10,
      questions_to_answer: 10,
      marks_per_question: 2,
      has_internal_choice: false,
      is_compulsory: true,
      order_index: 1,
    },
    {
      section_code: "Part III",
      title: "Long Answers",
      question_type: "Long Answer",
      total_questions: 4,
      questions_to_answer: 4,
      marks_per_question: 5,
      has_internal_choice: true,
      is_compulsory: true,
      order_index: 2,
    },
  ]);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reloadBlueprints = async () => {
    const data = await api.admin.listBlueprints();
    setBlueprints(data);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.admin.listBoards(),
      api.admin.listClasses(),
      api.admin.listSubjects(),
      api.admin.listSyllabuses(),
      api.admin.listBlueprints(),
    ])
      .then(([bData, cData, sData, sylData, bpData]) => {
        if (!active) return;
        setBoards(bData);
        setClasses(cData);
        setSubjects(sData);
        setSyllabuses(sylData);
        setBlueprints(bpData);

        const defaultBoard =
          bData.find((b) => b.is_prototype_default) || bData[0];
        if (defaultBoard) {
          setBoardId(defaultBoard.id);
          const firstClass = cData.find((c) => c.board_id === defaultBoard.id);
          if (firstClass) {
            setClassId(firstClass.id);
            const firstSub = sData.find(
              (s) =>
                s.board_id === defaultBoard.id && s.class_id === firstClass.id
            );
            if (firstSub) setSubjectId(firstSub.id);
          }
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError ? err.message : "Failed to load blueprints."
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const computedMarks = sections.reduce(
    (sum, s) => sum + s.questions_to_answer * s.marks_per_question,
    0
  );
  const difficultySum = easyPct + mediumPct + hardPct;
  const marksValid = computedMarks === Number(totalMarks);
  const distValid = difficultySum === 100;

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

  const updateSection = (idx: number, patch: Partial<BlueprintSection>) => {
    setSections((prev) =>
      prev.map((sec, i) => (i === idx ? { ...sec, ...patch } : sec))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!boardId || !classId || !subjectId) return;
    setMessage(null);
    setError(null);
    try {
      await api.admin.createBlueprint({
        board_id: Number(boardId),
        class_id: Number(classId),
        subject_id: Number(subjectId),
        syllabus_id: syllabusId ? Number(syllabusId) : null,
        name,
        exam_type: examType,
        academic_year: academicYear,
        total_marks: Number(totalMarks),
        duration_minutes: Number(durationMinutes),
        is_official: isOfficial,
        source_name: sourceName || null,
        license_type: licenseType,
        difficulty_distribution: {
          easy: Number(easyPct),
          medium: Number(mediumPct),
          hard: Number(hardPct),
        },
        sections: sections.map((s, idx) => ({ ...s, order_index: idx })),
      });
      setName("");
      setSourceName("");
      await reloadBlueprints();
      setMessage("Draft blueprint saved. Verify it to make it visible to students.");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to save blueprint."
      );
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-text-primary">
          Examination blueprints
        </h1>
        <p className="mt-1 text-[13px] text-text-secondary">
          Configure official verified exam patterns (source required) or clearly
          labeled custom practice blueprints. Section marks are strictly checked
          against total marks.
        </p>
      </div>

      {message && (
        <div className="rounded-lg border border-success/25 bg-success-soft px-3.5 py-2.5 text-[13px] text-success">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-border-subtle bg-surface p-5"
      >
        <h2 className="text-[14px] font-medium text-text-primary">
          Create draft examination blueprint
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
                    (s) =>
                      s.board_id === nextBoard && s.class_id === firstClass.id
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
                (s) =>
                  s.board_id === Number(boardId) && s.class_id === nextClass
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
            placeholder="Blueprint name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:col-span-2"
          />
          <select
            value={examType}
            onChange={(e) => setExamType(e.target.value as ExamType)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
          >
            <option value="custom_practice">Custom practice</option>
            <option value="public_exam">Public exam</option>
            <option value="half_yearly">Half yearly</option>
            <option value="quarterly">Quarterly</option>
            <option value="revision_test">Revision test</option>
            <option value="unit_test">Unit test</option>
          </select>
          <input
            required
            placeholder="2025-2026"
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="block text-[12px] font-medium text-text-secondary">
              Total marks
            </label>
            <input
              required
              type="number"
              min={1}
              value={totalMarks}
              onChange={(e) => setTotalMarks(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-text-secondary">
              Duration (minutes)
            </label>
            <input
              required
              type="number"
              min={10}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-text-secondary">
              Link syllabus (optional)
            </label>
            <select
              value={syllabusId}
              onChange={(e) =>
                setSyllabusId(e.target.value ? Number(e.target.value) : "")
              }
              className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
            >
              <option value="">None</option>
              {filteredSyllabuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-text-secondary">
              License type
            </label>
            <select
              value={licenseType}
              onChange={(e) => setLicenseType(e.target.value as LicenseType)}
              className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
            >
              <option value="official_public">Official public</option>
              <option value="open_license">Open license</option>
              <option value="licensed">Licensed</option>
              <option value="private_upload">Private upload</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border-subtle bg-bg-secondary p-3.5">
          <label className="flex items-center gap-2 text-[13px] font-medium text-text-primary">
            <input
              type="checkbox"
              checked={isOfficial}
              onChange={(e) => setIsOfficial(e.target.checked)}
              className="h-4 w-4 rounded accent-accent"
            />
            Official examination pattern (requires source document name)
          </label>
          <input
            required={isOfficial}
            placeholder="Source document name (required for official patterns)"
            value={sourceName}
            onChange={(e) => setSourceName(e.target.value)}
            className="h-8 min-w-[260px] flex-1 rounded-md border border-border-subtle bg-surface px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
        </div>

        {/* Difficulty distribution */}
        <div className="grid gap-3 rounded-lg border border-border-subtle bg-bg-secondary p-3.5 sm:grid-cols-4">
          <div>
            <p className="text-[12px] font-medium text-text-secondary">
              Difficulty split (%)
            </p>
            <p
              className={`mt-1 text-[12px] font-medium ${
                distValid ? "text-success" : "text-danger"
              }`}
            >
              Sum: {difficultySum}% {distValid ? "(ok)" : "(must equal 100%)"}
            </p>
          </div>
          <label className="text-[12px] text-text-secondary">
            Easy (%)
            <input
              type="number"
              min={0}
              max={100}
              value={easyPct}
              onChange={(e) => setEasyPct(Number(e.target.value))}
              className="mt-1 h-8 w-full rounded-md border border-border-subtle bg-surface px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
            />
          </label>
          <label className="text-[12px] text-text-secondary">
            Medium (%)
            <input
              type="number"
              min={0}
              max={100}
              value={mediumPct}
              onChange={(e) => setMediumPct(Number(e.target.value))}
              className="mt-1 h-8 w-full rounded-md border border-border-subtle bg-surface px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
            />
          </label>
          <label className="text-[12px] text-text-secondary">
            Hard (%)
            <input
              type="number"
              min={0}
              max={100}
              value={hardPct}
              onChange={(e) => setHardPct(Number(e.target.value))}
              className="mt-1 h-8 w-full rounded-md border border-border-subtle bg-surface px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
            />
          </label>
        </div>

        {/* Sections Builder */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[13px] font-medium text-text-primary">
              Sections &amp; marks breakdown
            </h3>
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex rounded-md px-2.5 py-0.5 text-[12px] font-medium ${
                  marksValid
                    ? "bg-success-soft text-success"
                    : "bg-danger-soft text-danger"
                }`}
              >
                Section marks: {computedMarks} / {totalMarks}
              </span>
              <button
                type="button"
                onClick={() =>
                  setSections((prev) => [...prev, emptySection(prev.length)])
                }
                className="inline-flex h-7 items-center rounded-md border border-border-subtle bg-transparent px-2.5 text-[12px] font-medium text-text-secondary hover:border-border-strong hover:bg-surface-hover hover:text-text-primary"
              >
                + Add section
              </button>
            </div>
          </div>

          {sections.map((sec, idx) => (
            <div
              key={idx}
              className="grid gap-3 rounded-lg border border-border-subtle bg-bg-secondary p-3.5 sm:grid-cols-6"
            >
              <input
                required
                value={sec.section_code}
                onChange={(e) =>
                  updateSection(idx, { section_code: e.target.value })
                }
                placeholder="Part I"
                className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
              />
              <input
                required
                value={sec.title}
                onChange={(e) => updateSection(idx, { title: e.target.value })}
                placeholder="Title"
                className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:col-span-2"
              />
              <select
                value={sec.question_type}
                onChange={(e) =>
                  updateSection(idx, { question_type: e.target.value })
                }
                className="h-8 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary focus:border-accent focus:outline-none"
              >
                {QUESTION_TYPES.map((qt) => (
                  <option key={qt} value={qt}>
                    {qt}
                  </option>
                ))}
              </select>
              <label className="text-[11px] text-text-muted">
                Total Qs
                <input
                  type="number"
                  min={1}
                  value={sec.total_questions}
                  onChange={(e) =>
                    updateSection(idx, {
                      total_questions: Number(e.target.value),
                    })
                  }
                  className="mt-0.5 h-8 w-full rounded-md border border-border-subtle bg-surface px-2 text-[12px] text-text-primary focus:border-accent focus:outline-none"
                />
              </label>
              <label className="text-[11px] text-text-muted">
                To answer
                <input
                  type="number"
                  min={1}
                  value={sec.questions_to_answer}
                  onChange={(e) =>
                    updateSection(idx, {
                      questions_to_answer: Number(e.target.value),
                    })
                  }
                  className="mt-0.5 h-8 w-full rounded-md border border-border-subtle bg-surface px-2 text-[12px] text-text-primary focus:border-accent focus:outline-none"
                />
              </label>
              <label className="text-[11px] text-text-muted">
                Marks / Q
                <input
                  type="number"
                  min={1}
                  value={sec.marks_per_question}
                  onChange={(e) =>
                    updateSection(idx, {
                      marks_per_question: Number(e.target.value),
                    })
                  }
                  className="mt-0.5 h-8 w-full rounded-md border border-border-subtle bg-surface px-2 text-[12px] text-text-primary focus:border-accent focus:outline-none"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[12px] text-text-secondary sm:col-span-2">
                <input
                  type="checkbox"
                  checked={sec.has_internal_choice}
                  onChange={(e) =>
                    updateSection(idx, {
                      has_internal_choice: e.target.checked,
                    })
                  }
                  className="accent-accent"
                />
                Has internal choice (either/or)
              </label>
              <div className="flex items-center justify-end gap-3 text-[12px] sm:col-span-3">
                <span className="font-medium text-accent">
                  = {sec.questions_to_answer * sec.marks_per_question} marks
                </span>
                {sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSections((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="font-medium text-danger hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={!marksValid || !distValid}
          className="inline-flex h-8 items-center rounded-md bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
        >
          Save draft blueprint
        </button>
      </form>

      {/* Existing blueprints */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <h2 className="text-[14px] font-medium text-text-primary">
          Configured blueprints ({blueprints.length})
        </h2>
        {blueprints.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-border-subtle bg-bg-secondary p-6 text-center text-[13px] text-text-secondary">
            No examination blueprints created yet.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {blueprints.map((bp) => (
              <div
                key={bp.id}
                className="rounded-lg border border-border-subtle bg-bg-secondary p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13px] font-medium text-text-primary">{bp.name}</p>
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          bp.is_official
                            ? "bg-success-soft text-success"
                            : "bg-warning-soft text-warning"
                        }`}
                      >
                        {bp.is_official ? "Official" : "Custom practice"}
                      </span>
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          bp.verification_status === "verified"
                            ? "bg-accent-soft text-accent"
                            : "bg-surface-elevated text-text-secondary"
                        }`}
                      >
                        {bp.verification_status}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-text-secondary">
                      {bp.board_name} &middot; {bp.class_name} &middot;{" "}
                      {bp.subject_name} &middot; {bp.total_marks} marks &middot;{" "}
                      {bp.duration_minutes} mins &middot; {bp.sections.length}{" "}
                      section(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[12px]">
                    {bp.verification_status !== "verified" ? (
                      <button
                        type="button"
                        onClick={async () => {
                          setError(null);
                          try {
                            await api.admin.verifyBlueprint(bp.id, "verified");
                            await reloadBlueprints();
                            setMessage(`Verified "${bp.name}".`);
                          } catch (err) {
                            setError(
                              err instanceof ApiError
                                ? err.message
                                : "Verification failed."
                            );
                          }
                        }}
                        className="font-medium text-success hover:underline"
                      >
                        Verify
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.admin.verifyBlueprint(bp.id, "draft");
                          await reloadBlueprints();
                        }}
                        className="font-medium text-warning hover:underline"
                      >
                        Unverify
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await api.admin.deleteBlueprint(bp.id);
                        await reloadBlueprints();
                      }}
                      className="font-medium text-danger hover:underline"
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
    </div>
  );
}
