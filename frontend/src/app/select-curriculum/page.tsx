"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import type { EducationBoard, SchoolClass, Subject } from "@/lib/types";
import { BookOpenIcon } from "@/components/Icons";

export default function SelectCurriculumPage() {
  const { user, loading, setUser } = useAuth();
  const router = useRouter();

  const [boards, setBoards] = useState<EducationBoard[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const [boardId, setBoardId] = useState<number | "">("");
  const [classId, setClassId] = useState<number | "">("");
  const [subjectId, setSubjectId] = useState<number | "">("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    api
      .getBoards()
      .then((data) => {
        setBoards(data);
        const preferred =
          data.find((b) => b.id === user?.preferred_board_id) ||
          data.find((b) => b.is_prototype_default) ||
          data[0];
        if (preferred) setBoardId(preferred.id);
      })
      .catch(() => setBoards([]));
  }, [user?.preferred_board_id]);

  useEffect(() => {
    if (!boardId) return;
    let active = true;
    api
      .getClasses(Number(boardId))
      .then((data) => {
        if (!active) return;
        setClasses(data);
        setClassId(data[0]?.id ?? "");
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
        if (!active) return;
        setSubjects(data);
        setSubjectId(data[0]?.id ?? "");
      })
      .catch(() => {
        if (active) setSubjects([]);
      });
    return () => {
      active = false;
    };
  }, [boardId, classId]);

  const handleContinue = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!boardId || !classId || !subjectId) {
      setError("Please select your board, class, and subject.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await api.updatePreferences({
        preferred_board_id: Number(boardId),
        preferred_class_id: Number(classId),
        preferred_subject_id: Number(subjectId),
      });
      setUser(updated);
      router.replace("/dashboard");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not save your curriculum selection."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading || !user) return null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f0f4f9] px-4 py-12">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white p-8 shadow-sm sm:p-10">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <BookOpenIcon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-semibold text-slate-900">
              Choose your curriculum
            </p>
            <p className="text-xs text-slate-500">
              Signed in as {user.email}
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm text-slate-600">
          Select your education board, class, and subject before entering. The AI
          paper-setting workflow, syllabus, and PYQ library will tailor to your
          selection.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleContinue} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Education Board
            </label>
            <select
              value={boardId}
              onChange={(e) => {
                setBoardId(e.target.value ? Number(e.target.value) : "");
                setClassId("");
                setSubjectId("");
              }}
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Class
            </label>
            <select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value ? Number(e.target.value) : "");
                setSubjectId("");
              }}
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Subject
            </label>
            <select
              value={subjectId}
              onChange={(e) =>
                setSubjectId(e.target.value ? Number(e.target.value) : "")
              }
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={saving || !boardId || !classId || !subjectId}
            className="mt-2 w-full rounded-full bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving curriculum..." : "Continue to Dashboard"}
          </button>
        </form>
      </div>
    </div>
  );
}
