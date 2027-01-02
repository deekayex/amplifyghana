"use client";
import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { database } from "@/firebase/firebase";
import { fetchMessages } from "@/lib/messagesService";

const AdminDataContext = createContext(null);

function useResource(fetcher) {
  const [data, setData] = useState(null); // null = never loaded yet (or legitimately empty)
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false); // has a fetch ever completed, reactively
  const loadedRef = useRef(false);

  const load = useCallback(
    async (opts = {}) => {
      const { force = false } = opts;
      if (loadedRef.current && !force) return;
      setLoading(true);
      try {
        const result = await fetcher();
        setData(result);
        loadedRef.current = true;
        setLoaded(true);
      } finally {
        setLoading(false);
      }
    },
    [fetcher]
  );

  const invalidate = useCallback(() => {
    loadedRef.current = false;
  }, []);

  const mutate = useCallback((updater) => {
    setData((prev) => (prev === null ? prev : updater(prev)));
  }, []);

  return { data, loading, loaded, load, invalidate, mutate };
}

export function AdminDataProvider({ children }) {
  const fetchArticles = useCallback(async () => {
    const [newsSnap, editorsSnap, centeredSnap] = await Promise.all([
      getDocs(query(collection(database, "news"), orderBy("timestamp", "desc"))),
      getDocs(query(collection(database, "editors-picks"), orderBy("timestamp", "desc"))),
      getDocs(collection(database, "centeredStates")),
    ]);
    const news = newsSnap.docs.map((d) => ({ id: d.id, section: "news", ...d.data() }));
    const editors = editorsSnap.docs.map((d) => ({ id: d.id, section: "editors-picks", ...d.data() }));
    const centeredStates = {};
    centeredSnap.forEach((d) => {
      centeredStates[d.id] = d.data().centeredState;
    });
    return { articles: [...news, ...editors], centeredStates };
  }, []);

  const fetchPlaylists = useCallback(async () => {
    const snap = await getDocs(query(collection(database, "playlists"), orderBy("timestamp", "desc")));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }, []);

  const fetchFeaturedAd = useCallback(async () => {
    const snap = await getDocs(collection(database, "FeaturedAd"));
    if (snap.empty) return null;
    return { id: snap.docs[0].id, ...snap.docs[0].data() };
  }, []);

  const articles = useResource(fetchArticles);
  const playlists = useResource(fetchPlaylists);
  const messages = useResource(fetchMessages);
  const featuredAd = useResource(fetchFeaturedAd);

  return (
    <AdminDataContext.Provider value={{ articles, playlists, messages, featuredAd }}>
      {children}
    </AdminDataContext.Provider>
  );
}

export function useAdminData() {
  const ctx = useContext(AdminDataContext);
  if (!ctx) {
    throw new Error("useAdminData must be used within AdminDataProvider");
  }
  return ctx;
}
