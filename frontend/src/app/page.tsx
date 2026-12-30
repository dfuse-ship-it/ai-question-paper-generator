"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  BookOpenIcon,
  ChartIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "@/components/Icons";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <BookOpenIcon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">PaperForge</p>
              <p className="text-[11px] font-medium text-slate-500">
                Indian School Exam Prep
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
            >
              Create Account
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-3xl">
          <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
            Tamil Nadu State Board, CBSE &amp; ICSE &middot; Verified Data Platform
          </span>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
            Structured, syllabus-first question papers for Indian school students.
          </h1>
          <p className="mt-5 text-base leading-7 text-slate-600 sm:text-lg">
            Built around verified syllabuses, official examination blueprints, and
            real previous-year question papers. Initial prototype focuses on{" "}
            <span className="font-medium text-slate-900">
              Tamil Nadu State Board &middot; Class 10 &middot; Science
            </span>
            , with strict isolation across every board.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="inline-flex items-center rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Get Started as a Student
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Sign In to Dashboard
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <ShieldCheckIcon className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Strict Board Isolation
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Tamil Nadu State Board, CBSE, and ICSE each have separate classes,
              subjects, syllabuses, and examination patterns in the database.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <ChartIcon className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Honest Historical Data
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              No invented PYQs or fake examination blueprints. Empty datasets are
              clearly labeled until verified official documents are uploaded.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <SparklesIcon className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Explainable Selection
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Built phase by phase so upcoming engines select, generate, validate,
              and explain every question against your board syllabus.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
