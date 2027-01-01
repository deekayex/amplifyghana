import { database } from "@/firebase/firebase";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";
import { cache } from "react";
import type { Metadata } from "next";
import ClientArticle from "./ClientArticle";
import ScrollToTopOnMount from "@/components/ScrollToTop";

type Props = {
  params: Promise<{ category: string; articleId: string }>; // async params
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type Article = {
  title: string;
  summary: string;
  image: string;
  socialImage: string;
  author: string;
  datePublished: string;
  content: string;
};

const baseUrl = "https://amplifyghana.com";
const defaultShareImage =
  "https://ucarecdn.com/04cd01ca-f483-421d-acad-b64ab26cd7f1/sharelogo.png";

// Utility to serialize Firestore document
function serializeArticle(data: any): Article {
  return {
    title: data.title || "",
    summary: data.summary || "",
    image: data.image || "",
    socialImage: data.socialImage || "",
    author: data.author || "Amplify Ghana",
    // Older articles only ever got a `timestamp` field; `datePublished` was
    // added later and isn't backfilled, so fall back rather than defaulting
    // to "now" (matches the fallback already used in SearchModal.js).
    datePublished: data.datePublished?.toDate
      ? data.datePublished.toDate().toISOString()
      : data.timestamp?.toDate
      ? data.timestamp.toDate().toISOString()
      : new Date().toISOString(),
    content: data.content || "",
  };
}

// Cached so generateMetadata and the page component share a single Firestore read per request
const getArticle = cache(async (category: string, articleId: string) => {
  const articleRef = doc(database, category, decodeURIComponent(articleId));
  const articleSnap = await getDoc(articleRef);
  return articleSnap.exists() ? serializeArticle(articleSnap.data()) : null;
});

function stripHtml(html: string) {
  return html.replace(/<[^>]*>/g, "").trim();
}

// Long article titles get cut off (and look broken) on social cards, so
// social-facing titles are trimmed at a word boundary; the on-page <h1> and
// <title> always show the full, untruncated title.
function truncateForSocial(title: string, maxLength = 65) {
  if (title.length <= maxLength) return title;
  const cut = title.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : maxLength).trim()}…`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, articleId } = await params;
  const article = await getArticle(category, articleId);

  if (!article) {
    return { title: "Article not found | Amplify Ghana" };
  }

  const articleUrl = `${baseUrl}/${category}/${articleId}`;
  const description =
    stripHtml(article.summary || article.content).slice(0, 200) ||
    "Read the latest from Amplify Ghana.";
  const socialTitle = truncateForSocial(article.title);
  const image = article.socialImage || article.image || defaultShareImage;
  // Only the generated social image is guaranteed to be exactly 1200x630 —
  // declaring the wrong dimensions is worse than omitting them.
  const imageDimensions = article.socialImage
    ? { width: 1200, height: 630 }
    : {};

  return {
    title: `${article.title} | Amplify Ghana`,
    description,
    alternates: { canonical: articleUrl },
    openGraph: {
      siteName: "Amplify Ghana",
      locale: "en_GH",
      title: socialTitle,
      description,
      url: articleUrl,
      type: "article",
      publishedTime: article.datePublished,
      authors: [article.author],
      images: [{ url: image, alt: article.title, ...imageDimensions }],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [{ url: image, alt: article.title }],
    },
  };
}

export default async function ArticlePage({ params, searchParams }: Props) {
  const { category, articleId } = await params; // unwrap async params
  const sp = await searchParams;
  const debugMwUa = sp.__debug_mw_ua;

  // Fetch article (cached, shared with generateMetadata) and ads in parallel
  const [article, adsSnap] = await Promise.all([
    getArticle(category, articleId),
    getDocs(collection(database, "FeaturedAd")),
  ]);

  if (!article) {
    return <div>Article not found</div>;
  }

  const ads = !adsSnap.empty ? [adsSnap.docs[0].data()] : [];

  const articleUrl = `${baseUrl}/${category}/${articleId}`;
  const image = article.socialImage || article.image || defaultShareImage;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description:
      stripHtml(article.summary || article.content).slice(0, 200) ||
      "Read the latest from Amplify Ghana.",
    image: [image],
    datePublished: article.datePublished,
    dateModified: article.datePublished,
    author: [{ "@type": "Person", name: article.author }],
    publisher: {
      "@type": "Organization",
      name: "Amplify Ghana",
      logo: { "@type": "ImageObject", url: `${baseUrl}/logo.png` },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
  };

  return (
    <div className="article-page">
      <div data-debug-mw-ua={debugMwUa ?? "<missing>"} style={{ display: "none" }} />
      <ScrollToTopOnMount />
      <div className="spacer" />
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Pass data to client component */}
      <ClientArticle article={article} featuredAdElements={ads} />
    </div>
  );
}
