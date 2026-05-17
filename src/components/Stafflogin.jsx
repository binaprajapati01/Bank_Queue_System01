import "./StaffLogin.css";
import bg from "../assets/images/admiin-bg.png";
import { FaUserTie } from "react-icons/fa";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest, setStoredAuth } from "../lib/api";

export default function StaffLogin() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = async (event) => {
    event.preventDefault();

    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier,
          password,
          role: "staff",
        }),
      });

      setStoredAuth({ user: data.user, branch: data.branch });
      alert("Login Success");
      navigate("/staffdashboard");
    } catch (error) {
      alert(error.message || "Server error");
    }
  };

  return (
    <div className="staffLoginPage" style={{ backgroundImage: `url(${bg})` }}>
      <div className="staffLoginContainer">
        <div className="staffLoginCard">
          <div className="staffLoginHeader">
            <FaUserTie className="staffLoginIcon" />
            <h2>Staff Login</h2>
            <p>Access your bank staff dashboard</p>
          </div>

          <form className="staffLoginForm" onSubmit={handleLogin}>
            <input
              type="text"
              placeholder="Staff Email / Mobile"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              required
            />

            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              required
            />

            <button type="submit" className="staffLoginBtn">
              Login
            </button>
          </form>
           
         <div className="staffLoginFooter">
  <p>Use your assigned staff account to access the counter.</p>
  <p className="staffRegisterLink">
    New staff?{" "}
    <span onClick={() => navigate("/staffregister")}>Register here</span>
  </p>
</div>
        </div>
      </div>
    </div>
  );
}
