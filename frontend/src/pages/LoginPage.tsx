import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { api, User } from "../api";

interface Props {
  onSuccess: (token: string, user: User) => void;
  onCancel: () => void;
}

export default function LoginPage({ onSuccess, onCancel }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("diner@demo.local");
  const [password, setPassword] = useState("diner123");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === "login"
          ? await api.login(email, password)
          : await api.register(username.trim(), email, password);
      onSuccess(res.access_token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="text-center mb-8">
        <div className="eyebrow text-[#6E1D2F] mb-2">
          {mode === "login" ? "Welcome back" : "Join the table"}
        </div>
        <h1 className="text-4xl font-medium tracking-[-0.03em] text-[#1A1514]">
          {mode === "login" ? "Sign in." : "Create account."}
        </h1>
      </div>

      <div className="bg-white border border-[#E5DDD2] p-7 space-y-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div className="space-y-1.5">
              <label
                htmlFor="auth-username"
                className="eyebrow block text-[#6B5E57]"
              >
                Username
              </label>
              <input
                id="auth-username"
                type="text"
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
                placeholder="e.g. Arjun Mehta"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0]/60 px-3.5 py-2.5 text-sm text-[#1A1514] focus:border-[#6E1D2F] focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="auth-email"
              className="eyebrow block text-[#6B5E57]"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0]/60 px-3.5 py-2.5 text-sm text-[#1A1514] focus:border-[#6E1D2F] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="auth-password"
              className="eyebrow block text-[#6B5E57]"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0]/60 px-3.5 py-2.5 text-sm text-[#1A1514] focus:border-[#6E1D2F] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-[2px] border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-[2px] bg-[#6E1D2F] px-5 py-2.5 text-sm font-medium text-[#FAF6F0] hover:bg-[#531423] disabled:opacity-50 cursor-pointer transition"
            >
              <span>
                {loading
                  ? "Please wait..."
                  : mode === "login"
                    ? "Sign in"
                    : "Create account"}
              </span>
              {!loading && <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-[2px] border border-[#E5DDD2] px-4 py-2.5 text-sm font-medium text-[#6B5E57] hover:border-[#1A1514] hover:text-[#1A1514] cursor-pointer transition"
            >
              Back
            </button>
          </div>
        </form>

        <div className="border-t border-[#E5DDD2] pt-4 flex items-center justify-between text-xs text-[#6B5E57]">
          <span>
            {mode === "login" ? "New to K̇iLn?" : "Already have an account?"}
          </span>
          <button
            type="button"
            onClick={() => {
              const nextMode = mode === "login" ? "register" : "login";
              setMode(nextMode);
              if (nextMode === "register") {
                setEmail("");
                setPassword("");
              } else {
                setEmail("diner@demo.local");
                setPassword("diner123");
              }
              setError(null);
            }}
            className="font-medium text-[#6E1D2F] border-b border-[#6E1D2F]/40 hover:border-[#6E1D2F] cursor-pointer"
          >
            {mode === "login" ? "Create an account" : "Sign in"}
          </button>
        </div>

        <div className="bg-[#FAF6F0] border border-[#E5DDD2] p-3.5 text-[11px] text-[#6B5E57] space-y-1.5">
          <div className="eyebrow text-[#1A1514]">Demo Accounts</div>
          <div>
            Diners: <span className="text-[#1A1514]">diner@demo.local</span> ·{" "}
            <span className="text-[#1A1514]">priya@demo.local</span> ·{" "}
            <span className="text-[#1A1514]">rohan@demo.local</span> (pass:{" "}
            <code className="text-[#6E1D2F]">diner123</code>)
          </div>
          <div>
            Admins (pass: <code className="text-[#6E1D2F]">admin123</code>):{" "}
            admin@demo.local · admin.jain@demo.local · admin.dakshin@demo.local ·
            admin.coastal@demo.local · admin.tandoor@demo.local ·
            admin.green@demo.local
          </div>
        </div>
      </div>
    </div>
  );
}
