"use client";
import React, { useEffect, useState } from "react";
import { deleteDoc, doc, setDoc } from "firebase/firestore";
import { database } from "@/firebase/firebase";
import { useAdminData } from "@/context/AdminDataContext";
import Link from "next/link";
import "../../admin-list.css";
import "../../forms.css";
import "../../skeletons.css";

export default function ManagePlaylists() {
  const { playlists: playlistsResource } = useAdminData();
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    playlistsResource.load();
  }, [playlistsResource]);

  const playlists = playlistsResource.data ?? [];
  const loading = playlistsResource.loading && playlistsResource.data === null;

  const handleDelete = async (playlist) => {
    setDeleting(true);
    try {
      await deleteDoc(doc(database, "playlists", playlist.id));
      playlistsResource.mutate((prev) => prev.filter((p) => p.id !== playlist.id));
      setConfirmDelete(null);
    } catch (error) {
      console.error("Delete failed", error);
      alert("Delete failed. Try again.");
    } finally {
      setDeleting(false);
    }
  };

  const handleSetHighlight = async (playlist) => {
    setBusyId(playlist.id);
    try {
      await setDoc(doc(database, "highlighted", "highlightedPlaylist"), { id: playlist.id });
      alert("Playlist set as highlight successfully!");
    } catch (error) {
      console.error("Error setting highlight:", error);
    } finally {
      setBusyId(null);
    }
  };

  const visiblePlaylists = playlists.filter((p) => {
    const term = search.trim().toLowerCase();
    return !term || p.title?.toLowerCase().includes(term);
  });

  return (
    <>
      <div className="list-toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Search by title…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <ul className="item-list">
          {Array.from({ length: 5 }).map((_, i) => (
            <li key={i} className="item-row skeleton skeleton-row" />
          ))}
        </ul>
      ) : visiblePlaylists.length === 0 ? (
        <p className="empty-state">No playlists found.</p>
      ) : (
        <ul className="item-list">
          {visiblePlaylists.map((playlist) => (
            <li key={playlist.id} className="item-row">
              {playlist.image && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={playlist.image} alt="" className="item-thumb" />
              )}
              <div className="item-info">
                <p className="item-title">{playlist.title}</p>
                <p className="item-meta">
                  <span className="item-badge">Playlist</span>
                </p>
              </div>
              <div className="item-actions">
                <Link href={`/edit-playlist?id=${playlist.id}`} className="btn">
                  Edit
                </Link>
                <button className="btn" onClick={() => handleSetHighlight(playlist)} disabled={busyId === playlist.id}>
                  {busyId === playlist.id ? "Working…" : "Set highlight"}
                </button>
                <button
                  className="btn btn-danger"
                  onClick={() => setConfirmDelete(playlist)}
                  disabled={busyId === playlist.id}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {confirmDelete && (
        <div className="delete-modal-backdrop">
          <div className="delete-modal">
            <h3>Delete playlist?</h3>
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
