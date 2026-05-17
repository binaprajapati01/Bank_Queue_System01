import { resetSocket } from "./socket";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
export const AUTH_STORAGE_KEY = "queueAuth";
export const AUTH_EVENT_NAME = "queue-auth-changed";

export function getStoredAuth() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

export function setStoredAuth(payload) {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(payload));
  window.dispatchEvent(new Event(AUTH_EVENT_NAME));
}

export function clearStoredAuth() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT_NAME));
}

export function subscribeToAuthChanges(listener) {
  const handleStorage = (event) => {
    if (!event.key || event.key === AUTH_STORAGE_KEY) {
      listener();
    }
  };

  window.addEventListener(AUTH_EVENT_NAME, listener);
  window.addEventListener("storage", handleStorage);

  return () => {
    window.removeEventListener(AUTH_EVENT_NAME, listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      resetSocket();
      clearStoredAuth();
    }

    throw new Error(data.message || "Request failed");
  }

  return data;
}

export async function fetchText(path) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: "include",
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Request failed");
  }

  return response.text();
}

export async function logoutUser(role) {
  try {
    await apiRequest("/auth/logout", {
      method: "POST",
      body: JSON.stringify({ role }),
    });
  } finally {
    resetSocket();
    clearStoredAuth();
  }
}
