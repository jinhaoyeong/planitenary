/** The Planitenary mark: a route line from where you are to where you are going. */
export function RouteMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden="true" focusable="false">
      <rect width="26" height="26" rx="7" fill="var(--tt-accent, #2b5c93)" />
      <path d="M7.5 18.5V13a4 4 0 0 1 4-4h7" fill="none" stroke="var(--tt-on-accent, #ffffff)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="7.5" cy="18.5" r="2.6" fill="var(--tt-accent, #2b5c93)" stroke="var(--tt-on-accent, #ffffff)" strokeWidth="2" />
      <circle cx="19" cy="9" r="2.9" fill="var(--tt-on-accent, #ffffff)" />
    </svg>
  );
}

export function Wordmark({ size = 26 }: { size?: number }) {
  return (
    <>
      <RouteMark size={size} />
      <span>planitenary</span>
    </>
  );
}
