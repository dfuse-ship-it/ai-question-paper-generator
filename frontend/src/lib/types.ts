export interface User {
  id: number;
  full_name: string;
  email: string;
  role: "student" | "admin" | string;
  is_active: boolean;
  preferred_board_id: number | null;
  preferred_class_id: number | null;
  preferred_subject_id: number | null;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface EducationBoard {
  id: number;
  code: string;
  name: string;
  short_name: string;
  region: string;
  description: string | null;
  is_prototype_default: boolean;
  is_active: boolean;
}

export interface SchoolClass {
  id: number;
  board_id: number;
  level: number;
  name: string;
  is_active: boolean;
}

export interface Subject {
  id: number;
  board_id: number;
  class_id: number;
  code: string;
  name: string;
  description: string | null;
  has_verified_syllabus: boolean;
  has_verified_blueprint: boolean;
  pyq_count: number;
  is_active: boolean;
}

export interface Concept {
  id: number;
  chapter_id: number;
  topic: string;
  sub_topic: string | null;
  learning_objective: string | null;
  is_deleted_from_syllabus: boolean;
}

export interface Chapter {
  id: number;
  syllabus_id: number;
  chapter_number: number;
  name: string;
  description: string | null;
  is_deleted_from_syllabus: boolean;
  weightage_marks: number | null;
  order_index: number;
  concepts: Concept[];
}

export type LicenseType =
  | "official_public"
  | "open_license"
  | "licensed"
  | "private_upload";

export type VerificationStatus = "draft" | "verified" | "rejected";

export interface SyllabusSummary {
  id: number;
  board_id: number;
  class_id: number;
  subject_id: number;
  board_name: string | null;
  class_name: string | null;
  subject_name: string | null;
  title: string;
  academic_year: string;
  version: string;
  source_name: string;
  source_url: string | null;
  license_type: LicenseType;
  notes: string | null;
  verification_status: VerificationStatus;
  is_active: boolean;
  chapter_count: number;
  active_chapter_count: number;
  concept_count: number;
  verified_at: string | null;
  created_at: string;
}

export interface SyllabusDetail extends SyllabusSummary {
  chapters: Chapter[];
}

export interface BlueprintSection {
  id?: number;
  blueprint_id?: number;
  section_code: string;
  title: string;
  question_type: string;
  total_questions: number;
  questions_to_answer: number;
  marks_per_question: number;
  section_marks?: number;
  has_internal_choice: boolean;
  is_compulsory: boolean;
  instructions?: string | null;
  order_index: number;
}

export type ExamType =
  | "public_exam"
  | "half_yearly"
  | "quarterly"
  | "revision_test"
  | "unit_test"
  | "custom_practice";

export interface Blueprint {
  id: number;
  board_id: number;
  class_id: number;
  subject_id: number;
  syllabus_id: number | null;
  board_name: string | null;
  class_name: string | null;
  subject_name: string | null;
  syllabus_title: string | null;
  name: string;
  exam_type: ExamType;
  academic_year: string;
  total_marks: number;
  computed_section_marks: number;
  marks_match: boolean;
  duration_minutes: number;
  is_official: boolean;
  verification_status: VerificationStatus;
  source_name: string | null;
  source_url: string | null;
  license_type: LicenseType;
  instructions: string | null;
  difficulty_distribution: Record<string, number> | null;
  competency_distribution: Record<string, number> | null;
  chapter_constraints: Array<{
    chapter_id?: number | null;
    chapter_name: string;
    min_marks: number;
    max_marks?: number | null;
  }> | null;
  is_active: boolean;
  verified_at: string | null;
  created_at: string;
  sections: BlueprintSection[];
}

export interface AdminOverview {
  boards_count: number;
  classes_count: number;
  subjects_count: number;
  syllabuses_total: number;
  syllabuses_verified: number;
  syllabuses_draft: number;
  blueprints_total: number;
  blueprints_verified: number;
  blueprints_draft: number;
  pyq_papers_total: number;
  pyq_papers_verified: number;
  questions_pending_review: number;
  questions_approved: number;
}

export type DifficultyLevel = "easy" | "medium" | "hard";
export type CompetencyLevel =
  | "knowledge"
  | "understanding"
  | "application"
  | "analysis"
  | "evaluation";
export type QuestionVerificationStatus =
  | "pending_review"
  | "approved"
  | "rejected";

export interface ExtractedQuestion {
  id: number;
  paper_id: number;
  board_id: number;
  class_id: number;
  subject_id: number;
  academic_year: string;
  section_code: string | null;
  question_number: string;
  parent_question_number: string | null;
  question_text: string;
  options_json: string[] | null;
  question_type: string;
  marks: number;
  chapter_id: number | null;
  chapter_name: string | null;
  topic: string | null;
  sub_topic: string | null;
  difficulty: DifficultyLevel;
  competency: CompetencyLevel;
  answer_text: string | null;
  source_page: number | null;
  ai_confidence: number | null;
  classification_source: "ai_gemini" | "heuristic" | "human_edited" | string;
  verification_status: QuestionVerificationStatus;
  is_out_of_syllabus?: boolean;
  syllabus_match_note?: string | null;
  review_notes: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface PyqPaper {
  id: number;
  board_id: number;
  class_id: number;
  subject_id: number;
  syllabus_id: number | null;
  board_name: string | null;
  class_name: string | null;
  subject_name: string | null;
  title: string;
  academic_year: string;
  exam_type: string;
  document_kind: "question_paper" | "marking_scheme" | string;
  linked_question_paper_id: number | null;
  original_filename: string;
  file_size_bytes: number;
  page_count: number;
  source_name: string;
  source_url: string | null;
  license_type: LicenseType;
  is_scanned: boolean;
  scanned_pages_count: number;
  ocr_required: boolean;
  extraction_method: string;
  extraction_status: string;
  extraction_notes: string | null;
  verification_status: VerificationStatus;
  question_count: number;
  approved_question_count: number;
  pending_question_count: number;
  verified_at: string | null;
  created_at: string;
}

export interface PyqPaperDetail extends PyqPaper {
  raw_extracted_text: string | null;
  extracted_questions: ExtractedQuestion[];
}

export interface AnalyzePaperResponse {
  paper: PyqPaper;
  extracted_count: number;
  extraction_method: string;
  classification_engine: string;
  warning: string | null;
}

export interface DashboardSummary {
  user_name: string;
  user_role: string;
  supported_boards_count: number;
  selected_curriculum: {
    board: EducationBoard | null;
    school_class: SchoolClass | null;
    subject: Subject | null;
  };
  pyq_papers_uploaded: number;
  generated_papers_count: number;
  verified_syllabuses_count: number;
  verified_blueprints_count: number;
  recent_papers: { id: number; title: string }[];
  database_engine: string;
  current_phase: number;
  data_status_notice: string;
}

export interface HealthResponse {
  status: string;
  database: string;
  database_engine: string;
}
