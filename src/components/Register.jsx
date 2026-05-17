import "./Register.css";
import bg from "../assets/images/register-bg.png";
import { GiBank } from "react-icons/gi";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { apiRequest, setStoredAuth } from "../lib/api";
import { clearStoredToken } from "../lib/tokenStorage";

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    password: "",
    confirmPassword: "",
    ifsc:"",
  });
  const [error, setError] = useState("");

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

    try {
      const data = await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          mobile: form.mobile,
          password: form.password,
          ifsc:form.ifsc,
        }),
      });

      clearStoredToken();
      setStoredAuth({ user: data.user, branch: data.branch });
      console.log("Branch:", data.branch);
      alert(data.message || "Registered successfully");
      navigate("/");
    } catch (requestError) {
      setError(requestError.message || "Something went wrong");
    }
  };

  return (
    <div className="register-page" style={{ backgroundImage: `url(${bg})` }}>
      <div className="register-overlay"></div>

      <div className="register-container">
        <div className="register-box">
          <div className="register-header">
            <GiBank className="register-icon" />
            <h2>Create Account</h2>
            <p>Register to access queue services</p>
          </div>

          <form className="register-form" onSubmit={handleRegister}>
            <input type="text" name="name" placeholder="Full Name" onChange={handleChange} />
            <input type="email" name="email" placeholder="Email Address" onChange={handleChange} />
            <input type="tel" name="mobile" placeholder="Mobile Number" onChange={handleChange} />
            <input type="password" name="password" placeholder="Password" onChange={handleChange} />
            <input type="password" name="confirmPassword" placeholder="Confirm Password" onChange={handleChange} />
             <input
            type="text"
              name="ifsc"
              placeholder="IFSC Code"
            value={form.ifsc || ""}
            onChange={handleChange}
            />


            {error && <p className="error">{error}</p>}

            <button className="btn register-btn">Register</button>
          </form>

          <p className="login-link">
            Already have an account?{" "}
            <span onClick={() => navigate("/login")}>Login</span>
          </p>
        </div>
      </div>
    </div>
  );
}
