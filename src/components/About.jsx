import React from "react";
import { GiBank } from "react-icons/gi";
import { FaUsers, FaBullseye, FaLightbulb } from "react-icons/fa";
import { Link, useNavigate } from "react-router-dom";
import "./About.css";
import AuthNavActions from "./AuthNavActions";

export default function About() {
  const navigate = useNavigate();

  return (
    <div className="about-page">
      <header className="about-header">
        <div className="about-logo">
          <GiBank className="about-logoicon" />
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
          containerClassName="about-nav-buttons"
          primaryButtonClassName="about-btn primary"
          dropdownClassName="about-dropdown"
          outlineButtonClassName="about-btn outline"
          dropdownMenuClassName="about-dropdown-menu"
          logoutRedirectMap={{ USER: "/Home", STAFF: "/Home", ADMIN: "/Home" }}
        />
      </header>

      <section className="about-hero">
        <h1>About Our System</h1>
        <p>
          We simplify banking queues with smart digital solutions that save time,
          reduce crowding, and improve customer satisfaction.
        </p>
      </section>

      <section className="about-content">
        <div className="about-text">
          <h2 className="center-heading">Who We Are</h2>
          <p>
            Our Queue Management System is designed to transform traditional banking
            operations into a modern, efficient, and customer-friendly experience.
            We focus on eliminating long waiting lines by introducing a smart token
            system that organizes customer flow and reduces crowding inside bank branches.
          </p>

          <p>
            By leveraging digital technology, our system allows customers to book tokens,
            track their queue status in real-time, and receive timely updates. This not
            only improves customer satisfaction but also helps bank staff manage operations
            more effectively and reduce manual workload.
          </p>

          <p>
            Our goal is to create a seamless and stress-free banking environment where
            both customers and employees benefit from improved efficiency, better time
            management, and enhanced service quality. We aim to bring innovation,
            reliability, and convenience to everyday banking processes.
          </p>
        </div>
      </section>

      <section className="about-features">
        <div className="feature-card">
          <FaUsers className="feature-icon" />
          <h3>User Friendly</h3>
          <p>Simple and intuitive interface for customers and admins.</p>
        </div>

        <div className="feature-card">
          <FaBullseye className="feature-icon" />
          <h3>Our Mission</h3>
          <p>To eliminate long queues and enhance service efficiency.</p>
        </div>

        <div className="feature-card">
          <FaLightbulb className="feature-icon" />
          <h3>Innovation</h3>
          <p>Smart token system with real-time queue tracking.</p>
        </div>
      </section>

      <footer className="footer">
        <div className="footer-grid">
          <div>
            <h3>Queue System</h3>
            <p>Smart Banking Starts Here.</p>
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
