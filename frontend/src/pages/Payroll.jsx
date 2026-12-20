import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Badge, ConfirmDialog, EmptyState, Field, Icon, Modal, MonthYearPicker, PageHeader, Spinner, StatCard } from '../components/ui';
import { formatCurrency, MONTHS } from '../utils/format';

export default function Payroll() {
  const { user } = useAuth();
  return user.role === 'admin' ? <AdminPayroll /> : <MyPayroll />;
}

// ---------- Employee / manager: own salary slips --------------------------------
function MyPayroll() {
  const [slips, setSlips] = useState(null);
  useEffect(() => {
    api.get('/payroll').then((r) => setSlips(r.data));
  }, []);

  return (
    <>
      <PageHeader title="My Payroll" subtitle="Your monthly salary slips" />
      <div className="card overflow-hidden">
        {!slips ? <Spinner /> : slips.length === 0 ? <EmptyState message="No salary slips have been generated for you yet." /> : (
          <SlipTable slips={slips} showEmployee={false} />
        )}
      </div>
    </>
  );
}

function SlipTable({ slips, showEmployee, onPay, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200">
        <thead className="bg-slate-50">
          <tr>
            {showEmployee && <th className="table-th">Employee</th>}
            <th className="table-th">Period</th><th className="table-th">Basic</th><th className="table-th">Gross</th>
            <th className="table-th">Deductions</th><th className="table-th">Net pay</th><th className="table-th">Status</th><th className="table-th text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {slips.map((p) => (
            <tr key={p._id}>
              {showEmployee && <td className="table-td"><p className="font-medium text-slate-800">{p.employee?.name}</p><p className="text-xs text-slate-500">{p.employee?.employeeId}</p></td>}
              <td className="table-td">{MONTHS[p.month - 1]} {p.year}</td>
              <td className="table-td">{formatCurrency(p.basic)}</td>
              <td className="table-td">{formatCurrency(p.grossEarnings)}</td>
              <td className="table-td text-rose-600">−{formatCurrency(p.totalDeductions)}</td>
              <td className="table-td font-semibold text-slate-900">{formatCurrency(p.netPay)}</td>
              <td className="table-td"><Badge>{p.status}</Badge></td>
              <td className="table-td text-right">
                <div className="flex items-center justify-end gap-2">
                  <Link to={`/payroll/${p._id}`} className="text-sm font-medium text-indigo-600 hover:underline">View slip</Link>
                  {onPay && p.status === 'Generated' && (
                    <>
                      <button type="button" className="btn-success px-2.5 py-1 text-xs" onClick={() => onPay(p)}>Mark paid</button>
                      <button type="button" className="rounded p-1 text-rose-500 hover:bg-rose-50" onClick={() => onDelete(p)} title="Delete"><Icon name="trash" className="h-4 w-4" /></button>
                    </>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------- Admin: generate and manage payroll ---------------------------------
function AdminPayroll() {
  const now = new Date();
  const [period, setPeriod] = useState({ month: now.getMonth() + 1, year: now.getFullYear() });
  const [slips, setSlips] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setSlips(null);
    api.get('/payroll', { params: period }).then((r) => setSlips(r.data)).catch((err) => toast.error(errorMessage(err)));
  }, [period]);
  useEffect(load, [load]);

  const generateAll = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/payroll/generate-all', period);
      toast.success(`${data.created} slip(s) generated${data.skipped ? `, ${data.skipped} already existed` : ''}`);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const markPaid = async (p) => {
    try {
      await api.put(`/payroll/${p._id}/pay`);
      toast.success(`Marked ${p.employee?.name}'s salary as paid`);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/payroll/${deleting._id}`);
      toast.success('Salary slip deleted');
      setDeleting(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const totals = (slips || []).reduce(
    (t, p) => ({ gross: t.gross + p.grossEarnings, net: t.net + p.netPay, paid: t.paid + (p.status === 'Paid' ? 1 : 0) }),
    { gross: 0, net: 0, paid: 0 }
  );

  return (
    <>
      <PageHeader
        title="Payroll"
        subtitle="Generate monthly salary slips and track payments"
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={() => setShowForm(true)}><Icon name="plus" className="h-4 w-4" /> Single slip</button>
            <button type="button" className="btn-primary" onClick={generateAll} disabled={busy}>
              {busy ? 'Generating…' : `Generate all for ${MONTHS[period.month - 1].slice(0, 3)} ${period.year}`}
            </button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Total gross" value={formatCurrency(totals.gross)} icon="money" tone="sky" />
        <StatCard label="Total net pay" value={formatCurrency(totals.net)} icon="money" />
        <StatCard label="Slips paid" value={`${totals.paid} / ${slips?.length || 0}`} icon="check" tone="emerald" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-slate-800">Salary slips · {MONTHS[period.month - 1]} {period.year}</h2>
          <MonthYearPicker month={period.month} year={period.year} onChange={setPeriod} />
        </div>
        {!slips ? <Spinner /> : slips.length === 0 ? <EmptyState message="No slips for this month yet. Use “Generate all” to create them." /> : (
          <SlipTable slips={slips} showEmployee onPay={markPaid} onDelete={setDeleting} />
        )}
      </div>

      <Modal open={showForm} title="Generate salary slip" onClose={() => setShowForm(false)} wide>
        {showForm && <PayrollForm period={period} onDone={() => { setShowForm(false); load(); }} onCancel={() => setShowForm(false)} />}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete salary slip"
        message={`Delete ${deleting?.employee?.name}'s slip for ${deleting ? MONTHS[deleting.month - 1] : ''} ${deleting?.year}?`}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
        busy={busy}
      />
    </>
  );
}

// One line of the salary breakdown
const Row = ({ label, value, minus }) => (
  <div className="flex justify-between py-1 text-sm"><span className="text-slate-500">{label}</span><span className={minus ? 'text-rose-600' : 'text-slate-800'}>{minus ? '−' : ''}{formatCurrency(value)}</span></div>
);

// Form with a live salary breakdown calculated by the server (/payroll/preview)
function PayrollForm({ period, onDone, onCancel }) {
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState({ employee: '', month: period.month, year: period.year, lopDays: 0, otherAllowance: 0, otherDeduction: 0 });
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/employees', { params: { limit: 100, status: 'Active', sort: 'name' } }).then((r) => setEmployees(r.data.employees));
  }, []);

  const body = {
    employee: form.employee,
    month: +form.month,
    year: +form.year,
    lopDays: +form.lopDays || 0,
    allowances: { other: +form.otherAllowance || 0 },
    deductions: { other: +form.otherDeduction || 0 },
  };

  useEffect(() => {
    if (!form.employee) return setPreview(null);
    const id = setTimeout(() => {
      api.post('/payroll/preview', body).then((r) => setPreview(r.data)).catch(() => setPreview(null));
    }, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.employee, form.lopDays, form.otherAllowance, form.otherDeduction]);

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/payroll', body);
      toast.success('Salary slip generated');
      onDone();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <Field label="Employee">
          <select className="input" name="employee" value={form.employee} onChange={set} required>
            <option value="">Select employee</option>
            {employees.map((e) => <option key={e._id} value={e._id}>{e.name} ({e.employeeId}) — {formatCurrency(e.salary)}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Month">
            <select className="input" name="month" value={form.month} onChange={set}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
          </Field>
          <Field label="Year"><input className="input" type="number" name="year" value={form.year} onChange={set} min={2000} max={2100} /></Field>
        </div>
        <Field label="Unpaid leave days (loss of pay)"><input className="input" type="number" min="0" max="31" name="lopDays" value={form.lopDays} onChange={set} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Bonus / other allowance (₹)"><input className="input" type="number" min="0" name="otherAllowance" value={form.otherAllowance} onChange={set} /></Field>
          <Field label="Other deduction (₹)"><input className="input" type="number" min="0" name="otherDeduction" value={form.otherDeduction} onChange={set} /></Field>
        </div>
        <p className="text-xs text-slate-400">HRA 40%, DA 10% and PF 12% of basic are applied automatically. Professional tax is ₹200 when gross is above ₹15,000.</p>
      </div>

      <div className="rounded-xl bg-slate-50 p-4">
        <h3 className="mb-2 font-semibold text-slate-800">Salary breakdown</h3>
        {!preview ? <p className="text-sm text-slate-500">Select an employee to see the calculation.</p> : (
          <>
            <Row label="Basic" value={preview.basic} />
            <Row label="HRA" value={preview.allowances.hra} />
            <Row label="DA" value={preview.allowances.da} />
            <Row label="Other allowance" value={preview.allowances.other} />
            <div className="my-2 flex justify-between border-t border-slate-200 pt-2 text-sm font-medium"><span>Gross earnings</span><span>{formatCurrency(preview.grossEarnings)}</span></div>
            <Row label="Provident fund" value={preview.deductions.pf} minus />
            <Row label="Professional tax" value={preview.deductions.tax} minus />
            <Row label={`Loss of pay (${preview.lopDays} days)`} value={preview.deductions.lop} minus />
            <Row label="Other deduction" value={preview.deductions.other} minus />
            <div className="mt-3 flex justify-between rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white"><span>Net pay</span><span>{formatCurrency(preview.netPay)}</span></div>
          </>
        )}
      </div>

      <div className="flex justify-end gap-2 md:col-span-2">
        <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={busy || !form.employee}>{busy ? 'Generating…' : 'Generate slip'}</button>
      </div>
    </form>
  );
}
