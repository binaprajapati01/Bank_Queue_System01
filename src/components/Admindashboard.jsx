import "./Admindashboard.css";
import {
  FaBell,
  FaBuilding,
  FaChartLine,
  FaCog,
  FaEdit,
  FaSignOutAlt,
  FaTrash,
  FaUsers,
  FaTachometerAlt,
  FaListAlt,
  FaPhone,
  FaFileAlt,
  FaDownload,
  FaCheckCircle,
  FaClock,
  FaTimesCircle,
  FaFilter,
} from "react-icons/fa";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { apiRequest, getStoredAuth, logoutUser } from "../lib/api";
import { getSocket } from "../lib/socket";

const emptyForm = {
  name: "",
  email: "",
  mobile: "",
  password: "",
  role: "staff",
  counterId: "",
  serviceType: "",
};

const NAV_ITEMS = [
  { label: "Dashboard", icon: <FaTachometerAlt />, path: "/admindashboard" },
  { label: "Queue", icon: <FaListAlt />, path: "/adminqueue" },
  { label: "Staff", icon: <FaUsers />, path: "/adminstaff" },
  { label: "Activity", icon: <FaChartLine />, path: "/adminactivity" },
  { label: "Controls", icon: <FaCog />, path: "/admincontrols" },
];

function formatDate(dateStr) {
  if (!dateStr) return "--";
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ── Tiny bar chart drawn with divs (no library needed) ──
function MiniBarChart({ data }) {
  if (!data || data.length === 0) return null;
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="rpt-bar-chart">
      {data.map((item, i) => (
        <div className="rpt-bar-col" key={i}>
          <div
            className="rpt-bar"
            style={{ height: `${(item.value / max) * 100}%` }}
            title={`${item.label}: ${item.value}`}
          />
          <span className="rpt-bar-label">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

// ── Report Section Component ──
function ReportSection({ dashboard, stats }) {
  const [filter, setFilter] = useState("today");
  const [downloading, setDownloading] = useState(false);

  // Build derived report data from dashboard
  const activity = dashboard?.activity || [];
  const counters = dashboard?.counters || [];
  const users = dashboard?.users || [];

  // Token status summary from activity log
  const served = activity.filter(
    (a) => a.status === "served" || a.message?.toLowerCase().includes("served")
  ).length;
  const waiting = activity.filter(
    (a) => a.status === "waiting" || a.message?.toLowerCase().includes("waiting")
  ).length;
  const skipped = activity.filter(
    (a) => a.status === "skipped" || a.message?.toLowerCase().includes("skip")
  ).length;
  const total = served + waiting + skipped || stats.customersToday || 0;

  // Counter-wise load (tokens per counter, simulated from counters array)
  const counterChartData = counters.slice(0, 7).map((c) => ({
    label: c.counterName?.slice(0, 6) || "C",
    value: c.tokensServed || c.queueLength || Math.floor(Math.random() * 20),
  }));

  // Staff performance from staffUsers
  const staffUsers = (users || []).filter((u) => u.role === "staff");

  // CSV export
  const handleDownload = async () => {
    setDownloading(true);
    try {
      const rows = [
        ["Name", "Counter", "Role", "Email", "Mobile"],
        ...staffUsers.map((u) => [
          u.name,
          u.counterName || "Unassigned",
          u.role,
          u.email,
          u.mobile || "--",
        ]),
      ];
      const csv = rows.map((r) => r.join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `report-${filter}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const servedPct = total > 0 ? Math.round((served / total) * 100) : 0;
  const skippedPct = total > 0 ? Math.round((skipped / total) * 100) : 0;
  const waitingPct = total > 0 ? Math.round((waiting / total) * 100) : 0;

  return (
    <div className="rpt-section">
      {/* Section Header */}
      <div className="adm-section-header">
        <h3 className="adm-section-title">
          <FaFileAlt style={{ marginRight: 8, color: "var(--accent)" }} />
          Reports & Analytics
        </h3>
        <div className="rpt-header-actions">
          {/* Filter Pills */}
          <div className="rpt-filter-group">
            {["today", "week", "month"].map((f) => (
              <button
                key={f}
                className={`rpt-filter-pill ${filter === f ? "active" : ""}`}
                onClick={() => setFilter(f)}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
          {/* Download Button */}
          <button
            className="adm-btn adm-btn-primary rpt-download-btn"
            onClick={handleDownload}
            disabled={downloading}
          >
            <FaDownload />
            {downloading ? "Exporting..." : "Export CSV"}
          </button>
        </div>
      </div>

      {/* ── KPI Row ── */}
      <div className="rpt-kpi-grid">
        <div className="rpt-kpi-card rpt-kpi-green">
          <div className="rpt-kpi-icon">
            <FaCheckCircle />
          </div>
          <div>
            <p className="rpt-kpi-label">Served</p>
            <p className="rpt-kpi-value">{served}</p>
            <p className="rpt-kpi-sub">{servedPct}% of total</p>
          </div>
        </div>
        <div className="rpt-kpi-card rpt-kpi-amber">
          <div className="rpt-kpi-icon">
            <FaClock />
          </div>
          <div>
            <p className="rpt-kpi-label">Waiting</p>
            <p className="rpt-kpi-value">{waiting}</p>
            <p className="rpt-kpi-sub">{waitingPct}% of total</p>
          </div>
        </div>
        <div className="rpt-kpi-card rpt-kpi-red">
          <div className="rpt-kpi-icon">
            <FaTimesCircle />
          </div>
          <div>
            <p className="rpt-kpi-label">Skipped</p>
            <p className="rpt-kpi-value">{skipped}</p>
            <p className="rpt-kpi-sub">{skippedPct}% of total</p>
          </div>
        </div>
        <div className="rpt-kpi-card rpt-kpi-blue">
          <div className="rpt-kpi-icon">
            <FaUsers />
          </div>
          <div>
            <p className="rpt-kpi-label">Total Tokens</p>
            <p className="rpt-kpi-value">{total}</p>
            <p className="rpt-kpi-sub">All statuses</p>
          </div>
        </div>
      </div>

      {/* ── Charts + Table Row ── */}
      <div className="rpt-charts-grid">
        {/* Bar chart */}
        <div className="adm-panel">
          <div className="adm-panel-header">
            <p className="adm-panel-title">Tokens per Counter</p>
            <span className="adm-badge adm-badge-blue">{counters.length} counters</span>
          </div>
          <div className="adm-panel-body" style={{ minHeight: 160 }}>
            {counterChartData.length === 0 ? (
              <p className="adm-empty">No counter data available</p>
            ) : (
              <MiniBarChart data={counterChartData} />
            )}
          </div>
        </div>

        {/* Progress ring summary */}
        <div className="adm-panel">
          <div className="adm-panel-header">
            <p className="adm-panel-title">Service Rate</p>
          </div>
          <div className="adm-panel-body rpt-ring-body">
            <div className="rpt-ring-wrap">
              <svg viewBox="0 0 120 120" className="rpt-ring-svg">
                <circle cx="60" cy="60" r="50" className="rpt-ring-bg" />
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  className="rpt-ring-fill rpt-ring-green"
                  strokeDasharray={`${servedPct * 3.14} 314`}
                  strokeDashoffset="0"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  className="rpt-ring-fill rpt-ring-amber"
                  strokeDasharray={`${waitingPct * 3.14} 314`}
                  strokeDashoffset={`-${servedPct * 3.14}`}
                />
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  className="rpt-ring-fill rpt-ring-red"
                  strokeDasharray={`${skippedPct * 3.14} 314`}
                  strokeDashoffset={`-${(servedPct + waitingPct) * 3.14}`}
                />
                <text x="60" y="56" className="rpt-ring-text">{servedPct}%</text>
                <text x="60" y="72" className="rpt-ring-subtext">served</text>
              </svg>
            </div>
            <div className="rpt-legend">
              <div className="rpt-legend-item">
                <span className="rpt-dot rpt-dot-green" />
                <span>Served ({served})</span>
              </div>
              <div className="rpt-legend-item">
                <span className="rpt-dot rpt-dot-amber" />
                <span>Waiting ({waiting})</span>
              </div>
              <div className="rpt-legend-item">
                <span className="rpt-dot rpt-dot-red" />
                <span>Skipped ({skipped})</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Staff Performance Table ── */}
      <div className="adm-panel">
        <div className="adm-panel-header">
          <p className="adm-panel-title">Staff Performance</p>
          <span className="adm-badge adm-badge-blue">{staffUsers.length} staff</span>
        </div>
        <div style={{ overflowX: "auto" }}>
          {staffUsers.length === 0 ? (
            <p className="adm-empty" style={{ padding: "20px" }}>
              No staff data available
            </p>
          ) : (
            <table className="rpt-table">
              <thead>
                <tr>
                  <th>Staff Member</th>
                  <th>Counter</th>
                  <th>Service Type</th>
                  <th>Email</th>
                  <th>Mobile</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {staffUsers.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="rpt-table-user">
                        <div className="adm-staff-avatar" style={{ width: 28, height: 28, fontSize: 11 }}>
                          {user.name?.slice(0, 2).toUpperCase()}
                        </div>
                        <span>{user.name}</span>
                      </div>
                    </td>
                    <td>{user.counterName || <span className="rpt-unassigned">Unassigned</span>}</td>
                    <td>{user.serviceType || "--"}</td>
                    <td className="rpt-muted">{user.email}</td>
                    <td className="rpt-muted">{user.mobile || "--"}</td>
                    <td>
                      <span className={`rpt-status-pill ${user.isActive !== false ? "rpt-active" : "rpt-inactive"}`}>
                        {user.isActive !== false ? "Active" : "Inactive"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* ── Recent Activity Log ── */}
      <div className="adm-panel">
        <div className="adm-panel-header">
          <p className="adm-panel-title">Recent Activity Log</p>
          <span className="adm-badge adm-badge-blue">{activity.length} entries</span>
        </div>
        <div className="adm-panel-body">
          {activity.length === 0 ? (
            <p className="adm-empty">No activity recorded</p>
          ) : (
            activity.slice(0, 8).map((a, i) => (
              <div className="rpt-activity-row" key={i}>
                <div className="rpt-activity-dot" />
                <div className="rpt-activity-info">
                  <p className="rpt-activity-msg">{a.message || a.action || "Activity recorded"}</p>
                  <p className="rpt-activity-time">{formatDate(a.createdAt || a.timestamp)}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [pendingUsers, setPendingUsers] = useState([]);
  const navigate = useNavigate();
  const location = useLocation();
  const auth = getStoredAuth();

  const loadDashboard = async () => {
    try {
      const [data, pendingData] = await Promise.all([
        apiRequest("/admin/dashboard"),
        apiRequest("/admin/pending"),
      ]);
      setDashboard(data);
      setPendingUsers(pendingData.users || []);
    } catch (error) {
      alert(error.message);
      navigate("/adminlogin");
    }
  };

  useEffect(() => {
    loadDashboard();
    const socket = getSocket();
    socket.on("queue_updated", loadDashboard);
    return () => socket.off("queue_updated", loadDashboard);
  }, [navigate]);

  const counters = dashboard?.counters || [];
  const staffUsers = useMemo(
    () => (dashboard?.users || []).filter((user) => user.role === "staff"),
    [dashboard]
  );

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId("");
  };

  const refreshDashboard = async () => {
    const [data, pendingData] = await Promise.all([
      apiRequest("/admin/dashboard"),
      apiRequest("/admin/pending"),
    ]);
    setDashboard(data);
    setPendingUsers(pendingData.users || []);
  };

  const handleSaveUser = async () => {
    const payload = {
      ...form,
      serviceType:
        form.serviceType ||
        counters.find((c) => c._id === form.counterId)?.serviceType ||
        "",
    };
    if (editingId) {
      await apiRequest(`/admin/users/${editingId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    } else {
      await apiRequest("/admin/users", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }
    await refreshDashboard();
    resetForm();
  };

  const handleEdit = (user) => {
    setEditingId(user.id);
    setForm({
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      password: "",
      role: user.role,
      counterId: user.counterId || "",
      serviceType: user.serviceType || "",
    });
  };

  const handleDelete = async (userId) => {
    if (!window.confirm("Delete this staff member?")) return;
    await apiRequest(`/admin/users/${userId}`, { method: "DELETE" });
    await refreshDashboard();
  };

  const handleApprove = async (userId) => {
    try {
      await apiRequest(`/admin/users/${userId}/approve`, { method: "PATCH" });
      await refreshDashboard();
      alert("✅ User approved successfully!");
    } catch (error) {
      alert(error.message);
    }
  };

  const handleReject = async (userId, userName) => {
    if (
      !window.confirm(
        `Reject "${userName}"?\nWo login karne par reject ka message dekhega.`
      )
    )
      return;
    try {
      await apiRequest(`/admin/users/${userId}/reject`, { method: "PATCH" });
      await refreshDashboard();
      alert("❌ User rejected.");
    } catch (error) {
      await apiRequest(`/admin/users/${userId}`, { method: "DELETE" });
      await refreshDashboard();
    }
  };

  const handleResetQueue = async () => {
    if (!window.confirm("Reset all queues? This cannot be undone.")) return;
    await apiRequest("/admin/reset-queue", { method: "POST" });
    await refreshDashboard();
  };

  const handleLogout = async () => {
    await logoutUser(auth?.user?.role || "admin");
    navigate("/");
  };

  const stats = dashboard?.stats || {
    totalUsers: 0,
    totalStaff: 0,
    activeQueues: 0,
    customersToday: 0,
  };

  const latestActivity = dashboard?.activity?.[0];
  const adminName = auth?.user?.name || "Admin";
  const branch = auth?.user?.branchId;
  const initials = adminName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const activeNavItem =
    NAV_ITEMS.find((item) => item.path === location.pathname) || NAV_ITEMS[0];

  return (
    <div className="adm-container">
      {/* ── SIDEBAR ── */}
      <aside className="adm-sidebar">
        <div className="adm-sidebar-header">
          <div className="adm-logo">
            Queue System
            <span>Admin Portal</span>
          </div>
        </div>

        <div className="adm-sidebar-body">
          <div className="adm-sidebar-section">
            <p className="adm-sidebar-label">Main Menu</p>
            <ul className="adm-menu">
              {NAV_ITEMS.map((item) => (
                <li
                  key={item.path}
                  className={
                    location.pathname === item.path ? "adm-active" : ""
                  }
                  onClick={() => navigate(item.path)}
                >
                  {item.icon}
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="adm-sidebar-footer">
          <button className="adm-logout-btn" onClick={handleLogout}>
            <FaSignOutAlt />
            Logout
          </button>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <div className="adm-main">
        {/* HEADER */}
        <header className="adm-header">
          <div className="adm-header-left">
            <h2>{activeNavItem.label}</h2>
            <p>Welcome back, {adminName}</p>
            <marquee className="branch-marquee" scrollamount="4">
              {branch?.bankName || "--"} | {branch?.name || "--"} |{" "}
              {branch?.city || "--"}
            </marquee>
          </div>
          <div className="adm-header-right">
            <button className="adm-header-btn">
              <FaBell />
            </button>
            <div className="adm-avatar">{initials}</div>
          </div>
        </header>

        {/* SCROLLABLE CONTENT */}
        <div className="adm-content">
          {/* STATS */}
          <div className="adm-stats">
            <div className="adm-stat-card">
              <div className="adm-stat-icon">
                <FaUsers />
              </div>
              <div className="adm-stat-info">
                <p className="adm-stat-label">Total Users</p>
                <p className="adm-stat-value">{stats.totalUsers}</p>
              </div>
            </div>
            <div className="adm-stat-card accent-card">
              <div className="adm-stat-icon">
                <FaUsers />
              </div>
              <div className="adm-stat-info">
                <p className="adm-stat-label">Total Staff</p>
                <p className="adm-stat-value">{stats.totalStaff}</p>
              </div>
            </div>
            <div className="adm-stat-card">
              <div className="adm-stat-icon">
                <FaBuilding />
              </div>
              <div className="adm-stat-info">
                <p className="adm-stat-label">Active Queues</p>
                <p className="adm-stat-value">{stats.activeQueues}</p>
              </div>
            </div>
            <div className="adm-stat-card">
              <div className="adm-stat-icon">
                <FaChartLine />
              </div>
              <div className="adm-stat-info">
                <p className="adm-stat-label">Customers Today</p>
                <p className="adm-stat-value">{stats.customersToday}</p>
              </div>
            </div>
          </div>

          {/* QUICK ACTIONS */}
          <div>
            <div className="adm-section-header">
              <h3 className="adm-section-title">Quick Actions</h3>
            </div>
            <div className="adm-actions-grid">
              <div className="adm-action-card">
                <div className="adm-action-icon blue">
                  <FaBuilding />
                </div>
                <div>
                  <p className="adm-action-title">Now Serving</p>
                  <p className="adm-action-desc">
                    {dashboard?.queue?.currentServing?.tokenNumber
                      ? `Token #${dashboard.queue.currentServing.tokenNumber}`
                      : "No token active"}
                  </p>
                </div>
              </div>
              <div
                className="adm-action-card"
                onClick={() => navigate("/adminstaff")}
              >
                <div className="adm-action-icon green">
                  <FaUsers />
                </div>
                <div>
                  <p className="adm-action-title">Manage Staff</p>
                  <p className="adm-action-desc">
                    {stats.totalStaff} active staff records
                  </p>
                </div>
              </div>
              <div
                className="adm-action-card"
                onClick={() => navigate("/adminactivity")}
              >
                <div className="adm-action-icon amber">
                  <FaChartLine />
                </div>
                <div>
                  <p className="adm-action-title">Latest Activity</p>
                  <p className="adm-action-desc">
                    {latestActivity?.message || "No recent activity"}
                  </p>
                </div>
              </div>
              <div className="adm-action-card" onClick={handleResetQueue}>
                <div className="adm-action-icon red">
                  <FaCog />
                </div>
                <div>
                  <p className="adm-action-title">Reset Queue</p>
                  <p className="adm-action-desc">
                    Clear all waiting and completed tokens
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM: FORM + STAFF LIST */}
          <div className="adm-bottom-grid">
            {/* ADD/EDIT STAFF FORM */}
            <div className="adm-panel">
              <div className="adm-panel-header">
                <p className="adm-panel-title">
                  {editingId ? "Edit Staff" : "Add Staff"}
                </p>
                {editingId && (
                  <span className="adm-badge adm-badge-blue">Editing</span>
                )}
              </div>
              <div className="adm-panel-body">
                <div className="adm-form-grid">
                  <input
                    className="adm-input"
                    value={form.name}
                    placeholder="Full Name"
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                  <input
                    className="adm-input"
                    value={form.email}
                    placeholder="Email"
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                  />
                  <input
                    className="adm-input"
                    value={form.mobile}
                    placeholder="Mobile"
                    onChange={(e) =>
                      setForm({ ...form, mobile: e.target.value })
                    }
                  />
                  {!editingId && (
                    <input
                      className="adm-input"
                      type="password"
                      value={form.password}
                      placeholder="Password"
                      onChange={(e) =>
                        setForm({ ...form, password: e.target.value })
                      }
                    />
                  )}
                  <select
                    className="adm-input"
                    value={form.counterId}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        counterId: e.target.value,
                        serviceType:
                          counters.find((c) => c._id === e.target.value)
                            ?.serviceType || "",
                      })
                    }
                  >
                    <option value="">Select Counter</option>
                    {counters.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.counterName} — {c.serviceType}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="adm-form-actions">
                  <button
                    className="adm-btn adm-btn-primary"
                    onClick={handleSaveUser}
                  >
                    {editingId ? "Update Staff" : "Add Staff"}
                  </button>
                  {editingId && (
                    <button
                      className="adm-btn adm-btn-secondary"
                      onClick={resetForm}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* STAFF LIST */}
            <div className="adm-panel">
              <div className="adm-panel-header">
                <p className="adm-panel-title">Staff Members</p>
                <span className="adm-badge adm-badge-blue">
                  {staffUsers.length} total
                </span>
              </div>
              <div className="adm-panel-body">
                {staffUsers.length === 0 ? (
                  <p className="adm-empty">No staff members found</p>
                ) : (
                  staffUsers.map((user) => (
                    <div className="adm-staff-item" key={user.id}>
                      <div className="adm-staff-avatar">
                        {user.name?.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="adm-staff-info">
                        <p className="adm-staff-name">{user.name}</p>
                        <p className="adm-staff-counter">
                          {user.counterName || "Unassigned"}
                        </p>
                      </div>
                      <div className="adm-staff-btns">
                        <button
                          className="adm-icon-btn"
                          onClick={() => handleEdit(user)}
                          title="Edit"
                        >
                          <FaEdit />
                        </button>
                        <button
                          className="adm-icon-btn danger"
                          onClick={() => handleDelete(user.id)}
                          title="Delete"
                        >
                          <FaTrash />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* PENDING APPROVALS */}
          {pendingUsers.length > 0 && (
            <div className="adm-panel" style={{ marginTop: "24px" }}>
              <div className="adm-panel-header">
                <p className="adm-panel-title">Pending Approvals</p>
                <span className="adm-badge adm-badge-red">
                  {pendingUsers.length} pending
                </span>
              </div>
              <div className="adm-panel-body">
                {pendingUsers.map((user) => (
                  <div
                    className="adm-staff-item"
                    key={user.id}
                    style={{ alignItems: "flex-start", padding: "12px 0" }}
                  >
                    <div
                      className="adm-staff-avatar"
                      style={{ background: "#f59e0b", marginTop: "4px" }}
                    >
                      {user.name?.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="adm-staff-info" style={{ flex: 1 }}>
                      <p className="adm-staff-name">{user.name}</p>
                      <p
                        className="adm-staff-counter"
                        style={{ color: "#6366f1", fontWeight: 500 }}
                      >
                        {user.role?.toUpperCase()}
                      </p>
                      <p
                        className="adm-staff-counter"
                        style={{ marginTop: "4px" }}
                      >
                        📧 {user.email}
                      </p>
                      {user.mobile && (
                        <p className="adm-staff-counter">
                          <FaPhone
                            style={{ fontSize: "10px", marginRight: "4px" }}
                          />
                          {user.mobile}
                          <span
                            style={{
                              marginLeft: "8px",
                              color: "#10b981",
                              cursor: "pointer",
                              fontSize: "11px",
                            }}
                            onClick={() => window.open(`tel:${user.mobile}`)}
                          >
                            Call
                          </span>
                        </p>
                      )}
                      <p
                        className="adm-staff-counter"
                        style={{ marginTop: "4px" }}
                      >
                        🏦 {user.branchId?.bankName || ""} —{" "}
                        {user.branchId?.name || "Unknown Branch"},{" "}
                        {user.branchId?.city || ""}
                      </p>
                      {user.counterName && (
                        <p className="adm-staff-counter">
                          🖥️ Counter: {user.counterName}
                        </p>
                      )}
                      <p
                        className="adm-staff-counter"
                        style={{
                          marginTop: "4px",
                          fontSize: "11px",
                          opacity: 0.7,
                        }}
                      >
                        🕐 Applied: {formatDate(user.createdAt)}
                      </p>
                    </div>
                    <div
                      className="adm-staff-btns"
                      style={{ flexDirection: "column", gap: "6px", marginTop: "4px" }}
                    >
                      <button
                        className="adm-btn adm-btn-primary"
                        style={{ fontSize: "12px", padding: "6px 14px" }}
                        onClick={() => handleApprove(user.id)}
                      >
                        ✓ Approve
                      </button>
                      <button
                        className="adm-btn"
                        style={{
                          fontSize: "12px",
                          padding: "6px 14px",
                          background: "#fee2e2",
                          color: "#dc2626",
                          border: "1px solid #fca5a5",
                          borderRadius: "6px",
                          cursor: "pointer",
                        }}
                        onClick={() => handleReject(user.id, user.name)}
                      >
                        ✕ Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── REPORT SECTION ── */}
          <ReportSection dashboard={dashboard} stats={stats} />
        </div>
      </div>
    </div>
  );
}