/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from "react";
import { getStoredAuth, subscribeToAuthChanges } from "../lib/api";

const AuthContext = createContext({
  auth: null,
});

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(getStoredAuth());

  useEffect(() => subscribeToAuthChanges(() => setAuth(getStoredAuth())), []);

  return (
    <AuthContext.Provider value={{ auth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
