import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../src/context/AuthContext";

export default function SignUp() {
  const { register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register(email.trim(), password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(getRegisterErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    setSubmitting(true);

    try {
      await loginWithGoogle();
      navigate("/", { replace: true });
    } catch (err) {
      setError(getRegisterErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-label="Create account">
        <aside className="login-brand">
          <div className="brand-logo">
            <Link to="/" aria-label="MD2Cloud home">
              <img src="/logo.png" alt="MD2Cloud logo" />
            </Link>
          </div>
          <div>
            <p className="brand-kicker">Get started</p>
            <h1>Your Markdown drive, anywhere.</h1>
            <p className="brand-copy">
              Upload, organize, and download your Markdown and text files across
              any device.
            </p>
          </div>
          <Link to="/" aria-label="MD2Cloud home">
            <span className="brand-mark">MD</span>
          </Link>
        </aside>

        <div className="login-form-panel">
          <Link className="mobile-logo" to="/" aria-label="MD2Cloud home">
            <img src="/logo.png" alt="MD2Cloud" />
          </Link>

          <header className="login-heading">
            <Link to="/" aria-label="MD2Cloud home">
              <p>MD2Cloud</p>
            </Link>
            <h2>Create account</h2>
            <span>Enter your details to get started</span>
          </header>

          <form className="login-form" onSubmit={handleSubmit}>
            <label>
              <span>Email</span>
              <input
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>

            <label>
              <span>Password</span>
              <input
                type="password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                autoComplete="new-password"
                required
              />
            </label>

            <label>
              <span>Confirm password</span>
              <input
                type="password"
                name="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                required
              />
            </label>

            {error && (
              <p role="alert" className="login-error">
                {error}
              </p>
            )}

            <button
              className="login-button"
              type="submit"
              disabled={submitting}
            >
              {submitting ? "Creating account..." : "Create account"}
            </button>
          </form>

          <div className="login-divider">
            <span>or</span>
          </div>

          <button
            className="google-button"
            type="button"
            onClick={handleGoogleLogin}
            disabled={submitting}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.9-1.75 2.98-4.33 2.98-7.35Z"
              />
              <path
                fill="#34A853"
                d="M12 22c2.7 0 4.97-.9 6.62-2.42l-3.24-2.5c-.9.6-2.05.96-3.38.96-2.61 0-4.82-1.76-5.61-4.13H3.05v2.58A10 10 0 0 0 12 22Z"
              />
              <path
                fill="#FBBC05"
                d="M6.39 13.91A6 6 0 0 1 6.07 12c0-.66.12-1.31.32-1.91V7.51H3.05A10 10 0 0 0 2 12c0 1.61.38 3.14 1.05 4.49l3.34-2.58Z"
              />
              <path
                fill="#EA4335"
                d="M12 5.96c1.47 0 2.79.51 3.82 1.5l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.95 5.51l3.34 2.58C7.18 7.72 9.39 5.96 12 5.96Z"
              />
            </svg>
            Continue with Google
          </button>

          <p className="login-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </section>
    </main>
  );
}

function getRegisterErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code;
  switch (code) {
    case "auth/email-already-in-use":
      return "An account with this email already exists.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/weak-password":
      return "Password should be at least 6 characters.";
    case "auth/popup-closed-by-user":
      return "Sign-in popup was closed.";
    case "auth/network-request-failed":
      return "Network error. Check your connection and try again.";
    default:
      return "Failed to create account. Please try again.";
  }
}