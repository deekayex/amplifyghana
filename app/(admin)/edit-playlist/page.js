"use client";
import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { database, storage } from "@/firebase/firebase";
import { useAdminData } from "@/context/AdminDataContext";
import "../../forms.css";

function EditPlaylistForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { playlists: playlistsResource } = useAdminData();
  const id = searchParams.get("id");

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [form, setForm] = useState({ title: "", link: "", summary: "" });
  const [currentImages, setCurrentImages] = useState({ playlist: "", highlight: "" });
  const [newImages, setNewImages] = useState({ playlistImage: null, highlightImage: null });
  const [previews, setPreviews] = useState({ playlist: null, highlight: null });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const snap = await getDoc(doc(database, "playlists", id));
        if (!snap.exists()) {
          setNotFound(true);
        } else {
          const data = snap.data();
          setForm({ title: data.title || "", link: data.link || "", summary: data.summary || "" });
          setCurrentImages({ playlist: data.image || "", highlight: data.highlightImage || "" });
        }
      } catch (error) {
        console.error("Error loading playlist:", error);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleImage = (field) => (e) => {
    const file = e.target.files[0];
    setNewImages({ ...newImages, [field]: file || null });
    setPreviews({
      ...previews,
      [field === "playlistImage" ? "playlist" : "highlight"]: file ? URL.createObjectURL(file) : null,
    });
  };

  const uploadImage = async (file, folder) => {
    const storageRef = ref(storage, `${folder}/${Date.now()}-${file.name}`);
    await uploadBytes(storageRef, file);
    return getDownloadURL(storageRef);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const [playlistImageURL, highlightImageURL] = await Promise.all([
        newImages.playlistImage ? uploadImage(newImages.playlistImage, "playlist_images") : currentImages.playlist,
        newImages.highlightImage
          ? uploadImage(newImages.highlightImage, "playlist_highlight_images")
          : currentImages.highlight,
      ]);

      await updateDoc(doc(database, "playlists", id), {
        title: form.title,
        link: form.link,
        summary: form.summary,
        image: playlistImageURL,
        highlightImage: highlightImageURL,
      });

      playlistsResource.mutate((prev) =>
        prev.map((p) =>
          p.id === id
            ? { ...p, title: form.title, link: form.link, summary: form.summary, image: playlistImageURL, highlightImage: highlightImageURL }
            : p
        )
      );

      alert("Playlist updated successfully!");
      router.push("/manage-playlists");
    } catch (err) {
      console.error(err);
      alert("Error updating playlist");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="empty-state">Loading playlist…</p>;
  if (notFound) return <p className="empty-state">Playlist not found.</p>;

  return (
    <form onSubmit={handleSubmit} className="step-panel">
      <h2>Edit playlist</h2>

      <label className="field-label">
        Title
        <input
          name="title"
          value={form.title}
          onChange={handleChange}
          required
          disabled={saving}
          className="field-input"
        />
      </label>

      <label className="field-label">
        Link
        <input
          name="link"
          value={form.link}
          onChange={handleChange}
          required
          disabled={saving}
          className="field-input"
        />
      </label>

      <label className="field-label">
        Summary
        <textarea
          name="summary"
          value={form.summary}
          onChange={handleChange}
          required
          disabled={saving}
          className="field-input field-textarea"
        />
      </label>

      <div className="upload-divider">
        <hr />
        <span>Playlist image</span>
        <hr />
      </div>
      <div className="form-field">
        <div
          className="image-preview"
          style={{ backgroundImage: `url(${previews.playlist || currentImages.playlist})` }}
        />
        <div className="upload-box" onClick={() => document.getElementById("edit-playlist-img").click()}>
          <span className="upload-label">Click to replace</span>
          <span className="upload-hint">PNG, JPG up to 10MB</span>
          <input
            id="edit-playlist-img"
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={handleImage("playlistImage")}
          />
        </div>
      </div>

      <div className="upload-divider">
        <hr />
        <span>Highlight image</span>
        <hr />
      </div>
      <div className="form-field">
        <div
          className="image-preview"
          style={{ backgroundImage: `url(${previews.highlight || currentImages.highlight})` }}
        />
        <div className="upload-box" onClick={() => document.getElementById("edit-highlight-img").click()}>
          <span className="upload-label">Click to replace</span>
          <span className="upload-hint">PNG, JPG up to 10MB</span>
          <input
            id="edit-highlight-img"
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={handleImage("highlightImage")}
          />
        </div>
      </div>

      <div className="step-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving..." : "Save changes"}
        </button>
        <button type="button" className="btn" onClick={() => router.push("/manage-playlists")} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function EditPlaylistPage() {
  return (
    <Suspense fallback={<p className="empty-state">Loading…</p>}>
      <EditPlaylistForm />
    </Suspense>
  );
}
