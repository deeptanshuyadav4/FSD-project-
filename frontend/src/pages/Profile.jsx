import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../api/axios';
import { Avatar, Badge, Field, PageHeader, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate, toInputDate } from '../utils/format';

export default function Profile() {
  const { user } = useAuth();
  const [employee, setEmployee] = useState(null);
  const [contact, setContact] = useState({ phone: '', address: '', gender: '', dateOfBirth: '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api.get('/employees/me').then(({ data }) => {
      setEmployee(data);
      setContact({ phone: data.phone || '', address: data.address || '', gender: data.gender || '', dateOfBirth: toInputDate(data.dateOfBirth) });
    }).catch(() => setEmployee(false));
  }, []);

  const saveContact = async (e) => {
    e.preventDefault();
    if (contact.phone && !/^[0-9]{10}$/.test(contact.phone)) return toast.error('Phone must be a 10 digit number');
    setBusy('contact');
    try {
      const { data } = await api.put('/employees/me', contact);
      setEmployee({ ...employee, ...data });
      toast.success('Profile updated');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy('');
    }
    return undefined;
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return toast.error('New passwords do not match');
    setBusy('pw');
    try {
      await api.put('/auth/change-password', { currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      toast.success('Password changed');
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy('');
    }
    return undefined;
  };

  if (employee === null) return <Spinner />;

  return (
    <>
      <PageHeader title="My Profile" subtitle="Your personal and job details" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6 text-center">
          <div className="flex justify-center"><Avatar name={user.name} size="h-20 w-20 text-2xl" /></div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">{user.name}</h2>
          <p className="text-sm text-slate-500">{user.email}</p>
          <div className="mt-2"><Badge>{user.role}</Badge></div>
          {employee && (
            <dl className="mt-6 space-y-3 border-t border-slate-100 pt-4 text-left text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Employee ID</dt><dd className="font-medium">{employee.employeeId}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Department</dt><dd className="font-medium">{employee.department?.name || '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Designation</dt><dd className="font-medium">{employee.designation || '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Manager</dt><dd className="font-medium">{employee.department?.manager?.name || '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Joined</dt><dd className="font-medium">{formatDate(employee.joiningDate)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Basic salary</dt><dd className="font-medium">{formatCurrency(employee.salary)}</dd></div>
            </dl>
          )}
        </div>

        <div className="space-y-6 lg:col-span-2">
          {employee && (
            <form onSubmit={saveContact} className="card p-6">
              <h3 className="mb-4 font-semibold text-slate-800">Contact details</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Phone"><input className="input" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder="10 digits" /></Field>
                <Field label="Gender">
                  <select className="input" value={contact.gender} onChange={(e) => setContact({ ...contact, gender: e.target.value })}>
                    <option value="">—</option><option>Male</option><option>Female</option><option>Other</option>
                  </select>
                </Field>
                <Field label="Date of birth"><input type="date" className="input" value={contact.dateOfBirth} onChange={(e) => setContact({ ...contact, dateOfBirth: e.target.value })} /></Field>
                <Field label="Address"><input className="input" value={contact.address} onChange={(e) => setContact({ ...contact, address: e.target.value })} /></Field>
              </div>
              <p className="mt-3 text-xs text-slate-400">Job details such as department and salary can only be changed by HR.</p>
              <div className="mt-4 flex justify-end"><button type="submit" className="btn-primary" disabled={busy === 'contact'}>{busy === 'contact' ? 'Saving…' : 'Save'}</button></div>
            </form>
          )}

          <form onSubmit={changePassword} className="card p-6">
            <h3 className="mb-4 font-semibold text-slate-800">Change password</h3>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Current password"><input type="password" className="input" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required autoComplete="current-password" /></Field>
              <Field label="New password"><input type="password" className="input" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required minLength={6} autoComplete="new-password" /></Field>
              <Field label="Confirm new password"><input type="password" className="input" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required autoComplete="new-password" /></Field>
            </div>
            <div className="mt-4 flex justify-end"><button type="submit" className="btn-primary" disabled={busy === 'pw'}>{busy === 'pw' ? 'Updating…' : 'Update password'}</button></div>
          </form>
        </div>
      </div>
    </>
  );
}
