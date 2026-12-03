import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import MyProjectsPage from './pages/MyProjectsPage';
import AccountPage from './pages/AccountPage';
import AdminPage from './pages/AdminPage';
import WorkspacePage from './pages/WorkspacePage';
import ParticipantExperiencePage from './pages/ParticipantExperiencePage';
import LegalAdminPage from './pages/LegalAdminPage';
import LegalPage from './pages/LegalPage';
import HomePage from './pages/HomePage';
import ProjectsPage from './pages/ProjectsPage';
import EarningsPage from './pages/EarningsPage';
import PaymentsPage from './pages/PaymentsPage';

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/my-projects" element={<MyProjectsPage />} />
        <Route path="/earnings" element={<EarningsPage />} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/workspace" element={<WorkspacePage />} />
        <Route path="/participate/:id" element={<ParticipantExperiencePage />} />
        <Route path="/settings/legal" element={<LegalAdminPage />} />
        <Route path="/legal/:kind" element={<LegalPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
