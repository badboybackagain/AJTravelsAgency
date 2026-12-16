import { useRef } from 'react';
import { Search, X } from 'lucide-react';

export function ListingSearchBar({ label, placeholder, value, onChange, count, busy, notice }) {
  const input = useRef(null);
  const active = Boolean(value.trim());
  const clear = () => {
    onChange('');
    input.current?.focus();
  };

  return (
    <div className="listing-search" role="search" aria-label={label}>
      <div className="listing-field">
        <Search size={18} aria-hidden="true" />
        <input ref={input} type="search" aria-label={label} placeholder={placeholder}
          value={value} onChange={event => onChange(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Escape' && !event.nativeEvent.isComposing) clear();
          }} />
        {value && <button type="button" aria-label="Clear search" onClick={clear}>
          <X size={18} aria-hidden="true" />
        </button>}
      </div>
      <div role="status" aria-live="polite">
        {notice && <p>{notice}</p>}
        {active && <p>{busy ? 'Loading results?' : count
          ? `${count} result${count === 1 ? '' : 's'}`
          : 'No results found. Try another keyword.'}</p>}
      </div>
      {active && !busy && !count && <button type="button" onClick={clear}>Clear Search</button>}
      <style>{`
        .listing-hero-row { display:flex; align-items:flex-end; justify-content:space-between; gap:1.5rem; }
        .listing-search { flex:0 0 clamp(320px, 30vw, 380px); min-width:0; text-align:center; }
        .listing-field { display:flex; align-items:center; height:48px; padding-left:14px;
          color:#64748B; background:white; border:1px solid #CBD5E1; border-radius:12px;
          transition:border-color .15s ease, box-shadow .15s ease; }
        .listing-field:hover { border-color:#94A3B8; }
        .listing-field:focus-within { border-color:#0284C7; box-shadow:0 0 0 3px rgba(2,132,199,.15); }
        .listing-field input { flex:1; min-width:0; padding:0 10px; color:#0F172A;
          font:400 16px var(--font-body); outline:none; background:transparent; border:0; }
        .listing-field input::-webkit-search-cancel-button { display:none; }
        .listing-field input::placeholder { color:#64748B; }
        .listing-search button { display:inline-grid; place-items:center; min-width:42px;
          min-height:42px; color:#1D4ED8; font-weight:600; border-radius:10px; cursor:pointer; }
        .listing-search button:hover { background:#EFF6FF; }
        .listing-search p { margin-top:.5rem; color:#475569; font-size:.875rem; }
        @media (max-width: 991px) {
          .listing-hero-row { flex-direction:column; align-items:stretch; gap:1rem; }
          .listing-search { flex:auto; }
        }
        @media (max-width:768px) {
          .listing-field { height:44px; }
        }
      `}</style>
    </div>
  );
}
