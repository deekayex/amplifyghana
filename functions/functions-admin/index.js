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

const RANGE_START_DATE = {
  daily: "today",
  weekly: "7daysAgo",
  monthly: "30daysAgo",
  yearly: "365daysAgo",
  // The GA4 Data API rejects any startDate before 2015-08-14 with a 400 -
  // this is deliberately a few days after that so rounding/timezone can't
  // push it back over the line.
  alltime: "2015-08-20",
};

// Hourly buckets for "today" (~24 points); daily buckets for week/month
// (<=31 points); monthly buckets for year/all-time so a 10-year range
// doesn't chart thousands of individual days.
const TIME_SERIES_DIMENSION = {
  daily: "dateHour",
  weekly: "date",
  monthly: "date",
  yearly: "yearMonth",
  alltime: "yearMonth",
};

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function formatTimeLabel(dimension, value) {
  if (dimension === "dateHour") {
    return `${value.slice(8, 10)}:00`;
  }
  if (dimension === "yearMonth") {
    return `${MONTH_NAMES[Number(value.slice(4, 6)) - 1]} ${value.slice(0, 4)}`;
  }
  // "date": YYYYMMDD
  return `${MONTH_NAMES[Number(value.slice(4, 6)) - 1]} ${Number(value.slice(6, 8))}`;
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
  const startDate = RANGE_START_DATE[range];
  if (!startDate) {
    res.status(400).json({ error: `Unknown range "${range}".` });
    return;
  }

  const dateRanges = [{ startDate, endDate: "today" }];
  const property = `properties/${GA4_PROPERTY_ID}`;
  const timeDimension = TIME_SERIES_DIMENSION[range];

  try {
    const [totalsReport, countryReport, pageReport, timeSeriesReport, channelReport] =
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
      ]);

    const totalsRow = totalsReport[0].rows?.[0];
    const totalVisits = totalsRow ? Number(totalsRow.metricValues[0].value) : 0;
    const totalPageViews = totalsRow ? Number(totalsRow.metricValues[1].value) : 0;

    const timeSeries = (timeSeriesReport[0].rows || []).map((row) => ({
      label: formatTimeLabel(timeDimension, row.dimensionValues[0].value),
      visits: Number(row.metricValues[0].value),
      pageViews: Number(row.metricValues[1].value),
    }));

    res.status(200).json({
      range,
      totalVisits,
      totalPageViews,
      byCountry: rowsToObjects(countryReport[0], "country", "visits"),
      byPage: rowsToObjects(pageReport[0], "path", "views"),
      timeSeries,
      trafficSources: rowsToObjects(channelReport[0], "channel", "visits"),
    });
  } catch (error) {
    console.error("Error querying GA4 Data API:", error);
    res
      .status(500)
      .json({ error: `Failed to fetch analytics: ${error.message || error}` });
  }
});
