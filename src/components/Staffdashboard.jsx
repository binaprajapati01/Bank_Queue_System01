import "./Staffdashboard.css";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaArrowRight,
  FaBars,
  FaBell,
  FaCheckCircle,
  FaListAlt,
  FaPlus,
  FaRedo,
  FaSignOutAlt,
  FaStar,
  FaTachometerAlt,
} from "react-icons/fa";
import { apiRequest, getStoredAuth, logoutUser, setStoredAuth } from "../lib/api";
import { playVoiceAnnouncement } from "../lib/queueNotifications";
import { getSocket, SOCKET_EVENTS } from "../lib/socket";

const STAFF_NAV_ITEMS = [
  { label: "Dashboard", icon: <FaTachometerAlt />, sectionId: "staff-overview" },
  { label: "Queue", icon: <FaListAlt />, sectionId: "staff-queue" },
  { label: "Served", icon: <FaCheckCircle />, sectionId: "staff-served" },
];

function scrollToSection(sectionId) {
  document.getElementById(sectionId)?.scrollIntoView({
    behavior: "smooth",
    block: "start",
    
  });
}

export default function StaffDashboard() {
  const [queue, setQueue] = useState(null);
  const [customerName, setCustomerName] = useState("");
  const [customerMobile, setCustomerMobile] = useState("");
  const [staffUser, setStaffUser] = useState(getStoredAuth()?.user || null);
  const [activeSection, setActiveSection] = useState("staff-overview");
  const auth = getStoredAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const loadStaffContext = async () => {
      const profile = await apiRequest("/auth/me");
      setStaffUser(profile.user);
      setStoredAuth({
        ...(getStoredAuth() || {}),
        user: profile.user,
        branch: profile.branch,
      });
      return profile.user;
    };

    const loadScopedQueue = async (shouldRedirect = false) => {
      try {
        const data = await apiRequest("/queue/staff");
        setQueue(data.queue);
        return data.queue;
      } catch (error) {
        if (shouldRedirect || !getStoredAuth()) {
          alert(error.message);
          navigate("/stafflogin");
        }

        throw error;
      }
    };

    const initialize = async () => {
      try {
        await loadStaffContext();
        await loadScopedQueue(true);
      } catch {
        // Redirect handled above when required.
      }
    };

    initialize();

    const socket = getSocket();
    const refreshQueueSilently = () => {
      void loadScopedQueue().catch(() => {});
    };
    const isRelevantTokenEvent = (payload) => {
  const payloadCounterId = payload?.token?.counterId?._id || payload?.token?.counterId;
  const activeCounterId = staffUser?.counterId || getStoredAuth()?.user?.counterId;

  if (!payloadCounterId || !activeCounterId) {
    return true;
  }

  return String(payloadCounterId) === String(activeCounterId);
};

    const handleConnect = () => {
      refreshQueueSilently();
    };

    const handleTokenCreated = (payload) => {
      if (!isRelevantTokenEvent(payload)) {
        return;
      }

      refreshQueueSilently();
    };

    const handleTokenCalled = (payload) => {
      if (!isRelevantTokenEvent(payload)) {
        return;
      }

      if (payload?.message) {
        playVoiceAnnouncement(payload.message);
      }

      refreshQueueSilently();
    };

    const handleTokenUpdated = (payload) => {
      if (!isRelevantTokenEvent(payload)) {
        return;
      }

      if (payload?.message) {
        playVoiceAnnouncement(payload.message);
      }

      refreshQueueSilently();
    };

    socket.on("connect", handleConnect);
    socket.on(SOCKET_EVENTS.QUEUE_UPDATED, refreshQueueSilently);
    socket.on(SOCKET_EVENTS.TOKEN_CREATED, handleTokenCreated);
    socket.on(SOCKET_EVENTS.TOKEN_CALLED, handleTokenCalled);
    socket.on(SOCKET_EVENTS.TOKEN_UPDATED, handleTokenUpdated);

    return () => {
      socket.off("connect", handleConnect);
      socket.off(SOCKET_EVENTS.QUEUE_UPDATED, refreshQueueSilently);
      socket.off(SOCKET_EVENTS.TOKEN_CREATED, handleTokenCreated);
      socket.off(SOCKET_EVENTS.TOKEN_CALLED, handleTokenCalled);
      socket.off(SOCKET_EVENTS.TOKEN_UPDATED, handleTokenUpdated);
    };
  }, [navigate, staffUser?.counterId]);

  const assignedCounterId = staffUser?.counterId || auth?.user?.counterId || "";
  const currentCounter = queue?.counters?.find((counter) => String(counter.counterId) === String(assignedCounterId))
    || queue?.counters?.[0]
    || null;
  const currentToken = currentCounter?.currentServing?.tokenNumber || queue?.currentServing?.tokenNumber || "--";
  const normalQueue = queue?.normalQueue || [];
  const priorityQueue = queue?.priorityQueue || [];
  const served = queue?.servedHistory || [];
  const counterLabel = staffUser?.counterName || auth?.user?.counterName || currentCounter?.counterName || "--";
  const branch = auth?.user?.branchId || staffUser?.branchId;

  const runAction = async (path, body) => {
    const data = await apiRequest(path, {
      method: "POST",
      body: JSON.stringify(body || {}),
    });

    if (data.queue) {
      setQueue(data.queue);
    }

    return data;
  };

  const addToken = async (priority = "normal") => {
    if (!customerName.trim() || !customerMobile.trim()) {
      alert("Enter customer name and mobile");
      return;
    }

    try {
      await runAction(priority === "high" ? "/queue/priority" : "/queue/add", {
        customerName: customerName.trim(),
        mobile: customerMobile.trim(),
        serviceType: staffUser?.serviceType,
        counterId: staffUser?.counterId,
        priority,
      });

      setCustomerName("");
      setCustomerMobile("");
    } catch (error) {
      alert(error.message);
    }
  };

  const nextToken = async () => {
    try {
      const response = await runAction("/queue/next");
      if (response?.token) {
        playVoiceAnnouncement(`Token ${response.token.tokenNumber} please go to ${response.token.counterName}`);
      }
    } catch (error) {
      alert(error.message);
    }
  };

  const recallToken = async () => {
    try {
      const response = await runAction("/queue/recall");
      if (response?.token) {
        playVoiceAnnouncement(`Token ${response.token.tokenNumber} please go to ${response.token.counterName}`);
      }
    } catch (error) {
      alert(error.message);
    }
  };

  const completeToken = async () => {
    try {
      await runAction("/queue/complete");
    } catch (error) {
      alert(error.message);
    }
  };

  const handleSidebarNavigate = (sectionId) => {
    setActiveSection(sectionId);
    scrollToSection(sectionId);
  };

  const handleLogout = async () => {
    try {
      await logoutUser(staffUser?.role || auth?.user?.role || "staff");
    } finally {
      navigate("/stafflogin");
    }
  };

  return (
    <div className="adm-container">
      <aside className="adm-sidebar">
        <div className="adm-sidebar-header">
          <div className="adm-logo">
            Queue System
            <span>Staff Portal</span>
          </div>
        </div>

        <div className="adm-sidebar-body">
          <div className="adm-sidebar-section">
            <p className="adm-sidebar-label">Navigation</p>
            <ul className="adm-menu">
              {STAFF_NAV_ITEMS.map((item) => (
                <li
                  key={item.sectionId}
                  className={activeSection === item.sectionId ? "adm-active" : ""}
                  onClick={() => handleSidebarNavigate(item.sectionId)}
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

      <div className="adm-main">
        <div className="stf-container">
          <header className="stf-header">
            <div className="stf-left">
              <div>
                <FaBars />
              </div>
              <div>
                <h2>Counter Panel</h2>
                <marquee className="branch-marquee" scrollamount="4">
  {branch?.bankName || "--"} | {branch?.name || "--"} | {branch?.city || "--"}
</marquee>
              </div>
            </div>

            <div className="stf-right">
              <FaBell />
            </div>
          </header>

          <div className="stf-stats" id="staff-overview">
            <div className="stf-card highlight">
              <h3>Now Serving</h3>
              <p>{currentToken}</p>
            </div>

            <div className="stf-card">
              <h3>Waiting</h3>
              <p>{normalQueue.length}</p>
            </div>

            <div className="stf-card">
              <h3>Priority</h3>
              <p>{priorityQueue.length}</p>
            </div>

            <div className="stf-card">
              <h3>Counter</h3>
              <p>{counterLabel}</p>
            </div>
          </div>

          <div className="stf-controls">
            <input
              type="text"
              placeholder="Customer Name"
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
            />

            <input
              type="text"
              placeholder="Customer Mobile"
              value={customerMobile}
              onChange={(event) => setCustomerMobile(event.target.value)}
            />

            <button onClick={() => addToken("normal")}><FaPlus /> Add</button>
            <button onClick={() => addToken("high")}><FaStar /> Priority</button>
            <button onClick={nextToken}><FaArrowRight /> Next</button>
            <button onClick={recallToken}><FaRedo /> Recall</button>
            <button onClick={completeToken}><FaCheckCircle /> Complete</button>
          </div>

          <div className="stf-queues" id="staff-queue">
            <div className="stf-queue-box">
              <h3>Waiting Queue</h3>
              {normalQueue.map((token) => (
                <div key={token.tokenNumber} className="stf-item">
                  {token.tokenNumber} <span>{token.customerName}</span>
                </div>
              ))}
            </div>

            <div className="stf-queue-box">
              <h3>Priority Queue</h3>
              {priorityQueue.map((token) => (
                <div key={token.tokenNumber} className="stf-item priority">
                  {token.tokenNumber} <span>{token.customerName}</span>
                </div>
              ))}
            </div>

            <div className="stf-queue-box" id="staff-served">
              <h3>Served</h3>
              {served.slice(0, 5).map((token) => (
                <div key={token.tokenNumber} className="stf-item served">
                  {token.tokenNumber} <span>Done</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
