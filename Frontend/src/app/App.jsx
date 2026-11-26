
import { useState, useEffect, useCallback, useRef } from "react";
import { GoogleLogin } from "@react-oauth/google";
import "../styles/App.css";
import { API_URL } from "../api/config.js";
import EmployeeReport from "../features/reports/EmployeeReport.jsx";

const getErrorMessage = (detail, fallback) => {
  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg).join(", ");
  }

  return detail || fallback;
};

const emptyEmployee = {
  employee_name: "",
  email: "",
  mobile_number: "",
  department: "",
  designation: "",
  salary: "",
  status: "Active",
  joining_date: ""
};

const getLocalDate = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
};

function App() {
  const [isLogin, setIsLogin] = useState(false);

  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    mobile_number: "",
    password: "",
    confirm_password: ""
  });

  const [loginData, setLoginData] = useState({
    email: "",
    password: ""
  });

  const [notification, setNotification] = useState(null);
  const [loading, setLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [googleRegistrationRequired, setGoogleRegistrationRequired] =
    useState(false);
  const [pendingGoogleCredential, setPendingGoogleCredential] =
    useState(null);

  const [authenticatedUser, setAuthenticatedUser] = useState(() => {
    const savedToken = sessionStorage.getItem("access_token");
    const savedUser = sessionStorage.getItem("user");

    try {
      if (!savedToken || !savedUser) {
        sessionStorage.removeItem("user");
        sessionStorage.removeItem("access_token");
        return null;
      }

      return JSON.parse(savedUser);
    } catch {
      sessionStorage.removeItem("user");
      sessionStorage.removeItem("access_token");
      return null;
    }
  });

  // DASHBOARD STATE
  const [activePage, setActivePage] = useState("Dashboard");
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState("");

  const [stats, setStats] = useState({
    total_employees: 0,
    active_employees: 0,
    inactive_employees: 0,
    recently_added: 0
  });

  const [recentEmployees, setRecentEmployees] = useState([]);
  const [departmentStats, setDepartmentStats] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [reportEmployeeId, setReportEmployeeId] = useState("");
  const [employeeReport, setEmployeeReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [attendanceSaving, setAttendanceSaving] = useState(false);
  const [attendanceForm, setAttendanceForm] = useState(() => ({
    attendance_date: getLocalDate(),
    status: "Present",
    check_in: "",
    check_out: "",
    notes: ""
  }));
  const reportRequestId = useRef(0);

  // EMPLOYEE STATE
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);
  const [editingEmployeeId, setEditingEmployeeId] = useState(null);
  const [employeeForm, setEmployeeForm] = useState(emptyEmployee);
  const [employeeSaving, setEmployeeSaving] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState("");

  // EMPLOYEE FILTER STATE
  const [selectedDepartment, setSelectedDepartment] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [appliedDepartment, setAppliedDepartment] = useState("All");
  const [appliedStatus, setAppliedStatus] = useState("All");

  // EMPLOYEE PAGINATION
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  // NOTIFICATIONS
  const showNotification = useCallback((type, text) => {
    setNotification({
      id: Date.now(),
      type,
      text
    });
  }, []);

  useEffect(() => {
    if (!notification) return;

    const timer = setTimeout(() => {
      setNotification(null);
    }, 4000);

    return () => clearTimeout(timer);
  }, [notification]);

  // AUTH FORM INPUTS
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const handleLoginChange = (e) => {
    const { name, value } = e.target;

    setLoginData((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const resetForm = useCallback(() => {
    setFormData({
      full_name: "",
      email: "",
      mobile_number: "",
      password: "",
      confirm_password: ""
    });

    setLoginData({
      email: "",
      password: ""
    });

    setShowPassword(false);
    setShowConfirmPassword(false);
    setShowLoginPassword(false);
  }, []);

  const switchMode = (loginMode) => {
    setIsLogin(loginMode);
    setGoogleRegistrationRequired(false);
    setPendingGoogleCredential(null);
    resetForm();
    setNotification(null);
  };

  // LOCAL REGISTRATION
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (formData.password !== formData.confirm_password) {
      showNotification("error", "Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data.detail, "Registration failed.")
        );
      }

      resetForm();
      setIsLogin(true);

      showNotification(
        "success",
        data.message || "Registration successful! Please log in."
      );
    } catch (error) {
      showNotification("error", error.message);
    } finally {
      setLoading(false);
    }
  };

  // SAVE LOGIN SESSION
  const completeSignIn = (data) => {
    if (!data.access_token || !data.user) {
      throw new Error("The server did not return a valid login session.");
    }

    sessionStorage.setItem("access_token", data.access_token);
    sessionStorage.setItem("user", JSON.stringify(data.user));

    setAuthenticatedUser(data.user);
    setActivePage("Dashboard");
    setGoogleRegistrationRequired(false);
    setPendingGoogleCredential(null);
    resetForm();

    showNotification("success", data.message || "Sign-in successful!");
  };

  // LOCAL LOGIN
  const handleLogin = async (e) => {
    e.preventDefault();

    if (!loginData.email.trim() || !loginData.password) {
      showNotification("error", "Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginData.email.trim(),
          password: loginData.password
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data.detail, "Login failed.")
        );
      }

      completeSignIn(data);
    } catch (error) {
      showNotification("error", error.message);
    } finally {
      setLoading(false);
    }
  };

  // GOOGLE LOGIN
  const handleGoogleSuccess = async (credentialResponse) => {
    if (!credentialResponse.credential) {
      showNotification("error", "Google did not return a valid credential.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credential: credentialResponse.credential
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data.detail, "Google authentication failed.")
        );
      }

      if (data.status === "login_success") {
        completeSignIn(data);
      } else if (data.status === "registration_required") {
        setIsLogin(false);
        setPendingGoogleCredential(credentialResponse.credential);
        setGoogleRegistrationRequired(true);

        setFormData((previous) => ({
          ...previous,
          full_name: data.full_name || "",
          email: data.email || ""
        }));

        showNotification(
          "info",
          "Enter your mobile number to complete Google registration."
        );
      } else {
        throw new Error("Unexpected response from backend.");
      }
    } catch (error) {
      showNotification("error", error.message);
    } finally {
      setLoading(false);
    }
  };

  // COMPLETE GOOGLE REGISTRATION
  const completeGoogleRegistration = async () => {
    if (!pendingGoogleCredential) {
      showNotification("error", "Please click Google Sign-In again.");
      return;
    }

    const mobile = formData.mobile_number.trim();

    if (!/^[0-9]{10,15}$/.test(mobile)) {
      showNotification(
        "error",
        "Enter a valid mobile number containing 10 to 15 digits."
      );
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credential: pendingGoogleCredential,
          mobile_number: mobile
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data.detail, "Google registration failed.")
        );
      }

      if (data.status === "registration_success") {
        completeSignIn(data);
      } else {
        throw new Error("Unexpected registration response.");
      }
    } catch (error) {
      showNotification("error", error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleError = () => {
    showNotification(
      "error",
      "Google authentication failed. Please try again."
    );
  };

  // SIGN OUT
  const handleSignOut = useCallback(() => {
    sessionStorage.removeItem("access_token");
    sessionStorage.removeItem("user");

    setAuthenticatedUser(null);
    setGoogleRegistrationRequired(false);
    setPendingGoogleCredential(null);
    setIsLogin(true);
    setActivePage("Dashboard");

    resetForm();
    showNotification("success", "You have signed out.");
  }, [resetForm, showNotification]);

  // AUTHENTICATED API REQUEST
  const apiRequest = useCallback(async (endpoint, options = {}) => {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      handleSignOut();
      throw new Error("Authentication token is missing. Please log in again.");
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
        Authorization: `Bearer ${token}`
      }
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
      handleSignOut();
      throw new Error("Your session has expired. Please log in again.");
    }

    if (!response.ok) {
      throw new Error(
        getErrorMessage(data.detail, "The request could not be completed.")
      );
    }

    return data;
  }, [handleSignOut]);

  // LOAD DASHBOARD DATA
  const loadDashboard = useCallback(async () => {
    setDashboardLoading(true);
    setDashboardError("");

    try {
      const [statsData, recentData, departmentData] = await Promise.all([
        apiRequest("/dashboard/stats"),
        apiRequest("/dashboard/recent-employees"),
        apiRequest("/dashboard/department-stats")
      ]);

      setStats(statsData);
      setRecentEmployees(recentData);
      setDepartmentStats(departmentData);
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      setDashboardLoading(false);
    }
  }, [apiRequest]);

  // LOAD EMPLOYEE LIST
  const loadEmployees = useCallback(async () => {
    setDashboardLoading(true);
    setDashboardError("");

    try {
      const data = await apiRequest("/employees");
      setEmployees(data);
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      setDashboardLoading(false);
    }
  }, [apiRequest]);

  const selectedReportEmployeeId = employees.some(
    (employee) => String(employee.employee_id) === reportEmployeeId
  )
    ? reportEmployeeId
    : String(employees[0]?.employee_id ?? "");

  const loadEmployeeReport = useCallback(async (employeeId) => {
    const requestId = ++reportRequestId.current;
    setReportLoading(true);
    setReportError("");

    try {
      const data = await apiRequest(`/employees/${employeeId}/report`);
      if (requestId === reportRequestId.current) {
        setEmployeeReport(data);
      }
      return data;
    } catch (error) {
      if (requestId === reportRequestId.current) {
        setReportError(error.message);
      }
      return null;
    } finally {
      if (requestId === reportRequestId.current) {
        setReportLoading(false);
      }
    }
  }, [apiRequest]);

  // LOAD DATA WHEN NAVIGATING
  useEffect(() => {
    if (!authenticatedUser) return;

    if (activePage === "Dashboard" || activePage === "Departments") {
      // Navigation starts an async data load and sets its pending state.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadDashboard();
    }

    if (activePage === "Employees" || activePage === "Reports") {
      loadEmployees();
    }
  }, [authenticatedUser, activePage, loadDashboard, loadEmployees]);

  useEffect(() => {
    if (
      !authenticatedUser ||
      activePage !== "Reports" ||
      !selectedReportEmployeeId
    ) {
      return;
    }

    // Loading an employee report starts an authenticated network request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadEmployeeReport(selectedReportEmployeeId);
  }, [
    authenticatedUser,
    activePage,
    selectedReportEmployeeId,
    loadEmployeeReport
  ]);

  const updateAttendanceForm = (event) => {
    const { name, value } = event.target;
    setAttendanceForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "status" && value !== "Present"
        ? { check_in: "", check_out: "" }
        : {})
    }));
  };

  const saveAttendance = async (event) => {
    event.preventDefault();
    if (!selectedReportEmployeeId) return;

    setAttendanceSaving(true);
    try {
      const result = await apiRequest(
        `/employees/${selectedReportEmployeeId}/attendance`,
        {
          method: "POST",
          body: JSON.stringify({
            ...attendanceForm,
            check_in: attendanceForm.check_in || null,
            check_out: attendanceForm.check_out || null,
            notes: attendanceForm.notes.trim() || null
          })
        }
      );

      showNotification("success", `${result.message} successfully.`);
      await loadEmployeeReport(selectedReportEmployeeId);
    } catch (error) {
      showNotification("error", error.message);
    } finally {
      setAttendanceSaving(false);
    }
  };

  const editAttendance = (record) => {
    setAttendanceForm({
      attendance_date: record.attendance_date,
      status: record.status,
      check_in: record.check_in?.slice(0, 5) || "",
      check_out: record.check_out?.slice(0, 5) || "",
      notes: record.notes || ""
    });
  };

  // EMPLOYEE FORM
  const handleEmployeeChange = (e) => {
    const { name, value } = e.target;

    setEmployeeForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const openAddEmployee = () => {
    setEditingEmployeeId(null);
    setEmployeeForm(emptyEmployee);
    setEmployeeModalOpen(true);
  };

  const openEditEmployee = (employee) => {
    setEditingEmployeeId(employee.employee_id);

    setEmployeeForm({
      employee_name: employee.employee_name || "",
      email: employee.email || "",
      mobile_number: employee.mobile_number || "",
      department: employee.department || "",
      designation: employee.designation || "",
      salary: employee.salary ?? "",
      status: employee.status || "Active",
      joining_date: employee.joining_date || ""
    });

    setEmployeeModalOpen(true);
  };

  // ADD OR UPDATE EMPLOYEE
  const saveEmployee = async (e) => {
    e.preventDefault();

    setEmployeeSaving(true);

    const payload = {
      ...employeeForm,
      email: employeeForm.email.trim(),
      employee_name: employeeForm.employee_name.trim(),
      mobile_number: employeeForm.mobile_number.trim(),
      department: employeeForm.department.trim(),
      designation: employeeForm.designation.trim(),
      salary: Number(employeeForm.salary)
    };

    try {
      const isEditing = editingEmployeeId !== null;

      await apiRequest(
        isEditing
          ? `/employees/${editingEmployeeId}`
          : "/employees",
        {
          method: isEditing ? "PUT" : "POST",
          body: JSON.stringify(payload)
        }
      );

      setEmployeeModalOpen(false);
      setEmployeeForm(emptyEmployee);
      setEditingEmployeeId(null);

      showNotification(
        "success",
        isEditing
          ? "Employee updated successfully."
          : "Employee added successfully."
      );

      await loadEmployees();
      await loadDashboard();
    } catch (error) {
      showNotification("error", error.message);
    } finally {
      setEmployeeSaving(false);
    }
  };

  // DELETE EMPLOYEE
  const deleteEmployee = async (employeeId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this employee?"
    );

    if (!confirmed) return;

    try {
      await apiRequest(`/employees/${employeeId}`, {
        method: "DELETE"
      });

      showNotification("success", "Employee deleted successfully.");

      await loadEmployees();
      await loadDashboard();
    } catch (error) {
      showNotification("error", error.message);
    }
  };

  // AVAILABLE DEPARTMENTS
  const availableDepartments = [
    ...new Set(
      employees
        .map((employee) => employee.department?.trim())
        .filter(Boolean)
    )
  ].sort((a, b) => a.localeCompare(b));

  // SEARCH AND FILTER EMPLOYEES
  const filteredEmployees = employees.filter((employee) => {
    const search = employeeSearch.trim().toLowerCase();

    const matchesSearch =
      employee.employee_name?.toLowerCase().includes(search) ||
      employee.email?.toLowerCase().includes(search) ||
      employee.department?.toLowerCase().includes(search) ||
      employee.designation?.toLowerCase().includes(search);

    const matchesDepartment =
      appliedDepartment === "All" ||
      employee.department?.toLowerCase() === appliedDepartment.toLowerCase();

    const matchesStatus =
      appliedStatus === "All" ||
      employee.status?.toLowerCase() === appliedStatus.toLowerCase();

    return matchesSearch && matchesDepartment && matchesStatus;
  });

  // PAGINATION CALCULATIONS
  const totalPages = Math.max(
    1,
    Math.ceil(filteredEmployees.length / itemsPerPage)
  );

  const paginatedEmployees = filteredEmployees.slice(
    (Math.min(currentPage, totalPages) - 1) * itemsPerPage,
    Math.min(currentPage, totalPages) * itemsPerPage
  );
  const visiblePage = Math.min(currentPage, totalPages);

  // APPLY FILTERS
  const applyEmployeeFilters = () => {
    setAppliedDepartment(selectedDepartment);
    setAppliedStatus(selectedStatus);
    setCurrentPage(1);
  };

  // RESET FILTERS
  const resetEmployeeFilters = () => {
    setSelectedDepartment("All");
    setSelectedStatus("All");
    setAppliedDepartment("All");
    setAppliedStatus("All");
    setEmployeeSearch("");
    setCurrentPage(1);
  };

  const pageDescription = {
    Dashboard: "Overview of your employee management system.",
    Employees: "Manage your organization's employee records.",
    Departments: "View employee distribution across departments.",
    Settings: "View your account information."
  };

  // AUTHENTICATED DASHBOARD
  if (authenticatedUser) {
    return (
      <div className="dashboard-layout">
        {notification && (
          <div
            key={notification.id}
            className={`toast-notification ${notification.type}`}
            role="alert"
          >
            <div className="toast-icon">
              {notification.type === "success"
                ? "✓"
                : notification.type === "error"
                ? "!"
                : "i"}
            </div>
            <div className="toast-content">
              <h4>
                {notification.type === "success"
                  ? "Success!"
                  : notification.type === "error"
                  ? "Something went wrong!"
                  : "Information"}
              </h4>
              <p>{notification.text}</p>
            </div>
            <button
              className="toast-close"
              onClick={() => setNotification(null)}
              type="button"
            >
              ×
            </button>
            <div className="toast-progress"></div>
          </div>
        )}

        <aside className="dashboard-sidebar">
          <div className="dashboard-brand">
            <div className="brand-icon">E</div>
            <span>
              EMPLOYEE<span className="brand-highlight">HUB</span>
            </span>
          </div>

          <div className="sidebar-section-label">WORKSPACE</div>

          <nav className="sidebar-navigation">
            {[
              { name: "Dashboard", icon: "▦" },
              { name: "Employees", icon: "♙" },
              { name: "Departments", icon: "▤" },
              { name: "Settings", icon: "⚙" },
              { name: "Reports", icon: "R" }
            ].map((item) => (
              <button
                key={item.name}
                type="button"
                className={`sidebar-link ${
                  activePage === item.name ? "active" : ""
                }`}
                onClick={() => setActivePage(item.name)}
              >
                <span className="sidebar-icon">{item.icon}</span>
                {item.name}
              </button>
            ))}
          </nav>

          <div className="sidebar-bottom">
            <div className="sidebar-user">
              <div className="user-avatar">
                {authenticatedUser.full_name?.charAt(0)?.toUpperCase() || "U"}
              </div>
              <div className="sidebar-user-info">
                <strong>{authenticatedUser.full_name}</strong>
                <span>{authenticatedUser.email}</span>
              </div>
            </div>

            <button
              type="button"
              className="sidebar-link logout-link"
              onClick={handleSignOut}
            >
              <span className="sidebar-icon">↪</span>
              Logout
            </button>
          </div>
        </aside>

        <main className="dashboard-main">
          <header className="dashboard-topbar">
            <div>
              <div className="topbar-eyebrow">EMPLOYEE MANAGEMENT SYSTEM</div>
              <h1>{activePage}</h1>
              <p>{pageDescription[activePage]}</p>
            </div>

            <div className="topbar-profile">
              <div className="topbar-user-text">
                <strong>{authenticatedUser.full_name}</strong>
                <span>Account</span>
              </div>
              <div className="user-avatar topbar-avatar">
                {authenticatedUser.full_name?.charAt(0)?.toUpperCase() || "U"}
              </div>
            </div>
          </header>

          <div className="dashboard-content">
            {dashboardError && (
              <div className="dashboard-error">
                <span>{dashboardError}</span>
                <button
                  type="button"
                  onClick={() =>
                    activePage === "Employees" || activePage === "Reports"
                      ? loadEmployees()
                      : loadDashboard()
                  }
                >
                  Try again
                </button>
              </div>
            )}

            {dashboardLoading && (
              <div className="dashboard-loading">
                <div className="loading-spinner"></div>
                <span>Loading information...</span>
              </div>
            )}

            {/* DASHBOARD PAGE */}
            {!dashboardLoading && activePage === "Dashboard" && (
              <>
                <div className="dashboard-welcome">
                  <div>
                    <span className="welcome-label-dark">YOUR WORKSPACE</span>
                    <h2>Hello, {authenticatedUser.full_name}!</h2>
                    <p>Here is what's happening in your organization.</p>
                  </div>
                  <div className="welcome-decoration">E</div>
                </div>

                <div className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-card-top">
                      <span>Total Employees</span>
                      <div className="stat-icon blue-icon">♙</div>
                    </div>
                    <strong>{stats.total_employees}</strong>
                    <small>All registered employees</small>
                  </div>

                  <div className="stat-card">
                    <div className="stat-card-top">
                      <span>Active Employees</span>
                      <div className="stat-icon green-icon">✓</div>
                    </div>
                    <strong>{stats.active_employees}</strong>
                    <small>Currently active</small>
                  </div>

                  <div className="stat-card">
                    <div className="stat-card-top">
                      <span>Inactive Employees</span>
                      <div className="stat-icon red-icon">−</div>
                    </div>
                    <strong>{stats.inactive_employees}</strong>
                    <small>Currently inactive</small>
                  </div>

                  <div className="stat-card">
                    <div className="stat-card-top">
                      <span>Recently Added</span>
                      <div className="stat-icon orange-icon">＋</div>
                    </div>
                    <strong>{stats.recently_added}</strong>
                    <small>Added in the last 7 days</small>
                  </div>
                </div>

                <div className="dashboard-panels">
                  <section className="dashboard-panel department-chart-panel">
                    <div className="panel-heading">
                      <div>
                        <h3>Department Statistics</h3>
                        <p>Employees grouped by department</p>
                      </div>
                    </div>

                    {departmentStats.length === 0 ? (
                      <div className="empty-state">
                        No department data available yet.
                      </div>
                    ) : (
                      <div className="department-chart">
                        {departmentStats.map((item) => {
                          const maximum = Math.max(
                            ...departmentStats.map((entry) =>
                              Number(entry.employee_count)
                            ),
                            1
                          );

                          const percentage =
                            (Number(item.employee_count) / maximum) * 100;

                          return (
                            <div
                              className="department-bar-row"
                              key={item.department}
                            >
                              <div className="department-bar-label">
                                <span>{item.department || "Unassigned"}</span>
                                <strong>{item.employee_count}</strong>
                              </div>
                              <div className="department-bar-track">
                                <div
                                  className="department-bar-fill"
                                  style={{ width: `${percentage}%` }}
                                ></div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  <section className="dashboard-panel">
                    <div className="panel-heading">
                      <div>
                        <h3>Employee Status</h3>
                        <p>Current employee distribution</p>
                      </div>
                    </div>

                    <div className="status-summary">
                      <div className="status-summary-item">
                        <span className="status-dot active-dot"></span>
                        <span>Active</span>
                        <strong>{stats.active_employees}</strong>
                      </div>
                      <div className="status-summary-item">
                        <span className="status-dot inactive-dot"></span>
                        <span>Inactive</span>
                        <strong>{stats.inactive_employees}</strong>
                      </div>
                      <div className="status-total">
                        <span>Total employees</span>
                        <strong>{stats.total_employees}</strong>
                      </div>
                    </div>
                  </section>
                </div>

                <section className="dashboard-panel recent-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Recently Added Employees</h3>
                      <p>The five latest employee records</p>
                    </div>
                    <button
                      className="text-action"
                      type="button"
                      onClick={() => setActivePage("Employees")}
                    >
                      View all employees →
                    </button>
                  </div>

                  {recentEmployees.length === 0 ? (
                    <div className="empty-state">
                      No employees have been added yet.
                      <button
                        type="button"
                        className="text-action"
                        onClick={() => {
                          setActivePage("Employees");
                          openAddEmployee();
                        }}
                      >
                        Add your first employee
                      </button>
                    </div>
                  ) : (
                    <div className="table-wrapper">
                      <table className="employee-table">
                        <thead>
                          <tr>
                            <th>Employee</th>
                            <th>Email</th>
                            <th>Department</th>
                            <th>Designation</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {recentEmployees.map((employee) => (
                            <tr key={employee.employee_id}>
                              <td className="employee-name-cell">
                                {employee.employee_name}
                              </td>
                              <td>{employee.email}</td>
                              <td>{employee.department}</td>
                              <td>{employee.designation}</td>
                              <td>
                                <span
                                  className={`status-badge ${
                                    employee.status === "Active"
                                      ? "status-active"
                                      : "status-inactive"
                                  }`}
                                >
                                  {employee.status}
                                </span>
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

            {/* EMPLOYEES PAGE */}
            {!dashboardLoading && activePage === "Employees" && (
              <section className="dashboard-panel employees-page-panel">
                <div className="employee-toolbar">
                  <div>
                    <h3>All Employees</h3>
                    <p>{employees.length} employee records</p>
                  </div>

                  <button
                    type="button"
                    className="primary-action"
                    onClick={openAddEmployee}
                  >
                    + Add Employee
                  </button>
                </div>

                {/* EMPLOYEE SEARCH */}
                <div className="employee-search">
                  <input
                    type="search"
                    placeholder="Search by name, email, department, or designation..."
                    value={employeeSearch}
                    onChange={(e) => {
                      setEmployeeSearch(e.target.value);
                      setCurrentPage(1);
                    }}
                  />
                </div>

                {/* EMPLOYEE FILTER PANEL */}
                <div className="employee-filter-panel">
                  <div className="filter-panel-heading">
                    <div>
                      <h4>Filter Employees</h4>
                      <p>Choose department and employment status</p>
                    </div>

                    <span className="filter-result-count">
                      {filteredEmployees.length} Results
                    </span>
                  </div>

                  <div className="employee-filter-controls">
                    <div className="filter-group">
                      <label htmlFor="department-filter">Department</label>

                      <select
                        id="department-filter"
                        value={selectedDepartment}
                        onChange={(e) =>
                          setSelectedDepartment(e.target.value)
                        }
                      >
                        <option value="All">All Departments</option>

                        {availableDepartments.map((department) => (
                          <option key={department} value={department}>
                            {department}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="filter-group">
                      <label htmlFor="status-filter">Employee Status</label>

                      <select
                        id="status-filter"
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                      >
                        <option value="All">All Statuses</option>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>

                    <div className="filter-buttons">
                      <button
                        type="button"
                        className="apply-filter-button"
                        onClick={applyEmployeeFilters}
                      >
                        Apply Filters
                      </button>

                      <button
                        type="button"
                        className="reset-filter-button"
                        onClick={resetEmployeeFilters}
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                </div>

                {/* EMPLOYEE TABLE OR EMPTY STATE */}
                {filteredEmployees.length === 0 ? (
                  <div className="empty-state">
                    {employees.length === 0
                      ? "No employees found. Add your first employee."
                      : "No employees match your search."}

                    {employees.length === 0 && (
                      <button
                        type="button"
                        className="primary-action"
                        onClick={openAddEmployee}
                      >
                        + Add Employee
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="table-wrapper">
                      <table className="employee-table">
                        <thead>
                          <tr>
                            <th>ID</th>
                            <th>Employee</th>
                            <th>Email</th>
                            <th>Department</th>
                            <th>Designation</th>
                            <th>Salary</th>
                            <th>Status</th>
                            <th>Actions</th>
                          </tr>
                        </thead>

                        <tbody>
                          {paginatedEmployees.map((employee) => (
                            <tr key={employee.employee_id}>
                              <td>#{employee.employee_id}</td>
                              <td className="employee-name-cell">
                                {employee.employee_name}
                              </td>
                              <td>{employee.email}</td>
                              <td>{employee.department}</td>
                              <td>{employee.designation}</td>
                              <td>
                                {Number(employee.salary || 0).toLocaleString(
                                  "en-IN",
                                  {
                                    style: "currency",
                                    currency: "INR",
                                    maximumFractionDigits: 2
                                  }
                                )}
                              </td>
                              <td>
                                <span
                                  className={`status-badge ${
                                    employee.status === "Active"
                                      ? "status-active"
                                      : "status-inactive"
                                  }`}
                                >
                                  {employee.status}
                                </span>
                              </td>
                              <td>
                                <div className="table-actions">
                                  <button
                                    type="button"
                                    className="edit-action"
                                    onClick={() => openEditEmployee(employee)}
                                  >
                                    Edit
                                  </button>

                                  <button
                                    type="button"
                                    className="delete-action"
                                    onClick={() =>
                                      deleteEmployee(employee.employee_id)
                                    }
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* EMPLOYEE PAGINATION */}
                    
<div className="employee-pagination">
  <div className="pagination-info">
    Showing{" "}
    <strong>
      {filteredEmployees.length === 0
        ? 0
        : (visiblePage - 1) * itemsPerPage + 1}
    </strong>
    {" "}to{" "}
    <strong>
      {Math.min(visiblePage * itemsPerPage, filteredEmployees.length)}
    </strong>
    {" "}of{" "}
    <strong>{filteredEmployees.length}</strong>
    {" "}employees
  </div>

  <div className="pagination-buttons">
    <button
      type="button"
      className="pagination-btn"
      disabled={visiblePage === 1}
      onClick={() => setCurrentPage(visiblePage - 1)}
    >
      <span>‹</span> Previous
    </button>

    <span className="pagination-current">
    Page <strong>{visiblePage}</strong> of {totalPages}
    </span>

    <button
      type="button"
      className="pagination-btn"
      disabled={visiblePage >= totalPages}
      onClick={() => setCurrentPage(visiblePage + 1)}
    >
      Next <span>›</span>
    </button>
  </div>
</div>

                  </>
                )}
              </section>
            )}

            {/* REPORTS PAGE */}
            {!dashboardLoading && activePage === "Reports" && (
              <EmployeeReport
                employees={employees}
                employeeId={selectedReportEmployeeId}
                report={employeeReport}
                loading={reportLoading}
                error={reportError}
                attendanceForm={attendanceForm}
                saving={attendanceSaving}
                onEmployeeChange={(event) => {
                  setReportEmployeeId(event.target.value);
                  setAttendanceForm({
                    attendance_date: getLocalDate(),
                    status: "Present",
                    check_in: "",
                    check_out: "",
                    notes: ""
                  });
                }}
                onAttendanceChange={updateAttendanceForm}
                onAttendanceSubmit={saveAttendance}
                onEditAttendance={editAttendance}
                onGoToEmployees={() => setActivePage("Employees")}
              />
            )}

            {/* DEPARTMENTS PAGE */}
            {!dashboardLoading && activePage === "Departments" && (
              <section className="dashboard-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Department Overview</h3>
                    <p>Employee count in each department</p>
                  </div>
                </div>

                {departmentStats.length === 0 ? (
                  <div className="empty-state">
                    No departments are available yet. Add employees and assign
                    them to departments to see the overview.
                  </div>
                ) : (
                  <div className="department-cards">
                    {departmentStats.map((department) => (
                      <div
                        className="department-card"
                        key={department.department}
                      >
                        <div className="department-card-icon">▤</div>
                        <h4>{department.department || "Unassigned"}</h4>
                        <strong>{department.employee_count}</strong>
                        <span>
                          {Number(department.employee_count) === 1
                            ? "Employee"
                            : "Employees"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* SETTINGS PAGE */}
            {!dashboardLoading && activePage === "Settings" && (
              <section className="dashboard-panel settings-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Account Settings</h3>
                    <p>Your signed-in account details</p>
                  </div>
                </div>

                <div className="settings-profile">
                  <div className="settings-avatar">
                    {authenticatedUser.full_name?.charAt(0)?.toUpperCase() ||
                      "U"}
                  </div>
                  <div>
                    <h3>{authenticatedUser.full_name}</h3>
                    <p>{authenticatedUser.email}</p>
                  </div>
                </div>

                <div className="settings-details">
                  <div>
                    <span>Full Name</span>
                    <strong>{authenticatedUser.full_name}</strong>
                  </div>
                  <div>
                    <span>Email Address</span>
                    <strong>{authenticatedUser.email}</strong>
                  </div>
                  <div>
                    <span>Mobile Number</span>
                    <strong>
                      {authenticatedUser.mobile_number || "Not provided"}
                    </strong>
                  </div>
                  <div>
                    <span>User ID</span>
                    <strong>{authenticatedUser.user_id}</strong>
                  </div>
                </div>

                <button
                  type="button"
                  className="settings-logout"
                  onClick={handleSignOut}
                >
                  Sign Out
                </button>
              </section>
            )}
          </div>
        </main>

        {/* ADD / EDIT EMPLOYEE MODAL */}
        {employeeModalOpen && (
          <div
            className="modal-backdrop"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) {
                setEmployeeModalOpen(false);
              }
            }}
          >
            <section
              className="employee-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="employee-modal-title"
            >
              <div className="modal-heading">
                <div>
                  <span className="form-tag">EMPLOYEE DETAILS</span>
                  <h2 id="employee-modal-title">
                    {editingEmployeeId ? "Edit Employee" : "Add Employee"}
                  </h2>
                </div>

                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setEmployeeModalOpen(false)}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>

              <form onSubmit={saveEmployee}>
                <div className="employee-form-grid">
                  <div className="input-group">
                    <label htmlFor="employee_name">Employee Name</label>
                    <input
                      id="employee_name"
                      name="employee_name"
                      value={employeeForm.employee_name}
                      onChange={handleEmployeeChange}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label htmlFor="employee_email">Email Address</label>
                    <input
                      id="employee_email"
                      type="email"
                      name="email"
                      value={employeeForm.email}
                      onChange={handleEmployeeChange}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label htmlFor="employee_mobile">Mobile Number</label>
                    <input
                      id="employee_mobile"
                      name="mobile_number"
                      type="tel"
                      value={employeeForm.mobile_number}
                      onChange={handleEmployeeChange}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label htmlFor="employee_department">Department</label>
                    <input
                      id="employee_department"
                      name="department"
                      value={employeeForm.department}
                      onChange={handleEmployeeChange}
                      placeholder="e.g. HR, IT, Finance"
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label htmlFor="employee_designation">Designation</label>
                    <input
                      id="employee_designation"
                      name="designation"
                      value={employeeForm.designation}
                      onChange={handleEmployeeChange}
                      placeholder="e.g. Software Developer"
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label htmlFor="employee_salary">Salary</label>
                    <input
                      id="employee_salary"
                      name="salary"
                      type="number"
                      min="0"
                      step="0.01"
                      value={employeeForm.salary}
                      onChange={handleEmployeeChange}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label htmlFor="employee_status">Status</label>
                    <select
                      id="employee_status"
                      name="status"
                      value={employeeForm.status}
                      onChange={handleEmployeeChange}
                      required
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>

                  <div className="input-group">
                    <label htmlFor="employee_joining_date">Joining Date</label>
                    <input
                      id="employee_joining_date"
                      name="joining_date"
                      type="date"
                      value={employeeForm.joining_date}
                      onChange={handleEmployeeChange}
                      required
                    />
                  </div>
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="modal-cancel"
                    onClick={() => setEmployeeModalOpen(false)}
                    disabled={employeeSaving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="primary-action"
                    disabled={employeeSaving}
                  >
                    {employeeSaving
                      ? "Saving..."
                      : editingEmployeeId
                      ? "Save Changes"
                      : "Add Employee"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>
    );
  }

  // LOGIN AND REGISTRATION VIEW
  return (
    <main className="page-wrapper">
      {notification && (
        <div
          key={notification.id}
          className={`toast-notification ${notification.type}`}
          role="alert"
        >
          <div className="toast-icon">
            {notification.type === "success"
              ? "✓"
              : notification.type === "error"
              ? "!"
              : "i"}
          </div>

          <div className="toast-content">
            <h4>
              {notification.type === "success"
                ? "Success!"
                : notification.type === "error"
                ? "Something went wrong!"
                : "Information"}
            </h4>
            <p>{notification.text}</p>
          </div>

          <button
            className="toast-close"
            onClick={() => setNotification(null)}
            type="button"
          >
            ×
          </button>

          <div className="toast-progress"></div>
        </div>
      )}

      <section className="register-card">
        <div className="visual-panel">
          <div className="brand">
            <div className="brand-icon">E</div>
            <span>
              EMPLOYEE<span className="brand-highlight">HUB</span>
            </span>
          </div>

          <div className="visual-content">
            <span className="welcome-label">WELCOME TO YOUR WORKSPACE</span>

            <h1>
              {isLogin ? (
                "Welcome back."
              ) : (
                <>
                  Build your
                  <br />
                  future with us.
                </>
              )}
            </h1>

            <p>
              {isLogin
                ? "Sign in to access your employee workspace and continue your journey."
                : "Join our workplace community and take the next step in your professional journey."}
            </p>

            <div className="visual-art">
              <div className="art-circle circle-one"></div>
              <div className="art-circle circle-two"></div>
              <div className="art-circle circle-three"></div>
              <div className="art-circle circle-four"></div>
              <div className="art-circle circle-five"></div>
              <div className="art-center">E</div>
            </div>
          </div>

          <div className="panel-footer">
            <span>© 2026 EmployeeHub</span>
            <span>People. Growth. Success.</span>
          </div>
        </div>

        <div className="form-panel">
          <div className="form-header">
            <span className="form-tag">
              {googleRegistrationRequired
                ? "ONE LAST STEP"
                : isLogin
                ? "WELCOME BACK"
                : "GET STARTED"}
            </span>

            <h2>
              {googleRegistrationRequired
                ? "Complete Your Account"
                : isLogin
                ? "Sign In"
                : "Create Account"}
            </h2>

            <p>
              {googleRegistrationRequired
                ? "One more step to complete your Google registration."
                : isLogin
                ? "Enter your credentials to access your account."
                : "Create your account and become part of our team."}
            </p>
          </div>

          {!googleRegistrationRequired && (
            <div className="auth-switch">
              <button
                type="button"
                className={isLogin ? "selected" : ""}
                onClick={() => switchMode(true)}
                disabled={loading}
              >
                Login
              </button>

              <button
                type="button"
                className={!isLogin ? "selected" : ""}
                onClick={() => switchMode(false)}
                disabled={loading}
              >
                Register
              </button>
            </div>
          )}

          {googleRegistrationRequired ? (
            <div className="input-group google-registration-form">
              <label htmlFor="google-name">Full Name</label>
              <input
                id="google-name"
                value={formData.full_name}
                readOnly
              />

              <label htmlFor="google-email">Email Address</label>
              <input
                id="google-email"
                value={formData.email}
                readOnly
              />

              <label htmlFor="google-mobile">Mobile Number</label>
              <input
                id="google-mobile"
                type="tel"
                name="mobile_number"
                placeholder="Enter your mobile number"
                value={formData.mobile_number}
                onChange={handleChange}
                autoComplete="tel"
              />

              <button
                type="button"
                className="register-button"
                onClick={completeGoogleRegistration}
                disabled={loading}
              >
                {loading ? "Registering..." : "Complete Registration"}
                {!loading && <span>→</span>}
              </button>

              <button
                type="button"
                className="cancel-button"
                onClick={() => {
                  setGoogleRegistrationRequired(false);
                  setPendingGoogleCredential(null);
                  resetForm();
                }}
              >
                Cancel
              </button>
            </div>
          ) : isLogin ? (
            <form onSubmit={handleLogin}>
              <div className="input-group">
                <label htmlFor="login-email">Email Address</label>
                <input
                  id="login-email"
                  type="email"
                  name="email"
                  placeholder="Enter your email address"
                  value={loginData.email}
                  onChange={handleLoginChange}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="input-group">
                <label htmlFor="login-password">Password</label>

                <div className="password-container">
                  <input
                    id="login-password"
                    type={showLoginPassword ? "text" : "password"}
                    name="password"
                    placeholder="Enter your password"
                    value={loginData.password}
                    onChange={handleLoginChange}
                    autoComplete="current-password"
                    required
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() =>
                      setShowLoginPassword(!showLoginPassword)
                    }
                  >
                    {showLoginPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="register-button"
                disabled={loading}
              >
                {loading ? "Signing In..." : "Login"}
                {!loading && <span>→</span>}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="input-group">
                <label htmlFor="full_name">Full Name</label>
                <input
                  id="full_name"
                  type="text"
                  name="full_name"
                  placeholder="Enter your full name"
                  value={formData.full_name}
                  onChange={handleChange}
                  autoComplete="name"
                  required
                />
              </div>

              <div className="input-group">
                <label htmlFor="email">Email Address</label>
                <input
                  id="email"
                  type="email"
                  name="email"
                  placeholder="Enter your email address"
                  value={formData.email}
                  onChange={handleChange}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="input-group">
                <label htmlFor="mobile_number">Mobile Number</label>
                <input
                  id="mobile_number"
                  type="tel"
                  name="mobile_number"
                  placeholder="Enter your mobile number"
                  value={formData.mobile_number}
                  onChange={handleChange}
                  autoComplete="tel"
                  required
                />
              </div>

              <div className="password-row">
                <div className="input-group">
                  <label htmlFor="password">Password</label>

                  <div className="password-container">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      placeholder="Enter password"
                      value={formData.password}
                      onChange={handleChange}
                      autoComplete="new-password"
                      required
                    />

                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <div className="input-group">
                  <label htmlFor="confirm_password">Confirm Password</label>

                  <div className="password-container">
                    <input
                      id="confirm_password"
                      type={showConfirmPassword ? "text" : "password"}
                      name="confirm_password"
                      placeholder="Confirm password"
                      value={formData.confirm_password}
                      onChange={handleChange}
                      autoComplete="new-password"
                      required
                    />

                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                    >
                      {showConfirmPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="register-button"
                disabled={loading}
              >
                {loading ? "Creating Account..." : "Create Account"}
                {!loading && <span>→</span>}
              </button>
            </form>
          )}

          {!googleRegistrationRequired && (
            <>
              <div className="divider">
                <span>OR CONTINUE WITH</span>
              </div>

              <div className="google-button">
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={handleGoogleError}
                  text="continue_with"
                  shape="rectangular"
                  theme="outline"
                  size="large"
                />
              </div>
            </>
          )}

          <p className="login-footer">Employee Management System</p>
        </div>
      </section>
    </main>
  );
}

export default App;
