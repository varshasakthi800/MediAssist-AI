
import { useState, type FormEvent } from "react";
import axios from "axios";
import { HeartPulse, Mail, Lock, User, ArrowRight } from "lucide-react";
import api from "../services/api";

type AuthProps = {
  onAuthenticated: (token: string, email: string) => void;
};

function Auth({ onAuthenticated }: AuthProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isRegister) {
        await api.post("/auth/register", {
          full_name: fullName.trim(),
          email: email.trim(),
          password,
        });
      }

      const response = await api.post("/auth/login", {
        email: email.trim(),
        password,
      });

      onAuthenticated(response.data.access_token, email.trim());
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const detail = err.response?.data?.detail;
        setError(
          typeof detail === "string"
            ? detail
            : "Unable to authenticate. Please check your details and try again."
        );
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand-icon">
          <HeartPulse size={30} />
        </div>

        <h1>MediAssist <span>AI</span></h1>
        <p className="auth-subtitle">
          Your intelligent healthcare companion
        </p>

        <h2>{isRegister ? "Create your account" : "Welcome back"}</h2>
        <p className="auth-description">
          {isRegister
            ? "Register to start using MediAssist AI."
            : "Sign in to continue to your workspace."}
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          {isRegister && (
            <label>
              Full name
              <div className="auth-input-wrap">
                <User size={18} />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  minLength={2}
                  maxLength={100}
                  required
                />
              </div>
            </label>
          )}

          <label>
            Email address
            <div className="auth-input-wrap">
              <Mail size={18} />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>
          </label>

          <label>
            Password
            <div className="auth-input-wrap">
              <Lock size={18} />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                minLength={8}
                maxLength={128}
                required
              />
            </div>
          </label>

          {error && <p className="auth-error">{error}</p>}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : isRegister
                ? "Create account"
                : "Sign in"}
            {!loading && <ArrowRight size={18} />}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister
            ? "Already have an account?"
            : "Don't have an account?"}
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setError("");
            }}
          >
            {isRegister ? "Sign in" : "Register"}
          </button>
        </p>

        <p className="auth-disclaimer">
          Your healthcare information deserves responsible handling.
        </p>
      </div>
    </div>
  );
}

export default Auth;
