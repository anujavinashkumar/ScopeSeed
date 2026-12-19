import type { ProjectExample } from "../../../shared/data/projectExamples";
import type {
  BriefDraft,
  ClientQuestion,
  DeliverableItem,
} from "../../../shared/types/project";
import type {
  ClarificationAnswer,
  PromptAnalysis,
} from "../../../shared/utils/promptReport";

export function workspaceAnalysis(
  analysis: PromptAnalysis,
  answers: ClarificationAnswer[],
  dismissed: string[],
) {
  const excluded = new Set(dismissed);
  const exclusionIds = new Set([
    ...analysis.brief
      .filter((item) => /exclusion|out.of.scope/i.test(item.label))
      .flatMap((item) => item.finding_ids),
    ...analysis.exclusions.map((item) => item.finding_id),
  ]);
  const findings: ProjectExample["findings"] = (
    ["confirmed", "unclear", "missing"] as const
  ).flatMap((status) =>
    analysis[status]
      .filter((item) => !excluded.has(item.id))
      .map((item) => ({
        id: item.id,
        title: item.title,
        status,
        explanation: item.detail,
        exclusion: exclusionIds.has(item.id),
        quote: item.evidence[0]?.quote ?? null,
        evidence: item.evidence,
        evidenceSource:
          item.evidence[0]?.source === "answer"
            ? answers.find(
                (a) =>
                  a.answer_id ===
                  (item.evidence[0] as { answer_id: string }).answer_id,
              )?.text
            : undefined,
        question: analysis.questions
          .filter((q) => q.finding_ids.includes(item.id))
          .map((q) => q.question)
          .join("\n"),
      })),
  );
  const visible = (ids: string[]) =>
    !ids.length || ids.some((id) => !excluded.has(id));
  const result: ProjectExample = {
    id: "analysis",
    category: "AI analysis",
    title: analysis.goal,
    summary: analysis.goal,
    request: analysis.original_request,
    findings,
    ...(analysis.prompt_score
      ? { qualityScore: analysis.prompt_score }
      : {}),
  };
  const sections: BriefDraft["sections"] = [
    {
      id: "overview",
      title: "Project Overview",
      text: analysis.goal,
      originalText: analysis.goal,
      origin: "source-confirmed",
    },
  ];
  analysis.brief
    .filter((item) => visible(item.finding_ids))
    .forEach((item, index) => {
      const linked = findings.filter((f) => item.finding_ids.includes(f.id));
      sections.push({
        id: `brief-${index}`,
        title: item.label,
        text: item.value,
        originalText: item.value,
        findingId: linked[0]?.id,
        origin: /exclusion|out.of.scope/i.test(item.label)
          ? "out-of-scope"
          : linked.some((f) => f.status === "missing")
            ? "missing"
            : linked.some((f) => f.status === "unclear") ||
                item.question_ids.length
              ? "unclear"
              : "source-confirmed",
      });
    });
  analysis.exclusions
    .filter(
      (item) =>
        !excluded.has(item.finding_id) &&
        !analysis.brief.some(
          (briefItem) =>
            /exclusion|out.of.scope/i.test(briefItem.label) &&
            briefItem.finding_ids.includes(item.finding_id),
        ),
    )
    .forEach((item, index) => {
      const text = `${item.scope}\nSource: ${item.evidenceQuote}`;
      sections.push({
        id: `scope-exclusion-${index}`,
        title: "Out of scope",
        text,
        originalText: text,
        findingId: item.finding_id,
        origin: "out-of-scope",
      });
    });
  analysis.technical_dependencies.forEach((item, index) => {
    if (!visible(item.finding_ids)) return;
    const text = `${item.purpose}\nStatus: ${item.status}`;
    sections.push({
      id: `technical-dependency-${index}`,
      title: `Technical dependency: ${item.name}`,
      text,
      originalText: text,
      findingId: item.finding_ids.find((id) => !excluded.has(id)),
      origin:
        item.status === "Confirmed" && item.question_ids.length === 0
          ? "source-confirmed"
          : "unclear",
    });
  });
  analysis.handoff_documentation.forEach((item, index) => {
    if (!visible(item.finding_ids)) return;
    sections.push({
      id: `handoff-${index}`,
      title: item.section,
      text: item.content,
      originalText: item.content,
      findingId: item.finding_ids.find((id) => !excluded.has(id)),
      origin: item.question_ids.length ? "unclear" : "source-confirmed",
    });
  });
  if (answers.length) {
    const text = answers.map((a) => `${a.question}\n${a.text}`).join("\n\n");
    sections.push({
      id: "answers",
      title: "Clarification answers",
      text,
      originalText: text,
      origin: "user-added",
    });
  }
  const dismissedFindings = [
    ...analysis.confirmed,
    ...analysis.unclear,
    ...analysis.missing,
  ].filter((f) => excluded.has(f.id));
  if (dismissedFindings.length) {
    const text = dismissedFindings
      .map((f) => `${f.title}: ${f.detail}`)
      .join("\n");
    sections.push({
      id: "exclusions",
      title: "Excluded from this report",
      text,
      originalText: text,
      origin: "out-of-scope",
    });
  }
  analysis.developer_defaults.forEach((item, index) => {
    sections.push({
      id: `default-${index}`,
      title: `Suggested default: ${item.decision}`,
      text: item.default,
      originalText: item.default,
      origin: "unclear",
    });
  });
  const brief: BriefDraft = {
    projectTitle: analysis.goal,
    originalProjectTitle: analysis.goal,
    basedOnRequest: analysis.original_request,
    sections,
    userModified: false,
  };
  const deliverables: DeliverableItem[] = analysis.deliverables
    .filter(
      (item) =>
        visible(item.finding_ids) &&
        !item.finding_ids.some((id) => exclusionIds.has(id)),
    )
    .map((item, index) => {
      const description = [
        item.detail,
        `Status: ${item.status}`,
        ...item.acceptance_criteria.map((c) => `${c.status}: ${c.check}`),
      ].join("\n");
      return {
        id: `analysis-deliverable-${index}`,
        title: item.title,
        originalTitle: item.title,
        description,
        originalDescription: description,
        origin:
          item.status === "Confirmed" ? "source-confirmed" : "to-be-confirmed",
        originalOrigin:
          item.status === "Confirmed" ? "source-confirmed" : "to-be-confirmed",
        checked: false,
        active: true,
        findingId: item.finding_ids.find((id) => !excluded.has(id)),
        acceptanceCriteria: item.acceptance_criteria,
      };
    });
  const questions: ClientQuestion[] = analysis.questions
    .filter((q) => visible(q.finding_ids))
    .map((q) => ({
      id: q.id,
      wording: q.question,
      originalWording: q.question,
      priority: q.priority,
      category: q.required
        ? "Required clarification"
        : "Optional clarification",
      explanation: [q.condition, q.options.join(" / ")]
        .filter(Boolean)
        .join("\n"),
      origin: "generated",
      findingId: q.finding_ids.find((id) => !excluded.has(id)),
      response: "",
      resolution: "open",
      active: true,
    }));
  answers.forEach((a) =>
    questions.push({
      id: `recorded-${a.answer_id}`,
      wording: a.question,
      originalWording: a.question,
      priority: "unassigned",
      category: "Recorded answer",
      explanation: "Preserved from report clarification.",
      origin: "generated",
      response: a.text,
      resolution: "response-recorded",
      active: true,
    }),
  );
  return { result, brief, deliverables, questions };
}
