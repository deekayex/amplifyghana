import React from "react";
import { TinyEditor } from "../../textEditor/Editor";

const CreateArticleContents = ({ content, onContentChange, onSave, onPrevious, onCancel, saving }) => (
  <div className="step-panel step-panel-wide">
    <h2>Step 3: Article Content</h2>
    <TinyEditor value={content} onChange={onContentChange} />
    <div className="step-actions">
      <button onClick={onPrevious} className="btn" disabled={saving}>
        Previous
      </button>
      <button onClick={onSave} className="btn btn-primary" disabled={saving}>
        {saving ? "Saving…" : "Save"}
      </button>
      <button onClick={onCancel} className="btn" disabled={saving}>
        Cancel
      </button>
    </div>
  </div>
);

export default CreateArticleContents;
