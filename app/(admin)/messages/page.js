"use client";
import React, { useEffect, useState } from "react";
import { useAdminData } from "@/context/AdminDataContext";
import "../../admin-list.css";
import "../../skeletons.css";
import "./messages.css";

const UNKNOWN_MONTH = "Unknown date";

const groupByMonth = (messages) => {
  const sorted = [...messages].sort((a, b) => {
    const aTime = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const bTime = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return bTime - aTime;
  });

  const groups = [];
  const indexByMonth = new Map();

  sorted.forEach((message) => {
    const date = message.timestamp ? new Date(message.timestamp) : null;
    const monthLabel =
      date && !isNaN(date)
        ? date.toLocaleDateString("en-US", { year: "numeric", month: "long" })
        : UNKNOWN_MONTH;

    if (!indexByMonth.has(monthLabel)) {
      indexByMonth.set(monthLabel, groups.length);
      groups.push({ monthLabel, messages: [] });
    }
    groups[indexByMonth.get(monthLabel)].messages.push(message);
  });

  return groups;
};

export default function MessagesPage() {
  const { messages: messagesResource } = useAdminData();
  const [search, setSearch] = useState("");
  const [openMonths, setOpenMonths] = useState(() => new Set());

  useEffect(() => {
    messagesResource.load();
  }, [messagesResource]);

  const messages = messagesResource.data ?? [];
  const loading = messagesResource.loading && messagesResource.data === null;

  useEffect(() => {
    if (messagesResource.data && openMonths.size === 0) {
      const allGroups = groupByMonth(messagesResource.data);
      if (allGroups.length > 0) {
        setOpenMonths(new Set([allGroups[0].monthLabel]));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messagesResource.data]);

  const filteredMessages = messages.filter((message) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return [message.message, message.senderName, message.email, message.contactNumber]
      .filter(Boolean)
      .some((field) => String(field).toLowerCase().includes(term));
  });

  const groups = groupByMonth(filteredMessages);

  const toggleMonth = (monthLabel) => {
    setOpenMonths((prev) => {
      const next = new Set(prev);
      if (next.has(monthLabel)) {
        next.delete(monthLabel);
      } else {
        next.add(monthLabel);
      }
      return next;
    });
  };

  return (
    <>
      <div className="list-toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Search messages, names, emails…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <ul className="message-list">
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="message-card skeleton skeleton-row" />
          ))}
        </ul>
      ) : groups.length > 0 ? (
        groups.map((group) => {
          const isOpen = openMonths.has(group.monthLabel);
          return (
            <div key={group.monthLabel} className="message-group">
              <button
                type="button"
                className="message-group-title"
                onClick={() => toggleMonth(group.monthLabel)}
              >
                <span className={`message-group-arrow ${isOpen ? "open" : ""}`}>▸</span>
                {group.monthLabel}
                <span className="message-group-count">{group.messages.length}</span>
              </button>
              {isOpen && (
                <ul className="message-list">
                  {group.messages.map((message) => (
                    <li key={message.id} className="message-card">
                      <p className="message-body">{message.message}</p>
                      <p className="message-meta">
                        <strong>{message.senderName}</strong>
                        {message.email && <span> · {message.email}</span>}
                        {message.contactNumber && <span> · {message.contactNumber}</span>}
                      </p>
                      {message.timestamp && (
                        <p className="message-timestamp">
                          {new Date(message.timestamp).toLocaleString("en-US", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })
      ) : (
        <p>No messages found.</p>
      )}
    </>
  );
}
