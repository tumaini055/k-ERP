import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import AppLayout from './components/layout/AppLayout';
import InstallPWAButton from './components/InstallPWAButton';
import Login from './pages/Login';
import ForcePasswordChange from './pages/ForcePasswordChange';
import Dashboard from './pages/Dashboard';
import CRM from './pages/CRM';
import Projects from './pages/Projects';
import SupportTickets from './pages/SupportTickets';
import Finance from './pages/Finance';
import Inventory from './pages/Inventory';
import Employees from './pages/Employees';
import ISP from './pages/ISP';
import Contracts from './pages/Contracts';
import Documents from './pages/Documents';
import Reports from './pages/Reports';
import Calendar from './pages/Calendar';
import Attendance from './pages/Attendance';
import Organization from './pages/Organization';
import Settings from './pages/Settings';
import Profile from './pages/Profile';
import OfficialLetters from './pages/OfficialLetters';
import VFD from './pages/VFD';
import DeliveryNotes from './pages/DeliveryNotes';
import Mail from './pages/Mail';
import Payroll from './pages/Payroll';

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <Toaster
          position="top-center"
          toastOptions={{
            duration: 4000,
            style: {
              borderRadius: '12px',
              fontSize: '14px',
              maxWidth: 'calc(100vw - 2rem)',
              background: 'var(--toast-bg)',
              color: 'var(--toast-fg)',
            },
          }}
        />
        <InstallPWAButton />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/force-password-change" element={<ForcePasswordChange />} />
          <Route path="/" element={<AppLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="crm" element={<CRM />} />
            <Route path="projects" element={<Projects />} />
            <Route path="tickets" element={<SupportTickets />} />
            <Route path="finance" element={<Finance />} />
            <Route path="inventory" element={<Inventory />} />
            <Route path="employees" element={<Employees />} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="organization" element={<Organization />} />
            <Route path="isp" element={<ISP />} />
            <Route path="contracts" element={<Contracts />} />
            <Route path="documents" element={<Documents />} />
            <Route path="calendar" element={<Calendar />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<Settings />} />
            <Route path="profile" element={<Profile />} />
            <Route path="letters" element={<OfficialLetters />} />
            <Route path="vfd" element={<VFD />} />
            <Route path="delivery-notes" element={<DeliveryNotes />} />
            <Route path="mail" element={<Mail />} />
            <Route path="payroll" element={<Payroll />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
