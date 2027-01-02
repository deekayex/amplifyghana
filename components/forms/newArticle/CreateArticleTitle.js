import React from "react";

const CreateArticleTitle = ({ title, onTitleChange, onNext }) => (
  <div className="step-panel">
    <h2>Step 1: Article Title</h2>
    <label className="field-label">
      <input
        type="text"
        value={title}
        onChange={(e) => onTitleChange(e.target.value)}
        placeholder="Article title"
        className="field-input"
      />
    </label>
    <div className="step-actions">
      <button onClick={onNext} className="btn btn-primary">
        Next
      </button>
    </div>
  </div>
);

export default CreateArticleTitle;
