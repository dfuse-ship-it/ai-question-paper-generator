"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { api, ApiError } from "@/lib/api";
import type { EducationBoard, SchoolClass, Subject } from "@/lib/types";
import { MoonIcon, SunIcon } from "@/components/Icons";

export default function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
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
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-[22px] font-semibold text-text-primary">
          Account settings
        </h1>
        <p className="mt-1 text-[13px] text-text-secondary">
          Update your profile, theme, and saved curriculum preferences.
        </p>
      </div>

      {/* Theme Preference */}
      <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface p-4">
        <div>
          <p className="text-[13px] font-medium text-text-primary">Appearance</p>
          <p className="text-[12px] text-text-secondary">
            Dark theme by default, with a light option.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-md border border-border-subtle bg-bg-secondary p-1">
          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-[12px] font-medium ${
              theme === "dark"
                ? "bg-surface-elevated text-text-primary"
                : "text-text-muted hover:text-text-primary"
            }`}
          >
            <MoonIcon className="h-3.5 w-3.5" />
            <span>Dark</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-[12px] font-medium ${
              theme === "light"
                ? "bg-surface-elevated text-text-primary"
                : "text-text-muted hover:text-text-primary"
            }`}
          >
            <SunIcon className="h-3.5 w-3.5" />
            <span>Light</span>
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-xl border border-border-subtle bg-surface p-5"
      >
        {message && (
          <div className="rounded-md border border-success/30 bg-success-soft px-3 py-2 text-[12px] text-success">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="settings-name"
            className="block text-[12px] font-medium text-text-secondary"
          >
            Full name
          </label>
          <input
            id="settings-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1.5 block h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-[12px] font-medium text-text-secondary">
              Email address
            </label>
            <input
              type="email"
              disabled
              value={user?.email || ""}
              className="mt-1.5 block h-9 w-full cursor-not-allowed rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-muted"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-text-secondary">
              Account role
            </label>
            <input
              type="text"
              disabled
              value={user?.role === "admin" ? "Administrator" : "Student"}
              className="mt-1.5 block h-9 w-full cursor-not-allowed rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-muted"
            />
          </div>
        </div>

        <div className="border-t border-border-subtle pt-4">
          <h2 className="text-[13px] font-semibold text-text-primary">
            Saved curriculum selection
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="settings-board"
                className="block text-[12px] font-medium text-text-secondary"
              >
                Education board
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
                className="mt-1 block h-8 w-full rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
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
                className="block text-[12px] font-medium text-text-secondary"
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
                className="mt-1 block h-8 w-full rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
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
                className="block text-[12px] font-medium text-text-secondary"
              >
                Subject
              </label>
              <select
                id="settings-subject"
                value={subjectId}
                onChange={(e) =>
                  setSubjectId(e.target.value ? Number(e.target.value) : "")
                }
                className="mt-1 block h-8 w-full rounded-md border border-border-subtle bg-bg-secondary px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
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

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <button
            type="button"
            onClick={() => {
              logout();
              router.push("/login");
            }}
            className="h-8 rounded-md border border-danger/30 bg-transparent px-3.5 text-[13px] font-medium text-danger hover:bg-danger-soft"
          >
            Sign out
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-8 rounded-md bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
