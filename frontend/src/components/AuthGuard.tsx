"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Skeleton } from "./ui";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const needsCurriculumSelection =
    Boolean(user) &&
    user?.role !== "admin" &&
    (!user?.preferred_board_id || !user?.preferred_class_id);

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
      <div className="flex min-h-screen bg-bg-primary p-6">
        <div className="mx-auto w-full max-w-5xl space-y-4">
          <Skeleton className="h-8 w-48" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
          </div>
          <Skeleton className="h-56 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!user || (needsCurriculumSelection && pathname !== "/select-curriculum")) {
    return null;
  }

  return <>{children}</>;
}
