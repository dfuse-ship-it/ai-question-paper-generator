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
        <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          {phaseLabel}
        </span>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
      </div>

      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
          <InfoIcon className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900">
          Dataset is currently empty
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">
          {emptyStateMessage}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="text-sm font-semibold text-slate-900">
          Planned for upcoming implementation
        </h3>
        <ul className="mt-3 space-y-2 text-sm text-slate-600">
          {plannedItems.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6">
          <Link
            href="/dashboard"
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
