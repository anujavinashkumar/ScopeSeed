// Public pages and the workspace overview are live. Analysis screens are integration boundaries.
export const routes = {
  home: { href: "/", title: "Clarity before creation" },
  how: { href: "/how-it-works", title: "How It Works" },
  examples: { href: "/examples", title: "Examples" },
  download: { href: "/download", title: "Download" },
  help: { href: "/help", title: "Help and Privacy" },
  report: { href: "/report", title: "Prompt report" },
  login: { href: "/login", title: "Sign in" },
  register: { href: "/register", title: "Create account" },
  resetPassword: { href: "/reset-password", title: "Reset password" },
  privacy: { href: "/help#privacy" },
  start: { href: "/workspace", planned: "/workspace" },
  workspace: {
    href: "/workspace",
    analyze: "/workspace/analyze",
    requirements: "/workspace/requirements",
    brief: "/workspace/brief",
    deliverables: "/workspace/deliverables",
    questions: "/workspace/questions",
    review: "/workspace/review",
    settings: "/workspace/settings",
  },
} as const;
