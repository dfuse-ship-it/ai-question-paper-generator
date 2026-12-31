"use client";

import React, { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type {
  EducationBoard,
  LicenseType,
  SchoolClass,
  Subject,
  SyllabusDetail,
  SyllabusSummary,
} from "@/lib/types";

export default function SyllabusesAdminClient() {
  const [boards, setBoards] = useState<EducationBoard[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [syllabuses, setSyllabuses] = useState<SyllabusSummary[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<SyllabusDetail | null>(
    null
  );

  // Create syllabus form
  const [boardId, setBoardId] = useState<number | "">("");
  const [classId, setClassId] = useState<number | "">("");
  const [subjectId, setSubjectId] = useState<number | "">("");
  const [title, setTitle] = useState("");
  const [academicYear, setAcademicYear] = useState("2025-2026");
  const [version, setVersion] = useState("1.0");
  const [sourceName, setSourceName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [licenseType, setLicenseType] = useState<LicenseType>("official_public");

  // Add chapter form
  const [chNumber, setChNumber] = useState(1);
  const [chName, setChName] = useState("");
  const [chWeightage, setChWeightage] = useState("");

  // Add concept inline
  const [conceptChapterId, setConceptChapterId] = useState<number | null>(null);
  const [conceptTopic, setConceptTopic] = useState("");
  const [conceptSubTopic, setConceptSubTopic] = useState("");

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reloadSyllabuses = async () => {
    const data = await api.admin.listSyllabuses();
    setSyllabuses(data);
  };

  const openDetail = async (id: number) => {
    setError(null);
    try {
      const detail = await api.admin.getSyllabusDetail(id);
      setSelectedDetail(detail);
      setChNumber(detail.chapters.length + 1);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not load syllabus."
      );
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.admin.listBoards(),
      api.admin.listClasses(),
      api.admin.listSubjects(),
      api.admin.listSyllabuses(),
    ])
      .then(([bData, cData, sData, sylData]) => {
        if (!active) return;
        setBoards(bData);
        setClasses(cData);
        setSubjects(sData);
        setSyllabuses(sylData);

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
            err instanceof ApiError ? err.message : "Failed to load data."
          );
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

  const handleDownloadBlankTemplate = () => {
    const template = {
      board_id: Number(boardId) || 1,
      class_id: Number(classId) || 1,
      subject_id: Number(subjectId) || 1,
      title: "REPLACE_WITH_OFFICIAL_SYLLABUS_TITLE",
      academic_year: "2025-2026",
      version: "1.0",
      source_name: "REPLACE_WITH_OFFICIAL_SOURCE_DOCUMENT",
      source_url: "",
      license_type: "official_public",
      notes: "Blank schema template — fill with verified official syllabus chapters before uploading.",
      chapters: [
        {
          chapter_number: 1,
          name: "REPLACE_WITH_CHAPTER_NAME",
          description: "",
          is_deleted_from_syllabus: false,
          weightage_marks: null,
          concepts: [
            {
              topic: "REPLACE_WITH_TOPIC",
              sub_topic: "",
              learning_objective: "",
            },
          ],
        },
      ],
    };

    const blob = new Blob([JSON.stringify(template, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "syllabus-upload-template.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleJsonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMessage(null);
    setError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const created = await api.admin.importSyllabusJson(parsed);
      await reloadSyllabuses();
      setSelectedDetail(created);
      setMessage(
        `Imported "${created.title}" as a draft. Please review chapters and click Verify when ready.`
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Invalid JSON file. Download the blank template to check the required format."
      );
    } finally {
      e.target.value = "";
    }
  };

  const handleCreateSyllabus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!boardId || !classId || !subjectId) return;
    setMessage(null);
    setError(null);
    try {
      const created = await api.admin.createSyllabus({
        board_id: Number(boardId),
        class_id: Number(classId),
        subject_id: Number(subjectId),
        title,
        academic_year: academicYear,
        version,
        source_name: sourceName,
        source_url: sourceUrl || null,
        license_type: licenseType,
      });
      setTitle("");
      setSourceName("");
      setSourceUrl("");
      await reloadSyllabuses();
      setSelectedDetail(created);
      setChNumber(1);
      setMessage("Draft syllabus created. Now add chapters and verify it.");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to create syllabus."
      );
    }
  };

  const handleAddChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail) return;
    setMessage(null);
    setError(null);
    try {
      await api.admin.addChapter(selectedDetail.id, {
        chapter_number: Number(chNumber),
        name: chName,
        weightage_marks: chWeightage ? Number(chWeightage) : null,
      });
      setChName("");
      setChWeightage("");
      await reloadSyllabuses();
      await openDetail(selectedDetail.id);
      setMessage("Chapter added.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to add chapter.");
    }
  };

  const handleAddConcept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail || !conceptChapterId) return;
    setError(null);
    try {
      await api.admin.addConcept(conceptChapterId, {
        topic: conceptTopic,
        sub_topic: conceptSubTopic || null,
      });
      setConceptTopic("");
      setConceptSubTopic("");
      setConceptChapterId(null);
      await reloadSyllabuses();
      await openDetail(selectedDetail.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to add topic.");
    }
  };

  const handleVerify = async (
    id: number,
    status: "verified" | "rejected" | "draft"
  ) => {
    setMessage(null);
    setError(null);
    try {
      const updated = await api.admin.verifySyllabus(id, status);
      await reloadSyllabuses();
      if (selectedDetail?.id === id) setSelectedDetail(updated);
      setMessage(`Syllabus status updated to "${status}".`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not update status."
      );
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-text-primary">
            Syllabuses &amp; chapters
          </h1>
          <p className="mt-1 text-[13px] text-text-secondary">
            Create or import official syllabuses as drafts, add chapters and
            topics, and verify them before students can use them.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadBlankTemplate}
            className="inline-flex h-8 items-center rounded-md border border-border-subtle bg-transparent px-3 text-[12px] font-medium text-text-secondary hover:border-border-strong hover:bg-surface-hover hover:text-text-primary"
          >
            Download blank JSON template
          </button>
          <label className="inline-flex h-8 cursor-pointer items-center rounded-md bg-accent px-3 text-[12px] font-medium text-white hover:bg-accent-hover active:scale-[0.99]">
            Import syllabus JSON
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleJsonUpload}
              className="hidden"
            />
          </label>
        </div>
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

      {/* Create Syllabus Form */}
      <form
        onSubmit={handleCreateSyllabus}
        className="space-y-4 rounded-xl border border-border-subtle bg-surface p-5"
      >
        <h2 className="text-[14px] font-medium text-text-primary">
          Create draft syllabus manually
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
            onChange={(e) => setSubjectId(Number(e.target.value))}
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
            placeholder="Syllabus title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:col-span-2"
          />
          <input
            required
            placeholder="Academic year (2025-2026)"
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <input
            required
            placeholder="Version (1.0)"
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            required
            placeholder="Official source name (e.g., SCERT TN)"
            value={sourceName}
            onChange={(e) => setSourceName(e.target.value)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <input
            placeholder="Source URL (optional)"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <select
            value={licenseType}
            onChange={(e) => setLicenseType(e.target.value as LicenseType)}
            className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
          >
            <option value="official_public">Official public resource</option>
            <option value="open_license">Openly licensed</option>
            <option value="licensed">Licensed resource</option>
            <option value="private_upload">Private upload</option>
          </select>
        </div>

        <button
          type="submit"
          className="inline-flex h-8 items-center rounded-md bg-accent px-3.5 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.99]"
        >
          Create draft syllabus
        </button>
      </form>

      {/* Existing Syllabuses Table */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <h2 className="text-[14px] font-medium text-text-primary">
          Uploaded syllabuses ({syllabuses.length})
        </h2>
        {syllabuses.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-border-subtle bg-bg-secondary p-6 text-center text-[13px] text-text-secondary">
            No syllabuses uploaded yet. Create one above or import a JSON file.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-border-subtle text-[12px] font-medium text-text-muted">
                  <th className="py-2 pr-4 font-medium">Title</th>
                  <th className="py-2 pr-4 font-medium">Board / subject</th>
                  <th className="py-2 pr-4 font-medium">Chapters</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {syllabuses.map((s) => (
                  <tr key={s.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 pr-4">
                      <p className="font-medium text-text-primary">{s.title}</p>
                      <p className="text-[12px] text-text-muted">
                        {s.academic_year} &middot; v{s.version} &middot; Source:{" "}
                        {s.source_name}
                      </p>
                    </td>
                    <td className="py-2.5 pr-4 text-[12px] text-text-secondary">
                      {s.board_name} &middot; {s.class_name} &middot;{" "}
                      {s.subject_name}
                    </td>
                    <td className="py-2.5 pr-4 text-[12px] text-text-secondary">
                      {s.active_chapter_count}/{s.chapter_count} active
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          s.verification_status === "verified"
                            ? "bg-success-soft text-success"
                            : s.verification_status === "rejected"
                            ? "bg-danger-soft text-danger"
                            : "bg-warning-soft text-warning"
                        }`}
                      >
                        {s.verification_status}
                      </span>
                    </td>
                    <td className="space-x-2.5 py-2.5 text-right text-[12px] whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openDetail(s.id)}
                        className="font-medium text-accent hover:underline"
                      >
                        Chapters
                      </button>
                      {s.verification_status !== "verified" && (
                        <button
                          type="button"
                          onClick={() => handleVerify(s.id, "verified")}
                          className="font-medium text-success hover:underline"
                        >
                          Verify
                        </button>
                      )}
                      {s.verification_status === "verified" && (
                        <button
                          type="button"
                          onClick={() => handleVerify(s.id, "draft")}
                          className="font-medium text-warning hover:underline"
                        >
                          Unverify
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await api.admin.deleteSyllabus(s.id);
                          if (selectedDetail?.id === s.id)
                            setSelectedDetail(null);
                          await reloadSyllabuses();
                        }}
                        className="font-medium text-danger hover:underline"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Chapter & Concept Editor */}
      {selectedDetail && (
        <section className="space-y-4 rounded-xl border border-border-strong bg-surface p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-[14px] font-medium text-text-primary">
                Manage chapters: {selectedDetail.title}
              </h2>
              <p className="text-[12px] text-text-muted">
                {selectedDetail.board_name} &middot;{" "}
                {selectedDetail.class_name} &middot;{" "}
                {selectedDetail.subject_name}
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

          <form onSubmit={handleAddChapter} className="grid gap-3 sm:grid-cols-4">
            <input
              required
              type="number"
              min={1}
              value={chNumber}
              onChange={(e) => setChNumber(Number(e.target.value))}
              placeholder="Ch #"
              className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
            <input
              required
              value={chName}
              onChange={(e) => setChName(e.target.value)}
              placeholder="Chapter / unit name"
              className="h-9 rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none sm:col-span-2"
            />
            <button
              type="submit"
              className="inline-flex h-9 items-center justify-center rounded-md bg-accent px-3 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.99]"
            >
              Add chapter
            </button>
          </form>

          <div className="space-y-3 rounded-lg border border-accent/25 bg-accent-soft p-4">
            <div>
              <h3 className="text-[13px] font-medium text-text-primary">
                Sync &amp; reconcile PYQs with newest syllabus / textbook
              </h3>
              <p className="text-[12px] text-text-secondary">
                Compare existing PYQ questions against this syllabus (and an
                optional newest textbook PDF) to re-map chapters and flag or
                remove out-of-syllabus questions.
              </p>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                setMessage(null);
                const form = e.currentTarget;
                const fileInput = form.elements.namedItem("textbook_pdf") as HTMLInputElement;
                const removeInput = form.elements.namedItem("remove_oos") as HTMLInputElement;
                const fd = new FormData();
                fd.append("remove_out_of_syllabus", String(removeInput?.checked ?? false));
                if (fileInput?.files?.[0]) {
                  fd.append("textbook_pdf", fileInput.files[0]);
                }
                try {
                  const res = await api.admin.reconcileSyllabusQuestions(
                    selectedDetail.id,
                    fd
                  );
                  setMessage(
                    `Reconciled ${res.total_checked} question(s): ${res.in_syllabus_count} in syllabus, ${res.out_of_syllabus_count} out of syllabus${res.removed_count ? `, ${res.removed_count} removed` : ""}.`
                  );
                } catch (err) {
                  setError(
                    err instanceof ApiError
                      ? err.message
                      : "Could not reconcile questions with syllabus."
                  );
                }
              }}
              className="flex flex-wrap items-center gap-3"
            >
              <input
                name="textbook_pdf"
                type="file"
                accept=".pdf"
                className="rounded-md border border-border-subtle bg-surface px-2.5 py-1.5 text-[12px] text-text-secondary file:mr-2.5 file:rounded file:border-0 file:bg-surface-elevated file:px-2 file:py-1 file:text-[11px] file:font-medium file:text-text-primary"
              />
              <label className="flex items-center gap-1.5 text-[12px] text-text-secondary">
                <input type="checkbox" name="remove_oos" className="rounded accent-accent" />
                Remove out-of-syllabus questions
              </label>
              <button
                type="submit"
                className="inline-flex h-8 items-center rounded-md bg-accent px-3 text-[12px] font-medium text-white hover:bg-accent-hover active:scale-[0.99]"
              >
                Reconcile PYQs
              </button>
            </form>
          </div>

          <div className="space-y-2.5">
            {selectedDetail.chapters.map((ch) => (
              <div
                key={ch.id}
                className={`rounded-lg border p-3.5 ${
                  ch.is_deleted_from_syllabus
                    ? "border-danger/25 bg-danger-soft"
                    : "border-border-subtle bg-bg-secondary"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-medium text-text-primary">
                      Chapter {ch.chapter_number}: {ch.name}
                      {ch.is_deleted_from_syllabus && (
                        <span className="ml-2 inline-flex rounded-md bg-danger-soft px-2 py-0.5 text-[10px] font-medium text-danger">
                          Excluded / deleted
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[12px]">
                    <button
                      type="button"
                      onClick={() => setConceptChapterId(ch.id)}
                      className="font-medium text-accent hover:underline"
                    >
                      + Topic
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.admin.updateChapter(ch.id, {
                          is_deleted_from_syllabus: !ch.is_deleted_from_syllabus,
                        });
                        await reloadSyllabuses();
                        await openDetail(selectedDetail.id);
                      }}
                      className="font-medium text-warning hover:underline"
                    >
                      {ch.is_deleted_from_syllabus ? "Restore" : "Mark deleted"}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.admin.deleteChapter(ch.id);
                        await reloadSyllabuses();
                        await openDetail(selectedDetail.id);
                      }}
                      className="font-medium text-danger hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {ch.concepts.length > 0 && (
                  <ul className="mt-2 space-y-1 pl-4 text-[12px] text-text-secondary">
                    {ch.concepts.map((concept) => (
                      <li
                        key={concept.id}
                        className="flex items-center justify-between"
                      >
                        <span>
                          &bull; {concept.topic}
                          {concept.sub_topic ? ` — ${concept.sub_topic}` : ""}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.admin.deleteConcept(concept.id);
                            await openDetail(selectedDetail.id);
                          }}
                          className="text-danger hover:underline"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {conceptChapterId === ch.id && (
                  <form
                    onSubmit={handleAddConcept}
                    className="mt-3 flex flex-wrap gap-2"
                  >
                    <input
                      required
                      value={conceptTopic}
                      onChange={(e) => setConceptTopic(e.target.value)}
                      placeholder="Topic name"
                      className="h-8 flex-1 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                    />
                    <input
                      value={conceptSubTopic}
                      onChange={(e) => setConceptSubTopic(e.target.value)}
                      placeholder="Sub-topic (optional)"
                      className="h-8 flex-1 rounded-md border border-border-subtle bg-surface px-2.5 text-[12px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-8 items-center rounded-md bg-accent px-3 text-[12px] font-medium text-white hover:bg-accent-hover"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setConceptChapterId(null)}
                      className="inline-flex h-8 items-center rounded-md border border-border-subtle bg-transparent px-3 text-[12px] text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
