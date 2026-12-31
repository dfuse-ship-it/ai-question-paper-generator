"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { ShieldCheckIcon } from "./Icons";
import { Skeleton } from "./ui";

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-36 rounded-xl" />
      </div>
    );
  }

  if (user?.role !== "admin") {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-warning/30 bg-surface p-6 text-center">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-warning-soft text-warning">
          <ShieldCheckIcon className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-[16px] font-semibold text-text-primary">
          Administrator access required
        </h1>
        <p className="mt-1.5 text-[13px] text-text-secondary">
          You are signed in as a student. Only administrators can manage boards,
          upload official syllabuses, or verify examination blueprints.
        </p>
        <p className="mt-3 rounded-lg border border-border-subtle bg-bg-secondary p-2.5 font-mono text-[11px] text-text-muted">
          python -m app.cli create-admin --name &quot;Admin&quot; --email
          admin@example.com --password &quot;StrongPassword123&quot;
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex h-8 items-center rounded-md bg-accent px-3.5 text-[13px] font-medium text-white hover:bg-accent-hover"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
