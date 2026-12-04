import { clearAuthSession, getToken } from "../utils/auth";

export const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

/**
 * Perform a JSON API request with unified auth headers, 401 cleanup, and error parsing.
 */
export const apiFetch = async (
  path,
  {
    method = "GET",
    body,
    headers = {},
    auth = true,
    handleUnauthorized = true,
    signal,
  } = {}
) => {
  const requestHeaders = { ...headers };

  if (auth) {
    const token = getToken();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let payload = body;
  if (body !== undefined && typeof body !== "string" && !(body instanceof FormData)) {
    requestHeaders["Content-Type"] =
      requestHeaders["Content-Type"] || "application/json";
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: payload,
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") {
      throw err;
    }
    const networkError = new Error(
      "Cannot connect to the server. Please check that the backend is running."
    );
    networkError.isNetworkError = true;
    throw networkError;
  }

  const data = await response.json().catch(() => ({}));

  if (response.status === 401 && handleUnauthorized) {
    clearAuthSession();
  }

  if (!response.ok || data.success === false) {
    const error = new Error(data.message || "Request failed. Please try again.");
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
};

/**
 * Fetch active doctors from the public API.
 */
export const getDoctors = async (options = {}) =>
  apiFetch("/doctors", { ...options, auth: false, handleUnauthorized: false });
