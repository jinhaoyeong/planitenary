import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { countryFlag, findCountry, searchCountries } from '../lib/countries';

/**
 * A country, found by typing: the field shows the chosen one, and focusing it
 * opens the list to search ("jap", "uk", "korea", "EUR"). Arrow keys and
 * Enter work as in a select.
 */
export function CountryPicker({ id, value, onChange, label, placeholder = 'Choose a country' }: {
  id: string;
  /** The chosen country's code, or '' for none yet. */
  value: string;
  onChange: (code: string) => void;
  label: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const chosen = findCountry(value);
  const matches = useMemo(() => searchCountries(query), [query]);
  const listId = `${id}-countries`;
  const optionId = (code: string) => `${id}-country-${code}`;

  // Keep the highlighted country in sight as the arrow keys move it.
  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const openList = () => {
    setOpen(true);
    setQuery('');
    // Start on the chosen country, so the list opens where it is.
    setActive(Math.max(0, searchCountries('').findIndex((country) => country.code === value)));
    // On a phone, lift the field so the list isn't under the keyboard.
    if (window.matchMedia('(pointer: coarse)').matches) {
      window.setTimeout(() => inputRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250);
    }
  };

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  const choose = (code: string) => {
    onChange(code);
    close();
    inputRef.current?.blur();
  };

  return (
    <div className="flex-1 min-w-0">
      <div className="relative">
        <span aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center text-base leading-none" style={{ color: 'var(--ink-muted)' }}>
          {!open && chosen ? countryFlag(chosen.code) : <Search className="w-4 h-4" />}
        </span>
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && matches[active] ? optionId(matches[active].code) : undefined}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          value={open ? query : chosen ? `${chosen.name} · ${chosen.currency}` : ''}
          placeholder={open ? (chosen ? `${chosen.name} — type to search` : 'Type to search') : placeholder}
          onFocus={openList}
          onClick={() => !open && openList()}
          onBlur={close}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              if (!open) openList();
              else setActive((index) => Math.min(matches.length - 1, index + 1));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActive((index) => Math.max(0, index - 1));
            } else if (event.key === 'Enter') {
              // Choosing never submits the form around it.
              event.preventDefault();
              if (open && matches[active]) choose(matches[active].code);
            } else if (event.key === 'Escape' && open) {
              // Closes the list, not the dialog it's in.
              event.preventDefault();
              event.stopPropagation();
              close();
            }
          }}
          className="editorial-input"
          style={{ paddingLeft: '2.6rem', paddingRight: '2.5rem' }}
        />
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 transition-[rotate]"
          style={{ color: 'var(--ink-muted)', rotate: open ? '180deg' : undefined }}
        />
      </div>
      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          className="mt-1.5 max-h-60 overflow-y-auto overscroll-contain rounded-2xl p-1"
          style={{ border: '1.5px solid var(--border)', backgroundColor: 'var(--bg-elevated)', boxShadow: 'var(--shadow-lift)' }}
        >
          {matches.length === 0 ? (
            <li className="px-3 py-2.5 text-sm" style={{ color: 'var(--ink-muted)' }}>No country called “{query.trim()}”.</li>
          ) : (
            matches.map((country, index) => (
              <li
                key={country.code}
                id={optionId(country.code)}
                role="option"
                aria-selected={country.code === value}
                data-index={index}
                // Keeps the field focused, so the tap lands as a choice.
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => setActive(index)}
                onClick={() => choose(country.code)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm cursor-pointer"
                style={{
                  backgroundColor: index === active ? 'var(--accent-soft)' : 'transparent',
                  color: 'var(--ink)',
                  fontWeight: country.code === value ? 700 : 500,
                }}
              >
                <span aria-hidden className="text-base leading-none">{countryFlag(country.code)}</span>
                <span className="flex-1 min-w-0 truncate">{country.name}</span>
                <span className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>{country.currency}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
