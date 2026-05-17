import "./Login.css";
import bg from "../assets/images/bg2.png";
import { GiBank } from "react-icons/gi";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest, setStoredAuth } from "../lib/api";
import { clearStoredToken } from "../lib/tokenStorage";

export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const handleLogin = async (event) => {
    event.preventDefault();

    try {
      const response = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier,
          password,
          role: "customer",
        }),
      });

      clearStoredToken();
      setStoredAuth({ user: response.user, branch: response.branch });
      alert("Login Successful");
      navigate("/");
    } catch (error) {
      alert(error.message || "Login failed");
    }
  };

  return (
    <div
      className="login-page"
      style={{ backgroundImage: `url(${bg})` }}
    >
      <div className="login-overlay"></div>

      <div className="login-container">
        <div className="login-box">
          <div className="login-header">
            <GiBank className="login-icon" />
            <h2>User Login</h2>
          </div>

          <form className="login-form" onSubmit={handleLogin}>
            <input
              type="text"
              placeholder="Email / Mobile"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
            />

            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />

            <button type="submit" className="btn primary">
              Login
            </button>
          </form>

          <p className="login-footer">
            Don&apos;t have an account? <span onClick={() => navigate("/register")}>Register</span>
          </p>
        </div>
      </div>
    </div>
  );
}
