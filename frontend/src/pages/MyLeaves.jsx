import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../api/axios';
import { Badge, ConfirmDialog, EmptyState, Field, Icon, Modal, PageHeader, Spinner } from '../components/ui';
import { formatDate, todayKey } from '../utils/format';

// Counts Mon–Fri days between two "YYYY-MM-DD" dates (same rule as the server)
const workingDays = (from, to) => {
  if (!from || !to || to < from) return 0;
  let n = 0;
  for (let d = new Date(from); d <= new Date(to); d.setDate(d.getDate() + 1)) {
    if (d.getDay() !== 0 && d.getDay() !== 6) n += 1;
  }
  return n;
};

const EMPTY = { leaveType: 'Casual', startDate: '', endDate: '', reason: '' };

export default function MyLeaves() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.get('/leaves/me').then((r) => setData(r.data)).catch((err) => toast.error(errorMessage(err)));
  }, []);
  useEffect(load, [load]);

  const days = form ? workingDays(form.startDate, form.endDate) : 0;
  const available = form && data ? data.balance[form.leaveType.toLowerCase()] : 0;

  const apply = async (e) => {
    e.preventDefault();
    if (days === 0) return toast.error('Pick dates that include at least one working day');
    setBusy(true);
    try {
      await api.post('/leaves', form);
      toast.success('Leave request submitted');
      setForm(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const cancel = async () => {
    setBusy(true);
    try {
      await api.put(`/leaves/${cancelling._id}/cancel`);
      toast.success('Leave request cancelled');
      setCancelling(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <Spinner />;

  const cards = [
    { type: 'Casual', value: data.balance.casual, tone: 'bg-indigo-50 text-indigo-700' },
    { type: 'Sick', value: data.balance.sick, tone: 'bg-rose-50 text-rose-700' },
    { type: 'Earned', value: data.balance.earned, tone: 'bg-emerald-50 text-emerald-700' },
  ];

  return (
    <>
      <PageHeader
        title="My Leaves"
        subtitle="Apply for leave and track your requests"
        actions={<button type="button" className="btn-primary" onClick={() => setForm(EMPTY)}><Icon name="plus" className="h-4 w-4" /> Apply for leave</button>}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <div key={c.type} className="card p-5">
            <p className="text-sm text-slate-500">{c.type} leave</p>
            <p className="mt-1 text-3xl font-semibold text-slate-900">{c.value}<span className="ml-1 text-base font-normal text-slate-400">days left</span></p>
            <span className={`mt-3 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${c.tone}`}>{c.type}</span>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <h2 className="border-b border-slate-200 px-5 py-4 font-semibold text-slate-800">Leave history</h2>
        {data.leaves.length === 0 ? <EmptyState message="You haven't applied for any leave yet." /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr><th className="table-th">Type</th><th className="table-th">Dates</th><th className="table-th">Days</th><th className="table-th">Reason</th><th className="table-th">Status</th><th className="table-th">Reviewed by</th><th className="table-th" /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.leaves.map((l) => {
                  const canCancel = l.status === 'Pending' || (l.status === 'Approved' && new Date(l.startDate) > new Date());
                  return (
                    <tr key={l._id}>
                      <td className="table-td font-medium">{l.leaveType}</td>
                      <td className="table-td">{formatDate(l.startDate)} – {formatDate(l.endDate)}</td>
                      <td className="table-td">{l.days}</td>
                      <td className="table-td max-w-xs truncate" title={l.reason}>{l.reason}</td>
                      <td className="table-td"><Badge>{l.status}</Badge></td>
                      <td className="table-td">
                        {l.reviewedBy?.name || '—'}
                        {l.reviewComment && <p className="max-w-xs truncate text-xs text-slate-400" title={l.reviewComment}>"{l.reviewComment}"</p>}
                      </td>
                      <td className="table-td text-right">
                        {canCancel && <button type="button" className="text-sm font-medium text-rose-600 hover:underline" onClick={() => setCancelling(l)}>Cancel</button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!form} title="Apply for leave" onClose={() => setForm(null)}>
        {form && (
          <form onSubmit={apply} className="space-y-4">
            <Field label="Leave type">
              <select className="input" value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })}>
                <option>Casual</option><option>Sick</option><option>Earned</option>
              </select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="From">
                <input type="date" className="input" value={form.startDate} min={form.leaveType === 'Sick' ? undefined : todayKey()}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value, endDate: form.endDate && form.endDate < e.target.value ? e.target.value : form.endDate })} required />
              </Field>
              <Field label="To">
                <input type="date" className="input" value={form.endDate} min={form.startDate || todayKey()} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required />
              </Field>
            </div>
            <Field label="Reason">
              <textarea className="input" rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required minLength={3} maxLength={500} />
            </Field>
            <div className={`rounded-lg p-3 text-sm ${days > available ? 'bg-rose-50 text-rose-700' : 'bg-slate-50 text-slate-600'}`}>
              {days} working day(s) requested · {available} {form.leaveType} day(s) available
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setForm(null)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={busy || days > available}>{busy ? 'Submitting…' : 'Submit request'}</button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={!!cancelling}
        title="Cancel leave request"
        message={`Cancel your ${cancelling?.leaveType} leave from ${formatDate(cancelling?.startDate)}?`}
        confirmLabel="Cancel request"
        onConfirm={cancel}
        onClose={() => setCancelling(null)}
        busy={busy}
      />
    </>
  );
}
