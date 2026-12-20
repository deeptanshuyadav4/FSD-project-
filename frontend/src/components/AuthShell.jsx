// Two-column layout shared by the login / register / password pages.
export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-indigo-600 to-violet-700 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/20 text-xl font-bold">H</div>
          <span className="text-lg font-semibold">HRMS</span>
        </div>
        <div>
          <h2 className="text-3xl leading-tight font-semibold">Employees, attendance, leave and payroll, all in one place.</h2>
          <p className="mt-4 text-indigo-100">A role-based Human Resource Management System for HR, managers and employees.</p>
        </div>
        <p className="text-sm text-indigo-200">MERN Stack Project</p>
      </div>
      <div className="flex items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md">
          <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1 mb-6 text-sm text-slate-500">{subtitle}</p>}
          <div className="card p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
