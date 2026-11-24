import { useState } from "react";
import { LogIn } from "lucide-react";
import { api, User } from "../api";

interface Props {
  onSuccess: (token: string, user: User) => void;
  onCancel: () => void;
}

export default function LoginPage({ onSuccess, onCancel }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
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
          : await api.register(email, password);
      onSuccess(res.access_token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2">
          <LogIn className="h-5 w-5 text-emerald-600" />
          <h1 className="text-xl font-bold text-stone-900">
            {mode === "login" ? "Sign in to NutriCanteen" : "Create Account"}
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-stone-600">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-stone-600">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Login"
                  : "Register"}
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-stone-200 px-4 py-2 text-sm text-stone-700 hover:bg-stone-50"
            >
              Back
            </button>
          </div>
        </form>

        <div className="border-t border-stone-100 pt-3 flex items-center justify-between text-xs text-stone-600">
          <span>
            {mode === "login" ? "New here?" : "Already have an account?"}
          </span>
          <button
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError(null);
            }}
            className="font-medium text-emerald-700 hover:underline"
          >
            {mode === "login" ? "Create an account" : "Sign in"}
          </button>
        </div>

        <div className="rounded-lg bg-stone-50 p-3 text-[11px] text-stone-500 space-y-0.5">
          <div className="font-medium text-stone-700">Demo Accounts:</div>
          <div>Diners: diner@demo.local · priya@demo.local · rohan@demo.local (pass: diner123)</div>
          <div>Admins (pass: admin123): admin@demo.local · admin.jain@demo.local · admin.dakshin@demo.local · admin.coastal@demo.local · admin.tandoor@demo.local · admin.green@demo.local</div>
        </div>
      </div>
    </div>
  );
}

