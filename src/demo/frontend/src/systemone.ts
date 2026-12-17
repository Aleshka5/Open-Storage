// Clef-2 /v1/systemone client types and request builder.
// The page calls the same-origin path /api/systemone; nginx in demo-frontend
// proxies it to http://clef2:8092/v1/systemone and adds the API key.

export type QuestionType = "noul" | "choice" | "score";

export type NoulQuestion = {
  type: "noul";
  instructions?: string;
  criteria?: { true?: string; false?: string };
};

export type ChoiceQuestion = {
  type: "choice";
  instructions?: string;
  criteria: Record<string, string>;
};

export type ScoreQuestion = {
  type: "score";
  instructions?: string;
  criteria: string[];
};

export type Question = NoulQuestion | ChoiceQuestion | ScoreQuestion;

export type SystemOneRequest = {
  model: string;
  state: unknown;
  questions: Record<string, Question>;
};

export type NoulAnswer = { type: "noul"; noul: number };

export type ChoiceAnswer = {
  type: "choice";
  choice: string;
  confidence: number;
  probabilities: Record<string, number>;
};

export type ScoreAnswer = {
  type: "score";
  score: number;
  confidence: number;
  legend: Record<string, string>;
  probabilities: Record<string, number>;
};

export type Answer = NoulAnswer | ChoiceAnswer | ScoreAnswer;

export type SystemOneResponse = {
  model: string;
  answers: Record<string, Answer>;
  usage?: { input_tokens?: number; output_tokens?: number };
  timing_ms?: number;
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const MODEL = "Cloudflare/clef-2";
export const ENDPOINT = "/api/systemone";

function errorText(body: unknown): string | null {
  if (typeof body === "string") return body;
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["error", "message", "detail"]) {
      const value = record[key];
      if (typeof value === "string") return value;
      if (value && typeof value === "object" && typeof (value as Record<string, unknown>).message === "string") {
        return (value as Record<string, unknown>).message as string;
      }
    }
  }
  return null;
}

export async function decide(request: SystemOneRequest, signal?: AbortSignal): Promise<SystemOneResponse> {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    credentials: "same-origin",
    signal,
  });
  if (response.status === 401) throw new ApiError(401, "Sign in is required.");
  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!response.ok) {
    throw new ApiError(response.status, errorText(body) ?? `HTTP ${response.status}`);
  }
  return body as SystemOneResponse;
}

/** Parse the state textarea: JSON stays JSON, anything else is a plain string. */
export function parseState(raw: string): unknown {
  const text = raw.trim();
  if (!text) return "";
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null) return parsed;
  } catch {
    // not JSON: a plain text state
  }
  return text;
}

export function formatProb(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}
