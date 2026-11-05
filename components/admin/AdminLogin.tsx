"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Leaf } from "lucide-react";
import { api } from "../client";
import { errorMessage } from "../admin-data";
import type { AdminUser } from "../admin-data";

interface AdminLoginProps {
  onLogin: (user: AdminUser) => void;
}

export default function AdminLogin({ onLogin }: AdminLoginProps) {
  const [error, setError] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const d = await api(
        "auth/login",
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      if (d.user.role === "customer") throw new Error("Staff access required");
      onLogin(d.user);
    } catch (error) {
      setError(errorMessage(error));
    }
  };
  return (
    <div className="admin-login">
      <Link className="brand" href="/bn">
        <Leaf />
        <span>
          gram bazaar<small>OWNER WORKSPACE</small>
        </span>
      </Link>
      <form className="panel" onSubmit={submit}>
        <p className="eyebrow">PRIVATE BUSINESS WORKSPACE</p>
        <h1>Welcome back.</h1>
        <p className="subtle">Sign in to manage your seasonal business.</p>
        <label>
          Email
          <input name="email" type="email" required autoComplete="username" />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            required
            minLength={10}
            autoComplete="current-password"
          />
        </label>
        <button className="button full">
          Sign in securely <ArrowUpRight size={18} />
        </button>
        {error && <p className="error" role="alert">{error}</p>}
        <small>
          No default admin password. Create the owner with the setup command.
        </small>
      </form>
      <Link href="/bn">← Back to storefront</Link>
    </div>
  );
}
