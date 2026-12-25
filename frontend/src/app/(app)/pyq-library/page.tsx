import { PhaseNotice } from "@/components/PhaseNotice";

export default function PyqLibraryPage() {
  return (
    <PhaseNotice
      title="Previous-Year Question Paper Library"
      phaseLabel="Phase 3"
      description="Store, search, filter, and inspect verified official previous-year question papers separated strictly by board, class, subject, and academic year."
      emptyStateMessage="No previous-year question papers have been uploaded yet. We never fabricate PYQ datasets or redistribute copyrighted documents without verification."
      plannedItems={[
        "Administrator PDF upload for official question papers and marking schemes.",
        "Text extraction with PyMuPDF and OCR fallback for scanned papers.",
        "Human review workflow to edit and approve extracted questions before adding them to the intelligence engine.",
        "Clear separation between public official resources and private uploaded documents.",
      ]}
    />
  );
}
