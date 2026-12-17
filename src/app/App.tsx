import { Navigate, Route, Routes } from "react-router-dom";
import { PublicLayout } from "../features/public/components/PublicLayout";
import { Home } from "../features/public/pages/Home";
import { HowItWorks } from "../features/public/pages/HowItWorks";
import { Examples } from "../features/public/pages/Examples";
import { Download } from "../features/public/pages/Download";
import { Help } from "../features/public/pages/Help";
import { Report } from "../features/public/pages/Report";
import { NotFound } from "../features/public/pages/NotFound";
import { Welcome } from "../features/public/pages/Welcome";
import { AuthDemoPage } from "../features/auth/components/AuthDemoPage";
import { DemoEntryRedirect } from "../features/auth/components/DemoAccess";
import {
  WorkspaceBoundary,
  WorkspaceModeProvider,
} from "../features/workspace/context/WorkspaceModeContext";
import { WorkspaceOverview } from "../features/workspace/pages/WorkspaceOverview";
import { WorkspaceUnavailable } from "../features/workspace/pages/WorkspaceUnavailable";
import { RequestAnalyzer } from "../features/workspace/pages/RequestAnalyzer";
import { RequirementReview } from "../features/workspace/pages/RequirementReview";
import { ProjectBrief } from "../features/workspace/pages/ProjectBrief";
import { Deliverables } from "../features/workspace/pages/Deliverables";
import { ClientQuestions } from "../features/workspace/pages/ClientQuestions";
import { ReviewAndCopy } from "../features/workspace/pages/ReviewAndCopy";
import { Settings } from "../features/workspace/pages/Settings";
import { ChangeRequests } from "../features/workspace/pages/ChangeRequests";
import { routes } from "./routes";

export function App() {
  return (
    <WorkspaceModeProvider>
      <Routes>
        <Route
          path={routes.login.href}
          element={<AuthDemoPage key="login" mode="login" />}
        />
        <Route
          path={routes.register.href}
          element={<AuthDemoPage key="register" mode="register" />}
        />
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
    </WorkspaceModeProvider>
  );
}
