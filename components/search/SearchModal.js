"use client";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { collection, getDocs } from "firebase/firestore";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { database } from "../../firebase/firebase";
import "./SearchModal.css";

const ARTICLE_SECTIONS = ["news", "editors-picks"];

const TYPE_LABEL = {
  news: "News",
  "editors-picks": "Editor's Pick",
  playlist: "Playlist",
};

function toDate(value) {
  return value && typeof value.toDate === "function" ? value.toDate() : null;
}

function formatDate(date) {
  if (!date) return "";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function SearchModal({ open, onClose, anchorLeft = 0 }) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState(null); // null = not loaded yet
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  useEffect(() => {
    if (!open || items !== null) return;

    let cancelled = false;
    const loadAll = async () => {
      setLoading(true);
      try {
        const [articleLists, playlistSnap] = await Promise.all([
          Promise.all(
            ARTICLE_SECTIONS.map(async (category) => {
              const snap = await getDocs(collection(database, category));
              return snap.docs.map((doc) => {
                const data = doc.data();
                return {
                  id: doc.id,
                  type: category,
                  title: data.title || "",
                  summary: data.summary || "",
                  content: data.content || "",
                  image: data.image || "",
                  date: toDate(data.datePublished) || toDate(data.timestamp),
                  href: `/${category}/${doc.id}`,
                };
              });
            })
          ),
          getDocs(collection(database, "playlists")),
        ]);

        const playlists = playlistSnap.docs.map((doc) => {
          const data = doc.data();
          return {
            id: doc.id,
            type: "playlist",
            title: data.title || "",
            summary: data.summary || "",
            content: "",
            image: data.image || "",
            date: toDate(data.timestamp),
            href: data.link,
            external: true,
          };
        });

        if (!cancelled) {
          setItems([...articleLists.flat(), ...playlists]);
        }
      } catch (error) {
        console.error("Error loading search data:", error);
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadAll();
    return () => {
      cancelled = true;
    };
  }, [open, items]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.body.classList.add("search-modal-no-scroll");
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.classList.remove("search-modal-no-scroll");
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const trimmed = query.trim().toLowerCase();

  const matches = trimmed
    ? (items || [])
        .map((item) => {
          const titleHit = item.title.toLowerCase().includes(trimmed);
          const summaryHit = item.summary.toLowerCase().includes(trimmed);
          const contentHit = item.content.toLowerCase().includes(trimmed);
          if (!titleHit && !summaryHit && !contentHit) return null;
          const rank = titleHit ? 0 : summaryHit ? 1 : 2;
          return { ...item, rank };
        })
        .filter(Boolean)
        .sort((a, b) => {
          if (a.rank !== b.rank) return a.rank - b.rank;
          return (b.date?.getTime() || 0) - (a.date?.getTime() || 0);
        })
    : [];

  return (
    <div className="search-modal-backdrop" onClick={onClose}>
      <div
        className="search-modal"
        style={{ left: anchorLeft }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="search-modal-top">
          <SearchIcon className="search-modal-top-icon" fontSize="small" />
          <input
            ref={inputRef}
            type="text"
            className="search-modal-input"
            placeholder="Search news, editor's picks, playlists…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            type="button"
            className="search-modal-close"
            onClick={onClose}
            aria-label="Close search"
          >
            <CloseIcon fontSize="small" />
          </button>
        </div>

        <div className="search-modal-results">
          {loading && items === null && (
            <p className="search-modal-status">Loading…</p>
          )}

          {!trimmed && !(loading && items === null) && (
            <p className="search-modal-status">
              Start typing to search articles and playlists.
            </p>
          )}

          {trimmed && !loading && matches.length === 0 && (
            <p className="search-modal-status">No results found.</p>
          )}

          {matches.map((item) => {
            const body = (
              <div className="search-modal-item">
                {item.image && (
                  <img
                    src={item.image}
                    alt=""
                    className="search-modal-item-image"
                  />
                )}
                <div className="search-modal-item-text">
                  <div className="search-modal-item-meta">
                    <span className="search-modal-item-type">
                      {TYPE_LABEL[item.type]}
                    </span>
                    {item.date && (
                      <span className="search-modal-item-date">
                        {formatDate(item.date)}
                      </span>
                    )}
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                </div>
              </div>
            );

            const key = `${item.type}-${item.id}`;

            return item.external ? (
              <a
                key={key}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="search-modal-link"
                onClick={onClose}
              >
                {body}
              </a>
            ) : (
              <Link
                key={key}
                href={item.href}
                className="search-modal-link"
                onClick={onClose}
              >
                {body}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
