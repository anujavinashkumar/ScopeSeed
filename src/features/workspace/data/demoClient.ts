import {
  projectExamples,
  type ProjectExample,
} from "../../../shared/data/projectExamples";

export const demoClient = {
  name: "Ananya Sharma",
  mobile: "+91 XXXXX 48291",
  project: "Clothing E-commerce Website",
  status: "New Request",
  request:
    "I want a modern online clothing store where customers can browse products and make online payments. Add customer login if necessary. I want a premium design and need it completed ASAP. I don't need a blog.",
  change: "Please add a wishlist and discount coupon feature.",
};

export const demoClientExample: ProjectExample = {
  ...projectExamples[0],
  id: "ananya-clothing-demo",
  title: demoClient.project,
  request: demoClient.request,
  findings: [
    ...projectExamples[0].findings.map((finding) =>
      finding.id === "clothing"
        ? { ...finding, quote: "online clothing store" }
        : finding.id === "payment"
          ? { ...finding, quote: "online payments" }
          : finding,
    ),
    {
      id: "browse",
      title: "Product browsing",
      status: "confirmed",
      quote: "browse products",
      explanation: "Customers must be able to browse products.",
      question: "Include product browsing in the agreed scope.",
    },
    {
      id: "products",
      title: "Initial product count",
      status: "missing",
      quote: null,
      explanation: "The initial catalogue size is not specified.",
      question: "How many products will be available at launch?",
    },
  ],
};

export const demoClientAnswers: Record<string, string> = {
  provider: "Razorpay.",
  products: "100 initially.",
  login: "Required.",
  content: "Client will provide product images.",
  deadline: "20 January 2027.",
};
