import type { ClientQuestion } from "../../../shared/types/project";

// Only unchanged, active demo questions receive their existing scripted answers.
export function recordSampleResponses(questions: ClientQuestion[], answers: Record<string, string>, questionsAsked: boolean): ClientQuestion[] {
  if (!questionsAsked) return questions;
  return questions.map(question => {
    const response = question.active && question.origin === "generated" && question.wording === question.originalWording
      ? answers[question.findingId ?? ""] : undefined;
    return response && !question.response.trim()
      ? { ...question, response, resolution: "response-recorded" }
      : question;
  });
}

export const sampleDemoAnswers: Record<string, string> = {
  provider: "Razorpay with UPI, debit and credit cards, and net banking. No cash on delivery at launch.",
  products: "100 products at launch, each with sizes, colours, prices and up to four photos.",
  login: "Customer accounts are required for saved addresses and order history. Please also allow guest checkout.",
  content: "I will supply product photos, descriptions, prices, logo and policy copy before development starts.",
  modern: "Use a clean clothing catalogue with large product photos, simple navigation and mobile-friendly filters.",
  premium: "Generous spacing, consistent typography and clear product photography. I will approve a homepage mockup first.",
  asap: "Target delivery is 20 January 2027, with a week for my review before launch.",
  deadline: "20 January 2027.",
  pages: "Home, shop, product details, cart, checkout, account, about, contact, shipping and returns, and privacy policy. No blog.",
  acceptance: "I need to test browsing, size selection, checkout, payment confirmation and account order history on mobile and desktop before approval.",
};
