"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import type { EducationBoard, SchoolClass, Subject } from "@/lib/types";

export default function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [boards, setBoards] = useState<EducationBoard[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const [boardId, setBoardId] = useState<number | "">(
    user?.preferred_board_id ?? ""
  );
  const [classId, setClassId] = useState<number | "">(
    user?.preferred_class_id ?? ""
  );
  const [subjectId, setSubjectId] = useState<number | "">(
    user?.preferred_subject_id ?? ""
  );

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getBoards()
      .then((data) => {
        setBoards(data);
        if (!user?.preferred_board_id && data[0]) {
          setBoardId(data[0].id);
        }
      })
      .catch(() => setBoards([]));
  }, [user?.preferred_board_id]);

  useEffect(() => {
    if (!boardId) return;
    let cancelled = false;
    api
      .getClasses(Number(boardId))
      .then((data) => {
        if (cancelled) return;
        setClasses(data);
        const match = data.find((c) => c.id === user?.preferred_class_id);
        setClassId(match?.id ?? data[0]?.id ?? "");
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
        const match = data.find((s) => s.id === user?.preferred_subject_id);
        setSubjectId(match?.id ?? data[0]?.id ?? "");
      })
      .catch(() => {
        if (!cancelled) setSubjects([]);
      });
    return () => {
      cancelled = true;
    };
  }, [boardId, classId, user?.preferred_subject_id]);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const updated = await api.updatePreferences({
        full_name: fullName,
        preferred_board_id: boardId === "" ? null : Number(boardId),
        preferred_class_id: classId === "" ? null : Number(classId),
        preferred_subject_id: subjectId === "" ? null : Number(subjectId),
      });
      setUser(updated);
      setMessage("Profile and study preferences updated successfully.");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not save settings. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Account Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Update your profile details and saved curriculum selection.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6"
      >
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

        <div>
          <label
            htmlFor="settings-name"
            className="block text-sm font-medium text-slate-700"
          >
            Full name
          </label>
          <input
            id="settings-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Email address
            </label>
            <input
              type="email"
              disabled
              value={user?.email || ""}
              className="mt-1.5 block w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Account role
            </label>
            <input
              type="text"
              disabled
              value={user?.role === "admin" ? "Administrator" : "Student"}
              className="mt-1.5 block w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
            />
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Saved Curriculum Selection
          </h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="settings-board"
                className="block text-xs font-medium text-slate-600"
              >
                Education Board
              </label>
              <select
                id="settings-board"
                value={boardId}
                onChange={(e) => {
                  const next = e.target.value ? Number(e.target.value) : "";
                  setBoardId(next);
                  if (!next) {
                    setClasses([]);
                    setClassId("");
                    setSubjects([]);
                    setSubjectId("");
                  }
                }}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
                htmlFor="settings-class"
                className="block text-xs font-medium text-slate-600"
              >
                Class
              </label>
              <select
                id="settings-class"
                value={classId}
                onChange={(e) => {
                  const next = e.target.value ? Number(e.target.value) : "";
                  setClassId(next);
                  if (!next) {
                    setSubjects([]);
                    setSubjectId("");
                  }
                }}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
                htmlFor="settings-subject"
                className="block text-xs font-medium text-slate-600"
              >
                Subject
              </label>
              <select
                id="settings-subject"
                value={subjectId}
                onChange={(e) =>
                  setSubjectId(e.target.value ? Number(e.target.value) : "")
                }
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
          <button
            type="button"
            onClick={() => {
              logout();
              router.push("/login");
            }}
            className="rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50"
          >
            Sign out
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? "Saving changes..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
