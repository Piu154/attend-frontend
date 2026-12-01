
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight, ArrowLeft, Check, CheckCircle2, Clock,
  Droplets, FileText, BookOpen, Utensils, Sparkles,
  HandHelping, Receipt, CreditCard, ClipboardList,
  GlassWater, Waves, Soup, CircleHelp, BellRing,
  MessageCircle, Loader2, MapPin, Send, ShieldCheck,
  Coffee, ConciergeBell
} from 'lucide-react';

import { api } from '../../api';
import Logo from '../../ui/Logo';
import ThemeToggle from '../../ui/ThemeToggle';
import { SERVICE_LABEL } from '../../services';

// Main categories and customer-facing request options
const CATEGORIES = [
  {
    key: 'bill',
    title: 'Request Bill',
    description: 'Payment and billing assistance',
    icon: Receipt,
    color: 'from-orange-500/15 to-amber-500/5',
    accent: 'text-orange-500',
    options: [
      { id: 'bill', label: 'Request my bill', icon: FileText },
      { id: 'payment', label: 'Payment assistance', icon: CreditCard },
      { id: 'correction', label: 'Bill correction', icon: ClipboardList },
    ],
  },
  {
    key: 'menu',
    title: 'Request Menu',
    description: 'Need a physical menu?',
    icon: BookOpen,
    color: 'from-violet-500/15 to-purple-500/5',
    accent: 'text-violet-500',
    options: [
      { id: 'physical', label: 'Physical menu', icon: BookOpen },
      { id: 'another', label: 'Another menu', icon: FileText },
    ],
  },
  {
    key: 'order',
    title: 'Request Order',
    description: 'Ordering and food follow-ups',
    icon: Utensils,
    color: 'from-emerald-500/15 to-green-500/5',
    accent: 'text-emerald-500',
    options: [
      { id: 'new_order', label: 'Place a new order', icon: Utensils },
      { id: 'take_order', label: 'Take my order', icon: ConciergeBell },
      { id: 'follow_up', label: 'Follow up on my order', icon: Clock },
      { id: 'missing', label: 'Missing dish / item', icon: Soup },
      { id: 'delayed', label: 'Food taking too long', icon: Clock },
    ],
  },
  {
    key: 'supplies',
    title: 'Other Supplies',
    description: 'Everything you need at your table',
    icon: GlassWater,
    color: 'from-sky-500/15 to-blue-500/5',
    accent: 'text-sky-500',
    options: [
      { id: 'water', label: 'Drinking water', icon: Droplets },
      { id: 'tissues', label: 'Tissues / napkins', icon: Waves },
      { id: 'spoons', label: 'Spoons / forks', icon: Utensils },
      { id: 'plates', label: 'Plates / bowls', icon: Soup },
      { id: 'salt', label: 'Salt / condiments', icon: Coffee },
      { id: 'cutlery', label: 'Other cutlery', icon: Utensils },
    ],
  },
  {
    key: 'other',
    title: 'Other Assistance',
    description: 'We re here for anything else',
    icon: HandHelping,
    color: 'from-pink-500/15 to-rose-500/5',
    accent: 'text-pink-500',
    options: [
      { id: 'waiter', label: 'Call waiter / staff', icon: BellRing },
      { id: 'cleaning', label: 'Table cleaning', icon: Sparkles },
      { id: 'assistance', label: 'General assistance', icon: MessageCircle },
    ],
  },
];

function Page({ children }) {
  return (
    <div className="min-h-screen bg-bg text-ink">
      <div className="mx-auto max-w-5xl px-4 pb-12 pt-5 sm:px-7">
        {children}
      </div>
    </div>
  );
}

export default function Scan() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [phase, setPhase] = useState('loading');
  const [info, setInfo] = useState(null);
  const [open, setOpen] = useState(null);

  const [category, setCategory] = useState(null);
  const [subChoice, setSubChoice] = useState(null);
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

        const request =
          c.request &&
          ['pending', 'approved'].includes(c.request.status)
            ? c.request
            : null;

        const tracking = localStorage.getItem('attend.track.' + token);

        if (request && tracking) {
          navigate(`/track/${tracking}`, { replace: true });
          return;
        }

        setInfo(i);
        setOpen(request);
        setPhase('ready');
      } catch (e) {
        if (alive) {
          setPhase(e.status === 404 ? 'unavailable' : 'error');
        }
      }
    })();

    return () => {
      alive = false;
    };
  }, [token, navigate]);

  const availableCategories = CATEGORIES.filter(category =>
    info?.services?.some(service => service.key === category.key)
  );

  const selectedCategory = CATEGORIES.find(
    item => item.key === category
  );

  const selectedOption = selectedCategory?.options.find(
    item => item.id === subChoice
  );

  function chooseCategory(item) {
    setCategory(item.key);
    setSubChoice(null);
    setError('');
  }

  function chooseOption(option) {
    setSubChoice(option.id);
    setError('');
  }

  function goBack() {
    setCategory(null);
    setSubChoice(null);
  }

  async function send() {
    if (!category || !subChoice) return;

    setBusy(true);
    setError('');

    const details = [
      `Request: ${selectedOption.label}`,
      note.trim(),
    ].filter(Boolean).join(' — ');

    try {
      const res = await api(`/public/qr/${token}/requests`, {
        method: 'POST',
        body: {
          type: category,
          details: details.slice(0, 300),
        },
      });

      if (res.trackingToken) {
        localStorage.setItem(
          'attend.track.' + token,
          res.trackingToken
        );

        localStorage.setItem(
          'attend.qr.' + res.trackingToken,
          token
        );

        navigate(`/track/${res.trackingToken}`, {
          replace: true,
          state: { fresh: true },
        });
      } else {
        setOpen(res.request);
        setCategory(null);
        setSubChoice(null);
        setNote('');
      }
    } catch (e) {
      setError(
        e.status === 429
          ? 'Too many attempts. Please wait a moment.'
          : e.message
      );
    } finally {
      setBusy(false);
    }
  }

  if (phase === 'loading') {
    return (
      <Page>
        <div className="grid min-h-[70vh] place-items-center">
          <Loader2 className="animate-spin text-accent" size={32} />
        </div>
      </Page>
    );
  }

  if (phase !== 'ready') {
    return (
      <Page>
        <div className="mx-auto mt-20 max-w-md rounded-3xl border border-line bg-card p-8 text-center">
          <CircleHelp className="mx-auto mb-4 text-warn" size={42} />
          <h1 className="text-2xl font-extrabold">
            {phase === 'error'
              ? 'Something went wrong'
              : 'Table unavailable'}
          </h1>
          <p className="mt-2 text-muted">
            Please check your connection or scan the table QR code again.
          </p>
        </div>
      </Page>
    );
  }

  const venue = info.restaurant?.name;
  const branch = info.branch?.name;
  const table = info.table?.number;

  return (
    <Page>
      {/* NAVIGATION */}
      <nav className="flex items-center justify-between">
        <Logo size={30} />
        <div className="flex items-center gap-2">
          <span className="hidden rounded-full border border-line bg-card px-3 py-2 text-xs font-bold text-ok sm:inline-flex">
            ● Customer portal
          </span>
          <ThemeToggle />
        </div>
      </nav>

      {/* HERO */}
      <header className="relative mt-7 overflow-hidden rounded-[28px] bg-[#172536] p-6 text-white shadow-xl sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-sky-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-24 h-48 w-48 rounded-full bg-violet-400/10 blur-3xl" />

        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/80">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Restaurant assistance
            </span>

            <span className="text-xs text-white/50">
              No app required
            </span>
          </div>

          <div className="mt-9 max-w-xl">
            <p className="mb-2 text-sm font-medium text-sky-300">
              GOOD FOOD. BETTER SERVICE.
            </p>

            <h1 className="text-4xl font-black leading-tight tracking-tight sm:text-5xl">
              How can we
              <br />
              help you<span className="text-sky-400">?</span>
            </h1>

            <p className="mt-4 max-w-md text-sm leading-7 text-white/65 sm:text-base">
              Enjoy your time. Request anything you need at your table
              without having to call out for staff.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-4 py-3">
              <MapPin size={17} className="text-sky-300" />
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-white/45">
                  Restaurant
                </p>
                <p className="text-sm font-bold">{venue}</p>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/10 px-4 py-3">
              <p className="text-[10px] font-medium uppercase tracking-wider text-white/45">
                Your table
              </p>
              <p className="text-sm font-bold">Table {table}</p>
            </div>
          </div>
        </div>
      </header>

      {/* EXISTING REQUEST */}
      {open && (
        <div className="mt-6 flex items-start gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
          <CheckCircle2 className="mt-1 shrink-0 text-emerald-500" />
          <div>
            <h3 className="font-extrabold">Your request is with our team</h3>
            <p className="mt-1 text-sm text-muted">
              {SERVICE_LABEL[open.type]} ·
              {open.status === 'approved'
                ? ' Staff accepted your request.'
                : ' Staff will assist you shortly.'}
            </p>
          </div>
        </div>
      )}

      {!open && (
        <>
          {/* SECTION HEADING */}
          <section className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">
                  YOUR DINING EXPERIENCE
                </p>
                <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
                  {category
                    ? selectedCategory?.title
                    : 'What do you need today?'}
                </h2>
                <p className="mt-2 text-sm text-muted">
                  {category
                    ? 'Choose the specific assistance you need.'
                    : 'Select a service and our team will be notified.'}
                </p>
              </div>

              {category && (
                <button
                  onClick={goBack}
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-card px-4 py-2.5 text-sm font-bold transition hover:border-accent"
                >
                  <ArrowLeft size={16} />
                  All services
                </button>
              )}
            </div>

            {/* MAIN SERVICE CARDS */}
            {!category && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {availableCategories.map((item, index) => {
                  const Icon = item.icon;

                  return (
                    <button
                      key={item.key}
                      onClick={() => chooseCategory(item)}
                      style={{ animationDelay: `${index * 70}ms` }}
                      className="group rise relative overflow-hidden rounded-3xl border border-line bg-card p-5 text-left transition duration-300 hover:-translate-y-1 hover:border-accent/60 hover:shadow-xl active:scale-[0.98]"
                    >
                      <div className={`absolute inset-0 bg-gradient-to-br ${item.color} opacity-60 transition group-hover:opacity-100`} />

                      <div className="relative">
                        <div className="flex items-start justify-between">
                          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-bg shadow-sm transition duration-300 group-hover:scale-110">
                            <Icon size={26} className={item.accent} />
                          </div>

                          <div className="grid h-9 w-9 place-items-center rounded-full border border-line transition group-hover:border-accent group-hover:bg-accent group-hover:text-on-accent">
                            <ArrowRight size={17} />
                          </div>
                        </div>

                        <h3 className="mt-7 text-lg font-extrabold">
                          {item.title}
                        </h3>

                        <p className="mt-1 text-sm text-muted">
                          {item.description}
                        </p>

                        <div className="mt-5 flex items-center gap-2 text-xs font-bold text-accent">
                          Explore service
                          <ArrowRight size={14} className="transition group-hover:translate-x-1" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* SUBCATEGORY SELECTION */}
            {category && selectedCategory && (
              <div className="mt-6 rise">
                <div className="rounded-3xl border border-line bg-card p-5 sm:p-7">
                  <div className="flex items-center gap-3 border-b border-line pb-5">
                    <div className={`grid h-12 w-12 place-items-center rounded-2xl bg-bg ${selectedCategory.accent}`}>
                      {(() => {
                        const Icon = selectedCategory.icon;
                        return <Icon size={24} />;
                      })()}
                    </div>
                    <div>
                      <h3 className="font-extrabold">
                        Select your request
                      </h3>
                      <p className="text-xs text-muted">
                        Choose one of the following
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    {selectedCategory.options.map(option => {
                      const Icon = option.icon;
                      const active = subChoice === option.id;

                      return (
                        <button
                          key={option.id}
                          onClick={() => chooseOption(option)}
                          className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 ${
                            active
                              ? 'border-accent bg-accent-soft ring-1 ring-accent'
                              : 'border-line bg-bg hover:border-accent/50'
                          }`}
                        >
                          <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                            active ? 'bg-accent text-on-accent' : 'bg-card text-muted'
                          }`}>
                            <Icon size={19} />
                          </div>

                          <span className="flex-1 text-sm font-bold">
                            {option.label}
                          </span>

                          {active ? (
                            <CheckCircle2 className="text-accent" size={19} />
                          ) : (
                            <div className="h-5 w-5 rounded-full border border-line" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* CUSTOM MESSAGE */}
                  <div className="mt-7">
                    <label htmlFor="note" className="flex items-center gap-2 text-sm font-extrabold">
                      <MessageCircle size={16} />
                      Anything else we should know?
                      <span className="font-medium text-muted">(Optional)</span>
                    </label>

                    <textarea
                      id="note"
                      value={note}
                      onChange={e => setNote(e.target.value)}
                      maxLength={300}
                      rows={3}
                      placeholder="Add details about your request..."
                      className="mt-3 w-full resize-none rounded-2xl border border-line bg-bg p-4 text-sm outline-none transition placeholder:text-muted/60 focus:border-accent focus:ring-2 focus:ring-accent/10"
                    />

                    <p className="mt-1 text-right text-xs text-muted">
                      {note.length}/300
                    </p>
                  </div>

                  {error && (
                    <p className="mt-4 rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">
                      {error}
                    </p>
                  )}

                  {/* LIVE REQUEST PREVIEW */}
                  {selectedOption && (
                    <div className="mt-5 rounded-2xl border border-accent/20 bg-accent-soft p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-accent">
                        REQUEST PREVIEW
                      </p>
                      <p className="mt-1 font-extrabold">
                        {selectedOption.label}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {venue} · Table {table}
                      </p>
                    </div>
                  )}

                  <button
                    onClick={send}
                    disabled={!subChoice || busy}
                    className="mt-5 flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-accent text-base font-extrabold text-on-accent shadow-lg shadow-accent/20 transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="animate-spin" size={20} />
                        Sending request...
                      </>
                    ) : (
                      <>
                        <Send size={18} />
                        Send request
                        <ArrowRight size={18} />
                      </>
                    )}
                  </button>

                  <p className="mt-4 flex items-center justify-center gap-2 text-xs text-muted">
                    <ShieldCheck size={15} />
                    Your request will be sent directly to restaurant staff.
                  </p>
                </div>
              </div>
            )}
          </section>
        </>
      )}

      {/* FOOTER */}
      <footer className="mt-12 border-t border-line pt-6">
        <div className="flex flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-accent" />
            <span className="text-sm font-extrabold">Better service, effortlessly.</span>
          </div>
          <p className="text-xs text-muted">
            Powered by ATTEND · Restaurant assistance
          </p>
        </div>
      </footer>
    </Page>
  );
}
