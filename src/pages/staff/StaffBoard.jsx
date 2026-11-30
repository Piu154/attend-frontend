import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, BellOff, BellRing, CheckCheck, Clock, LogOut, Search, UserRound, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../../auth';
import Logo from '../../ui/Logo';
import ThemeToggle from '../../ui/ThemeToggle';
import { SERVICE_LABEL, ago, clock, mmss } from '../../services';

const TABS = [['all', 'All'], ['new', 'New'], ['handled', 'In progress'], ['done', 'Done']];
const DONE_LABEL = { completed: 'Served', expired: 'Auto-closed', rejected: 'Declined' };
const STAFF_LABELS = Array.from({ length: 8 }, (_, i) => `Staff ${i + 1}`);
const CHIME_EVERY_MS = 20000; // the chime repeats until every waiting request is accepted

const sameDay = (iso) => new Date(iso).toDateString() === new Date().toDateString();

export default function StaffBoard() {
  const { request, logout, branch, restaurant } = useAuth();
  const [queue, setQueue] = useState({ needsAction: [], inProgress: [] });
  const [history, setHistory] = useState([]);
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [skew, setSkew] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [online, setOnline] = useState(true);
  const [sound, setSound] = useState(() => localStorage.getItem('attend.sound') === 'on');
  const [me, setMe] = useState(() => localStorage.getItem('attend.staffLabel') || 'Staff 1');
  const [notice, setNotice] = useState('');
  const seen = useRef(null);
  const soundOn = useRef(sound);

  useEffect(() => {
    soundOn.current = sound;
  }, [sound]);

  const beep = useCallback(() => {
    if (!soundOn.current) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.22].forEach((delay) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = delay ? 1040 : 820;
        gain.gain.value = 0.09;
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.18);
      });
      setTimeout(() => ctx.close(), 800);
    } catch {
      /* sound is optional, the screen always shows new requests */
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const [q, h] = await Promise.all([request('/requests'), request('/requests/history')]);
      setSkew(Date.parse(q.serverTime) - Date.now());
      setQueue(q);
      setHistory(h);
      setOnline(true);
      const ids = new Set(q.needsAction.map((r) => r.id));
      // another request arrived while some were already waiting (the repeating chime covers the first one)
      if (seen.current && seen.current.size > 0 && [...ids].some((id) => !seen.current.has(id))) beep();
      seen.current = ids;
    } catch (e) {
      if (e.status !== 401) setOnline(false);
    }
  }, [request, beep]);

  // check for changes every 3 seconds, and tick the clock every second
  useEffect(() => {
    load();
    const poll = setInterval(load, 3000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [load]);

  // a continuous chime while ANY request is still waiting for someone to accept it
  const waiting = queue.needsAction.length > 0;
  useEffect(() => {
    if (!sound || !waiting) return;
    beep();
    const t = setInterval(beep, CHIME_EVERY_MS);
    return () => clearInterval(t);
  }, [sound, waiting, beep]);

  useEffect(() => {
    const n = queue.needsAction.length;
    document.title = (n ? `(${n}) ` : '') + 'ATTEND Staff';
  }, [queue]);

  function toggleSound() {
    const next = !sound;
    setSound(next);
    localStorage.setItem('attend.sound', next ? 'on' : 'off');
  }

  function pickMe(value) {
    if (value === '__custom') {
      const name = window.prompt('Your name or number (up to 30 characters)', '');
      if (!name || !name.trim()) return;
      value = name.trim().slice(0, 30);
    }
    localStorage.setItem('attend.staffLabel', value);
    setMe(value);
  }

  async function act(id, action, body) {
    setNotice('');
    try {
      await request(`/requests/${id}/${action}`, { method: 'PATCH', body });
    } catch (e) {
      // two people tapped at the same moment, or the customer sent it again: the first one won
      if (e.status === 409 || e.status === 404) setNotice('Someone already handled this request.');
      else if (e.status === 429) setNotice(`Please wait ${e.data?.retryAfterSeconds ?? 'a moment'}s before telling the customer again.`);
      else setNotice(e.message);
    }
    load();
  }

  const serverNow = now + skew;
  const all = [
    ...queue.needsAction.map((r) => ({ ...r, group: 'new' })),
    ...queue.inProgress.map((r) => ({ ...r, group: 'handled' })),
    ...history.map((r) => ({ ...r, group: 'done' })),
  ];
  const servedToday = history.filter((r) => r.status === 'completed' && r.closedAt && sameDay(r.closedAt)).length;
  const counts = { all: all.length, new: queue.needsAction.length, handled: queue.inProgress.length, done: history.length };
  const term = search.trim().toLowerCase();
  const shown = all.filter((r) => (tab === 'all' || r.group === tab) && (!term || String(r.table.number).toLowerCase().includes(term)));
  const overdueCount = queue.needsAction.filter((r) => r.overdue).length;
  const labels = STAFF_LABELS.includes(me) ? STAFF_LABELS : [...STAFF_LABELS, me];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-line bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
          <Logo size={28} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-extrabold">
              {restaurant?.name}
              {branch ? ` · ${branch.name}` : ''}
            </p>
          </div>
          <span className={'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ' + (online ? 'bg-ok-soft text-ok' : 'bg-danger-soft text-danger')}>
            {online ? <Wifi size={14} /> : <WifiOff size={14} />}
            {online ? 'Live' : 'Offline'}
          </span>
          <label className="flex items-center gap-1.5 rounded-full border border-line bg-card py-1 pl-3 pr-1 text-xs font-bold text-muted">
            <UserRound size={14} /> You are
            <select value={me} onChange={(e) => pickMe(e.target.value)} className="rounded-full bg-bg px-2 py-1.5 text-xs font-extrabold text-ink outline-none">
              {labels.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
              <option value="__custom">Other name…</option>
            </select>
          </label>
          <span className="hidden text-sm font-bold tabular-nums text-muted sm:block">{new Date(now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
          <button
            onClick={toggleSound}
            aria-pressed={sound}
            aria-label={sound ? 'Mute the chime' : 'Turn on the chime'}
            title={sound ? 'Chime on: repeats until a request is accepted' : 'Tap to turn the chime on'}
            className={'grid h-10 w-10 place-items-center rounded-full border border-line ' + (sound ? 'bg-accent-soft text-accent' : 'bg-card text-muted')}
          >
            {sound ? <Bell size={18} /> : <BellOff size={18} />}
          </button>
          <ThemeToggle />
          <button onClick={logout} aria-label="Sign out" className="grid h-10 w-10 place-items-center rounded-full border border-line bg-card text-muted hover:text-ink">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-6">
        {!sound && waiting && (
          <button onClick={toggleSound} className="mb-4 w-full rounded-2xl bg-warn-soft p-3 text-center text-sm font-bold text-warn">
            The chime is off. Tap here to turn it on so you never miss a request.
          </button>
        )}
        {!online && (
          <p role="alert" className="mb-4 rounded-2xl bg-danger-soft p-3 text-center text-sm font-bold text-danger">
            Connection lost. New requests may be missing. Reconnecting…
          </p>
        )}
        {overdueCount > 0 && (
          <p role="alert" className="mb-4 rounded-2xl bg-danger p-3 text-center text-sm font-extrabold text-white">
            {overdueCount} request{overdueCount > 1 ? 's have' : ' has'} been waiting too long. Please attend now.
          </p>
        )}
        {notice && <p className="mb-4 rounded-2xl bg-warn-soft p-3 text-center text-sm font-bold text-warn">{notice}</p>}

        <section className="grid grid-cols-3 gap-3">
          {[['New', counts.new, 'text-accent'], ['In progress', counts.handled, ''], ['Served today', servedToday, 'text-ok']].map(([label, value, tone]) => (
            <div key={label} className="rounded-2xl border border-line bg-card p-4">
              <p className={'text-3xl font-extrabold tracking-tight ' + tone}>{String(value).padStart(2, '0')}</p>
              <p className="text-xs font-bold text-muted">{label}</p>
            </div>
          ))}
        </section>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-2">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={'rounded-full px-4 py-2 text-sm font-bold transition ' + (tab === key ? 'bg-accent text-on-accent' : 'border border-line bg-card text-muted hover:text-ink')}
              >
                {label} <span className="opacity-70">{counts[key]}</span>
              </button>
            ))}
          </div>
          <label className="relative ml-auto w-full sm:w-56">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search table number"
              inputMode="numeric"
              className="h-11 w-full rounded-full border border-line bg-card pl-10 pr-4 text-sm outline-none focus:border-accent"
            />
          </label>
        </div>

        {shown.length === 0 && (
          <div className="mt-16 text-center text-muted">
            <CheckCheck className="mx-auto mb-3" size={36} />
            <p className="font-bold">{term ? 'No requests for that table.' : tab === 'done' ? 'Finished requests will appear here.' : 'All clear. New requests appear here instantly.'}</p>
          </div>
        )}

        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((r) => {
            const fresh = r.group === 'new' && serverNow - Date.parse(r.createdAt) < 60000;
            const tone =
              r.group === 'done' ? 'border-line opacity-75' : r.overdue ? 'border-danger bg-danger-soft' : r.group === 'handled' ? 'border-accent/50 bg-accent-soft/40' : 'border-line';
            const bellIn = r.bellAvailableAt ? (Date.parse(r.bellAvailableAt) - serverNow) / 1000 : null;
            return (
              <article key={r.id} className={'rise rounded-3xl border bg-card p-5 shadow-sm ' + tone + (fresh ? ' ring-2 ring-accent' : '')}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-muted">Table</p>
                    <p className="text-4xl font-extrabold leading-none tracking-tight">{r.table.number}</p>
                  </div>
                  <span
                    className={
                      'rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wide ' +
                      (r.group === 'new' ? (r.overdue ? 'bg-danger text-white' : 'bg-accent text-on-accent') : r.group === 'handled' ? 'bg-ok-soft text-ok' : r.status === 'completed' ? 'bg-ok-soft text-ok' : 'bg-line text-muted')
                    }
                  >
                    {r.group === 'new' ? (r.overdue ? 'Overdue' : r.reminders ? 'Sent again' : 'New') : r.group === 'handled' ? 'In progress' : DONE_LABEL[r.status]}
                  </span>
                </div>

                <p className="mt-4 text-lg font-extrabold">{SERVICE_LABEL[r.type] || r.type}</p>
                {r.details && <p className="mt-1 rounded-xl bg-bg px-3 py-2 text-sm">“{r.details}”</p>}
                <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
                  <Clock size={14} /> Received {ago(r.createdAt, serverNow)} · {clock(r.createdAt)}
                </p>
                {r.acceptedBy && r.group !== 'new' && (
                  <p className="mt-1 text-sm text-muted">
                    Accepted by {r.acceptedBy}
                    {r.servedBy ? ` · served by ${r.servedBy}` : ''}
                  </p>
                )}

                {r.group === 'new' && (
                  <div className="mt-4 grid gap-2">
                    <button onClick={() => act(r.id, 'approve', { staff: me })} className="h-12 w-full rounded-2xl bg-accent font-extrabold text-on-accent transition active:scale-[0.98]">
                      Accept / Start
                    </button>
                    <button
                      onClick={() => act(r.id, 'bell')}
                      disabled={r.bellCount >= 2 || bellIn > 0}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line text-sm font-bold text-ink transition enabled:hover:border-accent disabled:text-muted disabled:opacity-70"
                    >
                      <BellRing size={16} />
                      {r.bellCount >= 2 ? 'Customer has been reassured twice' : bellIn > 0 ? `Tell customer we’re coming · ${mmss(bellIn)}` : 'Tell customer we’re coming'}
                    </button>
                    {r.bellCount > 0 && <p className="text-center text-xs text-muted">The customer was told someone is on the way ({r.bellCount} of 2).</p>}
                  </div>
                )}

                {r.group === 'handled' && (
                  <button onClick={() => act(r.id, 'serve', { staff: me })} className="mt-4 h-12 w-full rounded-2xl bg-ink font-extrabold text-bg transition active:scale-[0.98]">
                    Mark served
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </main>
    </div>
  );
}