/** What a button's game asks of you, in a few words under its name. */
export function Choice({ name, what, mic = false, play = false }: { name: string; what: string; mic?: boolean; play?: boolean }) {
  return (
    <>
      {play && (
        <svg className="mic" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M10 8l6 4-6 4z" fill="currentColor" />
        </svg>
      )}
      {mic && (
        <svg className="mic" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="8.5" y="2" width="7" height="12" rx="3.5" fill="currentColor" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
      <span>
        {name} <small>{what}</small>
      </span>
    </>
  );
}
