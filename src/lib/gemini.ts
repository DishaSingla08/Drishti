import { GoogleGenAI } from "@google/genai";

export const DEFAULT_GEMINI_MODEL =
  process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

export function resolveGeminiApiKey(req: Request): string | null {
  const headerKey = req.headers.get("x-gemini-api-key")?.trim();
  if (headerKey && headerKey.length > 0) {
    return headerKey;
  }
  const envKey = process.env.GEMINI_API_KEY?.trim();
  if (envKey && envKey.length > 0 && envKey !== "your_gemini_api_key_here") {
    return envKey;
  }
  return null;
}

export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey });
}

export function extractGeminiErrorMessage(err: unknown): {
  status: number;
  code: string;
  message: string;
} {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("unauthorized") ||
    lower.includes("401")
  ) {
    return {
      status: 401,
      code: "INVALID_API_KEY",
      message:
        "Your Gemini API key appears invalid. Please double-check the key in Settings or your .env.local file.",
    };
  }

  if (lower.includes("quota") || lower.includes("429") || lower.includes("rate")) {
    return {
      status: 429,
      code: "RATE_LIMITED",
      message:
        "Gemini API rate limit or quota reached. Please wait a moment and try again.",
    };
  }

  return {
    status: 500,
    code: "GEMINI_ERROR",
    message: raw || "Failed to process image with Gemini API.",
  };
}
