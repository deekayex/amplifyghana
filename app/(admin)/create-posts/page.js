"use client";
import { collection, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { useState } from "react";
import CreateArticleContents from "@/components/forms/newArticle/CreateArticleContents";
import CreateArticleSummary from "@/components/forms/newArticle/CreateArticleSummary";
import CreateArticleTitle from "@/components/forms/newArticle/CreateArticleTitle";
import { database, storage } from "@/firebase/firebase";
import { useAdminData } from "@/context/AdminDataContext";
import { requestSocialImage } from "@/lib/mediaService";
import "../../forms.css";

const CreateArticleForm = ({ onSave, onCancel }) => {
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [image, setImage] = useState(null);
  const [selectedSection, setSelectedSection] = useState("news");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  const handleNext = () => {
    if (step === 1 && title.trim() === "") {
      alert("Add a title before continuing.");
      return;
    }
    if (step === 2 && (summary.trim() === "" || !image || selectedSection.trim() === "")) {
      alert("Fill in the summary, section, and image before continuing.");
      return;
    }
    setStep(step + 1);
  };

  const handlePrevious = () => setStep(step - 1);

  const handleSave = async () => {
    if (content.trim() === "") {
      alert("Add article content before saving.");
      return;
    }
    setSaving(true);
    try {
      await onSave({ title, summary, image, selectedSection, content });
      alert("New article created successfully!");
      setStep(1);
      setTitle("");
      setSummary("");
      setImage(null);
      setSelectedSection("news");
      setContent("");
    } catch (error) {
      console.error("Error creating new article", error);
      alert("Error creating new article.");
    } finally {
      setSaving(false);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return <CreateArticleTitle title={title} onTitleChange={setTitle} onNext={handleNext} />;
      case 2:
        return (
          <CreateArticleSummary
            title={title}
            summary={summary}
            onSummaryChange={setSummary}
            onImageChange={setImage}
            onSectionChange={(e) => setSelectedSection(e.target.value)}
            onNext={handleNext}
            onPrevious={handlePrevious}
          />
        );
      case 3:
        return (
          <CreateArticleContents
            content={content}
            onContentChange={setContent}
            onSave={handleSave}
            onPrevious={handlePrevious}
            onCancel={onCancel}
            saving={saving}
          />
        );
      default:
        return null;
    }
  };

  return <div className="create-article-form">{renderStep()}</div>;
};

export default function CreatePosts() {
  const { articles: articlesResource } = useAdminData();
  const handleCancel = () => {};

  const handleSaveNewArticle = async (newArticleData) => {
    const { title, summary, content, image, selectedSection } = newArticleData;

    let collectionName;
    if (selectedSection === "news") {
      collectionName = "news";
    } else if (selectedSection === "editors-picks") {
      collectionName = "editors-picks";
    } else {
      throw new Error("Invalid section selected!");
    }

    const storageRef = ref(storage, "article_images/" + image.name);
    await uploadBytes(storageRef, image);
    const downloadURL = await getDownloadURL(storageRef);

    const customDocId = title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-");

    await setDoc(doc(collection(database, collectionName), customDocId), {
      title,
      summary,
      content,
      image: downloadURL,
      timestamp: serverTimestamp(),
      datePublished: serverTimestamp(),
    });

    articlesResource.invalidate();
    requestSocialImage(collectionName, customDocId);
  };

  return <CreateArticleForm onSave={handleSaveNewArticle} onCancel={handleCancel} />;
}
