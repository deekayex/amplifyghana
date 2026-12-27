"use client";
import { useEffect, useState } from "react";
import "./CookieConsentBanner.css";

export const COOKIE_CONSENT_KEY = "cookie-consent";
export const COOKIE_CONSENT_CHANGE_EVENT = "cookie-consent-change";

export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!stored) setVisible(true);
  }, []);

  const choose = (value) => {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, value);
    window.dispatchEvent(new Event(COOKIE_CONSENT_CHANGE_EVENT));
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="cookie-consent-banner">
      <p className="cookie-consent-text">
        We use cookies to understand how visitors use this site. Declining
        does not affect your ability to browse the site.
      </p>
      <div className="cookie-consent-actions">
        <button
          type="button"
          className="cookie-consent-decline"
          onClick={() => choose("declined")}
        >
          Decline
        </button>
        <button
          type="button"
          className="cookie-consent-accept"
          onClick={() => choose("accepted")}
        >
          Accept
        </button>
      </div>
    </div>
  );
}
