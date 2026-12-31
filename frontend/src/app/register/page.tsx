"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import type { EducationBoard, SchoolClass } from "@/lib/types";
import { BookOpenIcon } from "@/components/Icons";

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [boards, setBoards] = useState<EducationBoard[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);

  const [boardId, setBoardId] = useState<number | "">("");
  const [classId, setClassId] = useState<number | "">("");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .getBoards()
      .then((data) => {
        setBoards(data);
        const defaultBoard = data.find((b) => b.is_prototype_default) || data[0];
        if (defaultBoard) {
          setBoardId(defaultBoard.id);
        }
      })
      .catch(() => {
        // User can still submit and backend will assign default prototype selection
      });
  }, []);

  useEffect(() => {
    if (!boardId) return;
    let cancelled = false;
    api
      .getClasses(Number(boardId))
      .then((data) => {
        if (cancelled) return;
        setClasses(data);
        setClassId(data[0]?.id ?? "");
      })
      .catch(() => {
        if (!cancelled) setClasses([]);
      });
    return () => {
      cancelled = true;
    };
  }, [boardId]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setSubmitting(true);
    try {
      await register({
        full_name: fullName,
        email,
        password,
        preferred_board_id: boardId === "" ? null : Number(boardId),
        preferred_class_id: classId === "" ? null : Number(classId),
        preferred_subject_id: null,
      });
      router.push("/dashboard");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Could not create account. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg-primary px-4 py-12">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 flex justify-center">
          <Link href="/" className="inline-flex items-center gap-2 text-text-primary">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-white">
              <BookOpenIcon className="h-4 w-4" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight">
              PaperForge
            </span>
          </Link>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface p-6">
          <h1 className="text-[20px] font-semibold tracking-tight text-text-primary">
            Create your account
          </h1>
          <p className="mt-1 text-[13px] text-text-secondary">
            Choose your education board and class. Access any subject inside.
          </p>

          {error && (
            <div className="mt-4 rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div>
              <label
                htmlFor="full_name"
                className="block text-[12px] font-medium text-text-secondary"
              >
                Full name
              </label>
              <input
                id="full_name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Priya Sharma"
                className="mt-1.5 block h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-[12px] font-medium text-text-secondary"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                className="mt-1.5 block h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-[12px] font-medium text-text-secondary"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="block h-9 w-full rounded-md border border-border-subtle bg-bg-secondary pl-3 pr-9 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center px-2.5 text-text-muted hover:text-text-primary"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            {boards.length > 0 && (
              <div className="space-y-3 rounded-lg border border-border-subtle bg-bg-secondary p-3.5">
                <p className="text-[11px] font-medium text-text-muted">
                  Curriculum preference
                </p>

                <div>
                  <label
                    htmlFor="board"
                    className="block text-[12px] font-medium text-text-secondary"
                  >
                    Education board
                  </label>
                  <select
                    id="board"
                    value={boardId}
                    onChange={(e) => {
                      const next = e.target.value ? Number(e.target.value) : "";
                      setBoardId(next);
                      if (!next) {
                        setClasses([]);
                        setClassId("");
                      }
                    }}
                    className="mt-1 block h-8 w-full rounded-md border border-border-subtle bg-surface px-2.5 text-[13px] text-text-primary focus:border-accent focus:outline-none"
                  >
                    {boards.map((board) => (
                      <option key={board.id} value={board.id}>
                        {board.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="class"
                    className="block text-[12px] font-medium text-text-secondary"
                  >
                    Class
                  </label>
                  <select
                    id="class"
                    value={classId}
                    onChange={(e) => {
                      const next = e.target.value ? Number(e.target.value) : "";
                      setClassId(next);
                    }}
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
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 h-9 w-full rounded-md bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Creating account..." : "Create account"}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-[13px] text-text-muted">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-text-secondary hover:text-text-primary"
          >
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
