const { onRequest } = require("firebase-functions/v2/https");
const { randomUUID } = require("crypto");
const admin = require("firebase-admin");
const sharp = require("sharp");

admin.initializeApp();

const SOCIAL_WIDTH = 1200;
const SOCIAL_HEIGHT = 630;
const ARTICLE_CATEGORIES = ["news", "editors-picks"];

const ALLOWED_ORIGIN = "https://amplify-gh-admin.web.app";
// `next dev` falls back to 3001, 3002, etc. when 3000 is taken, so allow any
// localhost port rather than hardcoding one.
const LOCALHOST_ORIGIN_RE = /^http:\/\/localhost:\d+$/;

function isAllowedOrigin(origin) {
  return origin === ALLOWED_ORIGIN || LOCALHOST_ORIGIN_RE.test(origin || "");
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (isAllowedOrigin(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
  }
  res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
}

async function verifyAdmin(req) {
  const authHeader = req.headers.authorization || "";
  const match = authHeader.match(/^Bearer (.+)$/);
  if (!match) return null;

  try {
    const decoded = await admin.auth().verifyIdToken(match[1]);
    return decoded.admin === true ? decoded : null;
  } catch (error) {
    console.error("Failed to verify ID token:", error);
    return null;
  }
}

async function buildSocialImage(category, articleId, imageUrl) {
  // A stuck/slow source image would otherwise hang this step indefinitely,
  // which during a backfill risks stalling the streamed response long
  // enough for an idle connection to be dropped upstream.
  const response = await fetch(imageUrl, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) {
    throw new Error(`Failed to download source image (${response.status})`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());

  const resized = await sharp(buffer)
    .resize(SOCIAL_WIDTH, SOCIAL_HEIGHT, { fit: "cover", position: "attention" })
    .jpeg({ quality: 85 })
    .toBuffer();

  const destPath = `article_images/social/${category}-${articleId}.jpg`;
  const bucket = admin.storage().bucket();
  const file = bucket.file(destPath);
  const token = randomUUID();

  await file.save(resized, {
    contentType: "image/jpeg",
    metadata: {
      metadata: { firebaseStorageDownloadTokens: token },
    },
  });

  const encodedPath = encodeURIComponent(destPath);
  return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodedPath}?alt=media&token=${token}`;
}

async function processArticle(category, articleId) {
  const docRef = admin.firestore().collection(category).doc(articleId);
  const snap = await docRef.get();
  if (!snap.exists) throw new Error("Article not found.");

  const data = snap.data();
  if (!data.image) return { skipped: true, reason: "No source image." };

  const socialImage = await buildSocialImage(category, articleId, data.image);
  await docRef.update({ socialImage });
  return { skipped: false, socialImage };
}

exports.generateSocialImage = onRequest(
  { timeoutSeconds: 120, memory: "512MiB" },
  async (req, res) => {
    applyCors(req, res);
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }

    const caller = await verifyAdmin(req);
    if (!caller) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }

    const category = String(req.query.category || req.body?.category || "");
    const articleId = String(req.query.articleId || req.body?.articleId || "");
    if (!category || !articleId) {
      res.status(400).json({ error: "category and articleId are required." });
      return;
    }

    try {
      const result = await processArticle(category, articleId);
      res.status(200).json(result);
    } catch (error) {
      console.error("Error generating social image:", error);
      res.status(500).json({ error: error.message || "Failed to generate social image." });
    }
  }
);

exports.backfillSocialImages = onRequest(
  // Gen 2's max (3600s) rather than the old Gen 1 cap (540s) - processing
  // every article's image sequentially can run long, and a bare timeout
  // kills the connection mid-response with no body, which the browser
  // reports as a generic "Failed to fetch" instead of a readable error.
  { timeoutSeconds: 3600, memory: "512MiB" },
  async (req, res) => {
    applyCors(req, res);
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }

    const caller = await verifyAdmin(req);
    if (!caller) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }

    // Stream newline-delimited JSON progress events instead of a single
    // response at the end - a full backfill can take minutes, and the
    // client has no other way to show how far along it is.
    res.status(200);
    res.set("Content-Type", "application/x-ndjson");
    const write = (event) => res.write(`${JSON.stringify(event)}\n`);

    const results = { processed: 0, skipped: 0, failed: [] };

    try {
      const snapshots = await Promise.all(
        ARTICLE_CATEGORIES.map(async (category) => ({
          category,
          snap: await admin.firestore().collection(category).get(),
        }))
      );
      const total = snapshots.reduce((sum, { snap }) => sum + snap.size, 0);
      write({ type: "start", total });

      let done = 0;
      for (const { category, snap } of snapshots) {
        for (const docSnap of snap.docs) {
          try {
            const outcome = await processArticle(category, docSnap.id);
            if (outcome.skipped) {
              results.skipped += 1;
            } else {
              results.processed += 1;
            }
          } catch (error) {
            console.error(`Failed for ${category}/${docSnap.id}:`, error);
            results.failed.push({ category, id: docSnap.id, error: error.message });
          }
          done += 1;
          // Cumulative counts ride along on every progress event (not just
          // the final "done") so the client can still report an accurate
          // summary if the connection is cut before "done" is ever sent.
          write({
            type: "progress",
            done,
            total,
            category,
            id: docSnap.id,
            processed: results.processed,
            skipped: results.skipped,
            failedCount: results.failed.length,
          });
        }
      }

      write({ type: "done", ...results });
    } catch (error) {
      // Unlike a per-article failure (caught above and recorded in
      // `results.failed`), this is an error outside that loop (e.g. the
      // collection read itself) - without this, it would otherwise crash
      // past any response being sent at all. The status is already 200
      // by this point (streaming started), so the error has to travel as
      // an event rather than a status code.
      console.error("Error running social image backfill:", error);
      write({ type: "error", error: error.message || String(error), partial: results });
    } finally {
      res.end();
    }
  }
);
