"use client";
import { useEffect, useState } from "react";
import { runSocialImageBackfill } from "@/lib/mediaService";
import { deleteEasterEggMessages } from "@/lib/messagesService";
import { useAdminData } from "@/context/AdminDataContext";
import "../../forms.css";

function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
}

export default function MaintenancePage() {
  const { messages: messagesResource } = useAdminData();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState(null); // { done, total }
  const [startedAt, setStartedAt] = useState(null);
  const [elapsed, setElapsed] = useState(0);

  const [deletingEasterEgg, setDeletingEasterEgg] = useState(false);
  const [easterEggResult, setEasterEggResult] = useState(null);
  const [easterEggError, setEasterEggError] = useState(null);

  // The backfill can take minutes with no other feedback in between, so
  // tick a visible stopwatch while it's running rather than leaving the
  // button as the only sign anything is happening.
  useEffect(() => {
    if (!running || !startedAt) return;
    const interval = setInterval(() => setElapsed(Date.now() - startedAt), 250);
    return () => clearInterval(interval);
  }, [running, startedAt]);

  const handleRunBackfill = async () => {
    setRunning(true);
    setError(null);
    setResult(null);
    setProgress(null);
    setStartedAt(Date.now());
    setElapsed(0);
    try {
      const data = await runSocialImageBackfill((event) => {
        if (event.type === "start") {
          setProgress({ done: 0, total: event.total });
        } else if (event.type === "progress") {
          setProgress({ done: event.done, total: event.total });
        }
      });
      setResult(data);
    } catch (err) {
      console.error("Error running social image backfill:", err);
      setError(err.message || "Failed to run backfill.");
    } finally {
      setRunning(false);
    }
  };

  const handleDeleteEasterEgg = async () => {
    setDeletingEasterEgg(true);
    setEasterEggError(null);
    setEasterEggResult(null);
    try {
      const count = await deleteEasterEggMessages();
      setEasterEggResult(count);
      // The Messages page's resource is cached session-wide and won't
      // reflect this delete on its own - force it to refetch next visit.
      messagesResource.invalidate();
    } catch (err) {
      console.error("Error deleting easter-egg messages:", err);
      setEasterEggError(err.message || "Failed to delete messages.");
    } finally {
      setDeletingEasterEgg(false);
    }
  };

  return (
    <div className="step-panel">
      <h2>Regenerate social preview images</h2>
      <p>
        Generates a properly-sized (1200×630) social preview image for every
        article that has a source image, and updates each article&apos;s
        <code>socialImage</code> field. Safe to run more than once.
      </p>

      <div className="step-actions">
        <button
          onClick={handleRunBackfill}
          className="btn btn-primary"
          disabled={running}
        >
          {running ? "Running…" : "Run backfill"}
        </button>
      </div>

      {running && (
        <div>
          {progress && progress.total > 0 ? (
            <>
              <div className="progress-bar-track">
                <div
                  className="progress-bar-fill"
                  style={{ width: `${(progress.done / progress.total) * 100}%` }}
                />
              </div>
              <p className="progress-label">
                {progress.done} / {progress.total} articles ·{" "}
                {formatDuration(elapsed)} elapsed
                {progress.done > 0 && progress.done < progress.total && (
                  <>
                    {" "}
                    · ~
                    {formatDuration(
                      (elapsed / progress.done) * (progress.total - progress.done)
                    )}{" "}
                    remaining
                  </>
                )}
              </p>
            </>
          ) : (
            <p className="progress-label">Starting… {formatDuration(elapsed)} elapsed</p>
          )}
        </div>
      )}

      {error && <p className="error-message">{error}</p>}

      {result && (
        <p>
          {result.incomplete && (
            <>
              The connection ended before the run finished - these are the
              counts as of the last update received, it may not have covered
              every article. Safe to run again.
              <br />
            </>
          )}
          Processed: {result.processed}, Skipped (no image): {result.skipped}
          {result.failed?.length > 0 && (
            <>
              , Failed: {result.failed.length}
              <br />
              {result.failed.map((f) => (
                <span key={`${f.category}-${f.id}`}>
                  {f.category}/{f.id}: {f.error}
                  <br />
                </span>
              ))}
            </>
          )}
        </p>
      )}

      <h2>Delete easter-egg messages</h2>
      <p>
        Deletes every message whose content is &quot;gods of death love
        apples&quot;, ignoring case and stray whitespace - these are hidden
        from the Messages page and can&apos;t be deleted from there.
      </p>

      <div className="step-actions">
        <button
          onClick={handleDeleteEasterEgg}
          className="btn btn-primary"
          disabled={deletingEasterEgg}
        >
          {deletingEasterEgg ? "Deleting…" : "Delete"}
        </button>
      </div>

      {easterEggError && <p className="error-message">{easterEggError}</p>}
      {easterEggResult !== null && <p>Deleted {easterEggResult} message(s).</p>}
    </div>
  );
}
