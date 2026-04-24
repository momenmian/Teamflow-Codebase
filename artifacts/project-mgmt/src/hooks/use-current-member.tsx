import { useState, useEffect } from "react";
import type { MemberDetail } from "@workspace/api-client-react";

const STORAGE_KEY = "currentMember";

export function useCurrentMember() {
  const [member, setMember] = useState<MemberDetail | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const login = (newMember: MemberDetail) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newMember));
    setMember(newMember);
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setMember(null);
  };

  return { member, login, logout, isAdmin: member?.role === "admin" };
}
