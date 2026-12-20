import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../api/axios';
import { BarChart } from '../components/Charts';
import { Badge, EmptyState, MonthYearPicker, PageHeader, Spinner, Tabs } from '../components/ui';
import { formatHours, formatTime, MONTHS, todayKey } from '../utils/format';

export default function TeamAttendance() {
  const [tab, setTab] = useState('daily');
  return (
    <>
      <PageHeader title="Team Attendance" subtitle="Daily check-ins and monthly attendance reports" />
      <Tabs tabs={[{ value: 'daily', label: 'Daily records' }, { value: 'report', label: 'Monthly report' }]} active={tab} onChange={setTab} />
      {tab === 'daily' ? <Daily /> : <Report />}
    </>
  );
}

function Daily() {
  const [date, setDate] = useState(todayKey());
  const [records, setRecords] = useState(null);

  useEffect(() => {
    setRecords(null);
    api.get('/attendance', { params: { date } }).then((r) => setRecords(r.data)).catch((err) => toast.error(errorMessage(err)));
  }, [date]);

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-semibold text-slate-800">{records ? `${records.length} checked in` : 'Loading…'}</h2>
        <input type="date" className="input w-44" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
      </div>
      {!records ? <Spinner /> : records.length === 0 ? <EmptyState message="Nobody checked in on this day." /> : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50"><tr><th className="table-th">Employee</th><th className="table-th">Check in</th><th className="table-th">Check out</th><th className="table-th">Hours</th><th className="table-th">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((r) => (
                <tr key={r._id}>
                  <td className="table-td"><p className="font-medium text-slate-800">{r.employee?.name}</p><p className="text-xs text-slate-500">{r.employee?.employeeId} · {r.employee?.designation}</p></td>
                  <td className="table-td">{formatTime(r.checkIn)}</td>
                  <td className="table-td">{r.checkOut ? formatTime(r.checkOut) : <span className="text-amber-600">Still in</span>}</td>
                  <td className="table-td">{formatHours(r.hours)}</td>
                  <td className="table-td"><Badge>{r.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Report() {
  const now = new Date();
  const [period, setPeriod] = useState({ month: now.getMonth() + 1, year: now.getFullYear() });
  const [data, setData] = useState(null);

  useEffect(() => {
    setData(null);
    api.get('/attendance/report', { params: period }).then((r) => setData(r.data)).catch((err) => toast.error(errorMessage(err)));
  }, [period]);

  return (
    <div className="space-y-6">
      <div className="card p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-800">{MONTHS[period.month - 1]} {period.year}</h2>
            {data && <p className="text-sm text-slate-500">{data.workingDays} working day(s) so far</p>}
          </div>
          <MonthYearPicker month={period.month} year={period.year} onChange={setPeriod} />
        </div>
        {data && data.report.length > 0 && (
          <BarChart labels={data.report.map((r) => r.employee.name.split(' ')[0])} data={data.report.map((r) => r.present + r.halfDay)} label="Days present" color="#10b981" />
        )}
      </div>

      <div className="card overflow-hidden">
        {!data ? <Spinner /> : data.report.length === 0 ? <EmptyState /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-th">Employee</th><th className="table-th">Department</th><th className="table-th">Present</th>
                  <th className="table-th">Half day</th><th className="table-th">On leave</th><th className="table-th">Absent</th>
                  <th className="table-th">Total hours</th><th className="table-th">Avg / day</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.report.map((r) => (
                  <tr key={r.employee._id}>
                    <td className="table-td"><p className="font-medium text-slate-800">{r.employee.name}</p><p className="text-xs text-slate-500">{r.employee.employeeId}</p></td>
                    <td className="table-td">{r.employee.department || '—'}</td>
                    <td className="table-td font-medium text-emerald-600">{r.present}</td>
                    <td className="table-td text-amber-600">{r.halfDay}</td>
                    <td className="table-td text-sky-600">{r.onLeave}</td>
                    <td className="table-td text-rose-600">{r.absent}</td>
                    <td className="table-td">{formatHours(r.totalHours)}</td>
                    <td className="table-td">{formatHours(r.avgHours)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
