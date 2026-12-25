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
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Examination Blueprints
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure official verified exam patterns (source required) or clearly
          labeled custom practice blueprints. Section marks are strictly checked
          against total marks.
        </p>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6"
      >
        <h2 className="text-base font-semibold text-slate-900">
          Create Draft Examination Blueprint
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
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
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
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
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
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
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {filteredSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <input
            required
            placeholder="Blueprint name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <select
            value={examType}
            onChange={(e) => setExamType(e.target.value as ExamType)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="custom_practice">Custom Practice</option>
            <option value="public_exam">Public Exam</option>
            <option value="half_yearly">Half Yearly</option>
            <option value="quarterly">Quarterly</option>
            <option value="revision_test">Revision Test</option>
            <option value="unit_test">Unit Test</option>
          </select>
          <input
            required
            placeholder="2025-2026"
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Total Marks
            </label>
            <input
              required
              type="number"
              min={1}
              value={totalMarks}
              onChange={(e) => setTotalMarks(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Duration (minutes)
            </label>
            <input
              required
              type="number"
              min={10}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              Link Syllabus (optional)
            </label>
            <select
              value={syllabusId}
              onChange={(e) =>
                setSyllabusId(e.target.value ? Number(e.target.value) : "")
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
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
            <label className="block text-xs font-medium text-slate-600">
              License Type
            </label>
            <select
              value={licenseType}
              onChange={(e) => setLicenseType(e.target.value as LicenseType)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="official_public">Official Public</option>
              <option value="open_license">Open License</option>
              <option value="licensed">Licensed</option>
              <option value="private_upload">Private Upload</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={isOfficial}
              onChange={(e) => setIsOfficial(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            Official Examination Pattern (requires source document name)
          </label>
          <input
            required={isOfficial}
            placeholder="Source document name (required for official patterns)"
            value={sourceName}
            onChange={(e) => setSourceName(e.target.value)}
            className="min-w-[260px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
        </div>

        {/* Difficulty distribution */}
        <div className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Difficulty Split (%)
            </p>
            <p
              className={`mt-1 text-xs font-medium ${
                distValid ? "text-emerald-700" : "text-red-600"
              }`}
            >
              Sum: {difficultySum}% {distValid ? "(OK)" : "(must equal 100%)"}
            </p>
          </div>
          <label className="text-xs text-slate-600">
            Easy (%)
            <input
              type="number"
              min={0}
              max={100}
              value={easyPct}
              onChange={(e) => setEasyPct(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </label>
          <label className="text-xs text-slate-600">
            Medium (%)
            <input
              type="number"
              min={0}
              max={100}
              value={mediumPct}
              onChange={(e) => setMediumPct(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </label>
          <label className="text-xs text-slate-600">
            Hard (%)
            <input
              type="number"
              min={0}
              max={100}
              value={hardPct}
              onChange={(e) => setHardPct(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </label>
        </div>

        {/* Sections Builder */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Sections &amp; Marks Breakdown
            </h3>
            <div className="flex items-center gap-3">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  marksValid
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                Section Marks: {computedMarks} / {totalMarks}
              </span>
              <button
                type="button"
                onClick={() =>
                  setSections((prev) => [...prev, emptySection(prev.length)])
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                + Add Section
              </button>
            </div>
          </div>

          {sections.map((sec, idx) => (
            <div
              key={idx}
              className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-6"
            >
              <input
                required
                value={sec.section_code}
                onChange={(e) =>
                  updateSection(idx, { section_code: e.target.value })
                }
                placeholder="Part I"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                required
                value={sec.title}
                onChange={(e) => updateSection(idx, { title: e.target.value })}
                placeholder="Title"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
              />
              <select
                value={sec.question_type}
                onChange={(e) =>
                  updateSection(idx, { question_type: e.target.value })
                }
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                {QUESTION_TYPES.map((qt) => (
                  <option key={qt} value={qt}>
                    {qt}
                  </option>
                ))}
              </select>
              <label className="text-[11px] text-slate-500">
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
                  className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                />
              </label>
              <label className="text-[11px] text-slate-500">
                To Answer
                <input
                  type="number"
                  min={1}
                  value={sec.questions_to_answer}
                  onChange={(e) =>
                    updateSection(idx, {
                      questions_to_answer: Number(e.target.value),
                    })
                  }
                  className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                />
              </label>
              <label className="text-[11px] text-slate-500">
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
                  className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                />
              </label>
              <label className="flex items-center gap-1.5 text-xs text-slate-700 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={sec.has_internal_choice}
                  onChange={(e) =>
                    updateSection(idx, {
                      has_internal_choice: e.target.checked,
                    })
                  }
                />
                Has internal choice (either/or)
              </label>
              <div className="flex items-center justify-end gap-3 text-xs sm:col-span-3">
                <span className="font-semibold text-indigo-700">
                  = {sec.questions_to_answer * sec.marks_per_question} marks
                </span>
                {sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSections((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="font-medium text-red-600 hover:underline"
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
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          Save Draft Blueprint
        </button>
      </form>

      {/* Existing blueprints */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Configured Blueprints ({blueprints.length})
        </h2>
        {blueprints.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
            No examination blueprints created yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {blueprints.map((bp) => (
              <div
                key={bp.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900">{bp.name}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          bp.is_official
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {bp.is_official ? "Official" : "Custom Practice"}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          bp.verification_status === "verified"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {bp.verification_status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {bp.board_name} &middot; {bp.class_name} &middot;{" "}
                      {bp.subject_name} &middot; {bp.total_marks} marks &middot;{" "}
                      {bp.duration_minutes} mins &middot; {bp.sections.length}{" "}
                      section(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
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
                        className="font-semibold text-emerald-700 hover:underline"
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
                        className="font-medium text-amber-700 hover:underline"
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
                      className="font-medium text-red-600 hover:underline"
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
