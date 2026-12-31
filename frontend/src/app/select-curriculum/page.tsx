"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import type { EducationBoard, SchoolClass } from "@/lib/types";
import { BookOpenIcon } from "@/components/Icons";

export default function SelectCurriculumPage() {
  const { user, loading, setUser } = useAuth();
  const router = useRouter();

  const [boards, setBoards] = useState<EducationBoard[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);

  const [boardId, setBoardId] = useState<number | "">("");
  const [classId, setClassId] = useState<number | "">("");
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

  const handleContinue = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!boardId || !classId) {
      setError("Please select your board and class.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await api.updatePreferences({
        preferred_board_id: Number(boardId),
        preferred_class_id: Number(classId),
        preferred_subject_id: null,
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg-primary px-4 py-12">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 flex justify-center">
          <div className="flex items-center gap-2 text-text-primary">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-white">
              <BookOpenIcon className="h-4 w-4" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight">
              PaperForge
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface p-6">
          <h1 className="text-[20px] font-semibold tracking-tight text-text-primary">
            Select your curriculum
          </h1>
          <p className="mt-1 text-[13px] text-text-secondary">
            Signed in as {user.email}. Choose your board and class — you can
            access any subject inside.
          </p>

          {error && (
            <div className="mt-4 rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
              {error}
            </div>
          )}

          <form onSubmit={handleContinue} className="mt-5 space-y-4">
            <div className="space-y-3 rounded-lg border border-border-subtle bg-bg-secondary p-3.5">
              <div>
                <label className="block text-[12px] font-medium text-text-secondary">
                  Education board
                </label>
                <select
                  value={boardId}
                  onChange={(e) => {
                    setBoardId(e.target.value ? Number(e.target.value) : "");
                    setClassId("");
                  }}
                  className="mt-1 block h-8 w-full rounded-md border border-border-subtle bg-surface px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
                >
                  {boards.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-text-secondary">
                  Class
                </label>
                <select
                  value={classId}
                  onChange={(e) =>
                    setClassId(e.target.value ? Number(e.target.value) : "")
                  }
                  className="mt-1 block h-8 w-full rounded-md border border-border-subtle bg-surface px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || !boardId || !classId}
              className="h-9 w-full rounded-md bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving..." : "Continue to workspace"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
