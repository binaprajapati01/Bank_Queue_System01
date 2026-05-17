import "./AdminLogin.css";
import bg from "../assets/images/admiin-bg.png";
import { GiBank } from "react-icons/gi";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest, setStoredAuth } from "../lib/api";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = async (event) => {
    event.preventDefault();

    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: email,
          password,
          role: "admin",
        }),
      });

      setStoredAuth({ user: data.user, branch: data.branch });
      alert("Login Successful");
      navigate("/admindashboard");
    } catch (error) {
      alert(error.message || "Login failed");
    }
  };

  return (
    <div className="adminLoginPage" style={{ backgroundImage: `url(${bg})` }}>
      <div className="adminLoginContainer">
        <div className="adminLoginCard">
          <div className="adminLoginHeader">
            <GiBank className="adminLoginIcon" />
            <h2>Admin Panel Login</h2>
            <p>Secure access for bank administrators</p>
          </div>

          <form className="adminLoginForm" onSubmit={handleLogin}>
            <input
              type="email"
              placeholder="Admin Email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />

            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            <button type="submit" className="adminLoginBtn">
              Login
            </button>
            
          </form>
            
          <p className="adminRegisterLink">
           New admin?{" "}
       <span onClick={() => navigate("/adminregister")}>Register here</span>
          </p>
        </div>
      </div>
    </div>
  );
}
