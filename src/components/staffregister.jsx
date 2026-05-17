import "./StaffRegister.css";
import bg from "../assets/images/admiin-bg.png";
import { FaUserTie } from "react-icons/fa";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../lib/api";

export default function StaffRegister() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    password: "",
    confirmPassword: "",
    ifsc: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.name || !form.email || !form.mobile || !form.password || !form.ifsc) {
      setError("All fields are required");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      await apiRequest("/auth/staff/register", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          mobile: form.mobile,
          password: form.password,
          ifsc: form.ifsc,
        }),
      });
      alert("Registration successful! Please wait for admin approval.");
      navigate("/stafflogin");
    } catch (requestError) {
      setError(requestError.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="staffRegPage" style={{ backgroundImage: `url(${bg})` }}>
      <div className="staffRegOverlay"></div>
      <div className="staffRegContainer">
        <div className="staffRegBox">
          <div className="staffRegHeader">
            <FaUserTie className="staffRegIcon" />
            <h2>Staff Registration</h2>
            <p>Register to access your counter</p>
          </div>
          <form className="staffRegForm" onSubmit={handleRegister}>
            <input
              type="text"
              name="name"
              placeholder="Full Name"
              value={form.name}
              onChange={handleChange}
              required
            />
            <input
              type="email"
              name="email"
              placeholder="Email Address"
              value={form.email}
              onChange={handleChange}
              required
            />
            <input
              type="tel"
              name="mobile"
              placeholder="Mobile Number"
              value={form.mobile}
              onChange={handleChange}
              required
            />
            <input
              type="text"
              name="ifsc"
              placeholder="Branch IFSC Code"
              value={form.ifsc}
              onChange={handleChange}
              required
            />
            <input
              type="password"
              name="password"
              placeholder="Password"
              value={form.password}
              onChange={handleChange}
              required
            />
            <input
              type="password"
              name="confirmPassword"
              placeholder="Confirm Password"
              value={form.confirmPassword}
              onChange={handleChange}
              required
            />
            {error && <p className="staffRegError">{error}</p>}
            <button type="submit" className="staffRegBtn" disabled={loading}>
              {loading ? "Registering..." : "Register"}
            </button>
          </form>
          <p className="staffRegLink">
            Already have an account?{" "}
            <span onClick={() => navigate("/stafflogin")}>Login</span>
          </p>
        </div>
      </div>
    </div>
  );
}