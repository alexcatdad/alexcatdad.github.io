import { ArrowUpRight, Mail } from 'lucide-react';
import type { Basics } from '@/types/json-resume';

export function Header({ basics }: { basics: Basics }) {
  const { name, label, email, location, pronouns, profiles } = basics;
  const place = [location?.city, location?.countryCode].filter(Boolean).join(', ');
  return (
    <header className="mb-7">
      <p className="mb-3 text-xs uppercase tracking-[0.3em] text-primary">Résumé</p>
      <h1 className="font-serif text-4xl text-foreground md:text-5xl">{name}</h1>
      <p className="mt-2 font-serif text-xl italic text-primary">{label}</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-muted-foreground">
        {place && <span>{place}</span>}
        {pronouns && <span>{pronouns}</span>}
        {email && (
          <a className="inline-flex items-center gap-2 hover:text-primary" href={`mailto:${email}`}>
            <Mail size={15} aria-hidden="true" />
            {email}
          </a>
        )}
        {profiles?.map(({ network, url }) => (
          <a key={url} className="inline-flex items-center gap-1 hover:text-primary" href={url}>
            {network} <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        ))}
      </div>
    </header>
  );
}
