import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import SurveyPage from './pages/SurveyPage';
import ManagePage from './pages/ManagePage';
import AccountPage from './pages/AccountPage';
import WorkspacePage from './pages/WorkspacePage';
import ParticipatePage from './pages/ParticipatePage';
import LegalAdminPage from './pages/LegalAdminPage';
import LegalPage from './pages/LegalPage';

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route path="/" element={<Navigate to="/workspace" replace />} />
        <Route path="/survey/:token" element={<SurveyPage />} />
        <Route path="/manage" element={<ManagePage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/workspace" element={<WorkspacePage />} />
        <Route path="/participate/:id" element={<ParticipatePage />} />
        <Route path="/settings/legal" element={<LegalAdminPage />} />
        <Route path="/legal/:kind" element={<LegalPage />} />
        <Route path="*" element={<Navigate to="/manage" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
