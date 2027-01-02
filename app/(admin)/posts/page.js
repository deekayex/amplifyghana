"use client";
import React, { useEffect, useState } from "react";
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { database } from "@/firebase/firebase";
import { useAdminData } from "@/context/AdminDataContext";
import Link from "next/link";
import "../../admin-list.css";
import "../../article-cards.css";
import "../../forms.css";
import "../../skeletons.css";

const SECTIONS = {
  all: "All",
  news: "News",
  "editors-picks": "Editor's Picks",
};

const HIGHLIGHT_DOC = {
  news: "highlightedNews",
  "editors-picks": "highlightedEditors",
};

export default function Dashboard() {
  const { articles: articlesResource } = useAdminData();
  const [activeTab, setActiveTab] = useState("all");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    articlesResource.load();
  }, [articlesResource]);

  const articles = articlesResource.data?.articles ?? [];
  const centeredStates = articlesResource.data?.centeredStates ?? {};
  const loading = articlesResource.loading && articlesResource.data === null;

  const handleDelete = async (article) => {
    setDeleting(true);
    try {
      await deleteDoc(doc(database, article.section, article.id));
      articlesResource.mutate((prev) => ({
        ...prev,
        articles: prev.articles.filter((a) => a.id !== article.id),
      }));
      setConfirmDelete(null);
    } catch (error) {
      console.error("Delete failed", error);
      alert("Delete failed. Try again.");
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleCenter = async (article) => {
    setBusyId(article.id);
    try {
      const ref = doc(database, "centeredStates", article.id);
      const snap = await getDoc(ref);
      const next = snap.exists() ? !snap.data().centeredState : true;
      if (snap.exists()) {
        await updateDoc(ref, { centeredState: next });
      } else {
        await setDoc(ref, { centeredState: next });
      }
      articlesResource.mutate((prev) => ({
        ...prev,
        centeredStates: { ...prev.centeredStates, [article.id]: next },
      }));
    } catch (error) {
      console.error("Error toggling centered state:", error);
    } finally {
      setBusyId(null);
    }
  };

  const handleSetHighlight = async (article) => {
    setBusyId(article.id);
    try {
      await setDoc(doc(database, "highlighted", HIGHLIGHT_DOC[article.section]), {
        articleId: article.id,
      });
      alert("Article set as highlight successfully!");
    } catch (error) {
      console.error("Error setting highlight:", error);
    } finally {
      setBusyId(null);
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) return null;
    return timestamp.toDate().toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const visibleArticles = articles.filter((a) => {
    const matchesTab = activeTab === "all" || a.section === activeTab;
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || a.title?.toLowerCase().includes(term) || a.summary?.toLowerCase().includes(term);
    return matchesTab && matchesSearch;
  });

  return (
    <>
      <div className="list-toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Search by title or summary…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {Object.entries(SECTIONS).map(([key, label]) => (
          <button
            key={key}
            className={`list-tab ${activeTab === key ? "active" : ""}`}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <ul className="card-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <li key={i} className="card-item skeleton skeleton-card" />
          ))}
        </ul>
      ) : visibleArticles.length === 0 ? (
        <p className="empty-state">No articles found.</p>
      ) : (
        <ul className="card-grid">
          {visibleArticles.map((article) => (
            <li key={`${article.section}-${article.id}`} className="card-item">
              {article.image && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={article.image} alt="" className="card-item-image" />
              )}
              <div className="card-actions">
                <Link href={`/edit-article?section=${article.section}&id=${article.id}`} className="card-action-link">
                  Edit
                </Link>
                <button onClick={() => setConfirmDelete(article)} disabled={busyId === article.id}>
                  Delete
                </button>
                {!article.isHighlight && (
                  <>
                    <button onClick={() => handleToggleCenter(article)} disabled={busyId === article.id}>
                      {busyId === article.id ? "Working…" : "Change Center"}
                    </button>
                    <button onClick={() => handleSetHighlight(article)} disabled={busyId === article.id}>
                      {busyId === article.id
                        ? "Working…"
                        : article.section === "editors-picks"
                        ? "Set as Editors Highlight"
                        : "Set as News Highlight"}
                    </button>
                  </>
                )}
              </div>
              <div className="card-text">
                <h2 className="card-text-header">{article.title}</h2>
                {article.summary && <p className="card-text-body">{article.summary}</p>}
                <p className="card-meta">
                  <span className="card-badge">{SECTIONS[article.section]}</span>
                  {centeredStates[article.id] && <span className="card-badge">Centered</span>}
                  {article.isHighlight && <span className="card-badge">Highlight</span>}
                  {formatDate(article.timestamp) && (
                    <span className="card-date">{formatDate(article.timestamp)}</span>
                  )}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {confirmDelete && (
        <div className="delete-modal-backdrop">
          <div className="delete-modal">
            <h3>Delete article?</h3>
            <p>This action cannot be undone.</p>
            <div className="delete-modal-actions">
              <button className="btn" onClick={() => setConfirmDelete(null)} disabled={deleting}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={() => handleDelete(confirmDelete)} disabled={deleting}>
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
