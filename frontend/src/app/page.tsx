"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, FileText, Sparkles } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { Reveal, SpotlightCard } from "@/components/ui";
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
    <div className="relative min-h-screen overflow-x-clip bg-bg-primary text-text-primary">
      {/* Subtle obsidian top ambient glow */}
      <div
        aria-hidden="true"
        className="pf-hero-glow pointer-events-none absolute inset-x-0 top-0 h-[520px]"
      />

      <header className="relative z-10 border-b border-border-subtle bg-bg-primary/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="pf-glass flex h-7 w-7 items-center justify-center rounded-md bg-accent text-white">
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
              className="pf-glass inline-flex h-8 w-8 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary hover:border-border-strong hover:text-text-primary"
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
              className="pf-glass inline-flex h-8 items-center rounded-md bg-accent px-3.5 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.98]"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-2xl">
          <Reveal immediate delay={0}>
            <span className="pf-glass inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-[12px] font-medium text-text-secondary">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              Tamil Nadu State Board · CBSE · ICSE
            </span>
          </Reveal>

          <Reveal immediate delay={60}>
            <h1 className="pf-text-gradient mt-5 text-[30px] font-semibold leading-[1.12] tracking-[-0.03em] sm:text-[42px]">
              Syllabus-grounded question papers, built like an exam board.
            </h1>
          </Reveal>

          <Reveal immediate delay={120}>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-text-secondary">
              Generate structured practice papers from verified syllabuses,
              official blueprints, and reviewed previous-year questions — with
              transparent selection reasoning and PDF export.
            </p>
          </Reveal>

          <Reveal immediate delay={180}>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="pf-glass inline-flex h-9 items-center gap-2 rounded-md bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover active:scale-[0.98]"
              >
                <span>Get started</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Link>
              <Link
                href="/login"
                className="pf-glass inline-flex h-9 items-center rounded-md border border-border-subtle bg-surface px-4 text-[13px] font-medium text-text-primary hover:border-border-strong hover:bg-surface-elevated active:scale-[0.98]"
              >
                Log in to workspace
              </Link>
            </div>
          </Reveal>
        </div>

        {/* Hero showcase mockup with subtle 3D perspective tilt-in settle */}
        <div
          className="pf-tilt-in mt-12 sm:mt-16"
          style={{ animationDelay: "220ms" }}
          aria-hidden="true"
        >
          <SpotlightCard className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-border-subtle bg-bg-secondary/80 px-4 py-2.5">
              <div className="flex items-center gap-2 text-[12px] text-text-secondary">
                <FileText className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} />
                <span className="font-medium text-text-primary">
                  Model paper blueprint
                </span>
                <span className="text-text-muted">·</span>
                <span className="text-text-muted">Verified syllabus</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md bg-success-soft px-2 py-0.5 text-[11px] font-medium text-success">
                  <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
                  Marks balanced
                </span>
                <span className="hidden rounded-md border border-border-subtle bg-surface-elevated px-2 py-0.5 text-[11px] text-text-muted sm:inline-flex">
                  ⌘K
                </span>
              </div>
            </div>

            <div className="grid divide-y divide-border-subtle sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="space-y-3 p-5 sm:col-span-2">
                <div className="flex items-center justify-between text-[11px] text-text-muted">
                  <span>Part I · Multiple choice</span>
                  <span>1 mark each</span>
                </div>
                <div className="space-y-2">
                  {[
                    { code: "Q1", tag: "2024 PYQ", text: "Chapter-mapped question with normalized frequency score" },
                    { code: "Q2", tag: "Template", text: "Verified practice item balanced for difficulty & competency" },
                    { code: "Q3", tag: "AI Draft", text: "Board-style draft generated only when curated banks are short" },
                  ].map((row) => (
                    <div
                      key={row.code}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2 text-[12px]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="font-mono text-[11px] text-text-muted">
                          {row.code}
                        </span>
                        <span className="truncate text-text-secondary">
                          {row.text}
                        </span>
                      </div>
                      <span className="shrink-0 rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent">
                        {row.tag}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3 bg-bg-secondary/40 p-5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-text-secondary">
                  <Sparkles className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} />
                  Selection summary
                </div>
                <div className="space-y-2.5 text-[12px]">
                  {[
                    { label: "Easy", pct: "30%", width: "w-[30%]" },
                    { label: "Medium", pct: "50%", width: "w-[50%]" },
                    { label: "Hard", pct: "20%", width: "w-[20%]" },
                  ].map((bar) => (
                    <div key={bar.label} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-text-secondary">{bar.label}</span>
                        <span className="font-mono text-text-muted">{bar.pct}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                        <div className={`h-full rounded-full bg-accent/80 ${bar.width}`} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </SpotlightCard>
        </div>

        {/* Feature cards with cursor-tracking spotlight border & surface glow */}
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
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
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.title} delay={idx * 70}>
                <SpotlightCard className="h-full p-5">
                  <div className="pf-glass flex h-8 w-8 items-center justify-center rounded-md border border-border-subtle bg-surface-elevated text-accent">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h2 className="mt-3.5 text-[14px] font-medium text-text-primary">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-text-secondary">
                    {item.desc}
                  </p>
                </SpotlightCard>
              </Reveal>
            );
          })}
        </div>
      </main>
    </div>
  );
}
