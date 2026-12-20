import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import CheckInCard from '../components/CheckInCard';
import { BarChart, DoughnutChart, LineChart } from '../components/Charts';
import { Badge, EmptyState, PageHeader, Spinner, StatCard } from '../components/ui';
import { formatCurrency, formatDate, formatHours, MONTHS } from '../utils/format';

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);

  const load = useCallback(() => {
    api.get('/dashboard/stats').then((r) => setStats(r.data));
  }, []);
  useEffect(load, [load]);

  if (!stats) return <Spinner />;

  return (
    <>
      <PageHeader
        title={`Hello, ${user.name.split(' ')[0]} 👋`}
        subtitle={stats.scope === 'organisation' ? 'Here is what is happening across the company today.' : stats.scope === 'team' ? 'Here is how your team is doing today.' : 'Here is your day at a glance.'}
      />
      <div className="mb-6">
        <CheckInCard onChange={load} />
      </div>
      {stats.scope === 'self' ? <EmployeeDashboard s={stats} /> : <OrgDashboard s={stats} isAdmin={user.role === 'admin'} />}
    </>
  );
}

function OrgDashboard({ s, isAdmin }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={isAdmin ? 'Total employees' : 'Team members'} value={s.totalEmployees} hint={`${s.activeEmployees} active`} icon="users" />
        <StatCard label="Present today" value={s.today.present} hint={`${s.today.onLeave} on leave`} icon="check" tone="emerald" />
        <StatCard label="Absent today" value={s.today.absent} icon="clock" tone="rose" />
        <StatCard label="Pending leave requests" value={s.pendingLeaves} icon="calendar" tone="amber" />
      </div>

      {isAdmin && s.payroll && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label={`Net payroll · ${s.payroll.currentMonth.label}`} value={formatCurrency(s.payroll.currentMonth.totalNet)} icon="money" tone="sky" hint={`${s.payroll.currentMonth.slips} slips generated`} />
          <StatCard label="Departments" value={s.departmentCount} icon="building" tone="indigo" />
          <StatCard label="Slips paid this month" value={`${s.payroll.currentMonth.paid} / ${s.payroll.currentMonth.slips}`} icon="check" tone="emerald" />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 font-semibold text-slate-800">Attendance · last 7 days</h2>
          <LineChart labels={s.attendanceTrend.labels} data={s.attendanceTrend.data} label="Present" />
        </div>
        <div className="card p-5">
          <h2 className="mb-4 font-semibold text-slate-800">Employees by department</h2>
          {s.departmentWise.length ? (
            <DoughnutChart labels={s.departmentWise.map((d) => d.name)} data={s.departmentWise.map((d) => d.count)} />
          ) : <EmptyState />}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {isAdmin && s.payroll && (
          <div className="card p-5">
            <h2 className="mb-4 font-semibold text-slate-800">Monthly payroll summary (net pay)</h2>
            <BarChart labels={s.payroll.trend.labels} data={s.payroll.trend.data} label="Net pay" color="#0ea5e9" money />
          </div>
        )}
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-slate-800">Pending leave requests</h2>
            <Link to="/leaves/approvals" className="text-sm text-indigo-600 hover:underline">View all</Link>
          </div>
          {s.recentLeaves.length === 0 ? (
            <EmptyState message="No pending requests 🎉" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {s.recentLeaves.map((l) => (
                <li key={l._id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-800">{l.employee?.name}</p>
                    <p className="text-slate-500">{l.leaveType} · {formatDate(l.startDate)} – {formatDate(l.endDate)} ({l.days}d)</p>
                  </div>
                  <Badge>{l.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function EmployeeDashboard({ s }) {
  const b = s.leaveBalance || {};
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Days present this month" value={s.month.daysPresent} icon="check" tone="emerald" />
        <StatCard label="Hours this month" value={formatHours(s.month.totalHours)} icon="clock" />
        <StatCard label="Leave balance" value={(b.casual || 0) + (b.sick || 0) + (b.earned || 0)} hint={`C ${b.casual} · S ${b.sick} · E ${b.earned}`} icon="calendar" tone="amber" />
        <StatCard label="Pending leave requests" value={s.pendingLeaves} icon="bell" tone="sky" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-4 font-semibold text-slate-800">Hours worked · last 7 days</h2>
          <BarChart labels={s.hoursTrend.labels} data={s.hoursTrend.data} label="Hours" />
        </div>
        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="mb-2 font-semibold text-slate-800">Latest salary slip</h2>
            {s.latestPayslip ? (
              <>
                <p className="text-sm text-slate-500">{MONTHS[s.latestPayslip.month - 1]} {s.latestPayslip.year}</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">{formatCurrency(s.latestPayslip.netPay)}</p>
                <div className="mt-2 flex items-center justify-between">
                  <Badge>{s.latestPayslip.status}</Badge>
                  <Link to={`/payroll/${s.latestPayslip._id}`} className="text-sm text-indigo-600 hover:underline">View slip</Link>
                </div>
              </>
            ) : <p className="text-sm text-slate-500">No salary slips yet.</p>}
          </div>
          <div className="card p-5">
            <h2 className="mb-2 font-semibold text-slate-800">Upcoming leave</h2>
            {s.upcomingLeave ? (
              <p className="text-sm text-slate-600">{s.upcomingLeave.leaveType} leave · {formatDate(s.upcomingLeave.startDate)} – {formatDate(s.upcomingLeave.endDate)}</p>
            ) : <p className="text-sm text-slate-500">No approved leave coming up.</p>}
            <Link to="/leaves" className="btn-secondary mt-3 w-full">Apply for leave</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
