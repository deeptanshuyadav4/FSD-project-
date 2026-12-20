import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthShell from '../components/AuthShell';
import { Field } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../api/axios';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    // Quick checks in the browser; the server validates again
    if (form.password.length < 6) return toast.error('Password must be at least 6 characters');
    if (form.password !== form.confirm) return toast.error('Passwords do not match');

    setBusy(true);
    try {
      const user = await register({ name: form.name, email: form.email, password: form.password });
      toast.success(user.role === 'admin' ? 'Account created. You are the first user, so you are the admin.' : 'Account created!');
      navigate('/');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <AuthShell title="Create account" subtitle="Register as an employee. HR can change your role later.">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Full name">
          <input className="input" name="name" value={form.name} onChange={onChange} required />
        </Field>
        <Field label="Work email">
          <input className="input" type="email" name="email" value={form.email} onChange={onChange} required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password">
            <input className="input" type="password" name="password" value={form.password} onChange={onChange} required minLength={6} />
          </Field>
          <Field label="Confirm password">
            <input className="input" type="password" name="confirm" value={form.confirm} onChange={onChange} required />
          </Field>
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account? <Link to="/login" className="font-medium text-indigo-600 hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}
