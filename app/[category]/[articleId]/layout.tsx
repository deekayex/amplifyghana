import { ReactNode, Suspense } from "react";
import { headers } from "next/headers";
import ArticleLoadingFallback from "./ArticleLoadingFallback";

// Next's own htmlLimitedBots mechanism (which forces a blocking render for
// crawler user agents so generateMetadata's tags land in <head> instead of
// streaming into <body>) isn't honored on Firebase App Hosting - its runtime
// adapter predates that feature. We replicate the same UA check ourselves so
// the fix doesn't depend on the hosting adapter's Next.js version support.
// Regex copied verbatim from Next.js's own default HTML_LIMITED_BOT_UA_RE.
const HTML_LIMITED_BOT_UA_RE =
  /[\w-]-Google|Google-[\w-]|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight/i;

interface LayoutProps {
  children: ReactNode;
}

export default async function ArticleLayout({ children }: LayoutProps) {
  const userAgent = (await headers()).get("user-agent") || "";
  const isBot = HTML_LIMITED_BOT_UA_RE.test(userAgent);
  // TEMPORARY - remove once we've confirmed headers() resolves the real
  // request UA in production under Firebase App Hosting's adapter.
  const debug = <div data-debug-ua={userAgent} data-debug-bot={String(isBot)} style={{ display: "none" }} />;

  if (isBot) {
    return (
      <>
        {debug}
        {children}
      </>
    );
  }

  return (
    <>
      {debug}
      <Suspense fallback={<ArticleLoadingFallback />}>{children}</Suspense>
    </>
  );
}
