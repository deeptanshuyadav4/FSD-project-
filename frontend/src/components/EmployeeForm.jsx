import { useState } from 'react';
import { Field } from './ui';
import { toInputDate } from '../utils/format';

// Add / edit employee form used inside a modal by admins.
// `employee` is null when adding a new one.
export default function EmployeeForm({ employee, departments, onSubmit, onCancel, busy }) {
  const isEdit = !!employee;
  const [form, setForm] = useState({
    name: employee?.name || '',
    email: employee?.email || '',
    phone: employee?.phone || '',
    gender: employee?.gender || '',
    dateOfBirth: toInputDate(employee?.dateOfBirth),
    address: employee?.address || '',
    department: employee?.department?._id || employee?.department || '',
    designation: employee?.designation || '',
    joiningDate: toInputDate(employee?.joiningDate || new Date()),
    salary: employee?.salary ?? '',
    status: employee?.status || 'Active',
    role: employee?.user?.role || 'employee',
    password: '',
    casual: employee?.leaveBalance?.casual ?? 12,
    sick: employee?.leaveBalance?.sick ?? 10,
    earned: employee?.leaveBalance?.earned ?? 15,
  });
  const [error, setError] = useState('');

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    if (form.phone && !/^[0-9]{10}$/.test(form.phone)) return setError('Phone must be a 10 digit number');
    if (form.password && form.password.length < 6) return setError('Password must be at least 6 characters');
    setError('');

    const { casual, sick, earned, password, ...rest } = form;
    const payload = {
      ...rest,
      salary: Number(form.salary) || 0,
      leaveBalance: { casual: +casual, sick: +sick, earned: +earned },
    };
    if (password) payload.password = password;
    onSubmit(payload);
    return undefined;
  };

  const hasAccount = !!employee?.user;

  return (
    <form onSubmit={submit} className="space-y-5">
      <section>
        <h3 className="mb-3 text-sm font-semibold text-slate-800">Personal details</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name *"><input className="input" name="name" value={form.name} onChange={set} required /></Field>
          <Field label="Email *"><input className="input" type="email" name="email" value={form.email} onChange={set} required /></Field>
          <Field label="Phone"><input className="input" name="phone" value={form.phone} onChange={set} placeholder="10 digits" /></Field>
          <Field label="Gender">
            <select className="input" name="gender" value={form.gender} onChange={set}>
              <option value="">—</option><option>Male</option><option>Female</option><option>Other</option>
            </select>
          </Field>
          <Field label="Date of birth"><input className="input" type="date" name="dateOfBirth" value={form.dateOfBirth} onChange={set} /></Field>
          <Field label="Address"><input className="input" name="address" value={form.address} onChange={set} /></Field>
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold text-slate-800">Job details</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Department">
            <select className="input" name="department" value={form.department} onChange={set}>
              <option value="">Unassigned</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </Field>
          <Field label="Designation"><input className="input" name="designation" value={form.designation} onChange={set} /></Field>
          <Field label="Joining date"><input className="input" type="date" name="joiningDate" value={form.joiningDate} onChange={set} /></Field>
          <Field label="Monthly basic salary (₹)"><input className="input" type="number" min="0" name="salary" value={form.salary} onChange={set} /></Field>
          <Field label="Status">
            <select className="input" name="status" value={form.status} onChange={set}><option>Active</option><option>Inactive</option></select>
          </Field>
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold text-slate-800">Leave balance (days)</h3>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Casual"><input className="input" type="number" min="0" name="casual" value={form.casual} onChange={set} /></Field>
          <Field label="Sick"><input className="input" type="number" min="0" name="sick" value={form.sick} onChange={set} /></Field>
          <Field label="Earned"><input className="input" type="number" min="0" name="earned" value={form.earned} onChange={set} /></Field>
        </div>
      </section>

      <section>
        <h3 className="mb-1 text-sm font-semibold text-slate-800">Login account</h3>
        <p className="mb-3 text-xs text-slate-500">
          {hasAccount ? 'Change the role, or enter a new password to reset it.' : 'Set a password to create a login for this employee (optional).'}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Role">
            <select className="input" name="role" value={form.role} onChange={set}>
              <option value="employee">Employee</option><option value="manager">Manager</option><option value="admin">Admin / HR</option>
            </select>
          </Field>
          <Field label={hasAccount ? 'New password' : 'Password'}>
            <input className="input" type="password" name="password" value={form.password} onChange={set} placeholder={hasAccount ? 'Leave blank to keep' : 'Min 6 characters'} autoComplete="new-password" />
          </Field>
        </div>
      </section>

      {error && <p className="rounded bg-rose-50 p-2 text-sm text-rose-700">{error}</p>}

      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
        <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Saving…' : isEdit ? 'Save changes' : 'Add employee'}</button>
      </div>
    </form>
  );
}
