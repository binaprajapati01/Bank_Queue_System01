import "./Home.css";
import bg from "../assets/images/bg.png";
import { GiBank } from "react-icons/gi";
import {
  FaUniversity,
  FaMoneyBillWave,
  FaHandHoldingUsd,
  FaTicketAlt,
  FaClock,
  FaCheckCircle,
} from "react-icons/fa";
import { Link, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../lib/api";
import { buildQueueNotification, playVoiceAnnouncement } from "../lib/queueNotifications";
import { getSocket, SOCKET_EVENTS } from "../lib/socket";
import { getStoredTokenData, getStoredTokenNumber, setStoredToken } from "../lib/tokenStorage";
import AuthNavActions from "./AuthNavActions";

function normalizeQueueSnapshot(payload) {
  if (!payload) return null;
  return payload.queue || payload.snapshot || payload;
}

export default function Home() {
  const navigate = useNavigate();
  const [queueSnapshot, setQueueSnapshot] = useState(null);
  const [selectedService, setSelectedService] = useState(null); // ✅ sirf ek baar
  const [waitTimes, setWaitTimes] = useState({
    deposit: 8,
    account: 15,
    loan: 20,
    inquiry: 5,
  });
  const myTokenNumber = getStoredTokenNumber();
  const [showMore, setShowMore] = useState(false);

  // ✅ useEffect 1 — Queue snapshot + socket
  useEffect(() => {
    const loadQueue = async () => {
      try {
        const data = await apiRequest("/queue/status");
        setQueueSnapshot(data.queue);
      } catch {
        setQueueSnapshot(null);
      }
    };

    const applyQueueSnapshot = (payload) => {
      const snapshot = normalizeQueueSnapshot(payload);
      if (!snapshot?.counters) return false;

      setQueueSnapshot((current) => {
        const nextMessage = buildQueueNotification(current, snapshot, myTokenNumber);
        if (nextMessage) {
          alert(nextMessage);
          playVoiceAnnouncement(nextMessage);
        }
        const tokenData = getStoredTokenData();
        if (tokenData) {
          const updatedToken = [
            ...(snapshot.currentServing ? [snapshot.currentServing] : []),
            ...(snapshot.currentServingList || []),
            ...(snapshot.priorityQueue || []),
            ...(snapshot.normalQueue || []),
            ...(snapshot.servedHistory || []),
          ].find((item) => item.tokenNumber === tokenData.tokenNumber);
          if (updatedToken) setStoredToken(updatedToken);
        }
        return snapshot;
      });
      return true;
    };

    loadQueue();

    const socket = getSocket();
    const handleConnect = () => { void loadQueue(); };
    const handleDirectTokenEvent = (payload) => {
      applyQueueSnapshot(payload?.snapshot);
      if (payload?.token?.tokenNumber === myTokenNumber && payload?.message) {
        alert(payload.message);
        playVoiceAnnouncement(payload.message);
      }
    };
    const handleQueueUpdated = (snapshot) => { applyQueueSnapshot(snapshot); };

    socket.on("connect", handleConnect);
    socket.on(SOCKET_EVENTS.TOKEN_CALLED, handleDirectTokenEvent);
    socket.on(SOCKET_EVENTS.TOKEN_UPDATED, handleDirectTokenEvent);
    socket.on(SOCKET_EVENTS.QUEUE_UPDATED, handleQueueUpdated);

    return () => {
      socket.off("connect", handleConnect);
      socket.off(SOCKET_EVENTS.TOKEN_CALLED, handleDirectTokenEvent);
      socket.off(SOCKET_EVENTS.TOKEN_UPDATED, handleDirectTokenEvent);
      socket.off(SOCKET_EVENTS.QUEUE_UPDATED, handleQueueUpdated);
    };
  }, [myTokenNumber]);

  // ✅ useEffect 2 — Wait times fetch + socket
  useEffect(() => {
    const AVG_PER_TOKEN = 3;

    const calcWaitTimes = (queue) => {
  if (!queue) return;
  const allTokens = [
    ...(queue.priorityQueue || []),
    ...(queue.normalQueue || []),
  ];
  const count = (service) =>
    allTokens.filter((t) => t.serviceType?.toLowerCase() === service).length;

  const AVG_PER_TOKEN = 3;

  // ✅ 0 tokens = 0 min (No Queue)
  setWaitTimes({
    deposit: count("deposit") === 0 ? 0 : count("deposit") * AVG_PER_TOKEN,
    account: count("account") === 0 ? 0 : count("account") * AVG_PER_TOKEN,
    loan:    count("loan")    === 0 ? 0 : count("loan")    * AVG_PER_TOKEN,
    inquiry: count("inquiry") === 0 ? 0 : count("inquiry") * AVG_PER_TOKEN,
  });
};
    const fetchWaitTimes = async () => {
      try {
        const data = await apiRequest("/queue/status");
        calcWaitTimes(data.queue);
      } catch {
        // fallback dummy data rehti hai
      }
    };

    fetchWaitTimes();

    const socket = getSocket();
    const handleQueueUpdated = (snapshot) => {
      calcWaitTimes(normalizeQueueSnapshot(snapshot));
    };

    socket.on(SOCKET_EVENTS.QUEUE_UPDATED, handleQueueUpdated);
    return () => socket.off(SOCKET_EVENTS.QUEUE_UPDATED, handleQueueUpdated);
  }, []);

  const currentCard = useMemo(() => queueSnapshot?.currentServing || null, [queueSnapshot]);

  return (
    <div className="home-page">
      <header className="home-header">
        <div className="home-logo">
          <GiBank className="home-logoicon" />
          <span>Queue Management System</span>
        </div>
        <nav>
          <Link to="/">Home</Link>
          <Link to="/Services">Services</Link>
          <Link to="/About">About</Link>
          <Link to="/Contact">Contact</Link>
        </nav>
        <AuthNavActions
          navigate={navigate}
          containerClassName="home-nav-buttons"
          primaryButtonClassName="home-btn primary"
          dropdownClassName="home-dropdown"
          outlineButtonClassName="home-btn outline"
          dropdownMenuClassName="home-dropdown-menu"
          logoutRedirectMap={{ customer: "/", staff: "/", admin: "/" }}
        />
      </header>

      <section id="home" className="home-hero" style={{ backgroundImage: `url(${bg})` }}>
        <div className="home-overlay"></div>
        <div className="home-hero-content">
          <div className="home-hero-left">
            <h1>Bank Queue Management System</h1>
            <p>
              Long queues affecting your bank&apos;s customer satisfaction? Manage
              crowds, reduce wait times, and deliver a seamless branch experience.
            </p>
            <div className="home-hero-buttons">
              <button className="home-btn primary" onClick={() => navigate("/token")}>Get Token</button>
              <button className="home-btn outline" onClick={() => navigate("/QueueStatus")}>Queue Status</button>
            </div>
          </div>
          <div className="home-glass">
            <h3>Now Serving</h3>
            <h1>{currentCard?.tokenNumber || "--"}</h1>
            <p>{currentCard?.counterName || "--"}</p>
          </div>
        </div>
      </section>

      <section id="services" className="home-section">
        <h2>Services</h2>
        <div className="home-grid">
          <div className="home-card"><FaUniversity className="home-icon" /><h3>Deposit</h3><p>Fast and secure deposits at your branch.</p></div>
          <div className="home-card"><FaMoneyBillWave className="home-icon" /><h3>Account</h3><p>Quick account help without long waits.</p></div>
          <div className="home-card"><FaHandHoldingUsd className="home-icon" /><h3>Loan</h3><p>Easy loan processing for your needs.</p></div>
        </div>
      </section>

      <section id="about" className="home-section">
        <h2>How It Works</h2>
        <div className="home-grid">
          <div className="home-card light"><FaTicketAlt className="home-icon" /><p>Take Token</p></div>
          <div className="home-card light"><FaClock className="home-icon" /><p>Wait for Turn</p></div>
          <div className="home-card light"><FaCheckCircle className="home-icon" /><p>Get Service</p></div>
        </div>
      </section>

      <section id="features" className="home-section home-features">
        <h2>Features</h2>
        <div className="home-features-grid">
          <div className="home-feature-card"><FaTicketAlt className="home-feature-icon" /><h3>Instant Token</h3><p>Generate queue tokens instantly without waiting.</p></div>
          <div className="home-feature-card"><FaClock className="home-feature-icon" /><h3>Real-Time Tracking</h3><p>Track your queue status live from anywhere.</p></div>
          <div className="home-feature-card"><FaCheckCircle className="home-feature-icon" /><h3>Quick Service</h3><p>Get faster service with optimized queue flow.</p></div>
          <div className="home-feature-card"><FaUniversity className="home-feature-icon" /><h3>Multi-Branch Support</h3><p>Manage queues across multiple bank branches.</p></div>
          <div className="home-feature-card"><FaMoneyBillWave className="home-feature-icon" /><h3>Secure Transactions</h3><p>Safe and reliable banking operations.</p></div>
          <div className="home-feature-card"><FaHandHoldingUsd className="home-feature-icon" /><h3>Loan Assistance</h3><p>Easy handling of loan-related queries.</p></div>
        </div>
      </section>

      {/* ===== QUEUE TIME ESTIMATOR ===== */}
<section className="home-estimator">
  <div className="home-estimator-left">
    <h2>Queue Time Estimator</h2>
    <p>Select your service to get an estimated wait time before you arrive.</p>
    <div className="estimator-options">
      {[
        { label: "Deposit",  icon: <FaMoneyBillWave />, avg: waitTimes.deposit },
        { label: "Account",  icon: <FaUniversity />,    avg: waitTimes.account },
        { label: "Loan",     icon: <FaHandHoldingUsd />, avg: waitTimes.loan   },
        { label: "Inquiry",  icon: <FaCheckCircle />,   avg: waitTimes.inquiry },
      ].map((service) => (
        <button
          key={service.label}
          className={`estimator-btn ${selectedService?.label === service.label ? "active" : ""}`}
          onClick={() => setSelectedService(service)}
        >
          {service.icon} {service.label}
        </button>
      ))}

      {/* More button */}
      <button
        className={`estimator-btn more-toggle-btn`}
        onClick={() => setShowMore(!showMore)}
      >
        {showMore ? "▲ Less" : "▼ More"}
      </button>
    </div>

    {/* Extra services */}
    {showMore && (
      <div className="estimator-more-options">
        {[
          { label: "Withdrawal",        icon: <FaMoneyBillWave />, avg: waitTimes.inquiry },
          { label: "Fixed Deposit (FD)", icon: <FaUniversity />,   avg: waitTimes.deposit },
          { label: "Cheque",            icon: <FaTicketAlt />,     avg: waitTimes.account },
          { label: "Demand Draft (DD)", icon: <FaHandHoldingUsd />, avg: waitTimes.loan   },
          { label: "KYC Update",        icon: <FaCheckCircle />,   avg: waitTimes.inquiry },
          { label: "Net Banking",       icon: <FaUniversity />,    avg: waitTimes.account },
        ].map((service) => (
          <button
            key={service.label}
            className={`estimator-btn ${selectedService?.label === service.label ? "active" : ""}`}
            onClick={() => setSelectedService(service)}
          >
            {service.icon} {service.label}
          </button>
        ))}
      </div>
    )}
  </div>

  <div className="home-estimator-right">
    {!selectedService ? (
      <div className="estimator-placeholder">
        <FaClock className="placeholder-icon" />
        <p>Select a service to see estimated wait time</p>
      </div>
    ) : (
      <div className="estimator-result">
        <div className="estimator-service-name">
          {selectedService.icon} {selectedService.label}
        </div>
        <div className="estimator-time">
          {selectedService.avg === 0 ? "No Queue!" : `~${selectedService.avg} min`}
        </div>
        <div className="estimator-label">
          {selectedService.avg === 0 ? "Walk in Directly" : "Estimated Wait Time"}
        </div>
        <div className="estimator-note">
          ⚡ Based on current queue load. Actual time may vary.
        </div>
        <button className="home-btn primary estimator-cta" onClick={() => navigate("/token")}>
          Get Token Now
        </button>
      </div>
    )}
  </div>
</section>
      
      <footer className="home-footer">
        <div className="home-footer-grid">
          <div>
            <h3>Queue System</h3>
            <p className="home-gradient-text">Tired of Long Queues? Let&apos;s Go Digital.</p>
          </div>
          <div>
            <p>Home</p>
            <p>Services</p>
            <p>Contact</p>
          </div>
          <div>
            <p>Email: support@gmail.com</p>
            <p>Phone: +91 99999 99999</p>
          </div>
        </div>
        <p className="home-copy">Copyright 2025 All Rights Reserved</p>
      </footer>
    </div>
  );
}