/**
 * A day as a small calendar leaf, the way the Calendar app draws its icon:
 * the weekday on top in the place's colour, the date large beneath. A day
 * with no date shows its number instead.
 */
export function DateTile({ date, dayNumber, colour, size = 'md' }: {
  date: Date | null | undefined;
  dayNumber: number;
  /** The colour of the day's place. */
  colour: string;
  size?: 'md' | 'lg';
}) {
  const large = size === 'lg';
  return (
    <span
      className={`inline-flex flex-col items-center justify-center shrink-0 rounded-xl ${large ? 'w-[4.25rem] h-[4.25rem]' : 'w-[3.25rem] h-14'}`}
      style={{ backgroundColor: 'var(--surface)', border: '2px solid var(--outline)' }}
      aria-hidden="true"
    >
      <span className="text-xs font-bold leading-none" style={{ color: colour }}>
        {date ? date.toLocaleDateString(undefined, { weekday: 'short' }) : 'Day'}
      </span>
      <span
        className={`font-display leading-none mt-1 tabular-nums ${large ? 'text-[1.6rem]' : 'text-xl'}`}
        style={{ color: 'var(--ink)' }}
      >
        {date ? date.getDate() : dayNumber}
      </span>
    </span>
  );
}
