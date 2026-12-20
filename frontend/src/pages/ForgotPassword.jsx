import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthShell from '../components/AuthShell';
import { Field } from '../components/ui';
import api, { errorMessage } from '../api/axios';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setResult(data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Forgot password" subtitle="We'll generate a link to reset your password.">
      {result ? (
        <div className="space-y-3 text-sm text-slate-600">
          <p>{result.message}</p>
          {/* In development the server returns the link instead of emailing it */}
          {result.resetUrl && (
            <p className="rounded bg-amber-50 p-3 text-amber-800">
              Development mode: <a className="font-medium underline" href={result.resetUrl}>open the reset link</a>
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Email">
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : 'Send reset link'}</button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="text-indigo-600 hover:underline">Back to sign in</Link>
      </p>
    </AuthShell>
  );
}
