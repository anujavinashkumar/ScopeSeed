import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { PublicLayout } from "../features/public/layouts/PublicLayout";
import { DemoEntryRedirect } from "../features/auth/pages/DemoEntryRedirect";
import { WorkspaceModeProvider } from "../features/workspace/context/WorkspaceModeContext";
import { RoutePending } from "../shared/components/RoutePending";
import { RouteSeo } from "../shared/components/RouteSeo";
import { WorkspaceUnavailable } from "../features/workspace/pages/WorkspaceUnavailable";
import { routes } from "./routes";

const WorkspaceBoundary = lazy(() =>
  import("../features/workspace/layouts/WorkspaceBoundary").then((module) => ({
    default: module.WorkspaceBoundary,
  })),
);
const AuthDemoPage = lazy(() =>
  import("../features/auth/pages/AuthDemoPage").then((module) => ({
    default: module.AuthDemoPage,
  })),
);
const PasswordReset = lazy(() =>
  import("../features/auth/pages/PasswordReset").then((module) => ({
    default: module.PasswordReset,
  })),
);
const Welcome = lazy(() =>
  import("../features/public/pages/Welcome").then((module) => ({
    default: module.Welcome,
  })),
);
const Home = lazy(() =>
  import("../features/public/pages/home/Home").then((module) => ({
    default: module.Home,
  })),
);
const HowItWorks = lazy(() =>
  import("../features/public/pages/HowItWorks").then((module) => ({
    default: module.HowItWorks,
  })),
);
const Examples = lazy(() =>
  import("../features/public/pages/Examples").then((module) => ({
    default: module.Examples,
  })),
);
const Download = lazy(() =>
  import("../features/public/pages/Download").then((module) => ({
    default: module.Download,
  })),
);
const Help = lazy(() =>
  import("../features/public/pages/Help").then((module) => ({
    default: module.Help,
  })),
);
const Report = lazy(() =>
  import("../features/public/pages/Report").then((module) => ({
    default: module.Report,
  })),
);
const NotFound = lazy(() =>
  import("../features/public/pages/NotFound").then((module) => ({
    default: module.NotFound,
  })),
);
const WorkspaceOverview = lazy(() =>
  import("../features/workspace/pages/WorkspaceOverview").then((module) => ({
    default: module.WorkspaceOverview,
  })),
);
const RequestAnalyzer = lazy(() =>
  import("../features/workspace/pages/RequestAnalyzer").then((module) => ({
    default: module.RequestAnalyzer,
  })),
);
const RequirementReview = lazy(() =>
  import("../features/workspace/pages/RequirementReview").then((module) => ({
    default: module.RequirementReview,
  })),
);
const ProjectBrief = lazy(() =>
  import("../features/workspace/pages/ProjectBrief").then((module) => ({
    default: module.ProjectBrief,
  })),
);
const Deliverables = lazy(() =>
  import("../features/workspace/pages/Deliverables").then((module) => ({
    default: module.Deliverables,
  })),
);
const ClientQuestions = lazy(() =>
  import("../features/workspace/pages/ClientQuestions").then((module) => ({
    default: module.ClientQuestions,
  })),
);
const ReviewAndCopy = lazy(() =>
  import("../features/workspace/pages/ReviewAndCopy").then((module) => ({
    default: module.ReviewAndCopy,
  })),
);
const Settings = lazy(() =>
  import("../features/workspace/pages/Settings").then((module) => ({
    default: module.Settings,
  })),
);
const ChangeRequests = lazy(() =>
  import("../features/workspace/pages/ChangeRequests").then((module) => ({
    default: module.ChangeRequests,
  })),
);

export function App() {
  return (
    <WorkspaceModeProvider>
      <Suspense
        fallback={
          <main className="container">
            <RoutePending />
          </main>
        }
      >
        <RouteSeo />
        <Routes>
          <Route
            path={routes.login.href}
            element={<AuthDemoPage key="login" mode="login" />}
          />
          <Route
            path={routes.register.href}
            element={<AuthDemoPage key="register" mode="register" />}
          />
          <Route path={routes.resetPassword.href} element={<PasswordReset />} />
          <Route path="/welcome" element={<Navigate to="/login" replace />} />
          <Route path="/demo" element={<DemoEntryRedirect />} />
          {import.meta.env.DEV && (
            <Route
              path="/preview"
              element={<Welcome key="preview" mode="preview" />}
            />
          )}
          <Route path="/workspace" element={<WorkspaceBoundary />}>
            <Route index element={<WorkspaceOverview />} />
            <Route path="new" element={<RequestAnalyzer />} />
            <Route path="analyze" element={<RequestAnalyzer />} />
            <Route path="requirements" element={<RequirementReview />} />
            <Route path="brief" element={<ProjectBrief />} />
            <Route path="deliverables" element={<Deliverables />} />
            <Route path="questions" element={<ClientQuestions />} />
            <Route path="decisions" element={<ClientQuestions />} />
            <Route path="responses" element={<ClientQuestions />} />
            <Route path="review" element={<ReviewAndCopy />} />
            <Route path="settings" element={<Settings />} />
            <Route
              path="projects"
              element={
                <WorkspaceUnavailable
                  title="Projects unavailable"
                  feature="Project assignments"
                />
              }
            />
            <Route
              path="dependencies"
              element={
                <WorkspaceUnavailable
                  title="Dependencies unavailable"
                  feature="Technical inputs"
                />
              }
            />
            <Route path="changes" element={<ChangeRequests />} />
            <Route
              path="*"
              element={
                <WorkspaceUnavailable
                  title="Page unavailable"
                  feature="This workspace destination"
                />
              }
            />
          </Route>
          <Route element={<PublicLayout />}>
            <Route path={routes.home.href} element={<Home />} />
            <Route path={routes.how.href} element={<HowItWorks />} />
            <Route path={routes.examples.href} element={<Examples />} />
            <Route path={routes.download.href} element={<Download />} />
            <Route path={routes.help.href} element={<Help />} />
            <Route path={routes.report.href} element={<Report />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </WorkspaceModeProvider>
  );
}
