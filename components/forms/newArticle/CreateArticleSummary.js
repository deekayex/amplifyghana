import React, { useState } from "react";

const CreateArticleSummary = ({
  title,
  summary,
  onSummaryChange,
  onImageChange,
  onSectionChange,
  onNext,
  onPrevious,
}) => {
  const [imagePreview, setImagePreview] = useState(null);

  const handleImageChange = (e) => {
    const selectedImage = e.target.files[0];
    if (!selectedImage) return;

    setImagePreview(URL.createObjectURL(selectedImage));
    onImageChange(selectedImage);
  };

  return (
    <div className="step-panel">
      <h2>Step 2: Article Details</h2>
      <p className="step-panel-title">{title}</p>

      <label className="field-label">
        Section
        <select onChange={onSectionChange} required className="field-input">
          <option value="news">News</option>
          <option value="editors-picks">Editors Picks</option>
        </select>
      </label>

      <label className="field-label">
        Image
        <input type="file" accept="image/*" onChange={handleImageChange} className="field-input" />
      </label>
      {imagePreview && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={imagePreview} alt="Preview" className="image-preview-box" />
      )}

      <label className="field-label">
        Summary
        <textarea
          value={summary}
          onChange={(e) => onSummaryChange(e.target.value)}
          placeholder="Article summary"
          className="field-input field-textarea"
        />
      </label>

      <div className="step-actions">
        <button onClick={onPrevious} className="btn">
          Previous
        </button>
        <button onClick={onNext} className="btn btn-primary">
          Next
        </button>
      </div>
    </div>
  );
};

export default CreateArticleSummary;
