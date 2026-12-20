import { useCallback, useEffect, useState } from 'react';
import api from '../api/axios';
import CheckInCard from '../components/CheckInCard';
import { Badge, EmptyState, MonthYearPicker, PageHeader, Spinner, StatCard } from '../components/ui';
import { formatDate, formatHours, formatTime } from '../utils/format';

export default function MyAttendance() {
  const now = new Date();
  const [period, setPeriod] = useState({ month: now.getMonth() + 1, year: now.getFullYear() });
  const [records, setRecords] = useState(null);

  const load = useCallback(() => {
    api.get('/attendance/me', { params: period }).then((r) => setRecords(r.data));
  }, [period]);
  useEffect(load, [load]);

  const totalHours = records?.reduce((s, r) => s + (r.hours || 0), 0) || 0;
  const worked = records?.filter((r) => r.checkOut) || [];
  const halfDays = records?.filter((r) => r.status === 'Half Day').length || 0;

  return (
    <>
      <PageHeader title="My Attendance" subtitle="Check in when you start and check out when you finish" />
      <div className="mb-6"><CheckInCard onChange={load} /></div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Days present" value={records?.length ?? '—'} icon="check" tone="emerald" />
        <StatCard label="Total hours" value={formatHours(totalHours)} icon="clock" />
        <StatCard label="Average per day" value={formatHours(worked.length ? totalHours / worked.length : 0)} hint={`${halfDays} half day(s)`} icon="chart" tone="sky" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-slate-800">Attendance history</h2>
          <MonthYearPicker month={period.month} year={period.year} onChange={setPeriod} />
        </div>
        {!records ? <Spinner /> : records.length === 0 ? <EmptyState message="No attendance records for this month." /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr><th className="table-th">Date</th><th className="table-th">Day</th><th className="table-th">Check in</th><th className="table-th">Check out</th><th className="table-th">Working hours</th><th className="table-th">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r) => (
                  <tr key={r._id}>
                    <td className="table-td font-medium">{formatDate(r.date)}</td>
                    <td className="table-td">{new Date(r.date).toLocaleDateString('en-IN', { weekday: 'short' })}</td>
                    <td className="table-td">{formatTime(r.checkIn)}</td>
                    <td className="table-td">{r.checkOut ? formatTime(r.checkOut) : <span className="text-amber-600">In progress</span>}</td>
                    <td className="table-td">{formatHours(r.hours)}</td>
                    <td className="table-td"><Badge>{r.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
