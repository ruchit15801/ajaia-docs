export interface User {
  id: string;
  name: string;
  email: string;
}

export type AccessRole = "owner" | "editor" | "viewer";
export type ShareRole = "editor" | "viewer";

export interface DocumentShare {
  userId: string;
  name: string;
  email: string;
  role: ShareRole;
  createdAt: string;
}

export interface DocumentSummary {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  accessRole: AccessRole;
  shareCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentDetail {
  id: string;
  title: string;
  content: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  accessRole: AccessRole;
  shares: DocumentShare[];
  createdAt: string;
  updatedAt: string;
}

export interface DocumentListResponse {
  documents: DocumentSummary[];
  counts: {
    all: number;
    owned: number;
    shared: number;
  };
}
