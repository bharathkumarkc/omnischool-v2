import type { LessonPlan } from "@omnischool/database";

export function buildPrompt(p: LessonPlan): string {
  if (p.promptSeed) return p.promptSeed;
  const subtopics = p.subtopics ?? "(decompose the topic into 3-6 subtopics)";
  const objectives = p.learningObjectives ?? "(infer 3-5 measurable objectives)";
  const prereqs = p.prerequisites ?? "(infer prerequisites)";
  return [
    `You are an expert school teacher building a lesson plan for ${p.curriculum}.`,
    `Subject ID: ${p.courseId}. Grade: ${p.gradeLevel}. Topic: ${p.topic}.`,
    `Class duration: ${p.durationMinutes} minutes.`,
    `Subtopics: ${subtopics}`,
    `Learning objectives: ${objectives}`,
    `Prerequisites: ${prereqs}`,
    `Output language: ${p.language}. Tone: ${p.tone}.`,
    "",
    "Return a JSON object with: schema_version (1), title, hook,",
    "segments[{minutes,title,activity,materials,teacher_moves[]}],",
    "differentiation{below_grade,on_grade,above_grade},",
    p.includeAssessment
      ? "assessment[{question,type,marks,answer_key}],"
      : "assessment ([]),",
    p.includeHomework
      ? "homework{tasks[],estimated_minutes},"
      : "homework (null),",
    "references[].",
    "Then on a separate line, output a Markdown rendering of the plan.",
  ].join("\n");
}

/** Parse "{ ... } ...md..." into structured + markdown halves. */
export function splitJsonAndMarkdown(text: string): {
  plan: Record<string, unknown>;
  markdown: string;
} {
  const t = text.trim();
  if (!t.startsWith("{")) return { plan: {}, markdown: t };
  let depth = 0, end = -1;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) { end = i + 1; break; }
    }
  }
  if (end < 0) return { plan: {}, markdown: t };
  let plan: Record<string, unknown> = {};
  try { plan = JSON.parse(t.slice(0, end)); } catch { /* fall through */ }
  return { plan, markdown: t.slice(end).trimStart() };
}
