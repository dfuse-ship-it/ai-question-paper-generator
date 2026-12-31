"use client";

import React, { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { EducationBoard, SchoolClass, Subject } from "@/lib/types";

export default function CurriculumAdminClient() {
  const [boards, setBoards] = useState<EducationBoard[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add board form
  const [bCode, setBCode] = useState("");
  const [bName, setBName] = useState("");
  const [bShort, setBShort] = useState("");
  const [bRegion, setBRegion] = useState("India");

  // Add class form
  const [cBoardId, setCBoardId] = useState<number | "">("");
  const [cLevel, setCLevel] = useState(10);
  const [cName, setCName] = useState("Class 10");

  // Add subject form
  const [sBoardId, setSBoardId] = useState<number | "">("");
  const [sClassId, setSClassId] = useState<number | "">("");
  const [sCode, setSCode] = useState("");
  const [sName, setSName] = useState("");

  const reloadAll = async () => {
    try {
      const [bData, cData, sData] = await Promise.all([
        api.admin.listBoards(),
        api.admin.listClasses(),
        api.admin.listSubjects(),
      ]);
      setBoards(bData);
      setClasses(cData);
      setSubjects(sData);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load curriculum."
      );
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.admin.listBoards(),
      api.admin.listClasses(),
      api.admin.listSubjects(),
    ])
      .then(([bData, cData, sData]) => {
        if (!active) return;
        setBoards(bData);
        setClasses(cData);
        setSubjects(sData);
        if (bData[0]) {
          setCBoardId(bData[0].id);
          setSBoardId(bData[0].id);
          const firstClass = cData.find((c) => c.board_id === bData[0].id);
          if (firstClass) setSClassId(firstClass.id);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError ? err.message : "Failed to load curriculum."
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAddBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await api.admin.createBoard({
        code: bCode,
        name: bName,
        short_name: bShort,
        region: bRegion,
      });
      setBCode("");
      setBName("");
      setBShort("");
      setMessage("Education board added.");
      await reloadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to add board.");
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cBoardId) return;
    setMessage(null);
    setError(null);
    try {
      await api.admin.createClass({
        board_id: Number(cBoardId),
        level: Number(cLevel),
        name: cName,
      });
      setMessage("Class added to board.");
      await reloadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to add class.");
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sBoardId || !sClassId) return;
    setMessage(null);
    setError(null);
    try {
      await api.admin.createSubject({
        board_id: Number(sBoardId),
        class_id: Number(sClassId),
        code: sCode,
        name: sName,
      });
      setSCode("");
      setSName("");
      setMessage("Subject added.");
      await reloadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to add subject.");
    }
  };

  const classesForSubjectForm = classes.filter(
    (c) => c.board_id === Number(sBoardId)
  );

  const boardName = (id: number) =>
    boards.find((b) => b.id === id)?.short_name || `Board #${id}`;
  const className = (id: number) =>
    classes.find((c) => c.id === id)?.name || `Class #${id}`;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-text-primary">
          Boards, classes &amp; subjects
        </h1>
        <p className="mt-1 text-[13px] text-text-secondary">
          Manage supported education boards. Every class and subject is strictly
          linked to a single board.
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

      {/* Creation forms */}
      <div className="grid gap-4 lg:grid-cols-3">
        <form
          onSubmit={handleAddBoard}
          className="space-y-3 rounded-xl border border-border-subtle bg-surface p-5"
        >
          <h2 className="text-[13px] font-medium text-text-primary">Add board</h2>
          <input
            required
            placeholder="Code (e.g., KERALA_STATE)"
            value={bCode}
            onChange={(e) => setBCode(e.target.value)}
            className="h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <input
            required
            placeholder="Full name"
            value={bName}
            onChange={(e) => setBName(e.target.value)}
            className="h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <input
            required
            placeholder="Short name"
            value={bShort}
            onChange={(e) => setBShort(e.target.value)}
            className="h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <input
            required
            placeholder="Region / state"
            value={bRegion}
            onChange={(e) => setBRegion(e.target.value)}
            className="h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex h-8 w-full items-center justify-center rounded-md bg-accent px-3 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.99]"
          >
            Create board
          </button>
        </form>

        <form
          onSubmit={handleAddClass}
          className="space-y-3 rounded-xl border border-border-subtle bg-surface p-5"
        >
          <h2 className="text-[13px] font-medium text-text-primary">Add class</h2>
          <select
            required
            value={cBoardId}
            onChange={(e) =>
              setCBoardId(e.target.value ? Number(e.target.value) : "")
            }
            className="h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
          >
            {boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <input
            required
            type="number"
            min={1}
            max={12}
            value={cLevel}
            onChange={(e) => {
              const lvl = Number(e.target.value);
              setCLevel(lvl);
              setCName(`Class ${lvl}`);
            }}
            className="h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <input
            required
            placeholder="Label (e.g., Class 12)"
            value={cName}
            onChange={(e) => setCName(e.target.value)}
            className="h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex h-8 w-full items-center justify-center rounded-md bg-accent px-3 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.99]"
          >
            Create class
          </button>
        </form>

        <form
          onSubmit={handleAddSubject}
          className="space-y-3 rounded-xl border border-border-subtle bg-surface p-5"
        >
          <h2 className="text-[13px] font-medium text-text-primary">Add subject</h2>
          <select
            required
            value={sBoardId}
            onChange={(e) => {
              const nextBoard = e.target.value ? Number(e.target.value) : "";
              setSBoardId(nextBoard);
              const firstClass = classes.find((c) => c.board_id === nextBoard);
              setSClassId(firstClass?.id ?? "");
            }}
            className="h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
          >
            {boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <select
            required
            value={sClassId}
            onChange={(e) =>
              setSClassId(e.target.value ? Number(e.target.value) : "")
            }
            className="h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
          >
            {classesForSubjectForm.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Code (e.g., MATHEMATICS)"
            value={sCode}
            onChange={(e) => setSCode(e.target.value)}
            className="h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <input
            required
            placeholder="Name (e.g., Mathematics)"
            value={sName}
            onChange={(e) => setSName(e.target.value)}
            className="h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex h-8 w-full items-center justify-center rounded-md bg-accent px-3 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.99]"
          >
            Create subject
          </button>
        </form>
      </div>

      {/* Existing Directory Tables */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <h2 className="text-[14px] font-medium text-text-primary">
          Configured boards ({boards.length})
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[12px] font-medium text-text-muted">
                <th className="py-2 pr-4 font-medium">Code</th>
                <th className="py-2 pr-4 font-medium">Board name</th>
                <th className="py-2 pr-4 font-medium">Region</th>
                <th className="py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {boards.map((b) => (
                <tr key={b.id} className="hover:bg-surface-hover">
                  <td className="py-2.5 pr-4 font-mono text-[12px] text-text-secondary">
                    {b.code}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-text-primary">
                    {b.name}
                  </td>
                  <td className="py-2.5 pr-4 text-text-secondary">{b.region}</td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        setError(null);
                        try {
                          await api.admin.deleteBoard(b.id);
                          setMessage(`Deleted board ${b.short_name}.`);
                          await reloadAll();
                        } catch (err) {
                          setError(
                            err instanceof ApiError
                              ? err.message
                              : "Delete failed."
                          );
                        }
                      }}
                      className="text-[12px] font-medium text-danger hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <h2 className="text-[14px] font-medium text-text-primary">
          Configured subjects ({subjects.length})
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[12px] font-medium text-text-muted">
                <th className="py-2 pr-4 font-medium">Board</th>
                <th className="py-2 pr-4 font-medium">Class</th>
                <th className="py-2 pr-4 font-medium">Subject</th>
                <th className="py-2 pr-4 font-medium">Syllabus</th>
                <th className="py-2 pr-4 font-medium">Blueprint</th>
                <th className="py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {subjects.map((s) => (
                <tr key={s.id} className="hover:bg-surface-hover">
                  <td className="py-2.5 pr-4 text-text-secondary">
                    {boardName(s.board_id)}
                  </td>
                  <td className="py-2.5 pr-4 text-text-secondary">
                    {className(s.class_id)}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-text-primary">
                    {s.name}
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${
                        s.has_verified_syllabus
                          ? "bg-success-soft text-success"
                          : "bg-surface-elevated text-text-secondary"
                      }`}
                    >
                      {s.has_verified_syllabus ? "Verified" : "Pending"}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${
                        s.has_verified_blueprint
                          ? "bg-success-soft text-success"
                          : "bg-surface-elevated text-text-secondary"
                      }`}
                    >
                      {s.has_verified_blueprint ? "Verified" : "Pending"}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        setError(null);
                        try {
                          await api.admin.deleteSubject(s.id);
                          setMessage(`Deleted subject ${s.name}.`);
                          await reloadAll();
                        } catch (err) {
                          setError(
                            err instanceof ApiError
                              ? err.message
                              : "Delete failed."
                          );
                        }
                      }}
                      className="text-[12px] font-medium text-danger hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
