import type {
  DocumentDetail,
  DocumentListResponse,
  DocumentShare,
  ShareRole,
  User
} from "./types";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: "include",
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...init?.headers
    }
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new ApiError(data.error || `Request failed (${response.status}).`, response.status);
  }
  return data;
}

export const api = {
  getMe() {
    return requestJson<{ user: User | null; demoUsers: User[] }>("/api/auth/me");
  },

  login(email: string, password: string) {
    return requestJson<{ user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
  },

  switchDemoUser(userId: string) {
    return requestJson<{ user: User }>("/api/auth/switch", {
      method: "POST",
      body: JSON.stringify({ userId })
    });
  },

  logout() {
    return requestJson<{ ok: boolean }>("/api/auth/logout", {
      method: "POST"
    });
  },

  listUsers() {
    return requestJson<{ users: User[] }>("/api/auth/users");
  },

  listDocuments(scope: "all" | "owned" | "shared", q: string) {
    const params = new URLSearchParams({ scope });
    if (q.trim()) {
      params.set("q", q.trim());
    }
    return requestJson<DocumentListResponse>(`/api/docs?${params.toString()}`);
  },

  createDocument(payload?: { title?: string; content?: string }) {
    return requestJson<{ document: DocumentDetail }>("/api/docs", {
      method: "POST",
      body: JSON.stringify(payload ?? {})
    });
  },

  getDocument(id: string) {
    return requestJson<{ document: DocumentDetail }>(`/api/docs/${encodeURIComponent(id)}`);
  },

  updateDocument(id: string, payload: { title?: string; content?: string }) {
    return requestJson<{ document: DocumentDetail }>(`/api/docs/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    });
  },

  deleteDocument(id: string) {
    return requestJson<{ ok: boolean }>(`/api/docs/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
  },

  shareDocument(id: string, email: string, role: ShareRole) {
    return requestJson<{ shares: DocumentShare[] }>(
      `/api/docs/${encodeURIComponent(id)}/shares`,
      {
        method: "POST",
        body: JSON.stringify({ email, role })
      }
    );
  },

  revokeShare(id: string, targetUserId: string) {
    return requestJson<{ shares: DocumentShare[] }>(
      `/api/docs/${encodeURIComponent(id)}/shares/${encodeURIComponent(targetUserId)}`,
      {
        method: "DELETE"
      }
    );
  },

  importFile(
    file: File,
    options?: { title?: string; documentId?: string; mode?: "append" | "replace" }
  ) {
    const formData = new FormData();
    formData.append("file", file);
    if (options?.title) {
      formData.append("title", options.title);
    }
    if (options?.documentId) {
      formData.append("documentId", options.documentId);
    }
    if (options?.mode) {
      formData.append("mode", options.mode);
    }
    return requestJson<{ document: DocumentDetail }>("/api/docs/import", {
      method: "POST",
      body: formData
    });
  }
};
