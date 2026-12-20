import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Avatar, Badge, EmptyState, PageHeader, Spinner } from '../components/ui';
import { formatCurrency, formatDate, formatHours, formatTime } from '../utils/format';

const Info = ({ label, value }) => (
  <div>
    <dt className="text-xs text-slate-500">{label}</dt>
    <dd className="mt-0.5 text-sm font-medium text-slate-800">{value || '—'}</dd>
  </div>
);

// Employee profile page (admins and the employee's manager)
export default function EmployeeDetail() {
  const { id } = useParams();
  const { hasRole, user } = useAuth();
  const isStaff = user.role === 'admin' || user.role === 'manager';
  const [employee, setEmployee] = useState(null);
  const [attendance, setAttendance] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/employees/${id}`).then((r) => setEmployee(r.data)).catch((err) => setError(errorMessage(err)));
    if (isStaff) {
      api.get('/attendance', { params: { employee: id } }).then((r) => setAttendance(r.data.slice(0, 10))).catch(() => {});
    }
  }, [id, isStaff]);

  if (error) return <EmptyState message={error} />;
  if (!employee) return <Spinner />;

  const b = employee.leaveBalance || {};

  return (
    <>
      <PageHeader
        title="Employee profile"
        actions={hasRole('admin', 'manager') && <Link to="/employees" className="btn-secondary">Back to list</Link>}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6 text-center">
          <div className="flex justify-center"><Avatar name={employee.name} size="h-20 w-20 text-2xl" /></div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">{employee.name}</h2>
          <p className="text-sm text-slate-500">{employee.designation || 'No designation'}</p>
          <div className="mt-3 flex justify-center gap-2">
            <Badge>{employee.status}</Badge>
            {employee.user?.role && <Badge>{employee.user.role}</Badge>}
          </div>
          <div className="mt-6 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4">
            <div><p className="text-lg font-semibold">{b.casual}</p><p className="text-xs text-slate-500">Casual</p></div>
            <div><p className="text-lg font-semibold">{b.sick}</p><p className="text-xs text-slate-500">Sick</p></div>
            <div><p className="text-lg font-semibold">{b.earned}</p><p className="text-xs text-slate-500">Earned</p></div>
          </div>
        </div>

        <div className="card p-6 lg:col-span-2">
          <h3 className="mb-4 font-semibold text-slate-800">Details</h3>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Info label="Employee ID" value={employee.employeeId} />
            <Info label="Email" value={employee.email} />
            <Info label="Phone" value={employee.phone} />
            <Info label="Gender" value={employee.gender} />
            <Info label="Date of birth" value={employee.dateOfBirth && formatDate(employee.dateOfBirth)} />
            <Info label="Address" value={employee.address} />
            <Info label="Department" value={employee.department?.name} />
            <Info label="Reports to" value={employee.department?.manager?.name} />
            <Info label="Joining date" value={formatDate(employee.joiningDate)} />
            {hasRole('admin') && <Info label="Monthly basic salary" value={formatCurrency(employee.salary)} />}
          </dl>
        </div>
      </div>

      {attendance.length > 0 && (
        <div className="card mt-6 overflow-hidden">
          <h3 className="border-b border-slate-200 px-5 py-4 font-semibold text-slate-800">Recent attendance</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50"><tr><th className="table-th">Date</th><th className="table-th">Check in</th><th className="table-th">Check out</th><th className="table-th">Hours</th><th className="table-th">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {attendance.map((a) => (
                  <tr key={a._id}>
                    <td className="table-td">{formatDate(a.date)}</td>
                    <td className="table-td">{formatTime(a.checkIn)}</td>
                    <td className="table-td">{formatTime(a.checkOut)}</td>
                    <td className="table-td">{formatHours(a.hours)}</td>
                    <td className="table-td"><Badge>{a.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
