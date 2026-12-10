"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword } from "firebase/auth";
import { getClientAuth } from "@/lib/firebase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signIn() {
    setBusy(true);
    setError(null);
    try {
      const cred = await signInWithEmailAndPassword(
        getClientAuth(),
        email,
        password
      );
      const idToken = await cred.user.getIdToken();
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      if (!res.ok) throw new Error("session");
      router.push("/");
      router.refresh();
    } catch {
      setError("Sign-in failed. Check your email and password.");
      setBusy(false);
    }
  }

  return (
    <div style={{ paddingTop: 48, maxWidth: 380, margin: "0 auto" }}>
      <img
        src="/step-up-omaha.png"
        alt="Step-Up Omaha"
        style={{ height: 44, width: "auto", marginBottom: 20 }}
      />
      <h1 className="page">Sign in</h1>
      <p className="sub">Staff and family access to EmpowerCampus.</p>

      <div className="panel">
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && signIn()}
          />
        </div>
        {error && (
          <div className="hardstop-msg" style={{ marginTop: 4 }}>
            {error}
          </div>
        )}
        <button
          className="btn primary"
          onClick={signIn}
          disabled={busy || !email || !password}
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </div>
    </div>
  );
}
