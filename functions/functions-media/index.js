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
  const response = await fetch(imageUrl);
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

    const results = { processed: 0, skipped: 0, failed: [] };

    try {
      for (const category of ARTICLE_CATEGORIES) {
        const snap = await admin.firestore().collection(category).get();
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
        }
      }

      res.status(200).json(results);
    } catch (error) {
      // Unlike a per-article failure (caught above and recorded in
      // `results.failed`), this is an error outside that loop (e.g. the
      // collection read itself) - without this, it would otherwise crash
      // past any response being sent at all.
      console.error("Error running social image backfill:", error);
      res.status(500).json({
        error: `Backfill failed: ${error.message || error}`,
        partial: results,
      });
    }
  }
);
