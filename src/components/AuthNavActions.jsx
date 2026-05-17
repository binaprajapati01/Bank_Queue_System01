import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { logoutUser } from "../lib/api";

export default function AuthNavActions({
  navigate,
  containerClassName,
  primaryButtonClassName,
  dropdownClassName,
  outlineButtonClassName,
  dropdownMenuClassName,
  logoutRedirectMap = {},
}) {
  const { auth } = useAuth();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    const role = auth?.user?.role || "customer";
    await logoutUser(role);
    navigate(logoutRedirectMap[role] || "/");
  };

  return (
    <div className={containerClassName}>
      {auth?.user ? (
        <button className={primaryButtonClassName} onClick={handleLogout}>
          Logout
        </button>
      ) : (
        <>
          <button className={primaryButtonClassName} onClick={() => navigate("/register")}>
            Register
          </button>

          <div className={dropdownClassName}>
            <button className={outlineButtonClassName} onClick={() => setOpen((value) => !value)}>
              Login <span className="arrow">v</span>
            </button>

            {open && (
              <div className={dropdownMenuClassName}>
                <p onClick={() => navigate("/login")}>Customer Login</p>
                <p onClick={() => navigate("/adminlogin")}>Admin Login</p>
                <p onClick={() => navigate("/stafflogin")}>Bank Staff</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
