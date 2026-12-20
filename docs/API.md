# API Documentation

Base URL: `http://localhost:5000/api` (local) or `https://<your-backend>/api` (deployed).

All endpoints except register, login, forgot-password and reset-password need a JWT:

```
Authorization: Bearer <token>
```

Errors always come back as JSON: `{ "message": "...", "errors": [{ "field", "message" }] }`.

| Status | Meaning |
|---|---|
| 400 | Validation failed or invalid request |
| 401 | Missing, invalid or expired token |
| 403 | Logged in, but your role is not allowed to do this |
| 404 | Record not found |
| 409 | Duplicate (email, employee ID, payroll month...) |

**Roles:** `A` = Admin/HR, `M` = Manager, `E` = Employee. "Team" means employees in the departments the manager manages.

---

## Auth — `/api/auth`

| Method | Endpoint | Access | Body | Description |
|---|---|---|---|---|
| POST | `/register` | Public | `name, email, password` | Creates an employee account (the first user ever becomes admin). Returns `{ token, user }` |
| POST | `/login` | Public | `email, password` | Returns `{ token, user }` |
| GET | `/me` | All | — | Current user and employee profile |
| PUT | `/change-password` | All | `currentPassword, newPassword` | Change own password |
| POST | `/forgot-password` | Public | `email` | Creates a reset token valid for 15 minutes (in development, `resetUrl` is returned) |
| POST | `/reset-password/:token` | Public | `password` | Set a new password |

Login and register are rate-limited to 20 requests per 15 minutes per IP.

Example:
```http
POST /api/auth/login
{ "email": "anita@hrms.com", "password": "password123" }

200 OK
{ "token": "eyJhbGciOi...", "user": { "_id": "...", "name": "Anita Verma", "role": "admin", ... } }
```

## Employees — `/api/employees`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/` | A, M | List employees. Query: `search, department, status, designation, sort, page, limit`. Managers get their team only. Returns `{ employees, total, page, pages }` |
| GET | `/me` | All | Own profile |
| PUT | `/me` | All | Update own `phone, address, gender, dateOfBirth` |
| GET | `/export` | A | Download employees as `.xlsx` (same filters as the list) |
| GET | `/:id` | A, M (team), E (self) | One employee |
| POST | `/` | A | Create employee. Optional `password` + `role` also create a login account |
| PUT | `/:id` | A | Update employee. `role`/`password` update the linked account. Setting `status: "Inactive"` blocks login |
| DELETE | `/:id` | A | Delete employee with their account, attendance, leave and payroll |

Create body:
```json
{
  "name": "Rahul Sharma", "email": "rahul@example.com", "phone": "9876543210",
  "department": "<departmentId>", "designation": "Software Developer",
  "joiningDate": "2026-01-10", "salary": 45000, "status": "Active",
  "password": "secret123", "role": "employee"
}
```

## Departments — `/api/departments`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/` | All | All departments with `manager` and `employeeCount` |
| GET | `/:id` | All | Department and its employees (employees list is empty for the Employee role) |
| POST | `/` | A | `{ name, description, manager }`. The manager's account becomes `manager` |
| PUT | `/:id` | A | Update name, description or manager |
| DELETE | `/:id` | A | Delete. Its employees become unassigned |

## Attendance — `/api/attendance`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/checkin` | All (active) | Check in for today. Fails if already checked in |
| POST | `/checkout` | All (active) | Check out. Works out `hours`, and `status` (`Half Day` if under 4 h) |
| GET | `/today` | All | Own record for today, or `null` |
| GET | `/me` | All | Own history. Query: `month, year` |
| GET | `/` | A, M | Records. Query: `date` (YYYY-MM-DD) or `month`+`year`, optional `employee` |
| GET | `/report` | A, M | Monthly report per employee: `present, halfDay, onLeave, absent, totalHours, avgHours`. Query: `month, year` |
| PUT | `/:id` | A | Correct `checkIn` / `checkOut` |

## Leaves — `/api/leaves`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/` | All | Apply: `{ leaveType: "Casual"\|"Sick"\|"Earned", startDate, endDate, reason }`. Only weekdays are counted. Checks balance (including pending requests) and overlapping dates. Notifies the department manager |
| GET | `/me` | All | Own requests plus `balance` |
| GET | `/` | A, M | Requests to review (managers: team only). Query: `status, leaveType` |
| PUT | `/:id/status` | A, M | `{ status: "Approved"\|"Rejected", comment }`. Approval reduces the balance. You cannot review your own request |
| PUT | `/:id/cancel` | Owner | Cancel a pending request, or an approved one that hasn't started (the days are given back) |

## Payroll — `/api/payroll`

Salary rules: HRA = 40% of basic, DA = 10%, PF = 12%, professional tax = ₹200 if gross > ₹15,000, loss of pay = basic ÷ 30 × unpaid days. Any of these can be overridden in the request.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/` | A (all), M/E (own) | Slips. Query: `month, year, employee` (admin) |
| GET | `/:id` | A, owner | One slip |
| POST | `/preview` | A | Calculate without saving: `{ employee, lopDays?, allowances?, deductions? }` |
| POST | `/` | A | Generate one slip: `{ employee, month, year, lopDays?, allowances: { other? }, deductions: { other? } }` |
| POST | `/generate-all` | A | `{ month, year }`. Generates slips for every active employee who doesn't have one yet. Returns `{ created, skipped }` |
| PUT | `/:id` | A | Recalculate (only before it is paid) |
| PUT | `/:id/pay` | A | Mark as paid |
| DELETE | `/:id` | A | Delete (only before it is paid) |

## Dashboard — `/api/dashboard`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/stats` | All | Admin: whole company (totals, department-wise count, present/absent today, pending leaves, payroll summary, 7-day attendance trend). Manager: same for their team, without payroll. Employee: personal stats. Admins/managers also get `me` (personal stats) |

## Notifications — `/api/notifications`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/` | All | Latest 30 and the `unread` count |
| PUT | `/:id/read` | All | Mark one as read |
| PUT | `/read-all` | All | Mark all as read |

Notifications are created when leave is applied for (to the manager), when it is approved or rejected (to the employee), and when a salary slip is generated or paid.
