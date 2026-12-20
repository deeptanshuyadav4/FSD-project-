import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthShell from '../components/AuthShell';
import { Field } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../api/axios';

const DEMO = [
  ['Admin / HR', 'anita@hrms.com'],
  ['Manager', 'rohit@hrms.com'],
  ['Employee', 'rahul@hrms.com'],
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const user = await login(form.email, form.password);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Sign in" subtitle="Log in to your HRMS account">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Email">
          <input className="input" type="email" name="email" value={form.email} onChange={onChange} required autoComplete="email" />
        </Field>
        <Field label="Password">
          <input className="input" type="password" name="password" value={form.password} onChange={onChange} required autoComplete="current-password" />
        </Field>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm text-indigo-600 hover:underline">Forgot password?</Link>
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        New employee? <Link to="/register" className="font-medium text-indigo-600 hover:underline">Create an account</Link>
      </p>

      <div className="mt-6 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
        <p className="mb-2 font-medium text-slate-600">Demo accounts (after running the seed script, password: password123)</p>
        <div className="flex flex-wrap gap-2">
          {DEMO.map(([label, email]) => (
            <button key={email} type="button" className="rounded border border-slate-200 bg-white px-2 py-1 hover:border-indigo-300" onClick={() => setForm({ email, password: 'password123' })}>
              {label}
            </button>
          ))}
        </div>
      </div>
    </AuthShell>
  );
}
