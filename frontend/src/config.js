// In production (single Render Web Service), talk to the same origin with relative URLs
// to avoid CORS issues. In local development, fall back to http://localhost:5000.
export const API_BASE_URL = import.meta.env.PROD
  ? ""
  : import.meta.env.VITE_API_URL || "http://localhost:5000";

export const SOCKET_URL = import.meta.env.PROD
  ? window.location.origin
  : import.meta.env.VITE_API_URL || "http://localhost:5000";

export const ZEGO_APP_ID = Number(import.meta.env.VITE_ZEGO_APP_ID || 0);
export const ZEGO_SERVER_SECRET = import.meta.env.VITE_ZEGO_SERVER_SECRET || "";
