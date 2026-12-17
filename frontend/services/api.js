"use client";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
const TOKEN_STORAGE_KEY = "buddy_ai_session_token";

export function getAuthToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token) {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function apiRequest(path, options = {}) {
  const token = getAuthToken();
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && typeof window !== "undefined") {
    // Clear expired/invalid session token
    setAuthToken(null);
  }

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text };
  }

  if (!res.ok) {
    const err = new Error(data?.detail || data?.message || "Request failed");
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const authApi = {
  register: (payload) => apiRequest("/api/v1/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload) => apiRequest("/api/v1/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  me: () => apiRequest("/api/v1/auth/me"),
  logout: () => apiRequest("/api/v1/auth/logout", { method: "POST" }),
  changePassword: (payload) =>
    apiRequest("/api/v1/auth/change-password", { method: "POST", body: JSON.stringify(payload) }),
  deleteAccount: () => apiRequest("/api/v1/auth/account", { method: "DELETE" }),
};

export const providerApi = {
  listSupported: () => apiRequest("/api/v1/providers"),
  listConnections: () => apiRequest("/api/v1/providers/connections"),
  validate: (payload) => apiRequest("/api/v1/providers/validate", { method: "POST", body: JSON.stringify(payload) }),
  connect: (payload) => apiRequest("/api/v1/providers/connect", { method: "POST", body: JSON.stringify(payload) }),
  replaceKey: (provider, payload) =>
    apiRequest(`/api/v1/providers/${encodeURIComponent(provider)}/key`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  remove: (provider) => apiRequest(`/api/v1/providers/${encodeURIComponent(provider)}`, { method: "DELETE" }),
  listModels: (provider) =>
    apiRequest(`/api/v1/models${provider ? `?provider=${encodeURIComponent(provider)}` : ""}`),
};

export const conversationApi = {
  list: (search = "") =>
    apiRequest(`/api/v1/conversations${search ? `?search=${encodeURIComponent(search)}` : ""}`),
  create: (payload) => apiRequest("/api/v1/conversations", { method: "POST", body: JSON.stringify(payload) }),
  get: (id) => apiRequest(`/api/v1/conversations/${encodeURIComponent(id)}`),
  update: (id, payload) =>
    apiRequest(`/api/v1/conversations/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(payload) }),
  remove: (id) => apiRequest(`/api/v1/conversations/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

export const chatApi = {
  send: (payload) => apiRequest("/api/v1/chat", { method: "POST", body: JSON.stringify(payload) }),
  stream: async (payload, { onMeta, onDelta, onDone, onError, signal }) => {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/api/v1/chat/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
      signal,
    });

    if (!res.ok) {
      let detail = "Unable to stream response.";
      try {
        const errBody = await res.json();
        detail = errBody.detail || detail;
      } catch {}
      const err = new Error(detail);
      err.status = res.status;
      throw err;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";

      for (const part of parts) {
        const lines = part.split("\n");
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;
          let evt;
          try {
            evt = JSON.parse(jsonStr);
          } catch {
            continue;
          }
          if (evt.type === "meta" && onMeta) onMeta(evt);
          else if (evt.type === "delta" && onDelta) onDelta(evt.content);
          else if (evt.type === "done" && onDone) onDone(evt);
          else if (evt.type === "error" && onError) onError(evt);
        }
      }
    }
  },
};

export const settingsApi = {
  get: () => apiRequest("/api/v1/settings"),
  update: (payload) => apiRequest("/api/v1/settings", { method: "PUT", body: JSON.stringify(payload) }),
};

export const filesApi = {
  list: () => apiRequest("/api/v1/files"),
  upload: (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiRequest("/api/v1/files/upload", { method: "POST", body: formData });
  },
  remove: (id) => apiRequest(`/api/v1/files/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

export const memoryApi = {
  list: () => apiRequest("/api/v1/memories"),
  create: (payload) => apiRequest("/api/v1/memories", { method: "POST", body: JSON.stringify(payload) }),
  update: (id, payload) =>
    apiRequest(`/api/v1/memories/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(payload) }),
  remove: (id) => apiRequest(`/api/v1/memories/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

export const usageApi = {
  summary: () => apiRequest("/api/v1/usage"),
};

export const mediaApi = {
  resolve: (payload) =>
    apiRequest("/api/v1/media/resolve", { method: "POST", body: JSON.stringify(payload) }),
};

export const locationApi = {
  recommend: (payload) =>
    apiRequest("/api/v1/location/recommend", { method: "POST", body: JSON.stringify(payload) }),
};

export const voicesApi = {
  list: () => apiRequest("/api/v1/voices"),
  connectKey: (apiKey) =>
    apiRequest("/api/v1/voices/provider-key", {
      method: "POST",
      body: JSON.stringify({ provider: "elevenlabs", api_key: apiKey }),
    }),
  removeKey: () => apiRequest("/api/v1/voices/provider-key", { method: "DELETE" }),
  upload: (file, displayName, consentConfirmed) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("display_name", displayName);
    formData.append("consent_confirmed", String(Boolean(consentConfirmed)));
    return apiRequest("/api/v1/voices/upload", { method: "POST", body: formData });
  },
  clone: (voiceId) =>
    apiRequest(`/api/v1/voices/${encodeURIComponent(voiceId)}/clone`, { method: "POST" }),
  setDefault: (voiceId) =>
    apiRequest(`/api/v1/voices/${encodeURIComponent(voiceId)}/default`, { method: "POST" }),
  remove: (voiceId) =>
    apiRequest(`/api/v1/voices/${encodeURIComponent(voiceId)}`, { method: "DELETE" }),
  sampleUrl: (relativePath) => {
    const token = getAuthToken();
    return `${API_BASE}${relativePath}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
  },
  speakBlob: async (voiceId, text, signal) => {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/api/v1/voices/${encodeURIComponent(voiceId)}/speak`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ text }),
      signal,
    });
    if (!res.ok) {
      throw new Error("Custom voice synthesis failed");
    }
    return res.blob();
  },
};

export const imagesApi = {
  providers: () => apiRequest("/api/v1/images/providers"),
  connectProvider: (payload) =>
    apiRequest("/api/v1/images/providers/connect", { method: "POST", body: JSON.stringify(payload) }),
  disconnectProvider: (provider) =>
    apiRequest(`/api/v1/images/providers/${encodeURIComponent(provider)}`, { method: "DELETE" }),
  list: () => apiRequest("/api/v1/images"),
  generate: (payload) =>
    apiRequest("/api/v1/images/generate", { method: "POST", body: JSON.stringify(payload) }),
  upload: (file, sourceType = "uploaded") => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("source_type", sourceType);
    return apiRequest("/api/v1/images/upload", { method: "POST", body: formData });
  },
  remove: (id) => apiRequest(`/api/v1/images/${encodeURIComponent(id)}`, { method: "DELETE" }),
  fileUrl: (relativePath) => {
    const token = getAuthToken();
    return `${API_BASE}${relativePath}${token ? `?token=${encodeURIComponent(token)}` : ""}`;
  },
  download: async (relativePath, filename = "buddy-ai-image.png") => {
    const url = imagesApi.fileUrl(relativePath);
    const res = await fetch(url);
    if (!res.ok) throw new Error("Failed to download image.");
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  },
};

export const agentsApi = {
  listTasks: () => apiRequest("/api/v1/agents/tasks"),
  getTask: (id) => apiRequest(`/api/v1/agents/tasks/${encodeURIComponent(id)}`),
  listTools: () => apiRequest("/api/v1/agents/tools"),
  auditLogs: () => apiRequest("/api/v1/agents/audit-logs"),
  executeTask: (payload) =>
    apiRequest("/api/v1/agents/execute", { method: "POST", body: JSON.stringify(payload) }),
  pauseTask: (taskId) =>
    apiRequest(`/api/v1/agents/tasks/${encodeURIComponent(taskId)}/pause`, { method: "POST" }),
  resumeTask: (taskId, confirmed = false) =>
    apiRequest(`/api/v1/agents/tasks/${encodeURIComponent(taskId)}/resume?confirmed=${confirmed}`, {
      method: "POST",
    }),
  sendTrainBookingTurn: (payload) =>
    apiRequest("/api/v1/agents/train-booking/message", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  selectTrain: (taskId, payload) =>
    apiRequest(`/api/v1/agents/tasks/${encodeURIComponent(taskId)}/select-train`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  submitPassengers: (taskId, payload) =>
    apiRequest(`/api/v1/agents/tasks/${encodeURIComponent(taskId)}/passengers`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  confirmBooking: (taskId, payload) =>
    apiRequest(`/api/v1/agents/tasks/${encodeURIComponent(taskId)}/confirm`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  cancelTask: (taskId) =>
    apiRequest(`/api/v1/agents/tasks/${encodeURIComponent(taskId)}/cancel`, { method: "POST" }),
};

export const projectsApi = {
  list: () => apiRequest("/api/v1/projects"),
  get: (id) => apiRequest(`/api/v1/projects/${encodeURIComponent(id)}`),
  analyze: (payload) =>
    apiRequest("/api/v1/projects/analyze", { method: "POST", body: JSON.stringify(payload) }),
  optimize: (payload) =>
    apiRequest("/api/v1/projects/optimize", { method: "POST", body: JSON.stringify(payload) }),
  generate: (payload) =>
    apiRequest("/api/v1/projects/generate", { method: "POST", body: JSON.stringify(payload) }),
  remove: (id) => apiRequest(`/api/v1/projects/${encodeURIComponent(id)}`, { method: "DELETE" }),
  listFiles: (id) => apiRequest(`/api/v1/projects/${encodeURIComponent(id)}/files`),
  readFile: (id, path) =>
    apiRequest(`/api/v1/projects/${encodeURIComponent(id)}/files/content?path=${encodeURIComponent(path)}`),
  saveFile: (id, path, content) =>
    apiRequest(`/api/v1/projects/${encodeURIComponent(id)}/files/content`, {
      method: "PUT",
      body: JSON.stringify({ path, content }),
    }),
  runTerminal: (id, command) =>
    apiRequest(`/api/v1/projects/${encodeURIComponent(id)}/terminal`, {
      method: "POST",
      body: JSON.stringify({ command }),
    }),
  runAgent: (id, instruction, activeFile) =>
    apiRequest(`/api/v1/projects/${encodeURIComponent(id)}/agent`, {
      method: "POST",
      body: JSON.stringify({ instruction, active_file: activeFile }),
    }),
  fetchPreviewHtml: async (id) => {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/api/v1/projects/${encodeURIComponent(id)}/preview`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return res.text();
  },
  downloadZip: async (id, filename = "project.zip") => {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/api/v1/projects/${encodeURIComponent(id)}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error("Download failed.");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },
};
