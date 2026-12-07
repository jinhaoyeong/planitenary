import { useState, type ReactNode } from 'react';
import { ChevronRight, History, LayoutTemplate, Moon, PawPrint, Sun, UserRound, Users } from 'lucide-react';
import { clsx } from 'clsx';
import { PageHeader } from './ui/PageHeader';
import { useTravellerLabels } from '../hooks/useTravellerLabels';
import { DEFAULT_TRAVELLER_LABELS, EDITION, setTravellerLabels } from '../edition';

interface SettingsPageProps {
  tripName: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  showPets: boolean;
  onTogglePets: () => void;
  onEditFrontPage: () => void;
  onOpenRestore: () => void;
  /** Only in the open edition, which has accounts. */
  onOpenProfile?: () => void;
}

function Section({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <h3 className="px-1 mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>{title}</h3>
      <div
        className="rounded-3xl border overflow-hidden divide-y divide-[var(--border)]"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
      >
        {children}
      </div>
      {note && <p className="px-1 mt-2 text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>{note}</p>}
    </section>
  );
}

function RowIcon({ children }: { children: ReactNode }) {
  return (
    <span
      className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0"
      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
      aria-hidden
    >
      {children}
    </span>
  );
}

function RowText({ label, detail }: { label: string; detail?: string }) {
  return (
    <span className="min-w-0 flex-1 text-left">
      <span className="block text-sm font-semibold" style={{ color: 'var(--ink)' }}>{label}</span>
      {detail && <span className="block text-xs mt-0.5 leading-snug" style={{ color: 'var(--ink-muted)' }}>{detail}</span>}
    </span>
  );
}

/** A row that opens something. */
function LinkRow({ icon, label, detail, onClick }: { icon: ReactNode; label: string; detail?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--accent-soft)]/40 active:bg-[var(--accent-soft)]"
    >
      <RowIcon>{icon}</RowIcon>
      <RowText label={label} detail={detail} />
      <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--ink-muted)' }} aria-hidden />
    </button>
  );
}

/** A row with an on/off switch. */
function SwitchRow({ icon, label, detail, checked, onChange }: { icon: ReactNode; label: string; detail?: string; checked: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className="w-full flex items-center gap-3 px-4 py-3.5"
    >
      <RowIcon>{icon}</RowIcon>
      <RowText label={label} detail={detail} />
      <span
        className="relative w-11 h-6 rounded-full transition-colors shrink-0"
        style={{ backgroundColor: checked ? 'var(--accent)' : 'color-mix(in srgb, var(--ink-muted) 35%, transparent)' }}
        aria-hidden
      >
        <span
          className={clsx('absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200', checked && 'translate-x-5')}
        />
      </span>
    </button>
  );
}

/** What the two people voting on plans are called, on this phone. */
function VoterNames() {
  const labels = useTravellerLabels();
  const [draft, setDraft] = useState(labels);
  const [saved, setSaved] = useState(false);
  // Follow a rename made elsewhere (the votes box, another tab) until the fields are touched.
  const [shownFor, setShownFor] = useState(labels);
  if (shownFor !== labels) {
    setShownFor(labels);
    setDraft(labels);
  }
  const changed = draft.ahhao.trim() !== labels.ahhao || draft.belle.trim() !== labels.belle;

  return (
    <form
      className="px-4 py-3.5 space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        setTravellerLabels({
          ahhao: draft.ahhao.trim() || DEFAULT_TRAVELLER_LABELS.ahhao,
          belle: draft.belle.trim() || DEFAULT_TRAVELLER_LABELS.belle,
        });
        setSaved(true);
      }}
    >
      <div className="flex items-center gap-3">
        <RowIcon><Users className="w-4 h-4" /></RowIcon>
        <RowText label="Names on votes" detail="Shown on the Mood votes for each plan." />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input
          value={draft.ahhao}
          maxLength={24}
          onChange={(event) => { setDraft({ ...draft, ahhao: event.target.value }); setSaved(false); }}
          placeholder={DEFAULT_TRAVELLER_LABELS.ahhao}
          aria-label="First person's name"
          className="editorial-input is-compact"
        />
        <input
          value={draft.belle}
          maxLength={24}
          onChange={(event) => { setDraft({ ...draft, belle: event.target.value }); setSaved(false); }}
          placeholder={DEFAULT_TRAVELLER_LABELS.belle}
          aria-label="Second person's name"
          className="editorial-input is-compact"
        />
      </div>
      <div className="flex items-center justify-end gap-3">
        {saved && !changed && <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>Saved</span>}
        <button type="submit" disabled={!changed} className="pill-btn pill-primary !py-2 !px-4 text-sm disabled:opacity-40">
          Save names
        </button>
      </div>
    </form>
  );
}

export function SettingsPage({ tripName, theme, onToggleTheme, showPets, onTogglePets, onEditFrontPage, onOpenRestore, onOpenProfile }: SettingsPageProps) {
  return (
    <div className="max-w-2xl mx-auto">
      <PageHeader title="Settings" subtitle="Saved on this phone." />
      <div className="space-y-8">
        <Section title="Look">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <RowIcon>{theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}</RowIcon>
            <RowText label="Theme" />
            <div className="inline-flex p-1 rounded-full shrink-0" style={{ backgroundColor: 'var(--bg)' }} role="radiogroup" aria-label="Theme">
              {(['light', 'dark'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={theme === option}
                  onClick={() => { if (theme !== option) onToggleTheme(); }}
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize transition-colors"
                  style={theme === option
                    ? { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }
                    : { color: 'var(--ink-muted)' }}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
          <SwitchRow
            icon={<PawPrint className="w-4 h-4" />}
            label="Pets"
            detail="The little animals that wander around the screen."
            checked={showPets}
            onChange={onTogglePets}
          />
        </Section>

        <Section title="People">
          <VoterNames />
          {onOpenProfile && (
            <LinkRow icon={<UserRound className="w-4 h-4" />} label="Your profile" detail="Name, photo and account." onClick={onOpenProfile} />
          )}
        </Section>

        <Section title={tripName ? `This trip · ${tripName}` : 'This trip'}>
          <LinkRow
            icon={<LayoutTemplate className="w-4 h-4" />}
            label="Edit the front page"
            detail="The title, words and photo caption at the top."
            onClick={onEditFrontPage}
          />
          <LinkRow
            icon={<History className="w-4 h-4" />}
            label="Restore from a backup"
            detail="Bring back plans, budget, checklist, drafts or photos."
            onClick={onOpenRestore}
          />
        </Section>

        <p className="text-center text-xs pb-4" style={{ color: 'var(--ink-muted)' }}>
          {EDITION.appName} · works offline once it has been opened
        </p>
      </div>
    </div>
  );
}
