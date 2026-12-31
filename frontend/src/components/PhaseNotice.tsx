import Link from "next/link";
import { InfoIcon } from "./Icons";

interface PhaseNoticeProps {
  title: string;
  phaseLabel: string;
  description: string;
  plannedItems: string[];
  emptyStateMessage: string;
}

export function PhaseNotice({
  title,
  phaseLabel,
  description,
  plannedItems,
  emptyStateMessage,
}: PhaseNoticeProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <span className="inline-flex items-center rounded-md border border-accent/20 bg-accent-soft px-2.5 py-0.5 text-[12px] font-medium text-accent">
          {phaseLabel}
        </span>
        <h1 className="mt-3 text-[22px] font-semibold tracking-tight text-text-primary">
          {title}
        </h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-text-secondary">
          {description}
        </p>
      </div>

      <div className="rounded-xl border border-dashed border-border-subtle bg-surface p-8 text-center">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-border-subtle bg-surface-elevated text-text-muted">
          <InfoIcon className="h-5 w-5" />
        </div>
        <h2 className="mt-3 text-[14px] font-medium text-text-primary">
          Dataset is currently empty
        </h2>
        <p className="mx-auto mt-1.5 max-w-xl text-[13px] leading-relaxed text-text-secondary">
          {emptyStateMessage}
        </p>
      </div>

      <div className="rounded-xl border border-border-subtle bg-surface p-6">
        <h3 className="text-[13px] font-medium text-text-primary">
          Planned for upcoming implementation
        </h3>
        <ul className="mt-3 space-y-2 text-[13px] text-text-secondary">
          {plannedItems.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <div className="mt-5">
          <Link
            href="/dashboard"
            className="inline-flex h-8 items-center rounded-md border border-border-subtle bg-transparent px-3 text-[13px] font-medium text-text-secondary hover:border-border-strong hover:bg-surface-hover hover:text-text-primary"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
