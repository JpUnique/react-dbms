// Falls back to whatever host the browser used to load the page (LAN IP,
// Tailscale IP, a future domain, etc.) so one build works everywhere,
// instead of baking in a single fixed address at build time.
const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();

if (!configuredApiUrl && !import.meta.env.DEV) {
  throw new Error("VITE_API_URL must be configured for production builds.");
}

const API_BASE_URL =
  configuredApiUrl || `http://${window.location.hostname}:4000/dbms/v1`;

if (
  window.location.protocol === "https:" &&
  new URL(API_BASE_URL).protocol !== "https:"
) {
  throw new Error("VITE_API_URL must use HTTPS when the app is served over HTTPS.");
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

//  TOKEN HANDLING
function getToken(): string | null {
  return localStorage.getItem("token");
}

function setToken(token: string): void {
  localStorage.setItem("token", token);
}

function clearToken(): void {
  localStorage.removeItem("token");
}

function handleUnauthorized(): void {
  clearToken();
  if (!window.location.pathname.startsWith("/login")) {
    window.location.href = "/login";
  }
}

function getHeaders(isFormData: boolean): Record<string, string> {
  const headers: Record<string, string> = {};

  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const token = getToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  return headers;
}

async function getErrorMessage(res: Response): Promise<string> {
  try {
    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    if (typeof json === "object" && json !== null && "error" in json) {
      const error = (json as { error?: unknown }).error;
      if (typeof error === "string" && error) return error;
    }
  } catch {
    // Error responses may not include a JSON body.
  }
  return "Request failed";
}

//  GENERIC API RESPONSE (matches backend)
export interface ApiResponse<T> {
  success: boolean;
  data: T;
}

//  REQUEST FUNCTION
async function request<TResponse>(
  method: string,
  endpoint: string,
  body?: unknown,
  isFormData: boolean = false,
): Promise<TResponse> {
  const url = `${API_BASE_URL}${endpoint}`;

  let requestBody: BodyInit | undefined;

  if (body !== undefined) {
    requestBody = isFormData ? (body as FormData) : JSON.stringify(body);
  }

  const options: RequestInit = {
    method,
    headers: getHeaders(isFormData),
    body: requestBody,
    // Every response here is dynamic, per-user data — never let the browser
    // serve a stale cached copy of a GET instead of hitting the server.
    cache: "no-store",
  };

  const res = await fetch(url, options);

  if (!res.ok) {
    if (res.status === 401) {
      handleUnauthorized();
    }

    const errorMessage = await getErrorMessage(res);
    console.error("API Error →", { status: res.status, message: errorMessage });
    throw new ApiError(errorMessage, res.status);
  }

  const json: unknown = await res.json();
  // Backend always wraps success as { data: T, error: null }
  const wrapped = json as { data?: TResponse; error: string | null };
  return (wrapped.data ?? json) as TResponse;
}

async function requestBlob(
  method: string,
  endpoint: string,
  body?: unknown,
): Promise<Blob> {
  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers: getHeaders(false),
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });

  if (!res.ok) {
    if (res.status === 401) handleUnauthorized();
    const errorMessage = await getErrorMessage(res);
    console.error("API Error →", { status: res.status, message: errorMessage });
    throw new ApiError(errorMessage, res.status);
  }

  return res.blob();
}

//  API METHODS
export const api = {
  get: <TResponse>(endpoint: string) => request<TResponse>("GET", endpoint),

  post: <TResponse>(endpoint: string, body?: unknown) =>
    request<TResponse>("POST", endpoint, body),

  put: <TResponse>(endpoint: string, body?: unknown) =>
    request<TResponse>("PUT", endpoint, body),

  patch: <TResponse>(endpoint: string, body?: unknown) =>
    request<TResponse>("PATCH", endpoint, body),

  delete: <TResponse>(endpoint: string) =>
    request<TResponse>("DELETE", endpoint),

  upload: <TResponse>(endpoint: string, formData: FormData) =>
    request<TResponse>("POST", endpoint, formData, true),

  getBlob: (endpoint: string) => requestBlob("GET", endpoint),

  postBlob: (endpoint: string, body?: unknown) =>
    requestBlob("POST", endpoint, body),
};

export const tokenStorage = {
  getAccessToken: () => getToken(),
  setAccessToken: (token: string) => setToken(token),
  clearAccessToken: () => clearToken(),
};

//  AUTH HELPERS
export const auth = {
  getToken,
  setToken,
  clearToken,
};

export { API_BASE_URL };
