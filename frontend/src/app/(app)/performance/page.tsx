import { PhaseNotice } from "@/components/PhaseNotice";

export default function PerformancePage() {
  return (
    <PhaseNotice
      title="Performance Overview"
      phaseLabel="Future Phase"
      description="Track practice progress across chapters, difficulty levels, and learning competencies once you begin generating and completing papers."
      emptyStateMessage="No practice attempts have been recorded yet. Performance metrics will appear automatically once generated papers and self-assessment tracking are added."
      plannedItems={[
        "Chapter-wise practice coverage based on your saved board syllabus.",
        "Difficulty and competency readiness overview.",
        "Recommended revision areas based on your own completed papers.",
      ]}
    />
  );
}
