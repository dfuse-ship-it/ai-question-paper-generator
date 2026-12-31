import type {
  AdminOverview,
  AnalyzePaperResponse,
  AuthTokenResponse,
  Blueprint,
  BlueprintSection,
  Chapter,
  Concept,
  DashboardSummary,
  EducationBoard,
  ExamType,
  ExtractedQuestion,
  HealthResponse,
  LicenseType,
  PyqPaper,
  PyqPaperDetail,
  QuestionVerificationStatus,
  SchoolClass,
  Subject,
  SyllabusDetail,
  SyllabusSummary,
  User,
  VerificationStatus,
} from "./types";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

const TOKEN_STORAGE_KEY = "paperforge_access_token";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  if (!isFormData && !headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  const activeToken = token !== undefined ? token : getStoredToken();
  if (activeToken) {
    headers.set("Authorization", `Bearer ${activeToken}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      "Could not connect to the backend server. Please make sure FastAPI is running on http://127.0.0.1:8000.",
      0
    );
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errorData = await response.json();
      if (typeof errorData?.detail === "string") {
        message = errorData.detail;
      } else if (Array.isArray(errorData?.detail) && errorData.detail[0]?.msg) {
        message = errorData.detail[0].msg;
      }
    } catch {
      // Keep default message
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthResponse>("/health", {}, null),

  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    preferred_board_id?: number | null;
    preferred_class_id?: number | null;
    preferred_subject_id?: number | null;
  }) =>
    request<AuthTokenResponse>(
      "/api/auth/register",
      { method: "POST", body: JSON.stringify(payload) },
      null
    ),

  login: (payload: { email: string; password: string }) =>
    request<AuthTokenResponse>(
      "/api/auth/login",
      { method: "POST", body: JSON.stringify(payload) },
      null
    ),

  getMe: (token?: string) => request<User>("/api/auth/me", {}, token),

  updatePreferences: (payload: {
    full_name?: string;
    preferred_board_id?: number | null;
    preferred_class_id?: number | null;
    preferred_subject_id?: number | null;
  }) =>
    request<User>("/api/auth/me/preferences", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getBoards: () => request<EducationBoard[]>("/api/boards", {}, null),

  getClasses: (boardId: number) =>
    request<SchoolClass[]>(`/api/classes?board_id=${boardId}`, {}, null),

  getSubjects: (boardId: number, classId: number) =>
    request<Subject[]>(
      `/api/subjects?board_id=${boardId}&class_id=${classId}`,
      {},
      null
    ),

  getDashboardSummary: () =>
    request<DashboardSummary>("/api/dashboard/summary"),

  // Student read endpoints (verified only)
  getVerifiedSyllabuses: (params?: {
    board_id?: number;
    class_id?: number;
    subject_id?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.board_id) qs.set("board_id", String(params.board_id));
    if (params?.class_id) qs.set("class_id", String(params.class_id));
    if (params?.subject_id) qs.set("subject_id", String(params.subject_id));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<SyllabusSummary[]>(`/api/syllabuses${suffix}`, {}, null);
  },

  getVerifiedSyllabusDetail: (syllabusId: number) =>
    request<SyllabusDetail>(`/api/syllabuses/${syllabusId}`, {}, null),

  getVerifiedBlueprints: (params?: {
    board_id?: number;
    class_id?: number;
    subject_id?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.board_id) qs.set("board_id", String(params.board_id));
    if (params?.class_id) qs.set("class_id", String(params.class_id));
    if (params?.subject_id) qs.set("subject_id", String(params.subject_id));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<Blueprint[]>(`/api/blueprints${suffix}`, {}, null);
  },

  // PYQ library (authenticated student + admin)
  listPyqPapers: (params?: {
    board_id?: number;
    class_id?: number;
    subject_id?: number;
    academic_year?: string;
    exam_type?: string;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.board_id) qs.set("board_id", String(params.board_id));
    if (params?.class_id) qs.set("class_id", String(params.class_id));
    if (params?.subject_id) qs.set("subject_id", String(params.subject_id));
    if (params?.academic_year) qs.set("academic_year", params.academic_year);
    if (params?.exam_type) qs.set("exam_type", params.exam_type);
    if (params?.search) qs.set("search", params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<PyqPaper[]>(`/api/pyq/papers${suffix}`);
  },

  getPyqPaperDetail: (paperId: number) =>
    request<PyqPaperDetail>(`/api/pyq/papers/${paperId}`),

  openPyqPdfInNewTab: async (paperId: number) => {
    const activeToken = getStoredToken();
    const res = await fetch(`${API_BASE_URL}/api/pyq/papers/${paperId}/file`, {
      headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
    });
    if (!res.ok) {
      throw new ApiError("Could not open PDF document.", res.status);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
  },

  uploadPrivatePyq: (formData: FormData) =>
    request<PyqPaper>("/api/pyq/upload", {
      method: "POST",
      body: formData,
    }),

  analyzePrivatePyq: (paperId: number, replacePending = true) =>
    request<AnalyzePaperResponse>(
      `/api/pyq/papers/${paperId}/analyze?replace_pending=${replacePending}`,
      { method: "POST" }
    ),

  // Admin endpoints
  admin: {
    getOverview: () => request<AdminOverview>("/api/admin/overview"),

    listBoards: () => request<EducationBoard[]>("/api/admin/boards"),
    createBoard: (payload: {
      code: string;
      name: string;
      short_name: string;
      region: string;
      description?: string;
    }) =>
      request<EducationBoard>("/api/admin/boards", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    updateBoard: (
      id: number,
      payload: Partial<Pick<EducationBoard, "name" | "short_name" | "region" | "description" | "is_active">>
    ) =>
      request<EducationBoard>(`/api/admin/boards/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    deleteBoard: (id: number) =>
      request<void>(`/api/admin/boards/${id}`, { method: "DELETE" }),

    listClasses: (boardId?: number) =>
      request<SchoolClass[]>(
        boardId ? `/api/admin/classes?board_id=${boardId}` : "/api/admin/classes"
      ),
    createClass: (payload: { board_id: number; level: number; name: string }) =>
      request<SchoolClass>("/api/admin/classes", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    deleteClass: (id: number) =>
      request<void>(`/api/admin/classes/${id}`, { method: "DELETE" }),

    listSubjects: (boardId?: number, classId?: number) => {
      const qs = new URLSearchParams();
      if (boardId) qs.set("board_id", String(boardId));
      if (classId) qs.set("class_id", String(classId));
      const suffix = qs.toString() ? `?${qs.toString()}` : "";
      return request<Subject[]>(`/api/admin/subjects${suffix}`);
    },
    createSubject: (payload: {
      board_id: number;
      class_id: number;
      code: string;
      name: string;
      description?: string;
    }) =>
      request<Subject>("/api/admin/subjects", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    deleteSubject: (id: number) =>
      request<void>(`/api/admin/subjects/${id}`, { method: "DELETE" }),

    listSyllabuses: () => request<SyllabusSummary[]>("/api/admin/syllabuses"),
    getSyllabusDetail: (id: number) =>
      request<SyllabusDetail>(`/api/admin/syllabuses/${id}`),
    createSyllabus: (payload: {
      board_id: number;
      class_id: number;
      subject_id: number;
      title: string;
      academic_year: string;
      version: string;
      source_name: string;
      source_url?: string | null;
      license_type: LicenseType;
      notes?: string | null;
      chapters?: Array<{
        chapter_number: number;
        name: string;
        description?: string | null;
        is_deleted_from_syllabus?: boolean;
        weightage_marks?: number | null;
        concepts?: Array<{
          topic: string;
          sub_topic?: string | null;
          learning_objective?: string | null;
        }>;
      }>;
    }) =>
      request<SyllabusDetail>("/api/admin/syllabuses", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    importSyllabusJson: (payload: unknown) =>
      request<SyllabusDetail>("/api/admin/syllabuses/import-json", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    verifySyllabus: (id: number, status: VerificationStatus, notes?: string) =>
      request<SyllabusDetail>(`/api/admin/syllabuses/${id}/verify`, {
        method: "POST",
        body: JSON.stringify({ status, notes }),
      }),
    deleteSyllabus: (id: number) =>
      request<void>(`/api/admin/syllabuses/${id}`, { method: "DELETE" }),

    addChapter: (
      syllabusId: number,
      payload: {
        chapter_number: number;
        name: string;
        description?: string | null;
        weightage_marks?: number | null;
        is_deleted_from_syllabus?: boolean;
      }
    ) =>
      request<Chapter>(`/api/admin/syllabuses/${syllabusId}/chapters`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    updateChapter: (
      chapterId: number,
      payload: {
        chapter_number?: number;
        name?: string;
        description?: string | null;
        weightage_marks?: number | null;
        is_deleted_from_syllabus?: boolean;
      }
    ) =>
      request<Chapter>(`/api/admin/chapters/${chapterId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    deleteChapter: (chapterId: number) =>
      request<void>(`/api/admin/chapters/${chapterId}`, { method: "DELETE" }),

    reconcileSyllabusQuestions: (syllabusId: number, formData: FormData) =>
      request<{
        syllabus_id: number;
        total_checked: number;
        in_syllabus_count: number;
        out_of_syllabus_count: number;
        updated_count: number;
        removed_count: number;
        used_textbook: boolean;
        used_ai: boolean;
      }>(`/api/admin/syllabuses/${syllabusId}/reconcile-questions`, {
        method: "POST",
        body: formData,
      }),

    addConcept: (
      chapterId: number,
      payload: {
        topic: string;
        sub_topic?: string | null;
        learning_objective?: string | null;
      }
    ) =>
      request<Concept>(`/api/admin/chapters/${chapterId}/concepts`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    deleteConcept: (conceptId: number) =>
      request<void>(`/api/admin/concepts/${conceptId}`, { method: "DELETE" }),

    listBlueprints: () => request<Blueprint[]>("/api/admin/blueprints"),
    createBlueprint: (payload: {
      board_id: number;
      class_id: number;
      subject_id: number;
      syllabus_id?: number | null;
      name: string;
      exam_type: ExamType;
      academic_year: string;
      total_marks: number;
      duration_minutes: number;
      is_official: boolean;
      source_name?: string | null;
      source_url?: string | null;
      license_type: LicenseType;
      instructions?: string | null;
      difficulty_distribution?: Record<string, number> | null;
      competency_distribution?: Record<string, number> | null;
      sections: BlueprintSection[];
    }) =>
      request<Blueprint>("/api/admin/blueprints", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    verifyBlueprint: (id: number, status: VerificationStatus) =>
      request<Blueprint>(`/api/admin/blueprints/${id}/verify`, {
        method: "POST",
        body: JSON.stringify({ status }),
      }),
    deleteBlueprint: (id: number) =>
      request<void>(`/api/admin/blueprints/${id}`, { method: "DELETE" }),

    // PYQ uploads, analysis, and review queue
    listPyqPapers: () => request<PyqPaper[]>("/api/admin/pyq/papers"),
    getPyqPaperDetail: (paperId: number) =>
      request<PyqPaperDetail>(`/api/admin/pyq/papers/${paperId}`),
    uploadPyqPdf: (formData: FormData) =>
      request<PyqPaper>("/api/admin/pyq/upload", {
        method: "POST",
        body: formData,
      }),
    analyzePyqPaper: (paperId: number, replacePending = true) =>
      request<AnalyzePaperResponse>(
        `/api/admin/pyq/papers/${paperId}/analyze?replace_pending=${replacePending}`,
        { method: "POST" }
      ),
    verifyPyqPaper: (paperId: number, status: VerificationStatus) =>
      request<PyqPaper>(`/api/admin/pyq/papers/${paperId}/verify`, {
        method: "POST",
        body: JSON.stringify({ status }),
      }),
    deletePyqPaper: (paperId: number) =>
      request<void>(`/api/admin/pyq/papers/${paperId}`, { method: "DELETE" }),
    addManualQuestion: (
      paperId: number,
      payload: Partial<ExtractedQuestion> & {
        question_number: string;
        question_text: string;
      }
    ) =>
      request<ExtractedQuestion>(`/api/admin/pyq/papers/${paperId}/questions`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    updateExtractedQuestion: (
      questionId: number,
      payload: Partial<ExtractedQuestion>
    ) =>
      request<ExtractedQuestion>(`/api/admin/pyq/questions/${questionId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    bulkReviewQuestions: (
      questionIds: number[],
      verificationStatus: QuestionVerificationStatus
    ) =>
      request<{ updated_count: number }>("/api/admin/pyq/questions/bulk-review", {
        method: "POST",
        body: JSON.stringify({
          question_ids: questionIds,
          verification_status: verificationStatus,
        }),
      }),
    deleteExtractedQuestion: (questionId: number) =>
      request<void>(`/api/admin/pyq/questions/${questionId}`, {
        method: "DELETE",
      }),
  },
};
