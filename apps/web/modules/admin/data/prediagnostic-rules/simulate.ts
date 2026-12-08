import {
  explainPrediagnostic, PrediagnosticInputError,
  type Answer, type EvaluationResult, type PrediagnosticRules, type PrediagnosticScore, type StartDomainId,
} from "@matricia/prediagnostic-engine";

export type SimulationInput = { domain: StartDomainId; sector: string; size: string; answers: readonly Answer[] };

export type SimulationStep = {
  /** Answers given before this step. */
  answered: number;
  answer: Answer | null;
  evaluation: EvaluationResult;
  scores: readonly PrediagnosticScore[];
  domainPoints: readonly { domain: string; points: number }[];
};

/** `invalid`: an answer of the path is not one the rules offer at that point; the steps before it are kept. */
export type SimulationResult = { status: "ok" | "invalid"; steps: SimulationStep[] };

const answerPattern = /^([A-Z]{1,6}-[A-Z]{1,4}\d{0,2}):([a-f]|NONE|UNKNOWN)$/u;

/** Answers carried in the simulator URL (`r=ACC-S1:b,ACC-S3:UNKNOWN`), at most 40. */
export function parseSimulationAnswers(value: string | undefined): Answer[] | null {
  if (!value) return [];
  const parts = value.split(",");
  if (parts.length > 40) return null;
  const answers: Answer[] = [];
  for (const part of parts) {
    const match = answerPattern.exec(part);
    if (!match) return null;
    answers.push({ question: match[1]!, option: match[2]! });
  }
  return answers;
}

export const formatSimulationAnswers = (answers: readonly Answer[]) => answers.map((answer) => `${answer.question}:${answer.option}`).join(",");

/**
 * Replays a path answer by answer and returns, at each step, what the engine asks or concludes and the
 * scores behind it. Stops at the first answer the rules do not accept.
 */
export function simulatePrediagnostic(rules: PrediagnosticRules, input: SimulationInput): SimulationResult {
  const steps: SimulationStep[] = [];
  for (let index = 0; index <= input.answers.length; index += 1) {
    const answers = input.answers.slice(0, index);
    try {
      const explained = explainPrediagnostic(rules, { domain: input.domain, sector: input.sector, size: input.size, answers });
      steps.push({ answered: index, answer: index === 0 ? null : input.answers[index - 1]!, ...explained });
      const expected = index < input.answers.length ? input.answers[index]! : null;
      if (expected && explained.evaluation.kind !== "question") return { status: "invalid", steps };
      if (expected && explained.evaluation.kind === "question") {
        const { question } = explained.evaluation;
        if (question.id !== expected.question || !question.options.some((option) => option.id === expected.option)) return { status: "invalid", steps };
      }
    } catch (error) {
      if (error instanceof PrediagnosticInputError) return { status: "invalid", steps };
      throw error;
    }
  }
  return { status: "ok", steps };
}

