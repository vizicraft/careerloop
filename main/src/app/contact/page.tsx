"use client";

import * as React from "react";
import { AppShell } from "@/components/AppShell";

export default function ContactPage() {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [msg, setMsg] = React.useState<{ type: "ok" | "error"; text: string } | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        issues?: { message: string }[];
      };
      if (!res.ok) {
        throw new Error(data.issues?.[0]?.message || data.error || "Could not send message.");
      }
      setMsg({ type: "ok", text: "Message sent! We will get back to you soon." });
      setName("");
      setEmail("");
      setMessage("");
    } catch (e) {
      setMsg({
        type: "error",
        text: e instanceof Error ? e.message : "Could not send message.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell active="contact">
      <div className="container">
        <p className="eyebrow">Contact</p>
        <h1>Get in touch</h1>
        <p className="lead">Questions, feedback, or partnership inquiries — send us a note.</p>
        <div className="form-card">
          <form className="stack" onSubmit={(e) => void onSubmit(e)} noValidate>
            <div className="field">
              <label htmlFor="c-name">Name</label>
              <input
                id="c-name"
                type="text"
                maxLength={80}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="c-email">Email</label>
              <input
                id="c-email"
                type="email"
                maxLength={200}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="c-msg">Message</label>
              <textarea
                id="c-msg"
                maxLength={2000}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>
            {msg ? <div className={`msg ${msg.type}`}>{msg.text}</div> : null}
            <button className="btn primary" type="submit" disabled={loading}>
              {loading ? "Sending..." : "Send message"}
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
