import { PhaseNotice } from "@/components/PhaseNotice";

export default function PapersPage() {
  return (
    <PhaseNotice
      title="My Question Papers"
      phaseLabel="Phase 5 & Phase 6"
      description="Access every question paper you have generated along with its answer key, detailed solutions, chapter breakdown, and downloadable PDF."
      emptyStateMessage="You have not generated any question papers yet. Once the syllabus, blueprint, and selection engine are connected, your papers will be stored here."
      plannedItems={[
        "View full formatted examination papers with internal choices and marks.",
        "Toggle answer keys, detailed solutions, and selection explanations.",
        "Download verified papers as clean printable PDFs.",
      ]}
    />
  );
}
