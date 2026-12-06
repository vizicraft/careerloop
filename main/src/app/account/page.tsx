"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { AppShell } from "@/components/AppShell";

interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  college: string | null;
  degree: string | null;
  graduation_year: number | null;
  gender: string | null;
  phone: string | null;
  bio: string | null;
  resume_filename: string | null;
  profile_completed: boolean;
}

export default function AccountPage() {
  const router = useRouter();
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [college, setCollege] = React.useState("");
  const [degree, setDegree] = React.useState("");
  const [gradYear, setGradYear] = React.useState("2026");
  const [gender, setGender] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [bio, setBio] = React.useState("");
  const [resumeFile, setResumeFile] = React.useState<{
    filename: string;
    mime: string;
    base64: string;
  } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [msg, setMsg] = React.useState<{ type: "ok" | "error"; text: string } | null>(null);

  React.useEffect(() => {
    void fetch("/api/profile", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) {
          router.replace("/login?next=/account");
          return;
        }
        const data = (await r.json()) as { profile?: UserProfile };
        if (!data.profile) {
          router.replace("/login?next=/account");
          return;
        }
        const p = data.profile;
        setProfile(p);
        setCollege(p.college || "");
        setDegree(p.degree || "");
        setGradYear(p.graduation_year ? String(p.graduation_year) : "2026");
        setGender(p.gender || "");
        setPhone(p.phone || "");
        setBio(p.bio || "");
      })
      .catch(() => router.replace("/login?next=/account"));
  }, [router]);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMsg(null);
    const file = e.target.files?.[0];
    if (!file) {
      setResumeFile(null);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setMsg({ type: "error", text: "Resume file must be under 2 MB." });
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setResumeFile({
        filename: file.name,
        mime: file.type || "application/pdf",
        base64: String(reader.result || ""),
      });
    };
    reader.readAsDataURL(file);
  };

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!college.trim() || !degree.trim() || !gender || !phone.trim()) {
      setMsg({
        type: "error",
        text: "Please fill in your college, degree, graduation year, gender, and phone number.",
      });
      return;
    }
    if (!resumeFile && !profile?.resume_filename) {
      setMsg({
        type: "error",
        text: "Please upload your resume (PDF, DOC, or DOCX) to complete your profile.",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          college: college.trim(),
          degree: degree.trim(),
          graduation_year: Number(gradYear),
          gender,
          phone: phone.trim(),
          bio: bio.trim(),
          ...(resumeFile ? { resume: resumeFile } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        profile?: UserProfile;
      };
      if (!res.ok || !data.profile) {
        throw new Error(data.error || "Could not save profile.");
      }
      setProfile(data.profile);
      setResumeFile(null);
      setEditing(false);
      setMsg({
        type: "ok",
        text: "Profile completed! You can now start AI & Peer Interview Prep.",
      });
    } catch (err) {
      setMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save profile.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell active="account">
      <div className="container">
        <p className="eyebrow">Account</p>
        <h1>Your account</h1>
        <p className="lead">
          Complete your profile and resume to unlock timed AI &amp; Peer Interview Prep.
        </p>

        {!profile ? (
          <div className="form-card">
            <div className="muted">Loading account...</div>
          </div>
        ) : (
          <>
            <div
              className="notice"
              style={{
                maxWidth: 720,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 16,
                flexWrap: "wrap",
                background: profile.profile_completed
                  ? "rgba(14,122,144,.12)"
                  : "rgba(217,119,6,.12)",
                borderColor: profile.profile_completed
                  ? "rgba(14,122,144,.35)"
                  : "rgba(217,119,6,.38)",
                color: profile.profile_completed ? "#145c70" : "#92400e",
              }}
            >
              <div>
                <strong>
                  {profile.profile_completed
                    ? "Ready to start an interview!"
                    : "Profile incomplete"}
                </strong>
                <div style={{ fontSize: 14, marginTop: 4 }}>
                  {profile.profile_completed
                    ? "You have $10 free daily in your wallet ($1 per interview) for AI & Peer practice."
                    : "Upload your resume and complete your college, degree, gender, and phone details below to unlock Interview Prep."}
                </div>
              </div>
              {profile.profile_completed ? (
                <>
                  <a
                    className="btn primary interview-desktop-only"
                    href="/interview"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Start Interview Prep ↗
                  </a>
                  <span className="interview-mobile-note" style={{ margin: 0 }}>
                    Switch to desktop to launch Interview Prep.
                  </span>
                </>
              ) : null}
            </div>

            <div className="form-card" style={{ maxWidth: 720 }}>
              {profile.profile_completed && !editing ? (
                <div className="stack">
                  <div>
                    <div className="muted" style={{ fontSize: 13 }}>
                      Name
                    </div>
                    <div>{profile.name}</div>
                  </div>
                  <div>
                    <div className="muted" style={{ fontSize: 13 }}>
                      Email
                    </div>
                    <div>{profile.email}</div>
                  </div>
                  {profile.resume_filename ? (
                    <div>
                      <div className="muted" style={{ fontSize: 13 }}>
                        Resume
                      </div>
                      <a
                        href="/api/profile/resume"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {profile.resume_filename}
                      </a>
                    </div>
                  ) : null}
                  {msg ? <div className={`msg ${msg.type}`}>{msg.text}</div> : null}
                  <div className="actions" style={{ marginTop: 8 }}>
                    <Link className="btn primary" href="/jobs">
                      Browse jobs
                    </Link>
                    <Link className="btn" href="/events">
                      Browse events
                    </Link>
                    <button
                      className="btn"
                      type="button"
                      onClick={() => {
                        setMsg(null);
                        setEditing(true);
                      }}
                    >
                      Edit profile
                    </button>
                    {profile.role === "admin" ? (
                      <Link className="btn" href="/admin">
                        Admin
                      </Link>
                    ) : null}
                  </div>
                </div>
              ) : (
                <form className="stack" onSubmit={(e) => void onSave(e)} noValidate>
                <div className="split">
                  <div className="field">
                    <label>Name</label>
                    <input type="text" value={profile.name} disabled />
                  </div>
                  <div className="field">
                    <label>Email</label>
                    <input type="email" value={profile.email} disabled />
                  </div>
                </div>

                <div className="split">
                  <div className="field">
                    <label htmlFor="p-college">College / University *</label>
                    <input
                      id="p-college"
                      type="text"
                      required
                      maxLength={160}
                      placeholder="e.g. IIT Delhi / SLIET"
                      value={college}
                      onChange={(e) => setCollege(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="p-degree">Degree &amp; Branch *</label>
                    <input
                      id="p-degree"
                      type="text"
                      required
                      maxLength={120}
                      placeholder="e.g. B.Tech CSE"
                      value={degree}
                      onChange={(e) => setDegree(e.target.value)}
                    />
                  </div>
                </div>

                <div className="split">
                  <div className="field">
                    <label htmlFor="p-grad">Graduation Year *</label>
                    <input
                      id="p-grad"
                      type="number"
                      min={1980}
                      max={2035}
                      required
                      value={gradYear}
                      onChange={(e) => setGradYear(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="p-gender">Gender *</label>
                    <select
                      id="p-gender"
                      required
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                    >
                      <option value="">Select gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>
                </div>

                <div className="split">
                  <div className="field">
                    <label htmlFor="p-phone">Phone Number *</label>
                    <input
                      id="p-phone"
                      type="tel"
                      required
                      maxLength={25}
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="p-resume">
                      Resume (PDF / DOC / DOCX, max 2 MB) *
                    </label>
                    <input
                      id="p-resume"
                      type="file"
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={onFileChange}
                    />
                    {profile.resume_filename ? (
                      <span className="muted" style={{ fontSize: 13 }}>
                        Uploaded:{" "}
                        <a
                          href="/api/profile/resume"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {profile.resume_filename}
                        </a>
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="p-bio">Target Role / Bio (optional)</label>
                  <textarea
                    id="p-bio"
                    maxLength={500}
                    style={{ minHeight: 80 }}
                    placeholder="Backend engineer, full-stack, data science..."
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                  />
                </div>

                {msg ? <div className={`msg ${msg.type}`}>{msg.text}</div> : null}

                <div className="actions">
                  <button className="btn primary" type="submit" disabled={saving}>
                    {saving ? "Saving..." : "Save profile"}
                  </button>
                  {editing ? (
                    <button
                      className="btn"
                      type="button"
                      onClick={() => {
                        setMsg(null);
                        setEditing(false);
                      }}
                    >
                      Cancel
                    </button>
                  ) : null}
                  <Link className="btn" href="/jobs">
                    Browse jobs
                  </Link>
                  <Link className="btn" href="/events">
                    Browse events
                  </Link>
                  {profile.role === "admin" ? (
                    <Link className="btn" href="/admin">
                      Admin
                    </Link>
                  ) : null}
                </div>
              </form>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
