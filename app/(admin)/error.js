"use client";

export default function AdminError({ error, reset }) {
  return (
    <div style={{ padding: "2rem" }}>
      <h2>Something went wrong loading this page.</h2>
      <pre style={{ whiteSpace: "pre-wrap", color: "#c0392b" }}>
        {error?.message || String(error)}
      </pre>
      <button onClick={() => reset()} className="btn">
        Try again
      </button>
    </div>
  );
}
