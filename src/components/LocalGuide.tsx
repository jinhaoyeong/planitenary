import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import { Banknote, Car, ChevronDown, ExternalLink, HandCoins, Languages, Maximize2, Phone, Plug, Smartphone, Volume2 } from 'lucide-react';
import type { Itinerary } from '../data';
import { useCurrency } from '../contexts/CurrencyContext';
import { countryFlag, countryName, currencyOfCountry } from '../lib/countries';
import { currencyDecimals, currencyLabels, currencyName, rateBetween, type ExchangeRates } from '../lib/currency';
import { hasPack, packFor, plugAdvice, type DestinationPack, type Phrase } from '../lib/destinationPacks';
import { tripPlaces } from '../lib/trips';
import { useFocusedCountry } from '../hooks/useFocusedCountry';

const OPEN_KEY = 'local-guide-open';

/** "RM 6.30" for letter signs, "¥10" for symbols. */
const withSign = (sign: string, amount: string) => (/[A-Za-z]$/.test(sign) ? `${sign} ${amount}` : `${sign}${amount}`);

/** Three handy amounts of the local money and what each costs from home. */
function moneySteps(local: string, home: string, rates: ExchangeRates) {
  if (local === home) return null;
  const rate = rateBetween(local, home, rates);
  if (!rate) return null;
  const labels = currencyLabels([home, local]);
  const base = 10 ** Math.max(0, Math.ceil(Math.log10(1 / rate)));
  return [1, 10, 100].map((times) => {
    const localAmount = base * times;
    const homeAmount = localAmount * rate;
    const digits = Math.min(homeAmount < 10 ? 2 : 0, currencyDecimals(home));
    return {
      local: withSign(labels[local], localAmount.toLocaleString()),
      home: withSign(labels[home], homeAmount.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })),
    };
  });
}

function plugText(home: string, pack: DestinationPack) {
  if (!pack.plugs) return null;
  const advice = plugAdvice(home, pack.country);
  const from = countryName(home);
  const fit = {
    fits: `Plugs from ${from} fit.`,
    some: `Some plugs from ${from} fit; bring an adapter for the rest.`,
    adapter: `Bring an adapter: plugs from ${from} won't fit.`,
    unknown: 'Check that your plugs fit, or bring a universal adapter.',
  }[advice.fit];
  const short = { fits: 'Plugs fit', some: 'Some plugs fit', adapter: 'Adapter needed', unknown: `Type ${pack.plugs.types.join('/')}` }[advice.fit];
  return {
    types: `Type ${pack.plugs.types.join(', ')} · ${pack.plugs.volts} V`,
    fit,
    short,
    volts: advice.voltageDiffers
      ? 'The voltage is different from home. Phone and laptop chargers usually handle 100–240 V; check hair dryers and straighteners.'
      : null,
  };
}

function roadText(home: string, pack: DestinationPack) {
  if (!pack.drivesOn) return null;
  const look = pack.drivesOn === 'left' ? 'right' : 'left';
  const homeSide = packFor(home).drivesOn;
  const flipped = homeSide && homeSide !== pack.drivesOn ? ' That is the other side from home.' : '';
  return `Traffic keeps ${pack.drivesOn}: look ${look} first when you cross.${flipped}`;
}

const wikivoyageUrl = (country: string) =>
  `https://en.wikivoyage.org/wiki/Special:Search?search=${encodeURIComponent(countryName(country))}&go=Go`;

/** Whether this phone has a voice for the language; voices load a moment after the page. */
function useVoice(lang: string | undefined) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [, setVoicesLoaded] = useState(0);
  useEffect(() => {
    if (!supported) return;
    const update = () => setVoicesLoaded((count) => count + 1);
    window.speechSynthesis.addEventListener('voiceschanged', update);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update);
  }, [supported]);
  if (!supported || !lang) return null;
  const wanted = lang.toLowerCase();
  // A Mandarin voice would read Cantonese wrong, so Hong Kong needs its own.
  const strict = wanted === 'zh-hk';
  const voices = window.speechSynthesis.getVoices();
  const tag = (voice: SpeechSynthesisVoice) => voice.lang.toLowerCase().replace('_', '-');
  return (
    voices.find((voice) => tag(voice) === wanted) ??
    (strict ? undefined : voices.find((voice) => tag(voice).split('-')[0] === wanted.split('-')[0])) ??
    null
  );
}

function Fact({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border-2 p-4" style={{ borderColor: 'var(--outline)' }}>
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
        <Icon className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
        {title}
      </div>
      <div className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--ink)' }}>{children}</div>
    </div>
  );
}

function PhraseCard({ phrase, lang, onClose }: { phrase: Phrase; lang?: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={phrase.en}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center p-6 text-center cursor-pointer"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      <span className="eyebrow">{phrase.en}</span>
      <div lang={lang} className="mt-8 text-6xl md:text-8xl font-semibold leading-tight break-words max-w-full" style={{ color: 'var(--ink)' }}>
        {phrase.local}
      </div>
      {phrase.say && <div className="mt-5 text-xl md:text-2xl italic" style={{ color: 'var(--ink-muted)' }}>{phrase.say}</div>}
      <div className="mt-12 text-xs" style={{ color: 'var(--ink-muted)' }}>Tap anywhere to close</div>
    </motion.div>
  );
}

/**
 * "Know before you go" for each country on the trip: the money from home,
 * plugs, traffic, tipping, emergency numbers, local apps and a few phrases.
 */
export function LocalGuide({ itinerary }: { itinerary: Pick<Itinerary, 'homeCountry' | 'destinationCountries'> }) {
  const { rates } = useCurrency();
  const { home, destinations } = tripPlaces(itinerary);
  const abroad = destinations.filter((code) => code !== home);
  const [picked, setPicked] = useState<string | null>(null);
  const [open, setOpen] = useState(() => localStorage.getItem(OPEN_KEY) === 'true');
  const [shown, setShown] = useState<Phrase | null>(null);
  const focused = useFocusedCountry();
  // A country chosen here wins; otherwise the day last looked at in the itinerary, then the main one.
  const country = picked && abroad.includes(picked) ? picked : focused && abroad.includes(focused) ? focused : abroad[0];
  const pack = packFor(country ?? home);
  const voice = useVoice(pack.speech);

  if (!country) return null;

  const toggle = () => {
    setOpen((current) => {
      localStorage.setItem(OPEN_KEY, String(!current));
      return !current;
    });
  };

  const known = hasPack(country);
  const localCurrency = currencyOfCountry(country);
  const homeCurrency = currencyOfCountry(home);
  const steps = moneySteps(localCurrency, homeCurrency, rates);
  const plugs = plugText(home, pack);
  const roads = roadText(home, pack);
  const police = pack.emergency?.[0];

  const speak = (text: string) => {
    if (!voice) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.85;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const summary = [
    steps ? `${steps[1].local} ≈ ${steps[1].home}` : null,
    plugs?.short ?? null,
    police ? `${police.label.split(',')[0]} ${police.number}` : null,
  ].filter(Boolean);

  return (
    <section className="editorial-card p-5 md:p-7" aria-labelledby="local-guide-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="eyebrow">Know before you go</span>
        {abroad.length > 1 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Country">
            {abroad.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setPicked(code)}
                aria-pressed={code === country}
                className="px-3 py-1.5 rounded-full text-xs font-semibold border-2 transition-colors"
                style={
                  code === country
                    ? { backgroundColor: 'var(--pick)', color: 'var(--pick-ink)', borderColor: 'var(--pick)' }
                    : { color: 'var(--ink)', borderColor: 'var(--outline)' }
                }
              >
                {countryFlag(code)} {countryName(code)}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="local-guide-body"
        className="mt-3 w-full flex items-start justify-between gap-4 text-left"
      >
        <div className="min-w-0">
          <h3 id="local-guide-title" className="font-display text-3xl md:text-4xl leading-tight" style={{ color: 'var(--ink)' }}>
            {countryFlag(country)} {countryName(country)}
          </h3>
          {summary.length > 0 && (
            <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>{summary.join(' · ')}</p>
          )}
        </div>
        <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold pt-2" style={{ color: 'var(--accent)' }}>
          {open ? 'Less' : 'More'}
          <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="local-guide-body"
            key={country}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="pt-5 grid gap-3 md:grid-cols-2">
              <Fact icon={Banknote} title="Money">
                {steps ? (
                  <>
                    <ul className="space-y-0.5 tabular-nums">
                      {steps.map((step) => (
                        <li key={step.local}>
                          <span className="font-semibold">{step.local}</span>
                          <span style={{ color: 'var(--ink-muted)' }}> ≈ {step.home}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {currencyName(localCurrency)} ({localCurrency}) ·{' '}
                      {rates.source === 'offline' ? 'offline rate' : `rate from ${new Date(rates.lastUpdated).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`}
                    </p>
                  </>
                ) : localCurrency === homeCurrency ? (
                  <>Same money as home: {currencyName(localCurrency)}.</>
                ) : (
                  <>{currencyName(localCurrency)} ({localCurrency}).</>
                )}
              </Fact>

              {plugs && (
                <Fact icon={Plug} title="Power">
                  <span className="font-semibold">{plugs.types}</span>
                  <br />
                  {plugs.fit}
                  {plugs.volts && <span className="block mt-1" style={{ color: 'var(--ink-muted)' }}>{plugs.volts}</span>}
                </Fact>
              )}

              {pack.emergency && (
                <Fact icon={Phone} title="Emergency">
                  <div className="flex flex-wrap gap-2">
                    {pack.emergency.map((entry) => (
                      <a
                        key={entry.label}
                        href={`tel:${entry.number}`}
                        className="inline-flex items-baseline gap-1.5 px-3 py-1.5 rounded-full border-2"
                        style={{ borderColor: 'var(--outline)' }}
                      >
                        <span className="font-bold tabular-nums">{entry.number}</span>
                        <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>{entry.label}</span>
                      </a>
                    ))}
                  </div>
                </Fact>
              )}

              {roads && <Fact icon={Car} title="On the road">{roads}</Fact>}
              {pack.tipping && <Fact icon={HandCoins} title="Tipping">{pack.tipping}</Fact>}

              <Fact icon={Smartphone} title={known ? 'Apps locals use' : 'Apps to set up'}>
                <ul className="space-y-1">
                  {pack.apps.map((app) => (
                    <li key={app.name}>
                      <span className="font-semibold">{app.name}</span>
                      <span style={{ color: 'var(--ink-muted)' }}> · {app.use}</span>
                    </li>
                  ))}
                </ul>
              </Fact>
            </div>

            {!known && (
              <p className="mt-4 text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                The app has no local guide for {countryName(country)} yet, so it won't guess. Check plugs, the emergency
                number and tipping before you go.
              </p>
            )}

            {pack.phrases.length > 0 && (
              <div className="mt-6">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  <Languages className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  A few words{pack.language ? ` of ${pack.language}` : ''}
                </div>
                {pack.phraseNote && <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>{pack.phraseNote}</p>}
                <ul className="mt-2">
                  {pack.phrases.map((phrase) => (
                    <li key={phrase.en} className="flex items-center gap-2 py-2.5 border-b last:border-b-0" style={{ borderColor: 'var(--border)' }}>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>{phrase.en}</div>
                        <div lang={pack.speech} className="text-lg font-semibold leading-snug" style={{ color: 'var(--ink)' }}>{phrase.local}</div>
                        {phrase.say && <div className="text-sm italic" style={{ color: 'var(--ink-muted)' }}>{phrase.say}</div>}
                      </div>
                      {voice && (
                        <button
                          type="button"
                          onClick={() => speak(phrase.local)}
                          aria-label={`Say “${phrase.en}” aloud`}
                          className="p-2.5 rounded-full shrink-0"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShown(phrase)}
                        aria-label={`Show “${phrase.en}” large`}
                        className="p-2.5 rounded-full shrink-0"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <a
              href={wikivoyageUrl(country)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              More on Wikivoyage <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </motion.div>
        )}
      </AnimatePresence>

      {/* In the page body: the card lifts on hover, which would pin a fixed overlay inside it. */}
      {createPortal(
        <AnimatePresence>
          {shown && <PhraseCard phrase={shown} lang={pack.speech} onClose={() => setShown(null)} />}
        </AnimatePresence>,
        document.body,
      )}
    </section>
  );
}
