"use client";
import React, { useEffect, useState } from "react";
import { addDoc, collection, getDocs, setDoc } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { database, storage } from "@/firebase/firebase";
import { useAdminData } from "@/context/AdminDataContext";
import "../../forms.css";
import "../../skeletons.css";

const initialFeature = { title: "", image: null, link: "" };

export default function FeaturedAd() {
  const { featuredAd: featuredAdResource } = useAdminData();
  const [featuredAd, setFeaturedAd] = useState(initialFeature);
  const [currentImageUrl, setCurrentImageUrl] = useState("");
  const [preview, setPreview] = useState(null);
  const [seeded, setSeeded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    featuredAdResource.load();
  }, [featuredAdResource]);

  useEffect(() => {
    if (featuredAdResource.loaded && !seeded) {
      const data = featuredAdResource.data;
      if (data) {
        setFeaturedAd({ title: data.title || "", link: data.link || "", image: null });
        setCurrentImageUrl(data.imageUrl || "");
      }
      setSeeded(true);
    }
  }, [featuredAdResource.loaded, featuredAdResource.data, seeded]);

  const loading = !featuredAdResource.loaded;

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFeaturedAd((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (e) => {
    const image = e.target.files[0];
    setFeaturedAd((prev) => ({ ...prev, image }));
    setPreview(image ? URL.createObjectURL(image) : null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setSaving(true);
    try {
      let imageUrl = currentImageUrl;
      if (featuredAd.image) {
        const storageRef = ref(storage, "highlight/" + featuredAd.image.name);
        await uploadBytes(storageRef, featuredAd.image);
        imageUrl = await getDownloadURL(storageRef);
      } else if (!currentImageUrl) {
        alert("Please choose an image.");
        setSaving(false);
        return;
      }

      const highlightsCollectionRef = collection(database, "FeaturedAd");
      const querySnapshot = await getDocs(highlightsCollectionRef);

      const payload = { title: featuredAd.title, link: featuredAd.link, imageUrl };

      if (querySnapshot.empty) {
        await addDoc(highlightsCollectionRef, payload);
      } else {
        await setDoc(querySnapshot.docs[0].ref, payload);
      }

      featuredAdResource.invalidate();

      alert("Featured ad saved!");
      setCurrentImageUrl(imageUrl);
      setFeaturedAd((prev) => ({ ...prev, image: null }));
      setPreview(null);
    } catch (error) {
      console.error("Error saving featured ad:", error);
      alert("Error saving featured ad.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="step-panel skeleton" style={{ height: 420 }} />;
  }

  return (
      <form onSubmit={handleSubmit} className="step-panel">
        <h2>{currentImageUrl ? "Edit featured ad" : "Feature ad"}</h2>

        <div
          className="image-preview"
          style={{ backgroundImage: `url(${preview || currentImageUrl})` }}
        >
          {!preview && !currentImageUrl && <span>No image selected</span>}
        </div>

        <label className="field-label">
          Image
          <input
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            required={!currentImageUrl}
            className="field-input"
          />
        </label>

        <label className="field-label">
          Title
          <input
            type="text"
            name="title"
            value={featuredAd.title}
            onChange={handleInputChange}
            required
            placeholder="Ad title"
            className="field-input"
          />
        </label>

        <label className="field-label">
          Link
          <input
            type="text"
            name="link"
            value={featuredAd.link}
            onChange={handleInputChange}
            required
            placeholder="https://..."
            className="field-input"
          />
        </label>

        <div className="step-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
  );
}
