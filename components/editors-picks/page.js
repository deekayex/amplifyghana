"use client";
// import newspaper from "/public/newspaper-folded.png";
import { collection, getCountFromServer, getDocs, limit, orderBy, query, startAfter } from "@firebase/firestore";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { database } from "../../firebase/firebase";

function EditorsPicks({ totalPagesCount }) {
  const [editorsArticles, setEditorsArticles] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [lastVisible, setLastVisible] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(totalPagesCount || 1);
  const [fetchedPages, setFetchedPages] = useState(new Set());
  const [fetchError, setFetchError] = useState(null);
  const [loadedImageIds, setLoadedImageIds] = useState(new Set());
  const articlesPerPage = 6;

   const fetchArticles = useCallback(
     async (page = 1) => {
       if (fetchedPages.has(page)) return; // Skip if already fetched
 
       setIsLoading(true);
       setFetchError(null);

       try {
         const editorsCollection = collection(database, "editors-picks");
         const articlesQuery = query(
           editorsCollection,
           orderBy("timestamp", "desc"),
           limit(articlesPerPage)
         );
         let editorsQuery = articlesQuery;
         if (page > 1 && lastVisible[page - 1]) {
           editorsQuery = query(
             editorsQuery,
             startAfter(lastVisible[page - 1])
           );
         }
 
         const editorsSnapshot = await getDocs(editorsQuery);
         const articles = editorsSnapshot.docs.map((doc) => ({
           id: doc.id,
           ...doc.data(),
         }));
 
         const lastVisibleDoc =
           editorsSnapshot.docs[editorsSnapshot.docs.length - 1] || null;
         setLastVisible((prevMap) => ({
           ...prevMap,
           [page]: lastVisibleDoc,
         }));
 
         setEditorsArticles((prevArticles) => {
           const newArticles = articles.filter(
             (article) =>
               !prevArticles.some((prevArticle) => prevArticle.id === article.id)
           );
           return [...prevArticles, ...newArticles];
         });
 
         setFetchedPages((prevSet) => new Set(prevSet).add(page));
       } catch (error) {
         console.error("Error fetching articles:", error);
         setFetchError("Failed to fetch articles. Please try again.");
 
         setFetchedPages((prevSet) => {
           const updatedSet = new Set(prevSet);
           updatedSet.delete(page);
           return updatedSet;
         });
 
       } finally {
         setIsLoading(false);
       }
     },
     [fetchedPages, lastVisible]
   );
 
   useEffect(() => {
     const initialize = async () => {
       const editorsCollection = collection(database, "editors-picks");
       const countSnapshot = await getCountFromServer(editorsCollection);
       const totalArticles = countSnapshot.data().count;
       setTotalPages(Math.ceil(totalArticles / articlesPerPage));
 
       fetchArticles(1);
     };
 
     initialize();
   }, [fetchArticles]);
 
   useEffect(() => {
     fetchArticles(currentPage);
   }, [currentPage, fetchArticles]);

   // Once a page lands, silently prefetch the next one in the background
   // so paging forward feels instant instead of waiting on a fresh fetch.
   useEffect(() => {
     if (fetchedPages.size === 0) return;

     const highestFetchedPage = Array.from(fetchedPages).reduce(
       (max, page) => Math.max(max, page),
       0
     );
     const nextPage = highestFetchedPage + 1;

     if (nextPage <= totalPages && !fetchedPages.has(nextPage)) {
       fetchArticles(nextPage);
     }
   }, [fetchedPages, totalPages, fetchArticles]);
 
   const handleNextPage = () => {
     setCurrentPage((prevPage) => prevPage + 1);
   };
 
   const handlePrevPage = () => {
     setCurrentPage((prevPage) => Math.max(prevPage - 1, 1));
   };

     const totalArticles = editorsArticles.length;
     const startIndex = (currentPage - 1) * articlesPerPage;
     const endIndex = Math.min(startIndex + articlesPerPage, totalArticles);
     const currentArticles = editorsArticles.slice(startIndex, endIndex);
     // Only reflects whether THIS page's data has landed — background
     // prefetching of other pages must not flicker the one being viewed.
     const showSkeleton = !fetchedPages.has(currentPage);

     const markImageLoaded = (articleId) =>
       setLoadedImageIds((prev) =>
         prev.has(articleId) ? prev : new Set(prev).add(articleId)
       );

  return (
    <>
    <div className="page-header">
      <Image
        src= '/newspaper-folded.png'
        alt="Editors icon"
        className="news-icon"
        width={10}
        height={10}
        unoptimized
        priority
      />
      <h1>Editor's Picks</h1>
    </div>

    <div className="flex-contents">
    
        <div className="page-contents">
        {fetchError && <p className="fetch-error">{fetchError}</p>}
        {showSkeleton &&
          Array.from({ length: articlesPerPage }).map((_, i) => (
            <div key={`skeleton-${i}`} className="news-row">
              <div className="content-card content-card-skeleton" />
            </div>
          ))}
        {!showSkeleton &&
          currentArticles.map((article, rowIndex) => (
            <div key={rowIndex} className="news-row">
              <Link
                href={`editors-picks/${article.id}`}
                key={rowIndex}
                prefetch
              >
                <div className="content-card">
                  {article.image && (
                    <img
                      src={article.image}
                      alt=""
                      loading="lazy"
                      className={`content-card-image ${
                        loadedImageIds.has(article.id) ? "loaded" : ""
                      }`}
                      onLoad={() => markImageLoaded(article.id)}
                      onError={() => markImageLoaded(article.id)}
                    />
                  )}
                  <div className="content-text">
                    <h2 className="content-text-header">{article.title}</h2>
                    <p className="content-text-body">{article.summary}</p>
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </div>

    </div>
    <div className="pagination">
      <button
        onClick={handlePrevPage}
        disabled={currentPage === 1}
        className="page-button"
      >
        Back
      </button>
      <span className="page-number">
        Page {currentPage} of {totalPages}
      </span>
      <button
        onClick={handleNextPage}
        disabled={currentPage === totalPages}
        className="page-button"
      >
        Next
      </button>
    </div>
    </>
  );
}

export default EditorsPicks;
