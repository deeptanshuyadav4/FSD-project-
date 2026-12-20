import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../api/axios';
import { Avatar, Badge, EmptyState, Field, Modal, PageHeader, Spinner, Tabs } from '../components/ui';
import { formatDate } from '../utils/format';

const TABS = ['Pending', 'Approved', 'Rejected', 'All'].map((s) => ({ value: s, label: s }));

export default function LeaveApprovals() {
  const [status, setStatus] = useState('Pending');
  const [leaves, setLeaves] = useState(null);
  const [review, setReview] = useState(null); // { leave, status }
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLeaves(null);
    api.get('/leaves', { params: status === 'All' ? {} : { status } })
      .then((r) => setLeaves(r.data))
      .catch((err) => toast.error(errorMessage(err)));
  }, [status]);
  useEffect(load, [load]);

  const submit = async () => {
    setBusy(true);
    try {
      await api.put(`/leaves/${review.leave._id}/status`, { status: review.status, comment });
      toast.success(`Leave ${review.status.toLowerCase()}`);
      setReview(null);
      setComment('');
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Leave Approvals" subtitle="Review leave requests from your team" />
      <Tabs tabs={TABS} active={status} onChange={setStatus} />

      <div className="card overflow-hidden">
        {!leaves ? <Spinner /> : leaves.length === 0 ? <EmptyState message={`No ${status === 'All' ? '' : status.toLowerCase()} requests.`} /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr><th className="table-th">Employee</th><th className="table-th">Type</th><th className="table-th">Dates</th><th className="table-th">Days</th><th className="table-th">Reason</th><th className="table-th">Status</th><th className="table-th text-right">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leaves.map((l) => (
                  <tr key={l._id}>
                    <td className="table-td">
                      <div className="flex items-center gap-3">
                        <Avatar name={l.employee?.name} size="h-8 w-8" />
                        <div><p className="font-medium text-slate-800">{l.employee?.name}</p><p className="text-xs text-slate-500">{l.employee?.department?.name || '—'}</p></div>
                      </div>
                    </td>
                    <td className="table-td">{l.leaveType}</td>
                    <td className="table-td">{formatDate(l.startDate)} – {formatDate(l.endDate)}</td>
                    <td className="table-td">{l.days}</td>
                    <td className="table-td max-w-xs truncate" title={l.reason}>{l.reason}</td>
                    <td className="table-td">
                      <Badge>{l.status}</Badge>
                      {l.reviewedBy && <p className="mt-1 text-xs text-slate-400">by {l.reviewedBy.name}</p>}
                    </td>
                    <td className="table-td text-right">
                      {l.status === 'Pending' ? (
                        <div className="flex justify-end gap-2">
                          <button type="button" className="btn-success px-3 py-1" onClick={() => setReview({ leave: l, status: 'Approved' })}>Approve</button>
                          <button type="button" className="btn-secondary px-3 py-1 text-rose-600" onClick={() => setReview({ leave: l, status: 'Rejected' })}>Reject</button>
                        </div>
                      ) : <span className="text-xs text-slate-400">{formatDate(l.reviewedAt)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!review} title={review?.status === 'Approved' ? 'Approve leave' : 'Reject leave'} onClose={() => setReview(null)}>
        {review && (
          <div className="space-y-4">
            <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              <p className="font-medium text-slate-800">{review.leave.employee?.name}</p>
              <p>{review.leave.leaveType} leave · {formatDate(review.leave.startDate)} – {formatDate(review.leave.endDate)} ({review.leave.days} day(s))</p>
              <p className="mt-1 italic">"{review.leave.reason}"</p>
            </div>
            <Field label="Comment (optional)">
              <textarea className="input" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setReview(null)}>Cancel</button>
              <button type="button" className={review.status === 'Approved' ? 'btn-success' : 'btn-danger'} onClick={submit} disabled={busy}>
                {busy ? 'Saving…' : review.status === 'Approved' ? 'Approve' : 'Reject'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
