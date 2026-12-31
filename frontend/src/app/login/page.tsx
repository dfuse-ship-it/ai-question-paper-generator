"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { BookOpenIcon } from "@/components/Icons";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState<"email" | "password">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
            {step === "email" ? "Log in to PaperForge" : "Enter your password"}
          </h1>
          <p className="mt-1 text-[13px] text-text-secondary">
            {step === "email"
              ? "Use your email address to continue."
              : "Verify your password to open your workspace."}
          </p>

          {step === "password" && (
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setPassword("");
                setError(null);
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-md border border-border-subtle bg-surface-elevated px-2.5 py-1 text-[12px] font-medium text-text-secondary hover:border-border-strong hover:text-text-primary"
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent">
                {email.charAt(0).toUpperCase()}
              </span>
              <span>{email}</span>
              <span className="text-text-muted">Change</span>
            </button>
          )}

          {error && (
            <div className="mt-4 rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
              {error}
            </div>
          )}

          {step === "email" ? (
            <form onSubmit={handleEmailNext} className="mt-5 space-y-4">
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
                  autoFocus
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="mt-1.5 block h-9 w-full rounded-md border border-border-subtle bg-bg-secondary px-3 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="h-9 w-full rounded-md bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.99]"
              >
                Continue
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignIn} className="mt-5 space-y-4">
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
                    autoFocus
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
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

              <button
                type="submit"
                disabled={submitting}
                className="h-9 w-full rounded-md bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Signing in..." : "Log in"}
              </button>
            </form>
          )}
        </div>

        <p className="mt-5 text-center text-[13px] text-text-muted">
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="font-medium text-text-secondary hover:text-text-primary"
          >
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
