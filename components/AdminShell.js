"use client";
import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { onAuthStateChanged, getIdTokenResult, signOut } from "firebase/auth";
import { auth } from "@/firebase/firebase";
import "./AdminShell.css";

const NAV_LINKS = [
  { href: "/dashboard", label: "Dashboards" },
  { href: "/posts", label: "Manage Posts" },
  { href: "/create-posts", label: "Create Posts" },
  { href: "/update-playlist", label: "Update Playlists" },
  { href: "/manage-playlists", label: "Manage Playlists" },
  { href: "/featured-ad", label: "Featured Ad" },
  { href: "/messages", label: "Messages" },
  { href: "/maintenance", label: "Maintenance" },
];

const EXTRA_TITLES = {
  "/edit-article": "Edit Article",
  "/edit-playlist": "Edit Playlist",
};

const AdminShell = ({ children }) => {
  const [status, setStatus] = useState("checking"); // checking | authorized | denied
  const pathname = usePathname();
  const router = useRouter();
  const title =
    NAV_LINKS.find((link) => link.href === pathname)?.label ?? EXTRA_TITLES[pathname] ?? "Amplify GH Admin";

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setStatus("denied");
        router.replace("/");
        return;
      }
      try {
        const idTokenResult = await getIdTokenResult(user);
        if (idTokenResult.claims.admin) {
          setStatus("authorized");
        } else {
          setStatus("denied");
          router.replace("/");
        }
      } catch (error) {
        console.error("Error checking admin status:", error);
        setStatus("denied");
        router.replace("/");
      }
    });

    return () => unsubscribe();
  }, [router]);

  const handleSignOut = async () => {
    if (!window.confirm("Are you sure you want to sign out?")) return;
    try {
      await signOut(auth);
      router.push("/");
    } catch (error) {
      console.error("Error signing out", error);
    }
  };

  if (status !== "authorized") {
    return <div className="admin-gate">Checking access…</div>;
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-brand">
          <img src="/admin-logo.png" alt="Amplify GH Admin" className="admin-sidebar-logo" />
        </div>
        <nav className="admin-nav">
          {NAV_LINKS.map((link) => {
            const isActive = pathname === link.href;
            return (
              <a
                key={link.href}
                href={link.href}
                className={`admin-nav-link ${isActive ? "active" : ""}`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <h1 className="admin-topbar-title">{title}</h1>
          <button onClick={handleSignOut} className="admin-sign-out">
            Sign out
          </button>
        </header>
        <main className="admin-content">
          <div key={pathname} className="page-transition">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminShell;
