import { useState } from 'react';

export function CampusCrest({ className = 'h-12 w-12' }: { className?: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        aria-label="University of the Punjab, Pothohar Campus"
        className={`flex items-center justify-center border border-[#D6CEBE] bg-[#F3EFE6] font-serif text-sm font-semibold text-[#1E3A8A] ${className}`}
      >
        PU
      </div>
    );
  }

  return (
    <img
      src="/assets/aistudio/image_880278d4.png"
      alt="University of the Punjab official emblem"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-contain ${className}`}
    />
  );
}
