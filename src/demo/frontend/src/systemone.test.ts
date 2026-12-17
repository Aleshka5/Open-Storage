import { expect, test } from "vitest";
import { parseState, formatProb } from "./systemone";
import { EXAMPLES } from "./examples";

test("parseState keeps JSON objects and treats other text as a plain string", () => {
  expect(parseState('{"a": 1}')).toEqual({ a: 1 });
  expect(parseState("  our checkout is down ")).toBe("our checkout is down");
  expect(parseState("")).toBe("");
  expect(parseState("[1,2]")).toEqual([1, 2]);
});

test("parseState leaves JSON scalars as text", () => {
  expect(parseState("42")).toBe("42");
  expect(parseState("true")).toBe("true");
});

test("formatProb renders percentages", () => {
  expect(formatProb(0.5)).toBe("50.00%");
  expect(formatProb(0.1234)).toBe("12.34%");
});

test("every example is a valid systemone request", () => {
  const ids = new Set<string>();
  for (const example of EXAMPLES) {
    expect(ids.has(example.id), example.id).toBe(false);
    ids.add(example.id);
    expect(example.request.model).toBe("Cloudflare/clef-2");
    expect(Object.keys(example.request.questions).length).toBeGreaterThan(0);
    for (const [qid, q] of Object.entries(example.request.questions)) {
      expect(qid.length).toBeGreaterThan(0);
      expect(["noul", "choice", "score"]).toContain(q.type);
      if (q.type === "choice") expect(Object.keys(q.criteria).length).toBeGreaterThanOrEqual(2);
      if (q.type === "score") expect(q.criteria.length).toBeGreaterThanOrEqual(2);
    }
  }
});
