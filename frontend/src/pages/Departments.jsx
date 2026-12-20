import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Avatar, Badge, ConfirmDialog, EmptyState, Field, Icon, Modal, PageHeader, Spinner } from '../components/ui';

export default function Departments() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';

  const [departments, setDepartments] = useState(null);
  const [employees, setEmployees] = useState([]); // for the manager dropdown
  const [form, setForm] = useState(null); // null = closed
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.get('/departments').then((r) => setDepartments(r.data)).catch((err) => toast.error(errorMessage(err)));
  }, []);

  useEffect(() => {
    load();
    if (isAdmin) api.get('/employees', { params: { limit: 100, status: 'Active', sort: 'name' } }).then((r) => setEmployees(r.data.employees));
  }, [load, isAdmin]);

  const openView = async (d) => {
    setViewing({ department: d, employees: null });
    const { data } = await api.get(`/departments/${d._id}`);
    setViewing(data);
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = { name: form.name, description: form.description, manager: form.manager || null };
      if (form._id) await api.put(`/departments/${form._id}`, payload);
      else await api.post('/departments', payload);
      toast.success(form._id ? 'Department updated' : 'Department created');
      setForm(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/departments/${deleting._id}`);
      toast.success('Department deleted');
      setDeleting(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Departments"
        subtitle="Teams in the organisation and who manages them"
        actions={isAdmin && (
          <button type="button" className="btn-primary" onClick={() => setForm({ name: '', description: '', manager: '' })}>
            <Icon name="plus" className="h-4 w-4" /> New department
          </button>
        )}
      />

      {!departments ? <Spinner /> : departments.length === 0 ? <div className="card"><EmptyState message="No departments yet." /></div> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {departments.map((d) => (
            <div key={d._id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between">
                <div className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600"><Icon name="building" /></div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">{d.employeeCount} employees</span>
              </div>
              <h3 className="mt-4 font-semibold text-slate-900">{d.name}</h3>
              <p className="mt-1 flex-1 text-sm text-slate-500">{d.description || 'No description'}</p>
              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4 text-sm">
                {d.manager ? (
                  <>
                    <Avatar name={d.manager.name} size="h-7 w-7" />
                    <span className="text-slate-700">{d.manager.name}</span>
                    <span className="text-xs text-slate-400">Manager</span>
                  </>
                ) : <span className="text-slate-400">No manager assigned</span>}
              </div>
              <div className="mt-4 flex gap-2">
                <button type="button" className="btn-secondary flex-1 py-1.5" onClick={() => openView(d)}>View</button>
                {isAdmin && (
                  <>
                    <button type="button" className="btn-secondary py-1.5" onClick={() => setForm({ _id: d._id, name: d.name, description: d.description, manager: d.manager?._id || '' })} title="Edit"><Icon name="edit" className="h-4 w-4" /></button>
                    <button type="button" className="btn-secondary py-1.5 text-rose-600" onClick={() => setDeleting(d)} title="Delete"><Icon name="trash" className="h-4 w-4" /></button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / edit */}
      <Modal open={!!form} title={form?._id ? 'Edit department' : 'New department'} onClose={() => setForm(null)}>
        {form && (
          <form onSubmit={save} className="space-y-4">
            <Field label="Name *"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
            <Field label="Description"><textarea className="input" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <Field label="Manager">
              <select className="input" value={form.manager} onChange={(e) => setForm({ ...form, manager: e.target.value })}>
                <option value="">No manager</option>
                {employees.map((e) => <option key={e._id} value={e._id}>{e.name} — {e.designation || e.employeeId}</option>)}
              </select>
              <span className="mt-1 block text-xs text-slate-400">The selected person gets the Manager role and approves this team's leave.</span>
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-secondary" onClick={() => setForm(null)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Employees in a department */}
      <Modal open={!!viewing} title={viewing?.department?.name || ''} onClose={() => setViewing(null)}>
        {viewing && (
          <>
            <p className="mb-4 text-sm text-slate-500">{viewing.department.description}</p>
            {!viewing.employees ? <Spinner /> : user.role === 'employee' ? (
              <p className="text-sm text-slate-600">Manager: {viewing.department.manager?.name || '—'}</p>
            ) : viewing.employees.length === 0 ? <EmptyState message="No employees in this department." /> : (
              <ul className="divide-y divide-slate-100">
                {viewing.employees.map((e) => (
                  <li key={e._id} className="flex items-center justify-between py-2.5">
                    <div className="flex items-center gap-3">
                      <Avatar name={e.name} size="h-8 w-8" />
                      <div>
                        <Link to={`/employees/${e._id}`} className="text-sm font-medium text-slate-800 hover:text-indigo-600">{e.name}</Link>
                        <p className="text-xs text-slate-500">{e.designation}</p>
                      </div>
                    </div>
                    <Badge>{e.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete department"
        message={`Delete ${deleting?.name}? Its employees will be kept but marked as unassigned.`}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
        busy={busy}
      />
    </>
  );
}
