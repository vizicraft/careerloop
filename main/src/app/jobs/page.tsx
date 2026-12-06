"use client";

import * as React from "react";
import { AppShell } from "@/components/AppShell";

interface JobItem {
  id: string;
  title: string;
  company: string;
  location: string;
  type: "job" | "internship";
  work_mode: string;
  description: string;
  apply_url: string;
  tags: string[];
}

export default function JobsPage() {
  const [items, setItems] = React.useState<JobItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [q, setQ] = React.useState("");
  const [type, setType] = React.useState("");

  const loadJobs = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (type) params.set("type", type);
      const res = await fetch(`/api/jobs?${params.toString()}`);
      const data = (await res.json()) as { items?: JobItem[] };
      setItems(data.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [q, type]);

  React.useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  return (
    <AppShell active="jobs">
      <div className="hero-sm">
        <div className="container">
          <p className="eyebrow">Opportunities</p>
          <h1>Jobs &amp; internships</h1>
          <p className="lead">
            Explore curated early-career roles and internships across engineering, product, and data.
          </p>
          <div className="toolbar">
            <div className="field">
              <label htmlFor="job-q">Search</label>
              <input
                id="job-q"
                type="search"
                placeholder="Role, company, location, or tag..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <div className="field" style={{ maxWidth: 200 }}>
              <label htmlFor="job-type">Type</label>
              <select
                id="job-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                <option value="">All</option>
                <option value="job">Jobs</option>
                <option value="internship">Internships</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="container">
        <div className="notice" style={{ marginTop: 0, marginBottom: 20 }}>
          <strong>Personalized matching:</strong> When we find an appropriate match for you, you&apos;ll see the option here based on your resume and interview performance.
        </div>
        {loading ? (
          <p className="muted">Loading opportunities...</p>
        ) : !items.length ? (
          <div className="empty">
            No matched jobs or internships yet — when we find an appropriate match based on your resume and interview performance, it will appear here.
          </div>
        ) : (
          <div className="grid">
            {items.map((item) => (
              <article key={item.id} className="card">
                <div className="meta">
                  <span className="tag accent">{item.type}</span>
                  <span className="tag">{item.work_mode}</span>
                </div>
                <h3>{item.title}</h3>
                <p>
                  <strong>{item.company}</strong> · {item.location}
                </p>
                <p>{item.description}</p>
                {item.tags?.length ? (
                  <div className="meta">
                    {item.tags.map((t) => (
                      <span key={t} className="tag">
                        {t}
                      </span>
                    ))}
                  </div>
                ) : null}
                <div className="actions">
                  <a
                    className="btn primary"
                    href={item.apply_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Apply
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
