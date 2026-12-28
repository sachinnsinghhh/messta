import { API_BASE_URL } from "../config/api";
import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "./useAuth";
import { getStoredAdminKey } from "../config/adminSecurity";
import { fetchWithRetry } from "../utils/fetchWithRetry";

const STORAGE_KEY = "messta_activeMessId";

export function useActiveMess(passedUser) {
  const auth = useAuth() || {};
  const currentUser = passedUser || auth.currentUser;
  const activeRole = auth.activeRole || localStorage.getItem("messta_role") || "user";
  const isSuperAdmin = activeRole === "admin";

  const [allMesses, setAllMesses] = useState([]);
  const [activeMessId, setActiveMessIdState] = useState(() => {
    return (
      sessionStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem(STORAGE_KEY) ||
      ""
    );
  });
  const [loadingMesses, setLoadingMesses] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const hasClaimedRef = useRef(false);

  const refreshMesses = useCallback(() => {
    hasClaimedRef.current = false;
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let ignore = false;
    const controller = new AbortController();

    async function loadMesses() {
      try {
        setLoadingMesses(true);
        setError("");

        // 1. If regular mess owner, auto-claim pre-created mess matching their email once per session/refresh
        if (!isSuperAdmin && activeRole === "owner" && currentUser?.email && !hasClaimedRef.current) {
          try {
            await fetchWithRetry(
              `${API_BASE_URL}/api/mess/claim-by-email`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: controller.signal,
                body: JSON.stringify({
                  email: currentUser.email,
                  uid: currentUser.uid || "",
                }),
              },
              { retries: 1, timeoutMs: 15000 }
            );
            hasClaimedRef.current = true;
          } catch (claimErr) {
            if (claimErr.name !== "AbortError") {
              console.warn("Auto-claim check notice:", claimErr.message);
            }
          }
        }

        // 2. Fetch mess outlets with role-based scoping
        let url = `${API_BASE_URL}/api/mess?showAll=true`;
        const headers = {};

        if (isSuperAdmin) {
          // SuperAdmin gets universal view of all mess outlets across the platform
          headers["x-admin-key"] = getStoredAdminKey();
        } else if (activeRole === "owner" && currentUser?.email) {
          // Regular mess owner is strictly restricted to their assigned mess(es)
          url += `&ownerEmail=${encodeURIComponent(currentUser.email)}&ownerUid=${encodeURIComponent(currentUser.uid || "")}`;
        }

        const res = await fetchWithRetry(
          url,
          { headers, signal: controller.signal },
          { retries: 3, retryDelayMs: 2500, timeoutMs: 22000 }
        );
        if (!res.ok) throw new Error("Failed to load outlets");
        const result = await res.json();
        const list = result.data || [];

        if (!ignore) {
          setAllMesses(list);

          const storedId =
            sessionStorage.getItem(STORAGE_KEY) ||
            localStorage.getItem(STORAGE_KEY) ||
            "";

          const exists = list.some((m) => (m._id || m.id) === storedId);

          if (exists) {
            setActiveMessIdState(storedId);
          } else if (list.length > 0) {
            const fallbackId = list[0]._id || list[0].id;
            setActiveMessIdState(fallbackId);
            sessionStorage.setItem(STORAGE_KEY, fallbackId);
            localStorage.setItem(STORAGE_KEY, fallbackId);
          } else {
            setActiveMessIdState("");
            sessionStorage.removeItem(STORAGE_KEY);
            localStorage.removeItem(STORAGE_KEY);
          }
        }
      } catch (err) {
        if (!ignore && err.name !== "AbortError") setError(err.message);
      } finally {
        if (!ignore) setLoadingMesses(false);
      }
    }

    loadMesses();

    const handleMessChanged = (e) => {
      if (e.detail?.id && e.detail.id !== activeMessId) {
        setActiveMessIdState(e.detail.id);
      }
    };

    window.addEventListener("messta_mess_changed", handleMessChanged);
    return () => {
      ignore = true;
      controller.abort();
      window.removeEventListener("messta_mess_changed", handleMessChanged);
    };
  }, [refreshKey, activeMessId, isSuperAdmin, activeRole, currentUser?.email, currentUser?.uid]);

  const switchMess = useCallback((id) => {
    if (!id) return;
    setActiveMessIdState(id);
    sessionStorage.setItem(STORAGE_KEY, id);
    localStorage.setItem(STORAGE_KEY, id);
    window.dispatchEvent(new CustomEvent("messta_mess_changed", { detail: { id } }));
  }, []);

  const deleteMess = useCallback(
    async (idToDelete) => {
      const targetId = idToDelete || activeMessId;
      if (!targetId) throw new Error("No mess selected to delete");

      const headers = {};
      if (isSuperAdmin) {
        headers["x-admin-key"] = getStoredAdminKey();
      }
      if (currentUser?.getIdToken) {
        try {
          const token = await currentUser.getIdToken();
          if (token) headers["Authorization"] = `Bearer ${token}`;
        } catch {
          // Fall through without token if not authenticated
        }
      }

      const res = await fetch(`${API_BASE_URL}/api/mess/${targetId}`, {
        method: "DELETE",
        headers,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to delete mess outlet");
      }

      // Filter out the deleted mess locally
      const updatedList = allMesses.filter((m) => (m._id || m.id) !== targetId);
      setAllMesses(updatedList);

      // If we deleted the currently active mess, switch to another or clear
      if (activeMessId === targetId) {
        const nextMess = updatedList[0];
        const nextId = nextMess ? nextMess._id || nextMess.id : "";
        setActiveMessIdState(nextId);
        if (nextId) {
          sessionStorage.setItem(STORAGE_KEY, nextId);
          localStorage.setItem(STORAGE_KEY, nextId);
        } else {
          sessionStorage.removeItem(STORAGE_KEY);
          localStorage.removeItem(STORAGE_KEY);
        }
        window.dispatchEvent(
          new CustomEvent("messta_mess_changed", { detail: { id: nextId } })
        );
      }

      return data;
    },
    [activeMessId, allMesses, isSuperAdmin]
  );

  const activeMess = allMesses.find((m) => (m._id || m.id) === activeMessId) || null;

  return {
    allMesses,
    activeMessId,
    activeMess,
    loadingMesses,
    switchMess,
    deleteMess,
    refreshMesses,
    error,
    isSuperAdmin,
    currentUser,
  };
}
