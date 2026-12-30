"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { AdminOverview } from "@/lib/types";
import { BookOpenIcon, DocumentIcon, LibraryIcon } from "@/components/Icons";

export default function AdminOverviewClient() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.admin
      .getOverview()
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Could not load admin overview."
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          Administrator Panel &middot; Curriculum, PYQ &amp; Blueprint Management
        </span>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Curriculum &amp; Blueprint Management
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload, review, and verify official boards, subjects, syllabuses, and
          examination blueprints before making them available to students.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Education Boards</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {overview?.boards_count ?? "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {overview?.classes_count ?? 0} class(es) &middot;{" "}
            {overview?.subjects_count ?? 0} subject(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Verified Syllabuses</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {overview?.syllabuses_verified ?? "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {overview?.syllabuses_draft ?? 0} draft pending review
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Verified Blueprints</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {overview?.blueprints_verified ?? "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {overview?.blueprints_draft ?? 0} draft pending review
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">PYQ Papers &amp; Queue</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {overview?.pyq_papers_verified ?? "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {overview?.pyq_papers_total ?? 0} uploaded &middot;{" "}
            {overview?.questions_pending_review ?? 0} Q(s) pending review
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/admin/curriculum"
          className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-xs"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <BookOpenIcon className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900 group-hover:text-indigo-700">
            Boards, Classes &amp; Subjects
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Add new state boards, classes, or subjects while keeping each board
            strictly isolated.
          </p>
        </Link>

        <Link
          href="/admin/syllabuses"
          className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-xs"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <LibraryIcon className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900 group-hover:text-indigo-700">
            Syllabuses &amp; Chapters
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Create or upload JSON syllabuses, add chapters/topics, mark deleted
            units, and verify official versions.
          </p>
        </Link>

        <Link
          href="/admin/blueprints"
          className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-xs"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <DocumentIcon className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900 group-hover:text-indigo-700">
            Examination Blueprints
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Configure sections, marks per question, internal choices, difficulty
            splits, and verify official patterns.
          </p>
        </Link>

        <Link
          href="/admin/pyq"
          className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-xs"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <DocumentIcon className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900 group-hover:text-indigo-700">
            PYQ Upload &amp; Review
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Upload PDFs, detect scans, extract &amp; classify questions, and
            approve them before entering the PYQ database.
          </p>
        </Link>
      </div>
    </div>
  );
}
