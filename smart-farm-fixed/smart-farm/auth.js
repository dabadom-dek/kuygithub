/**
 * Session & Cookie Manager
 * รองรับทั้งการรันผ่าน Web Server (Cookie + SessionStorage)
 * และการเปิดไฟล์ตรงแบบ file:// (SessionStorage + window.name)
 */
const AuthManager = (() => {
  const { COOKIE_NAME, STORAGE_KEY, TIMEOUT_MINUTES } = APP_CONFIG.SESSION;
  const isHttpProtocol = window.location.protocol.startsWith("http");
  const WINDOW_NAME_PREFIX = "SF_AUTH_SESSION::";

  function generateSessionToken() {
    const r1 = Math.random().toString(36).slice(2, 12);
    const r2 = Math.random().toString(36).slice(2, 12);
    return `sf_${Date.now().toString(36)}_${r1}${r2}`;
  }

  function setCookie(name, value, minutes) {
    const maxAgeSeconds = Math.floor(minutes * 60);
    const expires = new Date(Date.now() + maxAgeSeconds * 1000).toUTCString();
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; expires=${expires}; max-age=${maxAgeSeconds}; path=/; SameSite=Lax`;
  }

  function getCookie(name) {
    const target = encodeURIComponent(name) + "=";
    const parts = document.cookie.split(";");
    for (let part of parts) {
      part = part.trim();
      if (part.indexOf(target) === 0) {
        return decodeURIComponent(part.substring(target.length));
      }
    }
    return null;
  }

  function deleteCookie(name) {
    document.cookie = `${encodeURIComponent(name)}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; path=/; SameSite=Lax`;
  }

  function createSession(username) {
    const now = Date.now();
    const expiresAt = now + TIMEOUT_MINUTES * 60 * 1000;
    const token = generateSessionToken();

    const payload = {
      username,
      token,
      loginAt: now,
      expiresAt
    };

    const serialized = JSON.stringify(payload);
    try {
      sessionStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // ข้ามหากเบราว์เซอร์จำกัด sessionStorage
    }

    if (isHttpProtocol) {
      setCookie(COOKIE_NAME, token, TIMEOUT_MINUTES);
    } else {
      // กรณีเปิดไฟล์ตรง (file://) ใช้ window.name เก็บเซสชันข้ามหน้าในแท็บเดียวกัน
      window.name = WINDOW_NAME_PREFIX + serialized;
    }
  }

  function getSession() {
    try {
      let raw = null;
      try {
        raw = sessionStorage.getItem(STORAGE_KEY);
      } catch {
        raw = null;
      }

      if (!raw && !isHttpProtocol && window.name.startsWith(WINDOW_NAME_PREFIX)) {
        raw = window.name.slice(WINDOW_NAME_PREFIX.length);
      }

      if (!raw) return null;

      const data = JSON.parse(raw);
      if (!data || !data.expiresAt || Date.now() >= data.expiresAt) {
        clearSession();
        return null;
      }

      // ตรวจสอบคุกกี้ควบคู่เมื่อรันบน HTTP/HTTPS
      if (isHttpProtocol) {
        const cookieToken = getCookie(COOKIE_NAME);
        if (!cookieToken || cookieToken !== data.token) {
          clearSession();
          return null;
        }
      }

      return data;
    } catch {
      clearSession();
      return null;
    }
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    deleteCookie(COOKIE_NAME);
    if (window.name.startsWith(WINDOW_NAME_PREFIX)) {
      window.name = "";
    }
  }

  function requireAuth() {
    const session = getSession();
    if (!session) {
      window.location.replace("index.html?reason=expired");
      return null;
    }
    return session;
  }

  function logout(reason = "logout") {
    clearSession();
    window.location.replace(`index.html?reason=${encodeURIComponent(reason)}`);
  }

  function formatRemainingTime(expiresAt) {
    const remainingMs = Math.max(0, expiresAt - Date.now());
    const totalSec = Math.floor(remainingMs / 1000);
    const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const secs = String(totalSec % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  return {
    createSession,
    getSession,
    clearSession,
    requireAuth,
    logout,
    formatRemainingTime
  };
})();

/**
 * Helper สำหรับเรียก Blynk REST API
 */
const BlynkAPI = (() => {
  const { BLYNK_BASE_URL, BLYNK_TOKEN } = APP_CONFIG;

  function parseBlynkValue(rawText) {
    const trimmed = rawText.trim();
    if (
      (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
      (trimmed.startsWith('"') && trimmed.endsWith('"'))
    ) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return String(parsed[0] ?? "").trim();
        }
        return String(parsed).trim();
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }

  async function getPin(pin) {
    const url = `${BLYNK_BASE_URL}/get?token=${encodeURIComponent(BLYNK_TOKEN)}&${encodeURIComponent(pin)}`;
    const response = await fetch(url);
    const text = await response.text();

    if (!response.ok) {
      let errMsg = `HTTP ${response.status}`;
      try {
        const parsed = JSON.parse(text);
        if (parsed && parsed.error && parsed.error.message) {
          errMsg = parsed.error.message;
        }
      } catch {
        if (text.trim()) errMsg = text.trim();
      }
      const err = new Error(errMsg);
      err.status = response.status;
      err.pin = pin;
      throw err;
    }

    return parseBlynkValue(text);
  }

  async function updatePin(pin, value) {
    const url = `${BLYNK_BASE_URL}/update?token=${encodeURIComponent(BLYNK_TOKEN)}&${encodeURIComponent(pin)}=${encodeURIComponent(value)}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} updating ${pin}`);
    }
    return true;
  }

  async function isHardwareConnected() {
    try {
      const url = `${BLYNK_BASE_URL}/isHardwareConnected?token=${encodeURIComponent(BLYNK_TOKEN)}`;
      const response = await fetch(url);
      if (!response.ok) return false;
      const text = (await response.text()).trim().toLowerCase();
      return text === "true";
    } catch {
      return false;
    }
  }

  return { getPin, updatePin, isHardwareConnected };
})();

/**
 * Button Ripple Animation (ติดให้กับทุกปุ่มที่มี class .btn-ripple)
 */
document.addEventListener("click", (e) => {
  const button = e.target.closest(".btn-ripple");
  if (!button || button.disabled) return;

  const rect = button.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 1.4;
  const x = e.clientX - rect.left - size / 2;
  const y = e.clientY - rect.top - size / 2;

  const ripple = document.createElement("span");
  ripple.className = "ripple-wave";
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;

  button.appendChild(ripple);
  setTimeout(() => ripple.remove(), 600);
});
