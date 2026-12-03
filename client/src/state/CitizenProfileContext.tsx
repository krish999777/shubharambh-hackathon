import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { CitizenProfile } from "../types/benefitStack";

/**
 * Session-level shared citizen profile.
 *
 * One profile object powers every welfare feature. Pages read it and write
 * facts back with `updateProfile`; every consumer re-renders and recalculates
 * from the same source. `revision` increments on each change so dependent
 * results can be invalidated.
 *
 * Only facts the citizen has confirmed are stored (wizard submission,
 * explicit answers) — form defaults are never written here.
 */

const STORAGE_KEY = "welfare_citizen_profile_v1";

interface CitizenProfileContextValue {
  profile: CitizenProfile;
  revision: number;
  updateProfile: (patch: Partial<CitizenProfile>) => void;
  clearFacts: (keys: Array<keyof CitizenProfile>) => void;
  resetProfile: () => void;
}

const CitizenProfileContext = createContext<CitizenProfileContextValue | null>(null);

function stripUndefined(p: CitizenProfile): CitizenProfile {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p)) {
    if (v !== undefined && v !== "" && !(typeof v === "number" && Number.isNaN(v))) out[k] = v;
  }
  return out as CitizenProfile;
}

function loadProfile(): CitizenProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return stripUndefined(JSON.parse(raw) as CitizenProfile);
  } catch {
    // storage unavailable or corrupt — start empty
  }
  return {};
}

export function CitizenProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<CitizenProfile>(loadProfile);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore storage errors (private mode etc.)
    }
  }, [profile]);

  const updateProfile = useCallback((patch: Partial<CitizenProfile>) => {
    setProfile((prev) => {
      const next = stripUndefined({ ...prev, ...patch });
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined || v === "") delete (next as Record<string, unknown>)[k];
      }
      return next;
    });
    setRevision((r) => r + 1);
  }, []);

  const clearFacts = useCallback((keys: Array<keyof CitizenProfile>) => {
    setProfile((prev) => {
      const next = { ...prev };
      for (const k of keys) delete next[k];
      return next;
    });
    setRevision((r) => r + 1);
  }, []);

  const resetProfile = useCallback(() => {
    setProfile({});
    setRevision((r) => r + 1);
  }, []);

  const value = useMemo(
    () => ({ profile, revision, updateProfile, clearFacts, resetProfile }),
    [profile, revision, updateProfile, clearFacts, resetProfile]
  );

  return <CitizenProfileContext.Provider value={value}>{children}</CitizenProfileContext.Provider>;
}

export function useCitizenProfile(): CitizenProfileContextValue {
  const ctx = useContext(CitizenProfileContext);
  if (!ctx) throw new Error("useCitizenProfile must be used inside CitizenProfileProvider");
  return ctx;
}
