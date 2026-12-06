"use client";

import * as React from "react";
import { AppShell } from "@/components/AppShell";

interface EventItem {
  id: string;
  title: string;
  organizer: string;
  location: string;
  mode: string;
  starts_at: string;
  description: string;
  registration_url: string;
  tags: string[];
}

export default function EventsPage() {
  const [items, setItems] = React.useState<EventItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [q, setQ] = React.useState("");

  const loadEvents = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/events?${params.toString()}`);
      const data = (await res.json()) as { items?: EventItem[] };
      setItems(data.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [q]);

  React.useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  return (
    <AppShell active="events">
      <div className="hero-sm">
        <div className="container">
          <p className="eyebrow">Events</p>
          <h1>Career events &amp; workshops</h1>
          <p className="lead">
            Upcoming hackathons, career fairs, and skill-building sessions.
          </p>
          <div className="toolbar">
            <div className="field">
              <label htmlFor="evt-q">Search</label>
              <input
                id="evt-q"
                type="search"
                placeholder="Event title, organizer, location, or tag..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="container">
        {loading ? (
          <p className="muted">Loading events...</p>
        ) : !items.length ? (
          <div className="empty">No upcoming events found right now.</div>
        ) : (
          <div className="grid">
            {items.map((item) => (
              <article key={item.id} className="card">
                <div className="meta">
                  <span className="tag accent">{item.mode}</span>
                  <span className="tag">
                    {new Date(item.starts_at).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </div>
                <h3>{item.title}</h3>
                <p>
                  <strong>{item.organizer}</strong> · {item.location}
                </p>
                <p>{item.description}</p>
                <div className="actions">
                  <a
                    className="btn primary"
                    href={item.registration_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Register
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
