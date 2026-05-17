const TOKEN_KEY = "myToken";
const TOKEN_DATA_KEY = "myTokenData";

export function getStoredTokenNumber() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function getStoredTokenData() {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_DATA_KEY) || "null");
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  localStorage.setItem(TOKEN_KEY, token.tokenNumber);
  localStorage.setItem(TOKEN_DATA_KEY, JSON.stringify(token));
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_DATA_KEY);
}
