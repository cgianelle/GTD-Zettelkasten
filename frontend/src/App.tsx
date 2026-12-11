import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import AppShell from "./components/layout/AppShell";
import LoginPage from "./pages/LoginPage";
import ChangePasswordPage from "./pages/ChangePasswordPage";
import AdminPage from "./pages/AdminPage";
import DashboardPage from "./pages/DashboardPage";
import InboxPage from "./pages/InboxPage";
import ProjectsPage from "./pages/ProjectsPage";
import ProjectDetailPage from "./pages/ProjectDetailPage";
import WorkingGroupsPage from "./pages/WorkingGroupsPage";
import ActionsPage from "./pages/ActionsPage";
import ActionDetailPage from "./pages/ActionDetailPage";
import WaitingForPage from "./pages/WaitingForPage";
import WaitingForDetailPage from "./pages/WaitingForDetailPage";
import NotesPage from "./pages/NotesPage";
import SomedayPage from "./pages/SomedayPage";
import SomedayDetailPage from "./pages/SomedayDetailPage";
import GraphPage from "./pages/GraphPage";
import HistoryPage from "./pages/HistoryPage";
import ImportPage from "./pages/ImportPage";
import AgendaPage from "./pages/AgendaPage";
import AgendaPersonPage from "./pages/AgendaPersonPage";
import SearchPage from "./pages/SearchPage";
import HeatMapPage from "./pages/HeatMapPage";

/** Redirects to /login if not authenticated. Redirects to /change-password if password must be changed. */
function RequireAuth() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.must_change_password) return <Navigate to="/change-password" replace />;
  return <Outlet />;
}

/** Redirects to / if already authenticated (and no forced password change). */
function RedirectIfAuthed() {
  const { user } = useAuth();
  if (user && !user.must_change_password) return <Navigate to="/" replace />;
  return <Outlet />;
}

/** Gate for /change-password: must have a token, but password change not required yet (voluntary). */
function RequireToken() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

/** Gate for /admin: must be admin. */
function RequireAdmin() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!user.is_admin) return <Navigate to="/" replace />;
  return <Outlet />;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Unauthenticated routes */}
      <Route element={<RedirectIfAuthed />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      {/* Password change — requires token (any), even if must_change_password=true */}
      <Route element={<RequireToken />}>
        <Route path="/change-password" element={<ChangePasswordPage forced />} />
      </Route>

      {/* Admin panel */}
      <Route element={<RequireAdmin />}>
        <Route element={<AppShell />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>
      </Route>

      {/* Main app — requires auth + no forced password change */}
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/inbox" element={<InboxPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/working-groups" element={<WorkingGroupsPage />} />
          <Route path="/actions" element={<ActionsPage />} />
          <Route path="/actions/:id" element={<ActionDetailPage />} />
          <Route path="/waiting-for" element={<WaitingForPage />} />
          <Route path="/waiting-for/:id" element={<WaitingForDetailPage />} />
          <Route path="/agenda" element={<AgendaPage />} />
          <Route path="/agenda/person/:name" element={<AgendaPersonPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/notes" element={<NotesPage />} />
          <Route path="/someday" element={<SomedayPage />} />
          <Route path="/someday/:id" element={<SomedayDetailPage />} />
          <Route path="/graph" element={<GraphPage />} />
          <Route path="/heatmap" element={<HeatMapPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/import" element={<ImportPage />} />
        </Route>
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
