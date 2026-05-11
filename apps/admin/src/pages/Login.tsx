import { useState } from "react";
import { useLogin } from "@refinedev/core";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { mutate: login, isLoading } = useLogin<{ email: string; password: string }>();

  return (
    <div className="min-h-screen grid place-items-center px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">OmniSchool Admin</h1>
          <p className="text-sm text-slate-500">Sign in to continue.</p>
        </div>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            login(
              { email, password },
              { onError: (err: any) => setError(err?.message ?? "Sign in failed") },
            );
          }}
        >
          <input
            className="w-full rounded-md border px-3 py-2 text-sm"
            type="email" placeholder="you@school.edu"
            value={email} onChange={(e) => setEmail(e.target.value)} required
          />
          <input
            className="w-full rounded-md border px-3 py-2 text-sm"
            type="password" placeholder="Password"
            value={password} onChange={(e) => setPassword(e.target.value)} required
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            className="w-full rounded-md bg-slate-900 px-3 py-2 text-sm text-white disabled:opacity-50"
            disabled={isLoading}
          >
            {isLoading ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
