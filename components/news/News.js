"use client";
import {
  collection,
  getDocs,
  orderBy,
  query,
  limit,
  startAfter,
  getCountFromServer,
} from "@firebase/firestore";
import Image from "next/image";
import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { database } from "../../firebase/firebase";
import "./News.css";

const News = ({ initialNewsArticles, totalPagesCount }) => {
  const [newsArticles, setNewsArticles] = useState(initialNewsArticles || []);
  const [isLoading, setIsLoading] = useState(false);
  const [lastVisible, setLastVisible] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(totalPagesCount || 1);
  const [fetchedPages, setFetchedPages] = useState(
    () => new Set(initialNewsArticles?.length ? [1] : [])
  );
  const [fetchError, setFetchError] = useState(null);
  const [loadedImageIds, setLoadedImageIds] = useState(new Set());

  const articlesPerPage = 6;



  const fetchArticles = useCallback(
    async (page = 1) => {
      if (fetchedPages.has(page)) return; // Skip if already fetched

      setIsLoading(true);
      setFetchError(null);

      try {
        const newsCollection = collection(database, "news");
        const articlesQuery = query(
          newsCollection,
          orderBy("timestamp", "desc"),
          limit(articlesPerPage)
        );
        let newsQuery = articlesQuery;
        if (page > 1 && lastVisible[page - 1]) {
          newsQuery = query(
            newsQuery,
            startAfter(lastVisible[page - 1])
          );
        }

        const newsSnapshot = await getDocs(newsQuery);
        const articles = newsSnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        const lastVisibleDoc =
          newsSnapshot.docs[newsSnapshot.docs.length - 1] || null;

        setLastVisible((prevMap) => ({
          ...prevMap,
          [page]: lastVisibleDoc,
        }));

        setNewsArticles((prevArticles) => {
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
      const newsCollection = collection(database, "news");
      const countSnapshot = await getCountFromServer(newsCollection);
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
  
   const totalArticles = newsArticles.length;
    const startIndex = (currentPage - 1) * articlesPerPage;
    const endIndex = Math.min(startIndex + articlesPerPage, totalArticles);
    const currentArticles = newsArticles.slice(startIndex, endIndex);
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
              alt="News icon"
              className="news-icon"
              width={10}
              height={10}
              unoptimized
              priority
            />
            <h1>NEWS</h1>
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
                    <Link href={`news/${article.id}`} key={rowIndex} prefetch>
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
  };
  
  export default News;
  
