import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import EmployeeForm from '../components/EmployeeForm';
import { Avatar, Badge, ConfirmDialog, EmptyState, Icon, Modal, PageHeader, Spinner } from '../components/ui';
import { formatCurrency, formatDate } from '../utils/format';

export default function Employees() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('admin');

  const [filters, setFilters] = useState({ search: '', department: '', status: '', sort: 'employeeId' });
  const [search, setSearch] = useState(''); // what the user is typing
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, object = edit
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    api.get('/departments').then((r) => setDepartments(r.data));
  }, []);

  // Wait 400 ms after typing stops before searching (debounce)
  useEffect(() => {
    const id = setTimeout(() => {
      setFilters((f) => ({ ...f, search }));
      setPage(1);
    }, 400);
    return () => clearTimeout(id);
  }, [search]);

  useEffect(() => {
    api.get('/employees', { params: { ...filters, page, limit: 10 } })
      .then((r) => setResult(r.data))
      .catch((err) => toast.error(errorMessage(err)));
  }, [filters, page, reload]);

  const setFilter = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
    setPage(1);
  };

  const save = async (payload) => {
    setBusy(true);
    try {
      if (editing) await api.put(`/employees/${editing._id}`, payload);
      else await api.post('/employees', payload);
      toast.success(editing ? 'Employee updated' : 'Employee added');
      setEditing(undefined);
      setReload((n) => n + 1);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/employees/${deleting._id}`);
      toast.success('Employee deleted');
      setDeleting(null);
      setReload((n) => n + 1);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  // Bonus: download the (filtered) list as an Excel file
  const exportExcel = async () => {
    try {
      const { data } = await api.get('/employees/export', { params: filters, responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `employees-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <>
      <PageHeader
        title={isAdmin ? 'Employees' : 'My Team'}
        subtitle={result ? `${result.total} employee${result.total === 1 ? '' : 's'}` : ''}
        actions={isAdmin && (
          <>
            <button type="button" className="btn-secondary" onClick={exportExcel}><Icon name="download" className="h-4 w-4" /> Export Excel</button>
            <button type="button" className="btn-primary" onClick={() => setEditing(null)}><Icon name="plus" className="h-4 w-4" /> Add employee</button>
          </>
        )}
      />

      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input className="input pl-9" placeholder="Search name, email, ID…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input" name="department" value={filters.department} onChange={setFilter} aria-label="Department">
          <option value="">All departments</option>
          {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
        </select>
        <select className="input" name="status" value={filters.status} onChange={setFilter} aria-label="Status">
          <option value="">All statuses</option><option>Active</option><option>Inactive</option>
        </select>
        <select className="input" name="sort" value={filters.sort} onChange={setFilter} aria-label="Sort">
          <option value="employeeId">Sort: Employee ID</option>
          <option value="name">Sort: Name A–Z</option>
          <option value="-joiningDate">Sort: Newest joiners</option>
          <option value="-salary">Sort: Salary high–low</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        {!result ? <Spinner /> : result.employees.length === 0 ? <EmptyState message="No employees match these filters." /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-th">Employee</th>
                  <th className="table-th">Department</th>
                  <th className="table-th">Designation</th>
                  <th className="table-th">Joined</th>
                  {isAdmin && <th className="table-th">Salary</th>}
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.employees.map((e) => (
                  <tr key={e._id} className="hover:bg-slate-50">
                    <td className="table-td">
                      <div className="flex items-center gap-3">
                        <Avatar name={e.name} />
                        <div>
                          <Link to={`/employees/${e._id}`} className="font-medium text-slate-900 hover:text-indigo-600">{e.name}</Link>
                          <p className="text-xs text-slate-500">{e.employeeId} · {e.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-td">{e.department?.name || '—'}</td>
                    <td className="table-td">{e.designation || '—'}</td>
                    <td className="table-td">{formatDate(e.joiningDate)}</td>
                    {isAdmin && <td className="table-td">{formatCurrency(e.salary)}</td>}
                    <td className="table-td"><Badge>{e.status}</Badge></td>
                    <td className="table-td text-right">
                      <div className="flex justify-end gap-1">
                        <Link to={`/employees/${e._id}`} className="rounded p-1.5 text-slate-500 hover:bg-slate-100" title="View"><Icon name="eye" className="h-4 w-4" /></Link>
                        {isAdmin && (
                          <>
                            <button type="button" onClick={() => setEditing(e)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100" title="Edit"><Icon name="edit" className="h-4 w-4" /></button>
                            <button type="button" onClick={() => setDeleting(e)} className="rounded p-1.5 text-rose-500 hover:bg-rose-50" title="Delete"><Icon name="trash" className="h-4 w-4" /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {result && result.pages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
            <span className="text-slate-500">Page {result.page} of {result.pages}</span>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary px-3 py-1" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <button type="button" className="btn-secondary px-3 py-1" disabled={page >= result.pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>

      <Modal open={editing !== undefined} title={editing ? `Edit ${editing.name}` : 'Add employee'} onClose={() => setEditing(undefined)} wide>
        {editing !== undefined && (
          <EmployeeForm employee={editing} departments={departments} onSubmit={save} onCancel={() => setEditing(undefined)} busy={busy} />
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete employee"
        message={`Delete ${deleting?.name}? Their login, attendance, leave and payroll records will also be removed. This cannot be undone.`}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
        busy={busy}
      />
    </>
  );
}
