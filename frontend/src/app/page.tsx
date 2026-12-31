"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import {
  BookOpenIcon,
  ChartIcon,
  MoonIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SunIcon,
} from "@/components/Icons";

export default function HomePage() {
  const { user, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary">
      <header className="border-b border-border-subtle bg-bg-primary/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-white">
              <BookOpenIcon className="h-4 w-4" />
            </div>
            <span className="text-[14px] font-semibold tracking-tight">
              PaperForge
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary hover:border-border-strong hover:text-text-primary"
            >
              {theme === "dark" ? (
                <SunIcon className="h-4 w-4" />
              ) : (
                <MoonIcon className="h-4 w-4" />
              )}
            </button>
            <Link
              href="/login"
              className="inline-flex h-8 items-center rounded-md px-3 text-[13px] font-medium text-text-secondary hover:bg-surface-hover hover:text-text-primary"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="inline-flex h-8 items-center rounded-md bg-accent px-3.5 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.98]"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-[12px] font-medium text-text-secondary">
            Tamil Nadu State Board · CBSE · ICSE
          </span>
          <h1 className="mt-5 text-[28px] font-semibold leading-tight tracking-tight text-text-primary sm:text-[36px]">
            Syllabus-grounded question papers, built like an exam board.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-text-secondary">
            Generate structured practice papers from verified syllabuses,
            official blueprints, and reviewed previous-year questions — with
            transparent selection reasoning and PDF export.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/register"
              className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.98]"
            >
              <span>Get started</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </Link>
            <Link
              href="/login"
              className="inline-flex h-9 items-center rounded-md border border-border-subtle bg-surface px-4 text-[13px] font-medium text-text-primary hover:border-border-strong hover:bg-surface-elevated"
            >
              Log in to workspace
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: ShieldCheckIcon,
              title: "Verified curricula",
              desc: "Separate board syllabuses, deleted-topic exclusion, and blueprint constraints.",
            },
            {
              icon: ChartIcon,
              title: "Normalized PYQ trends",
              desc: "Year-normalized historical frequency and marks analysis across verified papers.",
            },
            {
              icon: SparklesIcon,
              title: "Explainable selection",
              desc: "Every question includes why it was chosen, plus board-style AI drafts when needed.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-border-subtle bg-surface p-5"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-md border border-border-subtle bg-surface-elevated text-accent">
                  <Icon className="h-4 w-4" />
                </div>
                <h2 className="mt-3.5 text-[14px] font-medium text-text-primary">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-text-secondary">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
