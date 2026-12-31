"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const needsCurriculumSelection =
    Boolean(user) &&
    user?.role !== "admin" &&
    (!user?.preferred_board_id ||
      !user?.preferred_class_id ||
      !user?.preferred_subject_id);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (needsCurriculumSelection && pathname !== "/select-curriculum") {
      router.replace("/select-curriculum");
    }
  }, [loading, user, needsCurriculumSelection, pathname, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          <p className="text-sm text-slate-600">Loading your workspace...</p>
        </div>
      </div>
    );
  }

  if (!user || (needsCurriculumSelection && pathname !== "/select-curriculum")) {
    return null;
  }

  return <>{children}</>;
}
