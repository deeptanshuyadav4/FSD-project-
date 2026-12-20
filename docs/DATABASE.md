# Database Schema

MongoDB database `hrms` with 7 collections, defined with Mongoose in `backend/src/models/`.

## ER diagram

```mermaid
erDiagram
    USER ||--o| EMPLOYEE : "has profile"
    DEPARTMENT ||--o{ EMPLOYEE : "contains"
    EMPLOYEE |o--o{ DEPARTMENT : "manages"
    EMPLOYEE ||--o{ ATTENDANCE : "marks"
    EMPLOYEE ||--o{ LEAVE : "applies for"
    USER ||--o{ LEAVE : "reviews"
    EMPLOYEE ||--o{ PAYROLL : "is paid"
    USER ||--o{ NOTIFICATION : "receives"

    USER {
        ObjectId _id
        string name
        string email UK
        string password "bcrypt hash, select:false"
        string role "admin | manager | employee"
        boolean isActive
        ObjectId employee FK
        string resetPasswordToken "SHA-256 hash"
        date resetPasswordExpires
    }
    EMPLOYEE {
        ObjectId _id
        string employeeId UK "EMP101"
        string name
        string email UK
        string phone "10 digits"
        string gender
        date dateOfBirth
        string address
        ObjectId department FK
        string designation
        date joiningDate
        number salary "monthly basic"
        string status "Active | Inactive"
        object leaveBalance "casual, sick, earned"
        ObjectId user FK
    }
    DEPARTMENT {
        ObjectId _id
        string name UK
        string description
        ObjectId manager FK "Employee"
    }
    ATTENDANCE {
        ObjectId _id
        ObjectId employee FK
        string date "YYYY-MM-DD"
        date checkIn
        date checkOut
        number hours
        string status "Present | Half Day | Absent"
    }
    LEAVE {
        ObjectId _id
        ObjectId employee FK
        string leaveType "Casual | Sick | Earned"
        date startDate
        date endDate
        number days "working days"
        string reason
        string status "Pending | Approved | Rejected | Cancelled"
        ObjectId reviewedBy FK "User"
        string reviewComment
        date reviewedAt
    }
    PAYROLL {
        ObjectId _id
        ObjectId employee FK
        number month "1-12"
        number year
        number basic
        object allowances "hra, da, other"
        object deductions "pf, tax, lop, other"
        number lopDays
        number grossEarnings
        number totalDeductions
        number netPay
        string status "Generated | Paid"
        date paidOn
    }
    NOTIFICATION {
        ObjectId _id
        ObjectId recipient FK "User"
        string message
        string link
        boolean read
    }
```

GitHub renders this diagram automatically. For the report, paste the block into https://mermaid.live and export it as PNG.

## Design decisions

| Decision | Why |
|---|---|
| **User and Employee are separate** | Login data (password, role) is kept apart from HR data. HR can add an employee without creating a login, and a user can be deactivated without losing their records. |
| **Department.manager points to an Employee** | A manager is a person in the company. Leave requests from that department go to them. |
| **Attendance.date is a `"YYYY-MM-DD"` string** | Makes "one record per employee per day" easy to enforce, and makes day or month queries simple (`date: "2026-12-21"` or `/^2026-12/`). |
| **Unique compound indexes** | `{employee, date}` on attendance blocks double check-in. `{employee, month, year}` on payroll blocks duplicate slips. |
| **Leave balance is stored on the employee** | It is read often (dashboard, leave form). It is reduced with an atomic `$inc` only when a leave is approved. |
| **Payroll stores calculated amounts** | A slip is a historical record. It must not change if the employee's salary changes later. |
| **`password` uses `select: false`** | The hash is never sent back by a query unless the code asks for it (only login and change-password do). |

## Indexes

- `users.email` (unique)
- `employees.employeeId` (unique), `employees.email` (unique), `employees.name`, `employees.{department, status}`
- `departments.name` (unique)
- `attendances.{employee, date}` (unique)
- `leaves.{employee, status}`
- `payrolls.{employee, month, year}` (unique)
- `notifications.{recipient, read, createdAt}`
