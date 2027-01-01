import EditorsPicks from "@/components/editors-picks/page";
import News from "@/components/news/News";
import { database } from "@/firebase/firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  getCountFromServer,
} from "@firebase/firestore";
function serializeFirebaseDocument(doc) {
  // Assuming doc is a document fetched from Firestore
  const data = doc.data();

  // Firestore Timestamp objects have a `toJSON` method, which React's
  // Server->Client serialization rejects. Convert every Timestamp field
  // (not just `timestamp` - e.g. `datePublished`) to a plain ISO string.
  const serialized: any = {};
  for (const [key, value] of Object.entries(data) as [string, any][]) {
    serialized[key] = value?.toDate ? value.toDate().toISOString() : value;
  }

  // Preserve the original richer shape consumers may rely on for `timestamp`.
  if (data.timestamp?.toDate) {
    serialized.timestamp = {
      seconds: data.timestamp.seconds,
      nanoseconds: data.timestamp.nanoseconds,
      isoString: data.timestamp.toDate().toISOString(),
      milliseconds: data.timestamp.toMillis(),
    };
  }

  return serialized;
}
export const revalidate = 60;


export const fetchHighlightedNews = async () => {
  try {
    const highlightedArticleDoc = await getDoc(
      doc(database, "highlighted", "highlightedNews")
    );
    const highlightedArticleData = highlightedArticleDoc.data();

    if (highlightedArticleData) {
      return highlightedArticleData.articleId;
    }
  } catch (error) {
    console.error("Error fetching highlighted article", error);
    return null;
  }
};

// Function to fetch all news articles
export const fetchNewsData = async (database, page = 1) => {
  "use server";
  try {
    const articlesPerPage = 6;
    const newsCollection = collection(database, "news");
    // const totalArticlesQuery = await getDocs(newsCollection);
    // const totalArticlesCount = totalArticlesQuery.size;
    // const totalPagesCount = Math.ceil(totalArticlesCount / articlesPerPage);
    const newsQuery = query(
      newsCollection,
      orderBy("timestamp", "desc"),
      limit(articlesPerPage)
    );
    const snapshot = await getCountFromServer(newsCollection);

    const totalArticlesCount = snapshot.data().count;
    const totalPagesCount = Math.ceil(totalArticlesCount / articlesPerPage);

    const newsSnapshot = await getDocs(newsQuery);
    const articles = newsSnapshot.docs.map((doc) => ({
      id: doc.id,
      // ...doc.data(),
      ...serializeFirebaseDocument(doc),
    }));
    return [articles, totalPagesCount];
  } catch (error) {
    console.error("Error fetching news articles", error);
    return [];
  }
};
export default async function NewsEditor() {
  const [newsArticles, totalPagesCount] = await fetchNewsData(database);
  return (
    <>
      <section className="news-container" id="news">
        <News
          initialNewsArticles={newsArticles}
          totalPagesCount={totalPagesCount}
        />
        </section>

      <section className="editor-page" id="editors-pick">
        <EditorsPicks totalPagesCount={totalPagesCount} />
        </section>
    </>
  );
}
