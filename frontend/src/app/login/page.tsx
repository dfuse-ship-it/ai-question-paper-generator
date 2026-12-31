"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { BookOpenIcon } from "@/components/Icons";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState<"email" | "password">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleEmailNext = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    setEmail(trimmed);
    setStep("password");
  };

  const handleSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      router.push("/dashboard");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Something went wrong while signing in. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f0f4f9] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 shadow-sm sm:p-10">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <BookOpenIcon className="h-5 w-5" />
          </div>
          <span className="text-lg font-semibold tracking-tight text-slate-900">
            PaperForge
          </span>
        </Link>

        <h1 className="mt-6 text-2xl font-normal tracking-tight text-slate-900">
          {step === "email" ? "Sign in" : "Welcome"}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          {step === "email"
            ? "Use your PaperForge account to continue"
            : "Enter your password to continue to your curriculum"}
        </p>

        {step === "password" && (
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setPassword("");
              setError(null);
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-full border border-slate-300 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-semibold text-white">
              {email.charAt(0).toUpperCase()}
            </span>
            <span>{email}</span>
            <span className="text-slate-400">▾</span>
          </button>
        )}

        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {step === "email" ? (
          <form onSubmit={handleEmailNext} className="mt-7 space-y-6">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium text-slate-600"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoFocus
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <Link
                href="/register"
                className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
              >
                Create account
              </Link>
              <button
                type="submit"
                className="rounded-full bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
              >
                Next
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSignIn} className="mt-6 space-y-6">
            <div>
              <label
                htmlFor="password"
                className="block text-xs font-medium text-slate-600"
              >
                Enter your password
              </label>
              <input
                id="password"
                type="password"
                required
                autoFocus
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setPassword("");
                  setError(null);
                }}
                className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
              >
                Use another email
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Signing in..." : "Sign in"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
