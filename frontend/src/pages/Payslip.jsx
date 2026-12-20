import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/axios';
import { Badge, EmptyState, Icon, Spinner } from '../components/ui';
import { formatCurrency, formatDate, MONTHS } from '../utils/format';

// Printable salary slip. "Download PDF" opens the browser's print dialog,
// where the user can choose "Save as PDF".
export default function Payslip() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [slip, setSlip] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/payroll/${id}`).then((r) => setSlip(r.data)).catch((err) => setError(errorMessage(err)));
  }, [id]);

  if (error) return <EmptyState message={error} />;
  if (!slip) return <Spinner />;

  const e = slip.employee;
  const earnings = [
    ['Basic salary', slip.basic],
    ['House rent allowance (HRA)', slip.allowances.hra],
    ['Dearness allowance (DA)', slip.allowances.da],
    ['Other allowance / bonus', slip.allowances.other],
  ];
  const deductions = [
    ['Provident fund (PF)', slip.deductions.pf],
    ['Professional tax', slip.deductions.tax],
    [`Loss of pay (${slip.lopDays} days)`, slip.deductions.lop],
    ['Other deductions', slip.deductions.other],
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-4 flex justify-between">
        <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>← Back</button>
        <button type="button" className="btn-primary" onClick={() => window.print()}><Icon name="print" className="h-4 w-4" /> Download PDF / Print</button>
      </div>

      <div className="card p-8 print:border-0 print:shadow-none">
        <div className="flex items-start justify-between border-b border-slate-200 pb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-indigo-600 text-xl font-bold text-white">H</div>
            <div>
              <p className="text-lg font-semibold text-slate-900">HRMS Pvt. Ltd.</p>
              <p className="text-sm text-slate-500">Salary slip</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold text-slate-900">{MONTHS[slip.month - 1]} {slip.year}</p>
            <Badge>{slip.status}</Badge>
            {slip.paidOn && <p className="mt-1 text-xs text-slate-500">Paid on {formatDate(slip.paidOn)}</p>}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 border-b border-slate-200 py-6 text-sm sm:grid-cols-3">
          <div><dt className="text-slate-500">Employee</dt><dd className="font-medium text-slate-900">{e.name}</dd></div>
          <div><dt className="text-slate-500">Employee ID</dt><dd className="font-medium text-slate-900">{e.employeeId}</dd></div>
          <div><dt className="text-slate-500">Designation</dt><dd className="font-medium text-slate-900">{e.designation || '—'}</dd></div>
          <div><dt className="text-slate-500">Department</dt><dd className="font-medium text-slate-900">{e.department?.name || '—'}</dd></div>
          <div><dt className="text-slate-500">Joining date</dt><dd className="font-medium text-slate-900">{formatDate(e.joiningDate)}</dd></div>
          <div><dt className="text-slate-500">Email</dt><dd className="font-medium text-slate-900">{e.email}</dd></div>
        </dl>

        <div className="grid gap-6 py-6 sm:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-800 uppercase">Earnings</h3>
            {earnings.map(([l, v]) => <div key={l} className="flex justify-between py-1.5 text-sm"><span className="text-slate-600">{l}</span><span>{formatCurrency(v)}</span></div>)}
            <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-sm font-semibold"><span>Gross earnings</span><span>{formatCurrency(slip.grossEarnings)}</span></div>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-800 uppercase">Deductions</h3>
            {deductions.map(([l, v]) => <div key={l} className="flex justify-between py-1.5 text-sm"><span className="text-slate-600">{l}</span><span>{formatCurrency(v)}</span></div>)}
            <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-sm font-semibold"><span>Total deductions</span><span>{formatCurrency(slip.totalDeductions)}</span></div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-indigo-50 px-5 py-4">
          <span className="font-semibold text-indigo-900">Net pay</span>
          <span className="text-2xl font-bold text-indigo-700">{formatCurrency(slip.netPay)}</span>
        </div>
        <p className="mt-6 text-center text-xs text-slate-400">This is a computer-generated salary slip and does not need a signature.</p>
      </div>
    </div>
  );
}
