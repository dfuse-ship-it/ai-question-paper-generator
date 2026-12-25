import { PhaseNotice } from "@/components/PhaseNotice";

export default function AnalysisPage() {
  return (
    <PhaseNotice
      title="Paper Analysis & Historical Trends"
      phaseLabel="Phase 4"
      description="Understand chapter-wise frequencies, marks distribution, difficulty balance, and explainable question selection reasons calculated in Python."
      emptyStateMessage="There are no verified PYQ records to analyze yet. Historical trend scores are only computed from approved real question papers."
      plannedItems={[
        "Year-normalized chapter-wise and concept-wise question frequency tables.",
        "Question type, difficulty, and competency distribution breakdowns.",
        "Explainable selection reasoning for every question chosen in generated papers.",
        "Explicit notice that historical trends are supporting evidence, never exam predictions.",
      ]}
    />
  );
}
