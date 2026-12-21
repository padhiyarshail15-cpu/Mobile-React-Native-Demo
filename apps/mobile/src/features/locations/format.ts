import { LOCATION_LEVEL_LABELS, type Location } from './types';

// The state is skipped when it is the place's own name (Gujarat, Gujarat).
export function stateOf(location: Location): string | null {
  return location.admin1 && location.admin1 !== location.name
    ? location.admin1
    : null;
}

// "City · Gujarat · IN"
export function describeLocation(location: Location): string {
  return [
    LOCATION_LEVEL_LABELS[location.level],
    stateOf(location),
    location.countryCode,
  ]
    .filter(Boolean)
    .join(' · ');
}

// "Mumbai, Maharashtra, IN"
export function formatPlace(location: Location): string {
  return [location.name, stateOf(location), location.countryCode]
    .filter(Boolean)
    .join(', ');
}

// The countries in the catalogue. A code that is not here is shown as it is.
const COUNTRY_NAMES: Record<string, string> = {
  AE: 'United Arab Emirates',
  AU: 'Australia',
  BR: 'Brazil',
  EG: 'Egypt',
  FR: 'France',
  GB: 'United Kingdom',
  IN: 'India',
  JP: 'Japan',
  NG: 'Nigeria',
  SG: 'Singapore',
  US: 'United States',
};

export function countryName(code: string): string {
  return COUNTRY_NAMES[code] ?? code;
}

// "City · India". A country is only "Country": its name is already the title.
export function describeKind({ level, countryCode }: Location): string {
  const label = LOCATION_LEVEL_LABELS[level];
  return level === 'country' ? label : `${label} · ${countryName(countryCode)}`;
}

export interface TextPart {
  text: string;
  match: boolean;
}

// Splits a text around the first place where the search text occurs, ignoring case.
export function splitMatch(text: string, query: string): TextPart[] {
  const start = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (start < 0) {
    return [{ text, match: false }];
  }
  const end = start + query.length;
  return [
    { text: text.slice(0, start), match: false },
    { text: text.slice(start, end), match: true },
    { text: text.slice(end), match: false },
  ].filter(part => part.text !== '');
}
