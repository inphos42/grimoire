import { useEffect, useState } from 'react';
import { isSafeImageUrl } from '../engine/rules';

export function GrimoireCrest({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <polygon
        points="18,2 32,10 32,26 18,34 4,26 4,10"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <polygon
        points="18,7 27,22 9,22"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <line x1="18" y1="2" x2="18" y2="7" stroke="currentColor" strokeWidth="1.2" />
      <line x1="32" y1="10" x2="27" y2="22" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
      <line x1="4" y1="10" x2="9" y2="22" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
      <line x1="18" y1="34" x2="27" y2="22" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
      <line x1="18" y1="34" x2="9" y2="22" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
      <circle cx="18" cy="17" r="2" fill="currentColor" />
    </svg>
  );
}

export function CharacterAvatar({
  name,
  portraitUrl,
  sizeClass = 'w-14 h-14',
}: {
  name: string;
  portraitUrl?: string;
  sizeClass?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [portraitUrl]);

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  if (isSafeImageUrl(portraitUrl) && !failed) {
    return (
      <img
        src={portraitUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-xl object-cover shrink-0 border border-[var(--border-strong)] bg-[var(--elevated)]`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl shrink-0 border border-[var(--border-strong)] bg-[var(--elevated)] flex items-center justify-center font-display font-semibold text-[var(--primary)] select-none`}
      aria-label={name}
    >
      {initials || 'G'}
    </div>
  );
}
