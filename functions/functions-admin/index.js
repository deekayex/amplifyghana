const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { BetaAnalyticsDataClient } = require("@google-analytics/data");

admin.initializeApp();

const analyticsDataClient = new BetaAnalyticsDataClient();

// GA4 property ID (the numeric id from GA4 Admin > Property Settings), not the
// Measurement ID (G-XXXXXXXXXX). Set via `firebase functions:config` or a
// functions/functions-admin/.env file as GA4_PROPERTY_ID=123456789.
const GA4_PROPERTY_ID = process.env.GA4_PROPERTY_ID;

const ALLOWED_ORIGIN = "https://amplify-gh-admin.web.app";
// `next dev` falls back to 3001, 3002, etc. when 3000 is taken, so allow any
// localhost port rather than hardcoding one.
const LOCALHOST_ORIGIN_RE = /^http:\/\/localhost:\d+$/;

function isAllowedOrigin(origin) {
  return origin === ALLOWED_ORIGIN || LOCALHOST_ORIGIN_RE.test(origin || "");
}

// Each range is a comparison window at a given granularity, not a single
// running total: "weekly" compares the last 8 days to each other, "monthly"
// compares the last 12 months to each other, "yearly" compares calendar
// years to each other starting at 2027 (the year this comparison view was
// introduced - earlier years are still in "alltime").
function getStartDate(range) {
  const now = new Date();
  switch (range) {
    case "daily":
      return "today";
    case "weekly":
      return "8daysAgo";
    case "monthly": {
      // First day of the month 11 months ago, so together with the current
      // (partial) month that's 12 months of data, one bucket per month.
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
      const year = start.getUTCFullYear();
      const month = String(start.getUTCMonth() + 1).padStart(2, "0");
      return `${year}-${month}-01`;
    }
    case "yearly":
      return "2027-01-01";
    case "alltime":
      // The GA4 Data API rejects any startDate before 2015-08-14 with a 400 -
      // this is deliberately a few days after that so rounding/timezone
      // can't push it back over the line.
      return "2015-08-20";
    default:
      return null;
  }
}

// Hourly buckets for "today" (~24 points); daily buckets for the weekly
// comparison; monthly buckets for the trailing-12-months comparison;
// yearly buckets for the year-to-year comparison and all-time (so a 10-year
// range doesn't chart thousands of individual days).
const TIME_SERIES_DIMENSION = {
  daily: "dateHour",
  weekly: "date",
  monthly: "yearMonth",
  yearly: "year",
  alltime: "yearMonth",
};

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const DAY_NAMES = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];

function formatTimeLabel(dimension, value) {
  if (dimension === "dateHour") {
    return `${value.slice(8, 10)}:00`;
  }
  if (dimension === "yearMonth") {
    return `${MONTH_NAMES[Number(value.slice(4, 6)) - 1]} ${value.slice(0, 4)}`;
  }
  if (dimension === "year") {
    return value;
  }
  // "date": YYYYMMDD - used only by "weekly", so include the weekday name.
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(4, 6)) - 1;
  const day = Number(value.slice(6, 8));
  const dayName = DAY_NAMES[new Date(Date.UTC(year, month, day)).getUTCDay()];
  return `${dayName}, ${MONTH_NAMES[month]} ${day}`;
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (isAllowedOrigin(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
  }
  res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  // Analytics should always reflect the latest GA4 data, never a cached
  // response from the browser or an intermediate proxy.
  res.set("Cache-Control", "no-store");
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

function rowsToObjects(response, dimensionKey, metricKey) {
  if (!response.rows) return [];
  return response.rows.map((row) => ({
    [dimensionKey]: row.dimensionValues[0].value,
    [metricKey]: Number(row.metricValues[0].value),
  }));
}

// Plain-English descriptions of GA4's default channel groups, for a
// non-technical reader hovering over the Traffic sources list.
const CHANNEL_DEFINITIONS = {
  "Direct": "Typed the URL, used a bookmark, or their app/browser didn't pass along where they came from.",
  "Organic Search": "Found the page in an unpaid search engine result, like Google or Bing.",
  "Organic Social": "Clicked a shared link on a social media app or site (not a paid ad).",
  "Paid Search": "Clicked a paid/sponsored search engine ad.",
  "Paid Social": "Clicked a paid ad on a social media platform.",
  "Referral": "Clicked a link on another website (not a search engine or social platform).",
  "Email": "Clicked a tracked link inside an email.",
  "Affiliates": "Came through an affiliate or partner link.",
  "Display": "Clicked a banner or display ad.",
  "Audio": "Came from an audio ad or podcast link.",
  "SMS": "Clicked a link sent via text message.",
  "Mobile Push Notifications": "Tapped a push notification from an app.",
  "Unassigned": "Google Analytics couldn't determine where this visit came from.",
};

// Maps GA4's raw `sessionSource` domains (within the Organic/Paid Social
// channels) to a human-friendly platform name, so the dashboard reads
// "Facebook" instead of "l.facebook.com" or "lm.facebook.com".
function mapSourceToPlatform(source) {
  const s = String(source || "").toLowerCase();
  if (s.includes("facebook") || s === "fb" || s === "m.me") return "Facebook";
  if (s.includes("instagram")) return "Instagram";
  if (s === "t.co" || s.includes("twitter") || s.includes("x.com")) return "X (Twitter)";
  if (s.includes("whatsapp") || s === "wa.me") return "WhatsApp";
  if (s.includes("reddit")) return "Reddit";
  if (s.includes("linkedin")) return "LinkedIn";
  if (s.includes("tiktok")) return "TikTok";
  if (s.includes("pinterest")) return "Pinterest";
  if (s === "t.me" || s.includes("telegram")) return "Telegram";
  if (s.includes("youtube")) return "YouTube";
  if (s.includes("snapchat")) return "Snapchat";
  if (s.includes("quora")) return "Quora";
  if (s.includes("threads")) return "Threads";
  if (!source || s === "(direct)") return "Other";
  return source.charAt(0).toUpperCase() + source.slice(1);
}

exports.getAnalytics = onRequest(async (req, res) => {
  applyCors(req, res);

  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }

  if (!GA4_PROPERTY_ID) {
    res.status(500).json({ error: "GA4_PROPERTY_ID is not configured." });
    return;
  }

  const admin_ = await verifyAdmin(req);
  if (!admin_) {
    res.status(403).json({ error: "Forbidden." });
    return;
  }

  const range = String(req.query.range || "monthly");
  const startDate = getStartDate(range);
  if (!startDate) {
    res.status(400).json({ error: `Unknown range "${range}".` });
    return;
  }

  const dateRanges = [{ startDate, endDate: "today" }];
  const property = `properties/${GA4_PROPERTY_ID}`;
  const timeDimension = TIME_SERIES_DIMENSION[range];

  try {
    const [totalsReport, countryReport, pageReport, timeSeriesReport, channelReport, socialSourceReport] =
      await Promise.all([
        analyticsDataClient.runReport({
          property,
          dateRanges,
          metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
        }),
        analyticsDataClient.runReport({
          property,
          dateRanges,
          dimensions: [{ name: "country" }],
          metrics: [{ name: "activeUsers" }],
          orderBys: [
            { metric: { metricName: "activeUsers" }, desc: true },
          ],
          limit: 10,
        }),
        analyticsDataClient.runReport({
          property,
          dateRanges,
          dimensions: [{ name: "pagePath" }],
          metrics: [{ name: "screenPageViews" }],
          orderBys: [
            { metric: { metricName: "screenPageViews" }, desc: true },
          ],
          limit: 10,
        }),
        analyticsDataClient.runReport({
          property,
          dateRanges,
          dimensions: [{ name: timeDimension }],
          metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
          orderBys: [{ dimension: { dimensionName: timeDimension } }],
        }),
        analyticsDataClient.runReport({
          property,
          dateRanges,
          dimensions: [{ name: "sessionDefaultChannelGroup" }],
          metrics: [{ name: "activeUsers" }],
          orderBys: [
            { metric: { metricName: "activeUsers" }, desc: true },
          ],
          limit: 8,
        }),
        analyticsDataClient.runReport({
          property,
          dateRanges,
          dimensions: [{ name: "sessionDefaultChannelGroup" }, { name: "sessionSource" }],
          metrics: [{ name: "activeUsers" }],
          dimensionFilter: {
            filter: {
              fieldName: "sessionDefaultChannelGroup",
              inListFilter: { values: ["Organic Social", "Paid Social"] },
            },
          },
          orderBys: [
            { metric: { metricName: "activeUsers" }, desc: true },
          ],
          limit: 25,
        }),
      ]);

    const totalsRow = totalsReport[0].rows?.[0];
    const totalVisits = totalsRow ? Number(totalsRow.metricValues[0].value) : 0;
    const totalPageViews = totalsRow ? Number(totalsRow.metricValues[1].value) : 0;

    const timeSeries = (timeSeriesReport[0].rows || []).map((row) => ({
      label: formatTimeLabel(timeDimension, row.dimensionValues[0].value),
      visits: Number(row.metricValues[0].value),
      pageViews: Number(row.metricValues[1].value),
    }));

    const trafficSources = rowsToObjects(channelReport[0], "channel", "visits").map(
      (row) => ({ ...row, definition: CHANNEL_DEFINITIONS[row.channel] || null })
    );

    const socialPlatformTotals = new Map();
    for (const row of socialSourceReport[0].rows || []) {
      const platform = mapSourceToPlatform(row.dimensionValues[1].value);
      const visits = Number(row.metricValues[0].value);
      socialPlatformTotals.set(platform, (socialPlatformTotals.get(platform) || 0) + visits);
    }
    const socialPlatforms = [...socialPlatformTotals.entries()]
      .map(([platform, visits]) => ({ platform, visits }))
      .sort((a, b) => b.visits - a.visits);

    res.status(200).json({
      range,
      totalVisits,
      totalPageViews,
      byCountry: rowsToObjects(countryReport[0], "country", "visits"),
      byPage: rowsToObjects(pageReport[0], "path", "views"),
      timeSeries,
      trafficSources,
      socialPlatforms,
    });
  } catch (error) {
    console.error("Error querying GA4 Data API:", error);
    res
      .status(500)
      .json({ error: `Failed to fetch analytics: ${error.message || error}` });
  }
});
