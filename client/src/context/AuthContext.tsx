import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  addMyDocuments,
  AUTH_TOKEN_KEY,
  fetchCurrentUser,
  loginAccount,
  logoutAccount,
  registerAccount,
  removeMyDocument,
} from "../api/client";
import { AuthUser, EligibilityInput, UserDocumentItem } from "../types/scheme";

interface AuthContextValue {
  user: AuthUser | null;
  userDocuments: UserDocumentItem[];
  savedProfile: Partial<EligibilityInput> | null;
  loadingAuth: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName?: string) => Promise<void>;
  logout: () => Promise<void>;
  addDocument: (doc: { docKey: string; docLabel: string; isCustom?: boolean }) => Promise<void>;
  removeDocument: (docKey: string) => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userDocuments, setUserDocuments] = useState<UserDocumentItem[]>([]);
  const [savedProfile, setSavedProfile] = useState<Partial<EligibilityInput> | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const refreshSession = useCallback(async () => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      setUser(null);
      setUserDocuments([]);
      setSavedProfile(null);
      setLoadingAuth(false);
      return;
    }

    try {
      const data = await fetchCurrentUser();
      setUser(data.user);
      setUserDocuments(data.documents ?? []);
      setSavedProfile(data.savedProfile);
    } catch {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      setUser(null);
      setUserDocuments([]);
      setSavedProfile(null);
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = async (email: string, password: string) => {
    const res = await loginAccount({ email, password });
    if (res.token) localStorage.setItem(AUTH_TOKEN_KEY, res.token);
    setUser(res.user);
    setUserDocuments(res.documents ?? []);
    setSavedProfile(res.savedProfile);
  };

  const register = async (email: string, password: string, fullName?: string) => {
    const res = await registerAccount({ email, password, fullName });
    if (res.token) localStorage.setItem(AUTH_TOKEN_KEY, res.token);
    setUser(res.user);
    setUserDocuments(res.documents ?? []);
    setSavedProfile(res.savedProfile);
  };

  const logout = async () => {
    try {
      await logoutAccount();
    } finally {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      setUser(null);
      setUserDocuments([]);
      setSavedProfile(null);
    }
  };

  const addDocument = async (doc: {
    docKey: string;
    docLabel: string;
    isCustom?: boolean;
  }) => {
    const res = await addMyDocuments([doc]);
    setUserDocuments(res.documents);
  };

  const removeDocument = async (docKey: string) => {
    const res = await removeMyDocument(docKey);
    setUserDocuments(res.documents);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userDocuments,
        savedProfile,
        loadingAuth,
        login,
        register,
        logout,
        addDocument,
        removeDocument,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
