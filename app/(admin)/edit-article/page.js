"use client";
import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { database, storage } from "@/firebase/firebase";
import { TinyEditor } from "@/components/textEditor/Editor";
import { useAdminData } from "@/context/AdminDataContext";
import { requestSocialImage } from "@/lib/mediaService";
import "../../forms.css";

function EditArticleForm() {
  const searchParams = useSearchParams();
  const { articles: articlesResource } = useAdminData();
  const section = searchParams.get("section");
  const id = searchParams.get("id");

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [image, setImage] = useState(null);
  const [currentImageUrl, setCurrentImageUrl] = useState("");
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!section || !id) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const snap = await getDoc(doc(database, section, id));
        if (!snap.exists()) {
          setNotFound(true);
        } else {
          const data = snap.data();
          setTitle(data.title || "");
          setSummary(data.summary || "");
          setContent(data.content || "");
          setCurrentImageUrl(data.image || "");
        }
      } catch (error) {
        console.error("Error loading article:", error);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [section, id]);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    setImage(file || null);
    setPreview(file ? URL.createObjectURL(file) : null);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      alert("Add a title before saving.");
      return;
    }
    setSaving(true);
    try {
      let imageUrl = currentImageUrl;
      if (image) {
        const storageRef = ref(storage, "article_images/" + image.name);
        await uploadBytes(storageRef, image);
        imageUrl = await getDownloadURL(storageRef);
      }

      await updateDoc(doc(database, section, id), {
        title,
        summary,
        content,
        image: imageUrl,
      });

      articlesResource.mutate((prev) => ({
        ...prev,
        articles: prev.articles.map((a) =>
          a.id === id && a.section === section ? { ...a, title, summary, content, image: imageUrl } : a
        ),
      }));

      if (image) {
        requestSocialImage(section, id);
      }

      alert("Article updated successfully!");
      window.location.href = "/posts";
    } catch (error) {
      console.error("Error updating article:", error);
      alert("Error updating article.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="empty-state">Loading article…</p>;
  if (notFound) return <p className="empty-state">Article not found.</p>;

  return (
    <div className="step-panel step-panel-wide">
      <h2>Edit article</h2>

      <label className="field-label">
        Title
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="field-input" />
      </label>

      <label className="field-label">
        Image
        <input type="file" accept="image/*" onChange={handleImageChange} className="field-input" />
      </label>
      {(preview || currentImageUrl) && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={preview || currentImageUrl} alt="" className="image-preview-box" />
      )}

      <label className="field-label">
        Summary
        <textarea
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          className="field-input field-textarea"
        />
      </label>

      <label className="field-label">Content</label>
      <TinyEditor value={content} onChange={setContent} />

      <div className="step-actions">
        <button onClick={handleSave} className="btn btn-primary" disabled={saving}>
          {saving ? "Saving..." : "Save changes"}
        </button>
        <button onClick={() => (window.location.href = "/posts")} className="btn" disabled={saving}>
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function EditArticlePage() {
  return (
    <Suspense fallback={<p className="empty-state">Loading…</p>}>
      <EditArticleForm />
    </Suspense>
  );
}
