import "server-only";
import { aiConfig } from "@/lib/env";
import { clampScore } from "@/lib/xp";

export interface AssessmentInput {
  title: string;
  description: string;
  typeName: string;
  categoryName: string;
  baseXp: number;
  completedOn: string;
  documentCount: number;
  linkCount: number;
}

export interface Assessment {
  difficulty: number;
  impact: number;
  consistency: number;
  originality: number;
  evidence_quality: number;
  confidence: number;
  recommendation: "recommend" | "request_evidence" | "comment";
  notes: string;
  missing_evidence: string[];
  fraud_flags: string[];
  engine: string;
}

const AI_DISCLAIMER =
  "AI-assisted pre-assessment only. It estimates scores from the text and evidence metadata provided. It does not authenticate documents or verify identity. A human reviewer must decide.";

const IMPACT_WORDS = [
  "users", "customers", "revenue", "people", "students", "team", "published", "award", "won", "launched",
  "raised", "signed", "shipped", "merged", "certified", "passed", "completed", "organized", "organised",
  "mentored", "volunteers", "community", "results", "improved", "reduced", "increased",
];

const GENERIC_PHRASES = ["hard working", "hardworking", "passionate", "dream", "tried my best", "very proud", "lots of effort"];

function countMatches(text: string, words: string[]): number {
  const lower = ` ${text.toLowerCase()} `;
  return words.reduce((count, w) => (lower.includes(w) ? count + 1 : count), 0);
}

/**
 * Deterministic, transparent rubric used when no AI provider is configured
 * (or as a fallback when the provider fails). Scores are 0–100.
 */
export function heuristicAssessment(input: AssessmentInput): Assessment {
  const description = input.description.trim();
  const words = description.split(/\s+/).filter(Boolean).length;
  const numbers = (description.match(/\d+/g) ?? []).length;
  const impactHits = Math.min(6, countMatches(description, IMPACT_WORDS));
  const genericHits = countMatches(description, GENERIC_PHRASES);

  const today = new Date().toISOString().slice(0, 10);
  const futureDate = input.completedOn > today;

  const evidenceBase =
    20 +
    Math.min(2, input.documentCount) * 30 +
    Math.min(3, input.linkCount) * 12 +
    Math.min(15, words / 10);
  const evidenceQuality = clampScore(evidenceBase);

  const typeHint = Math.min(30, input.baseXp / 20);
  const difficulty = clampScore(38 + Math.min(35, words / 2.5) + numbers * 3 + typeHint);

  const impact = clampScore(30 + impactHits * 7 + numbers * 4 + Math.min(20, words / 5));

  const consistency = clampScore(
    48 +
      (futureDate ? -30 : 15) +
      Math.min(20, words / 4) +
      (input.documentCount > 0 ? 10 : 0),
  );

  const originality = clampScore(
    48 + (numbers > 0 ? 12 : 0) + (words > 60 ? 12 : 0) + (input.linkCount > 0 ? 6 : 0) - genericHits * 10,
  );

  const fraudFlags: string[] = [];
  const missingEvidence: string[] = [];

  if (futureDate) fraudFlags.push("Completion date is in the future.");
  if (input.documentCount === 0 && input.linkCount === 0) {
    fraudFlags.push("No supporting evidence was attached.");
    missingEvidence.push("Attach at least one document or link that supports the claim (certificate, letter, screenshot, result page).");
  }
  if (input.documentCount === 0 && input.linkCount > 0) {
    missingEvidence.push("Add a document (PDF or image) alongside links so a reviewer can confirm the outcome.");
  }
  if (input.linkCount >= 4 && words < 40) fraudFlags.push("Many links with a very short description.");
  if (input.title.length > 10 && input.title === input.title.toUpperCase()) fraudFlags.push("Title is written in all capitals.");
  if (/\b(get rich|guaranteed|100%|no effort)\b/i.test(description)) {
    fraudFlags.push("Description contains claims commonly seen in exaggerated submissions.");
  }
  if (genericHits >= 2 && words < 80) {
    fraudFlags.push("Description uses generic phrasing without specific outcomes.");
  }
  if (description.toLowerCase().includes(input.title.toLowerCase()) && words < 45) {
    fraudFlags.push("Description mostly repeats the title.");
  }

  const confidence = Math.min(
    0.9,
    Math.max(
      0.15,
      0.3 +
        (input.documentCount > 0 ? 0.25 : 0) +
        (input.linkCount > 0 ? 0.15 : 0) +
        Math.min(0.2, words / 600) -
        fraudFlags.length * 0.12,
    ),
  );

  let recommendation: Assessment["recommendation"] = "recommend";
  if (fraudFlags.length > 0 && fraudFlags[0] !== "No supporting evidence was attached.") recommendation = "comment";
  if (input.documentCount === 0 || confidence < 0.45) recommendation = "request_evidence";

  const notes = `Heuristic pre-assessment. Difficulty ${Math.round(difficulty)}, impact ${Math.round(impact)}, consistency ${Math.round(consistency)}, originality ${Math.round(originality)}, evidence ${Math.round(evidenceQuality)}. ${AI_DISCLAIMER}`;

  return {
    difficulty: Math.round(difficulty),
    impact: Math.round(impact),
    consistency: Math.round(consistency),
    originality: Math.round(originality),
    evidence_quality: Math.round(evidenceQuality),
    confidence: Math.round(confidence * 100) / 100,
    recommendation,
    notes,
    missing_evidence: missingEvidence,
    fraud_flags: fraudFlags,
    engine: "heuristic-rubric-v1",
  };
}

function parseProviderJson(content: string): Partial<Record<string, unknown>> | null {
  try {
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    return JSON.parse(content.slice(start, end + 1));
  } catch {
    return null;
  }
}

/**
 * AI-assisted assessment. Uses an OpenAI-compatible chat completions endpoint
 * when AI_API_KEY is configured; otherwise uses the heuristic rubric.
 */
export async function assessAchievement(input: AssessmentInput): Promise<Assessment> {
  const cfg = aiConfig();
  const fallback = heuristicAssessment(input);
  if (!cfg.enabled) return fallback;

  const prompt = `You are a cautious achievement reviewer for a real-world accomplishment platform.
Assess the submission on five dimensions from 0 to 100:
difficulty, impact, consistency (effort over time), originality (personal contribution), evidence_quality.
Also return confidence (0 to 1), recommendation ("recommend", "request_evidence" or "comment"),
missing_evidence (array of short strings), fraud_flags (array of short strings) and notes (max 80 words).
Rules:
- Evidence quality depends only on the described or attached evidence metadata. Never claim to authenticate or verify documents.
- Be conservative. Unsupported claims score low on evidence_quality.
- Return ONLY JSON with keys: difficulty, impact, consistency, originality, evidence_quality, confidence, recommendation, missing_evidence, fraud_flags, notes.

Submission:
Title: ${input.title}
Type: ${input.typeName} (${input.categoryName}, base XP ${input.baseXp})
Completion date: ${input.completedOn}
Description: ${input.description}
Documents attached: ${input.documentCount}
External links: ${input.linkCount}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You output strict JSON only. You never claim to authenticate documents." },
          { role: "user", content: prompt },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return fallback;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const parsed = parseProviderJson(data.choices?.[0]?.message?.content ?? "");
    if (!parsed) return fallback;

    const num = (v: unknown, fb: number) => (typeof v === "number" && Number.isFinite(v) ? clampScore(v) : fb);
    const strings = (v: unknown): string[] =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 8).map((x) => x.slice(0, 200)) : [];
    const rec = ["recommend", "request_evidence", "comment"].includes(String(parsed.recommendation))
      ? (parsed.recommendation as Assessment["recommendation"])
      : fallback.recommendation;

    return {
      difficulty: Math.round(num(parsed.difficulty, fallback.difficulty)),
      impact: Math.round(num(parsed.impact, fallback.impact)),
      consistency: Math.round(num(parsed.consistency, fallback.consistency)),
      originality: Math.round(num(parsed.originality, fallback.originality)),
      evidence_quality: Math.round(num(parsed.evidence_quality, fallback.evidence_quality)),
      confidence: Math.round(Math.min(1, Math.max(0, typeof parsed.confidence === "number" ? parsed.confidence : fallback.confidence)) * 100) / 100,
      recommendation: rec,
      notes: `${typeof parsed.notes === "string" ? parsed.notes.slice(0, 600) : fallback.notes} ${AI_DISCLAIMER}`,
      missing_evidence: strings(parsed.missing_evidence),
      fraud_flags: strings(parsed.fraud_flags),
      engine: `ai:${cfg.model}`,
    };
  } catch {
    return fallback;
  }
}
