import { getAuthSession } from "./auth.ts";
import type {
  ClarificationAnswer,
  PromptAnalysis,
} from "./promptReport.ts";
import { analyzePrompt, analyzeUpdatedPrompt } from "./analyzePrompt.ts";

const allowanceKey = "scopeseed-guest-analysis-v1";
let inFlight = false;
let consumedInMemory = false;
export class GuestAllowanceUsed extends Error {}

export async function isGuestAnalysisLocked(): Promise<boolean> {
  if (await getAuthSession()) return false;
  try {
    return (
      consumedInMemory ||
      localStorage.getItem(allowanceKey) === "used"
    );
  } catch {
    return false;
  }
}

export async function analyzeGuestRequest(
  text: string,
  answers: ClarificationAnswer[] = [],
): Promise<PromptAnalysis> {
  if (inFlight) throw new Error("An analysis is already running. Please wait.");
  inFlight = true;
  const run = async () => {
    const analyze = () =>
      answers.length
        ? analyzeUpdatedPrompt(text, answers)
        : analyzePrompt(text);
    if (await getAuthSession()) return analyze();
    let consumed: boolean;
    try {
      consumed =
        consumedInMemory || localStorage.getItem(allowanceKey) === "used";
      localStorage.setItem(`${allowanceKey}-storage-check`, "1");
      localStorage.removeItem(`${allowanceKey}-storage-check`);
    } catch {
      throw new Error(
        "Browser storage is unavailable. Enable local storage to use your free analysis.",
      );
    }
    if (consumed)
      throw new GuestAllowanceUsed("Your free analysis has been used.");
    const result = await analyze();
    consumedInMemory = true;
    try {
      localStorage.setItem(allowanceKey, "used");
    } catch {
      // Do not discard a successful report if storage becomes unavailable.
    }
    return result;
  };
  try {
    if (navigator.locks) {
      return await navigator.locks.request(
        allowanceKey,
        { ifAvailable: true },
        (lock) => {
          if (!lock)
            throw new Error(
              "An analysis is running in another tab. Please wait and retry.",
            );
          return run();
        },
      );
    }
    return await run();
  } finally {
    inFlight = false;
  }
}
