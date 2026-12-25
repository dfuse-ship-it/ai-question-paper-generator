"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { ShieldCheckIcon } from "./Icons";

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  if (user?.role !== "admin") {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
          <ShieldCheckIcon className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-amber-950">
          Administrator access required
        </h1>
        <p className="mt-2 text-sm leading-6 text-amber-900">
          You are currently signed in as a student. Only administrators can manage
          education boards, upload official syllabuses, or verify examination
          blueprints.
        </p>
        <p className="mt-3 rounded-lg bg-white/80 p-3 font-mono text-xs text-slate-700">
          python -m app.cli create-admin --name &quot;Admin&quot; --email
          admin@example.com --password &quot;StrongPassword123&quot;
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          Back to Student Dashboard
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
