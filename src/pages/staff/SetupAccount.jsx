import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Link2Off,
  Loader2,
} from "lucide-react";
import { api } from "../../api";

import Logo from "../../ui/Logo";
import ThemeToggle from "../../ui/ThemeToggle";


export default function SetupAccount() {
  const { token } = useParams();

  const navigate = useNavigate();
  const [phase, setPhase] = useState("loading"); // loading | form | invalid | done
  const [info, setInfo] = useState(null);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);


  useEffect(() => {
    let alive = true;
    api(`/public/setup/${token}`)
      .then((d) => {
        if (!alive) return;
        setInfo(d);
        setPhase("form");
      })
      .catch(() => alive && setPhase("invalid"));
    return () => {
      alive = false;
    };
  }, [token]);

  const longEnough = password.length >= 8;
  const matches = password.length > 0 && password === again;

async function submit(e) {
  e.preventDefault();

  if (!longEnough || !matches) return;

  setBusy(true);
  setError("");

  try {
    const result = await api(`/public/setup/${token}`, {
      method: "POST",
      body: { password },
    });

    // Backend must return the generated owner Staff ID.
    if (!result.staffId) {
      throw new Error("Account created, but Staff ID was not returned.");
    }

    navigate(
      `/staff/login?staffId=${encodeURIComponent(result.staffId)}`,
      { replace: true }
    );

  } catch (err) {
    if (err.status === 404) {
      setPhase("invalid");
    } else {
      setError(
        err.status === 429
          ? "Too many attempts. Please wait a minute."
          : err.message
      );
    }
  } finally {
    setBusy(false);
  }
}

  const card = (children) => (
    <div className="relative grid min-h-screen place-items-center px-5 py-10">
      <ThemeToggle className="absolute right-5 top-5" />
      <div className="rise w-full max-w-md rounded-3xl border border-line bg-card p-8 shadow-sm">
        <Logo size={34} />
        {children}
      </div>
    </div>
  );

  if (phase === "loading") {
    return (
      <div className="grid min-h-screen place-items-center text-muted">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  if (phase === "invalid") {
    return card(
      <div className="mt-8 text-center">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-warn-soft text-warn">
          <Link2Off />
        </div>
        <h1 className="text-xl font-extrabold">This setup link is not valid</h1>
        <p className="mt-2 text-muted">
          It may have been used already or has expired. If you already set your
          password, sign in below. Otherwise please contact the ATTEND team and
          ask for a new setup email.
        </p>
        <Link
          to="/staff/login"
          className="mt-6 inline-flex h-12 items-center rounded-xl border border-line px-6 font-bold"
        >
          Go to sign in
        </Link>
      </div>,
    );
  }

  

  return card(
    <form onSubmit={submit}>
      <h1 className="mt-6 text-2xl font-extrabold tracking-tight">
        Set up your account
      </h1>
      <p className="mt-1 text-sm text-muted">
        {info.ownerName ? `Welcome ${info.ownerName}. ` : ""}Choose a password
        for <b className="text-ink">{info.venue}</b>.
      </p>
      <p className="mt-4 rounded-xl bg-bg px-3.5 py-2.5 text-sm">
        Sign-in email: <b>{info.email}</b>
      </p>

      <label className="mt-5 block text-sm font-bold" htmlFor="pw">
        New password
      </label>
      <div className="relative mt-2">
        <input
          id="pw"
          type={show ? "text" : "password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          autoFocus
          required
          className="h-12 w-full rounded-xl border border-line bg-bg px-4 pr-12 outline-none focus:border-accent"
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted"
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>

      <label className="mt-4 block text-sm font-bold" htmlFor="pw2">
        Type it again
      </label>
      <input
        id="pw2"
        type={show ? "text" : "password"}
        value={again}
        onChange={(e) => setAgain(e.target.value)}
        autoComplete="new-password"
        required
        className="mt-2 h-12 w-full rounded-xl border border-line bg-bg px-4 outline-none focus:border-accent"
      />

      <ul className="mt-4 grid gap-1.5 text-sm">
        {[
          [longEnough, "At least 8 characters"],
          [matches, "Both passwords match"],
        ].map(([ok, label]) => (
          <li
            key={label}
            className={
              "flex items-center gap-2 " +
              (ok ? "font-bold text-ok" : "text-muted")
            }
          >
            <span
              className={
                "grid h-5 w-5 place-items-center rounded-full " +
                (ok ? "bg-ok text-white" : "border border-line")
              }
            >
              {ok && <Check size={12} strokeWidth={3} />}
            </span>
            {label}
          </li>
        ))}
      </ul>

      {error && (
        <p className="mt-4 rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <button
        disabled={busy || !longEnough || !matches}
        className="mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-accent font-extrabold text-on-accent transition active:scale-[0.98] disabled:opacity-50"
      >
        {busy ? (
          <Loader2 className="animate-spin" size={20} />
        ) : (
          "Create my account"
        )}
      </button>
    </form>,
  );
}
