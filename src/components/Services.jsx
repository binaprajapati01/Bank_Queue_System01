import React from "react";
import { GiBank } from "react-icons/gi";
import {
  FaUniversity,
  FaMoneyBillWave,
  FaHandHoldingUsd,
  FaUserPlus,
  FaTimesCircle,
  FaExchangeAlt,
  FaCreditCard,
  FaHeadset,
} from "react-icons/fa";
import { useNavigate, Link } from "react-router-dom";
import "./Services.css";
import AuthNavActions from "./AuthNavActions";

const services = [
  { icon: <FaUniversity />, title: "Deposit Services", desc: "Securely deposit cash or checks into your account. Enjoy instant credit and online tracking." },
  { icon: <FaMoneyBillWave />, title: "Cash Withdrawal", desc: "Withdraw cash anytime from branch counters, ATMs, or cardless withdrawals via mobile banking." },
  { icon: <FaHandHoldingUsd />, title: "Loan Services", desc: "Apply for personal, home, education, or business loans with flexible repayment options." },
  { icon: <FaUserPlus />, title: "Account Opening", desc: "Open savings, current, or fixed deposit accounts with minimal documentation and instant online verification." },
  { icon: <FaTimesCircle />, title: "Account Closure", desc: "Close your account safely with proper authorization and clearance of pending transactions." },
  { icon: <FaExchangeAlt />, title: "Fund Transfer", desc: "Transfer money instantly within your bank or to other banks using NEFT, RTGS, or IMPS securely." },
  { icon: <FaCreditCard />, title: "Card Services", desc: "Manage debit/credit cards, report lost cards, request replacements, and access exclusive benefits." },
  { icon: <FaHeadset />, title: "Customer Support", desc: "24/7 assistance for all account-related queries, technical support, and guidance on banking products." },
];

export default function Services() {
  const navigate = useNavigate();

  return (
    <div>
      <header className="services-header">
        <div className="services-logo">
          <GiBank className="services-logoicon" />
          <span>Queue Management System</span>
        </div>

        <nav>
          <Link to="/">Home</Link>
          <Link to="/Services">Services</Link>
          <Link to="/About">About</Link>
          <Link to="/contact">Contact</Link>
        </nav>

        <AuthNavActions
          navigate={navigate}
          containerClassName="services-nav-buttons"
          primaryButtonClassName="services-btn primary"
          dropdownClassName="services-dropdown"
          outlineButtonClassName="services-btn outline"
          dropdownMenuClassName="services-dropdown-menu"
          logoutRedirectMap={{ USER: "/", STAFF: "/", ADMIN: "/" }}
        />
      </header>

      <section id="services" className="services-section">
        <h2>Our Services</h2>
        <p className="services-subtitle">
          Complete banking solutions designed to enhance customer satisfaction.
        </p>

        <div className="services-grid">
          {services.map((service, idx) => (
            <div key={idx} className="service-card">
              <div className="service-icon">{service.icon}</div>
              <h3>{service.title}</h3>
              <p>{service.desc}</p>
              <button className="btn-learn">Learn More</button>
            </div>
          ))}
        </div>
      </section>

      <footer className="footer">
        <div className="footer-grid">
          <div>
            <h3>Queue System</h3>
            <p>Tired of Long Queues? Let’s Go Digital.</p>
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
        <p className="copy">© 2025 All Rights Reserved</p>
      </footer>
    </div>
  );
}
