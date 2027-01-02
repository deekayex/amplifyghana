import { auth } from "@/firebase/firebase";

const GENERATE_SOCIAL_IMAGE_URL =
  "https://us-central1-amplify-ghana.cloudfunctions.net/generateSocialImage";
const BACKFILL_SOCIAL_IMAGES_URL =
  "https://us-central1-amplify-ghana.cloudfunctions.net/backfillSocialImages";

async function authedFetch(url) {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in.");
  const token = await user.getIdToken();
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || `Request failed (${response.status})`);
  }
  return body;
}

// Fire-and-forget: a social preview image is a nice-to-have, never worth
// blocking or failing an article save over.
export function requestSocialImage(category, articleId) {
  const url = `${GENERATE_SOCIAL_IMAGE_URL}?category=${encodeURIComponent(
    category
  )}&articleId=${encodeURIComponent(articleId)}`;
  authedFetch(url).catch((error) => {
    console.error("Error requesting social image generation:", error);
  });
}

// The backend streams newline-delimited JSON progress events rather than
// a single response at the end, since a full backfill can take minutes
// and `onProgress` is how the caller shows a live progress bar/ETA.
export async function runSocialImageBackfill(onProgress) {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in.");
  const token = await user.getIdToken();
  const response = await fetch(BACKFILL_SOCIAL_IMAGES_URL, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${response.status})`);
  }

  let lastProgress = null;
  const trackProgress = (event) => {
    if (event.type === "progress") lastProgress = event;
    onProgress?.(event);
  };

  if (!response.body) {
    // Streaming isn't supported in this environment - fall back to
    // waiting for the whole (still newline-delimited) body at once.
    const text = await response.text();
    return finalizeBackfill(consumeLines(text, trackProgress, () => {}), lastProgress);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    result = consumeLines(buffer, trackProgress, (rest) => (buffer = rest)) ?? result;
  }

  return finalizeBackfill(result, lastProgress);
}

// The stream can close without ever sending a "done" event, e.g. if the
// connection is cut mid-run - fall back to whatever progress was last
// reported instead of treating an otherwise-successful run as a hard
// failure with no information.
function finalizeBackfill(result, lastProgress) {
  if (result) return result;
  if (lastProgress) {
    return {
      processed: lastProgress.processed ?? 0,
      skipped: lastProgress.skipped ?? 0,
      failed: [],
      incomplete: true,
    };
  }
  throw new Error("Backfill ended unexpectedly.");
}

// Parses any complete `\n`-terminated lines out of `buffer`, dispatching
// each event and returning the final result if a "done" event was seen.
// Leftover (incomplete) text is handed back via `setBuffer`.
function consumeLines(buffer, onProgress, setBuffer) {
  let result;
  let newlineIndex;
  while ((newlineIndex = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, newlineIndex);
    buffer = buffer.slice(newlineIndex + 1);
    if (!line.trim()) continue;
    const event = JSON.parse(line);
    if (event.type === "error") {
      throw new Error(event.error || "Backfill failed.");
    } else if (event.type === "done") {
      result = event;
    } else {
      onProgress?.(event);
    }
  }
  setBuffer(buffer);
  return result;
}
