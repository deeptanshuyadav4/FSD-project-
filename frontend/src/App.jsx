import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import { useAuth } from './context/AuthContext';

import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import Employees from './pages/Employees';
import EmployeeDetail from './pages/EmployeeDetail';
import Departments from './pages/Departments';
import MyAttendance from './pages/MyAttendance';
import TeamAttendance from './pages/TeamAttendance';
import MyLeaves from './pages/MyLeaves';
import LeaveApprovals from './pages/LeaveApprovals';
import Payroll from './pages/Payroll';
import Payslip from './pages/Payslip';
import Profile from './pages/Profile';
import NotFound from './pages/NotFound';

export default function App() {
  const { user } = useAuth();

  return (
    <Routes>
      {/* Public pages (logged-in users are sent to the dashboard) */}
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password/:token" element={<ResetPassword />} />

      {/* Every page below needs login */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="departments" element={<Departments />} />
          <Route path="attendance" element={<MyAttendance />} />
          <Route path="leaves" element={<MyLeaves />} />
          <Route path="payroll" element={<Payroll />} />
          <Route path="payroll/:id" element={<Payslip />} />
          <Route path="profile" element={<Profile />} />
          <Route path="employees/:id" element={<EmployeeDetail />} />

          {/* Admin + Manager only */}
          <Route element={<ProtectedRoute roles={['admin', 'manager']} />}>
            <Route path="employees" element={<Employees />} />
            <Route path="attendance/team" element={<TeamAttendance />} />
            <Route path="leaves/approvals" element={<LeaveApprovals />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
