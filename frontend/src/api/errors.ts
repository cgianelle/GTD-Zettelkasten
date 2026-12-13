import axios from "axios";

interface ValidationIssue {
  msg?: string;
  loc?: (string | number)[];
}

/**
 * Turns anything thrown by an API call into a user-presentable message.
 * FastAPI returns `detail` as a string for HTTP errors and as a list of issues for 422 validation errors.
 */
export function extractApiError(err: unknown, fallback: string): string {
  if (!axios.isAxiosError(err)) return fallback;
  const detail: unknown = err.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const messages = (detail as ValidationIssue[]).map((issue) => issue.msg).filter(Boolean);
    if (messages.length > 0) return messages.join("; ");
  }
  return fallback;
}
