// The Politics themes in Explore: membership of 14 international organisations (official
// member lists, checked by hand) and who is head of state (Wikidata, with hand fixes in
// data/government-corrections.json).
import { ORGANISATIONS, SOVEREIGN, type Country } from './countries';

export interface Organisation { key: string; name: string; text: string; url: string; the: boolean; members: Country[] }

/** Every organisation with its member countries (sovereign only), biggest first. */
export function organisations(countries: Country[] = SOVEREIGN): Organisation[] {
  return Object.entries(ORGANISATIONS)
    .map(([key, o]) => ({ key, ...o, members: countries.filter((c) => c.government?.memberships.includes(key)).sort((a, b) => a.name.localeCompare(b.name)) }))
    .sort((a, b) => b.members.length - a.members.length || a.name.localeCompare(b.name));
}
export const orgSlug = (key: string) => key.toLowerCase().replace(/_/g, '-');

/** Countries in the most of the 14 organisations, most first. */
export function mostMemberships(countries: Country[] = SOVEREIGN, n = 10): Country[] {
  const count = (c: Country) => c.government?.memberships.length ?? 0;
  return [...countries].sort((a, b) => count(b) - count(a) || a.name.localeCompare(b.name)).slice(0, n);
}

/** A head of state whose title is a king, queen, emperor, sultan, emir, prince, grand duke or pope. */
const MONARCH = /\b(monarch|king|queen|emperor|sultan|emir|prince|co-prince|grand duke|pope|yang di-pertuan agong)\b/i;
/**
 * The United Arab Emirates is a federation of seven monarchies whose president is chosen from
 * among their rulers, so its head of state's title alone doesn't show it.
 */
const ALSO_MONARCHIES = ['ARE'];

export function isMonarchy(c: Country) {
  return ALSO_MONARCHIES.includes(c.cca3) || MONARCH.test(c.government?.headOfState ?? '');
}

/**
 * The 15 Commonwealth realms: independent countries that share the British monarch as their own
 * head of state. Each one is also checked to be a monarchy and a Commonwealth member (see the tests).
 */
export const COMMONWEALTH_REALMS = ['GBR', 'ATG', 'AUS', 'BHS', 'BLZ', 'CAN', 'GRD', 'JAM', 'NZL', 'PNG', 'KNA', 'LCA', 'VCT', 'SLB', 'TUV'];

export function monarchies(countries: Country[] = SOVEREIGN) {
  return countries.filter(isMonarchy).sort((a, b) => a.name.localeCompare(b.name));
}
