"use client";
import MenuIcon from "@mui/icons-material/Menu";
import SearchIcon from "@mui/icons-material/Search";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import "./navbar.css";
import Image from "next/image";
import SearchModal from "./search/SearchModal";

function Navbar() {
  const [activeSection, setActiveSection] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchAnchorLeft, setSearchAnchorLeft] = useState(0);
  const searchButtonRef = useRef(null);
  const params = useParams();

  useEffect(() => {
    const section = window.location.hash.substring(1);
    setActiveSection(section);
  }, [params]);

  const toggleMenu = () => {
    setMenuOpen(!menuOpen);
  };

  const closeMenu = () => {
    setMenuOpen(false);
  };

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (menuOpen && !event.target.closest(".nav")) {
        closeMenu();
      }
    };

    document.addEventListener("click", handleOutsideClick);

    return () => {
      document.removeEventListener("click", handleOutsideClick);
    };
  }, [menuOpen]);

  const openSearchModal = () => {
    closeMenu();
    const rect = searchButtonRef.current?.getBoundingClientRect();
    if (rect) setSearchAnchorLeft(rect.left);
    setSearchModalOpen(true);
  };

  return (
    <nav className="nav">
      <div className="nav-small-menu">
        <Link
          href="/"
          aria-label="link-to-home-page"
          className="home-link"
          prefetch
        >
       <Image
          src="/amplifyghlogo.png"
          alt="Amplify logo"
          className="amplify-logo"
          onClick={closeMenu}
          width={0}
          height={0}
          sizes="100vw"
          style={{ width: '100%', height: 'auto' }}
        />
        </Link>

        <div className="menu-icon" onClick={toggleMenu}>
          <MenuIcon fontSize="large" />
        </div>
      </div>

      <ul className={`nav__menu ${menuOpen ? "nav__active" : ""}`}>
        <li className="nav__item nav__search-item">
          <button
            ref={searchButtonRef}
            type="button"
            className="nav-search__toggle"
            aria-label="Search articles and playlists"
            onClick={openSearchModal}
          >
            <SearchIcon style={{ fontSize: 28, transform: "scaleX(-1)" }} />
          </button>
        </li>

        <li className="nav__item">
          <Link
            href="/#news"
            className={`nav__link ${
              activeSection === "news" ? "nav_active" : ""
            }`}
            aria-label="link-to-news-page"
            onClick={() => {
              closeMenu();
              scrollToTop();
            }}
            prefetch
          >
            NEWS
          </Link>
        </li>

        <li className="nav__item">
          <Link
            href="/#editors-pick"
            className={`nav__link ${
              activeSection === "editors-pick" ? "nav_active" : ""
            }`}
            aria-label="link-to-editors-page"
            onClick={() => {
              closeMenu();
              scrollToTop();
            }}
            prefetch
          >
            EDITOR'S PICKS
          </Link>
        </li>

        <li className="nav__item">
          <Link
            href="/playlists#playlists"
            className={`nav__link ${
              activeSection === "playlists" ? "nav_active" : ""
            }`}
            aria-label="link-to-playlists-page"
            onClick={closeMenu}
            prefetch
          >
            PLAYLISTS
          </Link>
        </li>

        <li className="nav__item">
          <Link
            href="/submissions#submissions"
            className={`nav__link ${
              activeSection === "submissions" ? "nav_active" : ""
            }`}
            aria-label="link-to-submissions-page"
            onClick={closeMenu}
            prefetch
          >
            SUBMISSIONS
          </Link>
        </li>

        <li className="nav__item">
          <Link
            href="/about#about"
            className={`nav__link ${
              activeSection === "about" ? "nav_active" : ""
            }`}
            aria-label="link-to-about-page"
            onClick={closeMenu}
            prefetch
          >
            ABOUT US
          </Link>
        </li>
      </ul>

      <SearchModal
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        anchorLeft={searchAnchorLeft}
      />
    </nav>
  );
}

export default Navbar;
