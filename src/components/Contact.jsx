import React, { useEffect, useState } from "react";
import { GiBank } from "react-icons/gi";
import { FaMapMarkerAlt, FaPhoneAlt, FaEnvelope } from "react-icons/fa";
import { Link, useNavigate } from "react-router-dom";
import "./Contact.css";
import { getStoredAuth, logoutUser, subscribeToAuthChanges } from "../lib/api";

export default function Contact() {
  const navigate = useNavigate();
  const [result, setResult] = useState("");
  const [auth, setAuth] = useState(getStoredAuth());

  useEffect(() => {
    return subscribeToAuthChanges(() => {
      setAuth(getStoredAuth());
    });
  }, []);

  const onSubmit = async (event) => {
    event.preventDefault();
    setResult("Sending...");

    const formData = new FormData(event.target);
    formData.append("access_key", "854aa69f-5c70-4e1a-a706-9dd7ed97a47f");

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (data.success) {
        setResult("Message Sent Successfully");
        event.target.reset();
        return;
      }

      setResult("Error sending message");
    } catch {
      setResult("Error sending message");
    }
  };

  const handleLogout = async () => {
    const role = auth?.user?.role || "USER";
    await logoutUser(role);
    navigate(role === "STAFF" ? "/stafflogin" : role === "ADMIN" ? "/adminlogin" : "/");
  };

  return (
    <div className="contact-page">
      <header className="contact-header">
        <div className="contact-logo">
          <GiBank className="contact-logoicon" />
          <span>Queue Management System</span>
        </div>

        <nav>
          <Link to="/">Home</Link>
          <Link to="/Services">Services</Link>
          <Link to="/About">About</Link>
          <Link to="/contact">Contact</Link>
        </nav>

        <div className="contact-nav-buttons">
          {auth?.token ? (
            <button className="contact-btn primary" onClick={handleLogout}>
              Logout
            </button>
          ) : (
            <>
              <button className="contact-btn primary" onClick={() => navigate("/Register")}>
                Register
              </button>

              <div className="contact-dropdown">
                <button
                  className="contact-btn outline"
                  onClick={() => navigate("/login")}
                >
                  Login
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      <section className="contact-hero">
        <h1>Contact Us</h1>
        <p>We're here to help. Reach out to us anytime.</p>
      </section>

      <section className="contact-container">
        <div className="contact-info">
          <h2>Get in Touch</h2>

          <div className="info-box">
            <FaMapMarkerAlt className="info-icon" />
            <p>Surat, Gujarat, India</p>
          </div>

          <div className="info-box">
            <FaPhoneAlt className="info-icon" />
            <p>+91 99999 99999</p>
          </div>

          <div className="info-box">
            <FaEnvelope className="info-icon" />
            <p>support@gmail.com</p>
          </div>
        </div>

        <div className="contact-form">
          <h2>Send Message</h2>

          <form onSubmit={onSubmit}>
            <input type="text" name="name" placeholder="Your Name" required />
            <input type="email" name="email" placeholder="Your Email" required />
            <input type="text" name="subject" placeholder="Subject" />
            <textarea name="message" placeholder="Your Message" rows="5" required></textarea>

            <button type="submit" className="btn-send">
              Send Message
            </button>

            <p>{result}</p>
          </form>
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

        <p className="copy">Copyright 2025 All Rights Reserved</p>
      </footer>
    </div>
  );
}
