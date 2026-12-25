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
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Boards, Classes &amp; Subjects
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage supported education boards. Every class and subject is strictly
          linked to a single board.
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

      {/* Creation forms */}
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleAddBoard}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-sm font-semibold text-slate-900">Add Board</h2>
          <input
            required
            placeholder="Code (e.g., KERALA_STATE)"
            value={bCode}
            onChange={(e) => setBCode(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Full name"
            value={bName}
            onChange={(e) => setBName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Short name"
            value={bShort}
            onChange={(e) => setBShort(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Region / State"
            value={bRegion}
            onChange={(e) => setBRegion(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Create Board
          </button>
        </form>

        <form
          onSubmit={handleAddClass}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-sm font-semibold text-slate-900">Add Class</h2>
          <select
            required
            value={cBoardId}
            onChange={(e) =>
              setCBoardId(e.target.value ? Number(e.target.value) : "")
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Label (e.g., Class 12)"
            value={cName}
            onChange={(e) => setCName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Create Class
          </button>
        </form>

        <form
          onSubmit={handleAddSubject}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-sm font-semibold text-slate-900">Add Subject</h2>
          <select
            required
            value={sBoardId}
            onChange={(e) => {
              const nextBoard = e.target.value ? Number(e.target.value) : "";
              setSBoardId(nextBoard);
              const firstClass = classes.find((c) => c.board_id === nextBoard);
              setSClassId(firstClass?.id ?? "");
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Name (e.g., Mathematics)"
            value={sName}
            onChange={(e) => setSName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Create Subject
          </button>
        </form>
      </div>

      {/* Existing Directory Tables */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Configured Boards ({boards.length})
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">Code</th>
                <th className="py-2 pr-4">Board Name</th>
                <th className="py-2 pr-4">Region</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {boards.map((b) => (
                <tr key={b.id}>
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-700">
                    {b.code}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">
                    {b.name}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600">{b.region}</td>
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
                      className="text-xs font-medium text-red-600 hover:underline"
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

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Configured Subjects ({subjects.length})
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">Board</th>
                <th className="py-2 pr-4">Class</th>
                <th className="py-2 pr-4">Subject</th>
                <th className="py-2 pr-4">Syllabus</th>
                <th className="py-2 pr-4">Blueprint</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subjects.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-4 text-slate-700">
                    {boardName(s.board_id)}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-700">
                    {className(s.class_id)}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">
                    {s.name}
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        s.has_verified_syllabus
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {s.has_verified_syllabus ? "Verified" : "Pending"}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        s.has_verified_blueprint
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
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
                      className="text-xs font-medium text-red-600 hover:underline"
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
