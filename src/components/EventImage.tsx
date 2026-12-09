import { useEffect, useState } from 'react';
import { BookOpen, CalendarDays, Code2, Award, Compass, Users } from 'lucide-react';
import type { EventCategory } from '../types';

interface EventImageProps {
  src: string;
  alt: string;
  category: EventCategory;
  title: string;
  className?: string;
}

function CategoryGlyph({ category }: { category: EventCategory }) {
  const props = { className: 'h-7 w-7 text-[#1E3A8A]/75', strokeWidth: 1.5 };
  switch (category) {
    case 'Technical':
      return <Code2 {...props} />;
    case 'Academic':
      return <BookOpen {...props} />;
    case 'Sports':
      return <Award {...props} />;
    case 'Cultural':
      return <Compass {...props} />;
    case 'Career':
      return <CalendarDays {...props} />;
    default:
      return <Users {...props} />;
  }
}

function resolveFallbackImage(category: EventCategory, title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes('green') || lower.includes('plant') || lower.includes('civic')) {
    return '/src/assets/images/event_green_campus_1796844384216.jpg';
  }
  if (lower.includes('debate') || lower.includes('orientation') || lower.includes('societies')) {
    return '/src/assets/images/event_debate_trials_1796844384412.jpg';
  }
  switch (category) {
    case 'Technical':
      return '/src/assets/images/event_tech_symposium_1796154649936.jpg';
    case 'Academic':
      return '/src/assets/images/event_law_moot_1796154649233.jpg';
    case 'Sports':
      return '/src/assets/images/event_sports_cricket_1796154650018.jpg';
    case 'Cultural':
      return '/src/assets/images/event_cultural_gala_1796154648459.jpg';
    case 'Career':
      return '/src/assets/images/event_career_summit_1796154648907.jpg';
    default:
      return '/src/assets/images/event_debate_trials_1796844384412.jpg';
  }
}

export function EventImage({ src, alt, category, title, className = 'h-52 w-full' }: EventImageProps) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = (src || '').trim() || resolveFallbackImage(category, title);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  if (failed) {
    return (
      <div
        className={`relative flex flex-col justify-between overflow-hidden border-b border-[#E5DEC9] bg-gradient-to-br from-[#F3EFE6] via-[#FAF7F0] to-[#EDE6D8] p-6 ${className}`}
      >
        <div className="flex items-center justify-between transition-transform duration-300 ease-out group-hover:-translate-y-0.5">
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#57534E]">
            {category}
          </span>
          <div className="transition-transform duration-300 ease-out group-hover:scale-110 group-hover:rotate-3">
            <CategoryGlyph category={category} />
          </div>
        </div>
        <div className="transition-transform duration-300 ease-out group-hover:translate-x-0.5">
          <p className="line-clamp-2 font-serif text-lg font-medium leading-snug text-[#1C1917]">
            {title}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">PU Pothohar Campus Archive</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden border-b border-[#E5DEC9] bg-[#F3EFE6] ${className}`}>
      <img
        src={resolvedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1C1917]/20 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
    </div>
  );
}
