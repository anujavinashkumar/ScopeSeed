import React from "react";
import ReactDOM from "react-dom/client";
import { ThemeProvider } from "./shared/context/ThemeContext";
import { BrowserRouter } from "react-router-dom";
import { App } from "./app/App";
import {
  ConnectivityNotice,
  FrontendErrorBoundary,
  UnhandledErrorNotice,
} from "./shared/components/FrontendFeedback";
import { PreferencesProvider } from "./shared/context/PreferencesContext";
import { ProjectProvider } from "./shared/context/ProjectContext";
import { PWAProvider } from "./shared/context/PWAContext";
import "./shared/styles/tokens.css";
import "./features/public/styles/homepage.css";
import "./features/public/styles/public-pages.css";
import "./shared/styles/reliability.css";
import "./features/public/styles/public-navigation.css";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <FrontendErrorBoundary>
      <ThemeProvider>
        <PreferencesProvider>
          <ProjectProvider>
            <PWAProvider>
              <BrowserRouter>
                <ConnectivityNotice />
                <UnhandledErrorNotice />
                <App />
              </BrowserRouter>
            </PWAProvider>
          </ProjectProvider>
        </PreferencesProvider>
      </ThemeProvider>
    </FrontendErrorBoundary>
  </React.StrictMode>,
);
