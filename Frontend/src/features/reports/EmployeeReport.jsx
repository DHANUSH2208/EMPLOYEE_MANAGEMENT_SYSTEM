import { useRef } from "react";
import "./EmployeeReport.css";

const formatDate = (value) => {
  if (!value) return "—";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
};

const formatTime = (value) => value?.slice(0, 5) || "—";

const formatSalary = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  });

export default function EmployeeReport({
  employees,
  employeeId,
  report,
  loading,
  error,
  attendanceForm,
  saving,
  onEmployeeChange,
  onAttendanceChange,
  onAttendanceSubmit,
  onEditAttendance,
  onGoToEmployees
}) {
  const attendanceFormRef = useRef(null);
  const employee =
    String(report?.employee?.employee_id) === employeeId
      ? report.employee
      : null;
  const summary = employee ? report.summary : null;
  const attendance = employee ? report.attendance : [];

  const handleEditAttendance = (record) => {
    onEditAttendance(record);
    attendanceFormRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
    attendanceFormRef.current
      ?.querySelector('[name="attendance_date"]')
      ?.focus({ preventScroll: true });
  };

  return (
    <div className="employee-report-page">
      <section className="dashboard-panel report-selector-panel">
        <div className="employee-toolbar">
          <div>
            <h3>Employee Reports</h3>
            <p>Review employee details and attendance records</p>
          </div>

          {employees.length > 0 && (
            <div className="report-employee-select">
              <label htmlFor="report-employee">Employee</label>
              <select
                id="report-employee"
                value={employeeId}
                onChange={onEmployeeChange}
              >
                {employees.map((item) => (
                  <option key={item.employee_id} value={item.employee_id}>
                    {item.employee_name} · {item.department}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </section>

      {employees.length === 0 ? (
        <section className="dashboard-panel report-empty-state">
          <h3>No employee records yet</h3>
          <p>Add an employee before creating an individual report.</p>
          <button
            className="primary-action"
            type="button"
            onClick={onGoToEmployees}
          >
            Open employee records
          </button>
        </section>
      ) : (
        <>
          {loading && (
            <div className="dashboard-loading report-loading">
              <div className="loading-spinner"></div>
              <span>Loading employee report...</span>
            </div>
          )}

          {error && <div className="dashboard-error">{error}</div>}

          {employee && (
            <>
              <section className="dashboard-panel report-profile-panel">
                <div className="panel-heading">
                  <div>
                    <h3>{employee.employee_name}</h3>
                    <p>
                      Employee #{employee.employee_id} · {employee.designation}
                    </p>
                  </div>
                  <span
                    className={`status-badge ${
                      employee.status === "Active"
                        ? "status-active"
                        : "status-inactive"
                    }`}
                  >
                    {employee.status}
                  </span>
                </div>

                <dl className="report-profile-grid">
                  <div>
                    <dt>Email</dt>
                    <dd>{employee.email}</dd>
                  </div>
                  <div>
                    <dt>Mobile number</dt>
                    <dd>{employee.mobile_number}</dd>
                  </div>
                  <div>
                    <dt>Department</dt>
                    <dd>{employee.department}</dd>
                  </div>
                  <div>
                    <dt>Designation</dt>
                    <dd>{employee.designation}</dd>
                  </div>
                  <div>
                    <dt>Joining date</dt>
                    <dd>{formatDate(employee.joining_date)}</dd>
                  </div>
                  <div>
                    <dt>Monthly salary</dt>
                    <dd>{formatSalary(employee.salary)}</dd>
                  </div>
                </dl>
              </section>

              <section className="report-summary-grid" aria-label="Attendance summary">
                <article className="report-summary-card">
                  <span>Recorded days</span>
                  <strong>{summary.recorded_days}</strong>
                </article>
                <article className="report-summary-card report-present-card">
                  <span>Present</span>
                  <strong>{summary.present_days}</strong>
                </article>
                <article className="report-summary-card report-absent-card">
                  <span>Absent</span>
                  <strong>{summary.absent_days}</strong>
                </article>
                <article className="report-summary-card report-leave-card">
                  <span>Leave</span>
                  <strong>{summary.leave_days}</strong>
                </article>
                <article className="report-summary-card report-rate-card">
                  <span>Attendance rate</span>
                  <strong>
                    {summary.attendance_rate === null
                      ? "—"
                      : `${summary.attendance_rate}%`}
                  </strong>
                  <small>Present ÷ (present + absent)</small>
                </article>
              </section>

              <section className="dashboard-panel report-attendance-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Record attendance</h3>
                    <p>One attendance entry per employee per date</p>
                  </div>
                </div>

                <form
                  className="attendance-form"
                  onSubmit={onAttendanceSubmit}
                  ref={attendanceFormRef}
                >
                  <div className="attendance-form-grid">
                    <div className="report-field">
                      <label htmlFor="attendance-date">Date</label>
                      <input
                        id="attendance-date"
                        name="attendance_date"
                        type="date"
                        required
                        value={attendanceForm.attendance_date}
                        onChange={onAttendanceChange}
                      />
                    </div>

                    <div className="report-field">
                      <label htmlFor="attendance-status">Status</label>
                      <select
                        id="attendance-status"
                        name="status"
                        value={attendanceForm.status}
                        onChange={onAttendanceChange}
                      >
                        <option value="Present">Present</option>
                        <option value="Absent">Absent</option>
                        <option value="Leave">Leave</option>
                      </select>
                    </div>

                    <div className="report-field">
                      <label htmlFor="attendance-check-in">Check in</label>
                      <input
                        id="attendance-check-in"
                        name="check_in"
                        type="time"
                        disabled={attendanceForm.status !== "Present"}
                        value={attendanceForm.check_in}
                        onChange={onAttendanceChange}
                      />
                    </div>

                    <div className="report-field">
                      <label htmlFor="attendance-check-out">Check out</label>
                      <input
                        id="attendance-check-out"
                        name="check_out"
                        type="time"
                        disabled={attendanceForm.status !== "Present"}
                        value={attendanceForm.check_out}
                        onChange={onAttendanceChange}
                      />
                    </div>

                    <div className="report-field attendance-notes-field">
                      <label htmlFor="attendance-notes">Notes</label>
                      <input
                        id="attendance-notes"
                        name="notes"
                        type="text"
                        maxLength={500}
                        placeholder="Optional note for this day"
                        value={attendanceForm.notes}
                        onChange={onAttendanceChange}
                      />
                    </div>

                    <button
                      className="primary-action attendance-submit"
                      type="submit"
                      disabled={saving}
                    >
                      {saving ? "Saving..." : "Save attendance"}
                    </button>
                  </div>
                </form>
              </section>

              <section className="dashboard-panel report-history-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Attendance history</h3>
                    <p>{attendance.length} recorded days, newest first</p>
                  </div>
                </div>

                {attendance.length === 0 ? (
                  <div className="empty-state">
                    No attendance has been recorded for this employee.
                  </div>
                ) : (
                  <div className="table-wrapper">
                    <table className="employee-table report-history-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Status</th>
                          <th>Check in</th>
                          <th>Check out</th>
                          <th>Notes</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {attendance.map((record) => (
                          <tr key={record.attendance_id}>
                            <td>{formatDate(record.attendance_date)}</td>
                            <td>
                              <span
                                className={`attendance-status attendance-${record.status.toLowerCase()}`}
                              >
                                {record.status}
                              </span>
                            </td>
                            <td>{formatTime(record.check_in)}</td>
                            <td>{formatTime(record.check_out)}</td>
                            <td>{record.notes || "—"}</td>
                            <td>
                              <button
                                className="edit-action"
                                type="button"
                                onClick={() => handleEditAttendance(record)}
                              >
                                Edit
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
