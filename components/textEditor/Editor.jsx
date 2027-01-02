import React, { useRef, useState } from "react";
import { Editor } from "@tinymce/tinymce-react";

export function TinyEditor({ value, onChange }) {
  const editorRef = useRef(null);
  const [, setImageAlt] = useState("");

  const handleContentChange = (content) => {
    if (onChange) {
      onChange(content);
    }
  };

  const handleNodeChange = (e) => {
    if (e.element.nodeName === "IMG") {
      setImageAlt(e.element.alt);
    }
  };

  return (
    <Editor
      apiKey="upzlvpyzyxwa2ruk88onayhmb7zk3vv4nsmtbx3svwmwwrqf"
      onInit={(evt, editor) => {
        editorRef.current = editor;
        editor.on("NodeChange Change", handleNodeChange);
      }}
      value={value}
      onEditorChange={handleContentChange}
      init={{
        height: 500,
        placeholder: "Type the article contents here.",
        plugins: [
          "advlist", "autolink", "lists", "link", "charmap", "preview",
          "anchor", "searchreplace", "visualblocks", "code", "fullscreen",
          "insertdatetime", "media", "table", "code", "help", "wordcount", "image",
        ],
        toolbar:
          "undo redo | " +
          "bold italic underline forecolor backcolor | " +
          "blocks fontfamily fontsize | " +
          "alignleft aligncenter alignright alignjustify | " +
          "bullist numlist outdent indent | " +
          "removeformat | help | link image charmap emoticons | " +
          "hr pagebreak | searchreplace | fullscreen",
        automatic_uploads: true,
        file_picker_types: "image",
        file_picker_callback: function (cb) {
          const input = document.createElement("input");
          input.setAttribute("type", "file");
          input.setAttribute("accept", "image/*");

          input.onchange = function () {
            const file = this.files[0];

            const reader = new FileReader();
            reader.onload = function () {
              const id = "blobid" + new Date().getTime();
              const blobCache = editorRef.current.editorUpload.blobCache;
              const base64 = reader.result.split(",")[1];
              const blobInfo = blobCache.create(id, file, base64);
              blobCache.add(blobInfo);

              cb(blobInfo.blobUri(), { title: file.name });
            };
            reader.readAsDataURL(file);
          };

          input.click();
        },
        content_style: "body { font-family: Helvetica, Arial, sans-serif; font-size: 14px }",
      }}
    />
  );
}
