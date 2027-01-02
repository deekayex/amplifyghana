"use client";
import React, { useEffect, useState } from "react";
import { getIdTokenResult, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { auth } from "@/firebase/firebase";
import "./login.css";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) return;
      // Only redirect signed-in admins — anything else would loop against
      // AdminShell's own redirect back to "/" for non-admin users.
      const idTokenResult = await getIdTokenResult(user);
      if (idTokenResult.claims.admin) window.location.href = "/dashboard";
    });
    return () => unsubscribe();
  }, []);

  const login = async (e) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const idTokenResult = await getIdTokenResult(credential.user, true);
      if (idTokenResult.claims.admin) {
        window.location.href = "/dashboard";
      } else {
        await signOut(auth);
        setError("Signed in, but this account does not have admin access (no admin claim set in Firebase Auth).");
      }
    } catch (err) {
      console.error(err);
      setError(`Login failed: ${err.code || err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={login}>
        <img src="/admin-logo.png" alt="Amplify GH Admin" className="login-logo" />
        <h1 className="login-title">Sign in</h1>
        <label className="login-label">
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="login-input"
            required
            suppressHydrationWarning
          />
        </label>
        <label className="login-label">
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="login-input"
            required
            suppressHydrationWarning
          />
        </label>
        {error && <p className="login-error">{error}</p>}
        <button
          type="submit"
          className="login-submit"
          disabled={isSubmitting}
          suppressHydrationWarning
        >
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </div>
  );
}
