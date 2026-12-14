/**
 * Stations we look for in TfL reason text. Interchanges come first in
 * importance: a fault at a station several lines serve is what links
 * disruptions on different lines. Each entry is the display name, then any
 * other spellings TfL uses for the same place.
 */
const STATIONS: string[][] = [
  ["Acton Town"],
  ["Aldgate"],
  ["Aldgate East"],
  ["Baker Street"],
  ["Bank"],
  ["Barking"],
  ["Barons Court"],
  ["Blackfriars"],
  ["Bond Street"],
  ["Brixton"],
  ["Camden Town"],
  ["Canada Water"],
  ["Canary Wharf"],
  ["Canning Town"],
  ["Charing Cross"],
  ["Clapham Junction"],
  ["Dalston Junction"],
  ["Ealing Broadway"],
  ["Earl's Court"],
  ["Edgware Road"],
  ["Elephant & Castle"],
  ["Embankment"],
  ["Euston"],
  ["Euston Square"],
  ["Farringdon"],
  ["Finchley Road"],
  ["Finsbury Park"],
  ["Gloucester Road"],
  ["Gospel Oak"],
  ["Green Park"],
  ["Hammersmith"],
  ["Harrow & Wealdstone"],
  ["Harrow-on-the-Hill"],
  ["Highbury & Islington"],
  ["High Street Kensington"],
  ["Holborn"],
  ["Kennington"],
  ["King's Cross St. Pancras", "King's Cross", "St. Pancras"],
  ["Leicester Square"],
  ["Lewisham"],
  ["Liverpool Street"],
  ["London Bridge"],
  ["Mile End"],
  ["Monument"],
  ["Moorgate"],
  ["Notting Hill Gate"],
  ["Oxford Circus"],
  ["Paddington"],
  ["Piccadilly Circus"],
  ["Queen's Park"],
  ["Rayners Lane"],
  ["Richmond"],
  ["Seven Sisters"],
  ["Shadwell"],
  ["Shepherd's Bush"],
  ["South Kensington"],
  ["Stockwell"],
  ["Stratford"],
  ["Tottenham Court Road"],
  ["Tottenham Hale"],
  ["Tower Hill"],
  ["Turnham Green"],
  ["Uxbridge"],
  ["Vauxhall"],
  ["Victoria"],
  ["Walthamstow Central"],
  ["Warren Street"],
  ["Waterloo"],
  ["Wembley Park"],
  ["West Ham"],
  ["West Hampstead"],
  ["Westminster"],
  ["Whitechapel"],
  ["Willesden Junction"],
  ["Wimbledon"],
  ["Woolwich"],
];

/** Lowercase, and fold the spelling differences TfL is inconsistent about (’ vs ', & vs and, St. vs St, hyphens). */
function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/&/g, " and ")
    .replace(/\bst\./g, "st")
    .replace(/[-–]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// "Victoria line", "Waterloo & City", "Hammersmith & City" and "bank holiday" name a line or a day, not the station.
const NOT_A_STATION = String.raw`(?!\s(?:line|and city|holiday)\b)`;

/** Longest spelling first, so "Euston Square" wins over "Euston" and "Aldgate East" over "Aldgate". */
const PATTERNS = STATIONS.flatMap(([name, ...aliases]) =>
  [name, ...aliases].map((spelling) => ({ name, spelling: normalise(spelling) })),
)
  .sort((a, b) => b.spelling.length - a.spelling.length)
  .map(({ name, spelling }) => ({
    name,
    regex: new RegExp(String.raw`\b${escape(spelling)}\b${NOT_A_STATION}`, "g"),
  }));

/**
 * Station names mentioned in a TfL reason, as display names. A reason that
 * names two stations ("between Baker Street and Finchley Road") returns both.
 */
export function findPlaces(reason: string | null): string[] {
  if (!reason) return [];
  let text = normalise(reason);
  const found = new Set<string>();
  for (const { name, regex } of PATTERNS) {
    text = text.replace(regex, (match) => {
      found.add(name);
      // Blank the match so a shorter name inside it ("Stratford" in a longer name) isn't found again.
      return " ".repeat(match.length);
    });
  }
  return [...found];
}
