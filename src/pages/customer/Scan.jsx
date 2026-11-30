import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BookOpen, Check, GlassWater, Loader2, MapPin, MessageCircle, QrCode, Receipt, Send, UtensilsCrossed } from 'lucide-react';
import { api } from '../../api';
import Logo from '../../ui/Logo';
import ThemeToggle from '../../ui/ThemeToggle';
import { SERVICE_LABEL } from '../../services';

// icon and one-line hint for each of the five services
const META = {
  bill: [Receipt, 'Ask for your bill'],
  menu: [BookOpen, 'Ask for a physical menu'],
  order: [UtensilsCrossed, 'Help with ordering'],
  supplies: [GlassWater, 'Water, tissues, cutlery, plates'],
  other: [MessageCircle, 'Anything else you need'],
};

function Page({ children }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col px-4 pb-10 pt-4">
      {children}
    </div>
  );
}

export default function Scan() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [phase, setPhase] = useState('loading'); // loading | ready | unavailable | error
  const [info, setInfo] = useState(null);
  const [open, setOpen] = useState(null); // a request already open for this table
  const [choice, setChoice] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const i = await api(`/public/qr/${token}`);
        const c = await api(`/public/qr/${token}/requests/current`);
        if (!alive) return;
        const request = c.request && ['pending', 'approved'].includes(c.request.status) ? c.request : null;
        const tracking = localStorage.getItem('attend.track.' + token);
        if (request && tracking) return navigate(`/track/${tracking}`, { replace: true }); // this phone already has the link
        setInfo(i);
        setOpen(request);
        setPhase('ready');
      } catch (e) {
        if (alive) setPhase(e.status === 404 ? 'unavailable' : 'error');
      }
    })();
    return () => {
      alive = false;
    };
  }, [token, navigate]);

  async function send() {
    setBusy(true);
    setError('');
    try {
      const res = await api(`/public/qr/${token}/requests`, { method: 'POST', body: { type: choice, details: note.trim() || undefined } });
      if (res.trackingToken) {
        localStorage.setItem('attend.track.' + token, res.trackingToken);
        localStorage.setItem('attend.qr.' + res.trackingToken, token);
        navigate(`/track/${res.trackingToken}`, { replace: true, state: { fresh: true } });
      } else {
        setOpen(res.request); // the table already had an open request
        setChoice(null);
      }
    } catch (e) {
      setError(e.status === 429 ? 'Too many attempts. Please wait a moment.' : e.message);
    } finally {
      setBusy(false);
    }
  }

  if (phase === 'loading') {
    return (
      <Page>
        <div className="grid flex-1 place-items-center text-muted">
          <Loader2 className="animate-spin" />
        </div>
      </Page>
    );
  }

  if (phase !== 'ready') {
    return (
      <Page>
        <div className="mb-6 flex items-center justify-between px-1 pt-1">
          <Logo size={26} />
          <ThemeToggle />
        </div>
        <div className="rise mt-6 rounded-3xl border border-line bg-card p-8 text-center">
          <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-warn-soft text-warn">
            <QrCode />
          </div>
          <h1 className="text-xl font-extrabold">{phase === 'error' ? 'Something went wrong' : 'This table is currently unavailable'}</h1>
          <p className="mt-2 text-muted">{phase === 'error' ? 'Please check your connection and scan again.' : 'Please contact the staff for assistance.'}</p>
        </div>
      </Page>
    );
  }

  const services = info.services;
  const chosen = services.find((s) => s.key === choice);

  return (
    <Page>
      {/* the welcome card */}
      <header className="rise overflow-hidden rounded-3xl bg-[#1c2230] p-6 text-white">
        <div className="flex items-center justify-between gap-3">
          <Logo size={34} />
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold text-emerald-300">Customer portal</span>
            <ThemeToggle className="!border-white/15 !bg-white/5 !text-white/70" />
          </div>
        </div>
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight">Need a hand?</h1>
        <p className="mt-2 text-sm leading-relaxed text-white/70">Request assistance without having to call out or wait to get someone’s attention.</p>
        <p className="mt-5 inline-flex items-center gap-2 text-sm font-bold">
          <MapPin size={16} className="text-accent" />
          Table {info.table.number} · {info.restaurant.name}, {info.branch.name}
        </p>
      </header>

      {open ? (
        <div className="rise mt-6 rounded-3xl border border-accent/40 bg-accent-soft p-5">
          <p className="font-extrabold">Your request is already with the staff</p>
          <p className="mt-1 text-sm text-muted">
            {SERVICE_LABEL[open.type]} · {open.status === 'approved' ? 'Staff accepted it and are on the way.' : 'Staff will assist you shortly.'}
          </p>
        </div>
      ) : (
        <section className="mt-7 px-1">
          <h2 className="font-extrabold">What do you need help with?</h2>
          <div className="mt-3 grid grid-cols-2 gap-3" role="radiogroup" aria-label="What do you need help with?">
            {services.map((s, i) => {
              const [Icon, hint] = META[s.key] || META.other;
              const on = choice === s.key;
              return (
                <button
                  key={s.key}
                  role="radio"
                  aria-checked={on}
                  onClick={() => setChoice(s.key)}
                  style={{ animationDelay: `${i * 40}ms` }}
                  className={
                    'rise relative flex min-h-28 flex-col justify-between rounded-2xl border p-4 text-left transition active:scale-[0.97] ' +
                    (i === services.length - 1 && services.length % 2 === 1 ? 'col-span-2 ' : '') +
                    (on ? 'border-accent bg-accent-soft ring-1 ring-accent' : 'border-line bg-card hover:border-accent/60')
                  }
                >
                  <span className={on ? 'text-accent' : 'text-muted'}>
                    <Icon size={22} />
                  </span>
                  {on && (
                    <span className="absolute right-3.5 top-3.5 grid h-5 w-5 place-items-center rounded-full bg-accent text-on-accent">
                      <Check size={13} strokeWidth={3} />
                    </span>
                  )}
                  <span>
                    <span className="block font-extrabold leading-tight">{s.label}</span>
                    <span className="mt-0.5 block text-xs text-muted">{hint}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <label className="mt-6 block text-sm font-bold" htmlFor="note">
            Additional details <span className="font-medium text-muted">(optional)</span>
          </label>
          <textarea
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={300}
            rows={3}
            placeholder="Tell us a little more…"
            className="mt-2 w-full resize-none rounded-2xl border border-line bg-card p-3 text-sm outline-none focus:border-accent"
          />

          {error && <p className="mt-3 rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">{error}</p>}
          {chosen && (
            <p className="mt-4 text-center text-sm text-muted">
              You are requesting <b className="text-ink">{chosen.label}</b> for Table {info.table.number}.
            </p>
          )}
          <button
            onClick={send}
            disabled={busy || !choice}
            className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-base font-extrabold text-on-accent transition active:scale-[0.98] disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="animate-spin" size={20} />
            ) : (
              <>
                <Send size={18} /> {choice ? 'Confirm request' : 'Choose what you need'}
              </>
            )}
          </button>
          <p className="mt-4 text-center text-xs text-muted">No app installation required · Free to request</p>
        </section>
      )}
    </Page>
  );
}