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
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-[22px] font-semibold text-text-primary">
          Curriculum &amp; blueprint management
        </h1>
        <p className="mt-1 text-[13px] text-text-secondary">
          Upload, review, and verify official boards, subjects, syllabuses, and
          examination blueprints.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">
          {error}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border-subtle bg-surface p-4">
          <p className="text-[12px] font-medium text-text-secondary">Education boards</p>
          <p className="mt-2 text-[22px] font-semibold text-text-primary">
            {overview?.boards_count ?? "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-text-muted">
            {overview?.classes_count ?? 0} class(es) · {overview?.subjects_count ?? 0} subject(s)
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface p-4">
          <p className="text-[12px] font-medium text-text-secondary">Verified syllabuses</p>
          <p className="mt-2 text-[22px] font-semibold text-text-primary">
            {overview?.syllabuses_verified ?? "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-text-muted">
            {overview?.syllabuses_draft ?? 0} draft pending review
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface p-4">
          <p className="text-[12px] font-medium text-text-secondary">Verified blueprints</p>
          <p className="mt-2 text-[22px] font-semibold text-text-primary">
            {overview?.blueprints_verified ?? "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-text-muted">
            {overview?.blueprints_draft ?? 0} draft pending review
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface p-4">
          <p className="text-[12px] font-medium text-text-secondary">PYQ papers &amp; queue</p>
          <p className="mt-2 text-[22px] font-semibold text-text-primary">
            {overview?.pyq_papers_verified ?? "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-text-muted">
            {overview?.pyq_papers_total ?? 0} uploaded · {overview?.questions_pending_review ?? 0} Q(s) pending
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {[
          {
            href: "/admin/curriculum",
            icon: BookOpenIcon,
            title: "Boards, classes & subjects",
            desc: "Add new state boards, classes, or subjects while keeping each board isolated.",
          },
          {
            href: "/admin/syllabuses",
            icon: LibraryIcon,
            title: "Syllabuses & chapters",
            desc: "Create or import syllabuses, reconcile textbooks, and verify official versions.",
          },
          {
            href: "/admin/blueprints",
            icon: DocumentIcon,
            title: "Examination blueprints",
            desc: "Configure sections, marks per question, internal choices, and difficulty splits.",
          },
          {
            href: "/admin/pyq",
            icon: DocumentIcon,
            title: "PYQ upload & review",
            desc: "Upload PDFs, extract & classify questions, and approve them for the database.",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group rounded-xl border border-border-subtle bg-surface p-4 hover:border-border-strong hover:bg-surface-elevated"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Icon className="h-4 w-4" />
              </div>
              <h2 className="mt-3 text-[14px] font-medium text-text-primary group-hover:text-accent">
                {card.title}
              </h2>
              <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">
                {card.desc}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
