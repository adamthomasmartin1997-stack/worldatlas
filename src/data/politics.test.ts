import { describe, expect, it } from 'vitest';
import { COMMONWEALTH_REALMS, isMonarchy, monarchies, mostMemberships, orgSlug, organisations } from './politics';
import { SOVEREIGN, getCountry } from './countries';

describe('politics themes', () => {
  it('list every organisation with its members', () => {
    const orgs = organisations();
    expect(orgs).toHaveLength(14);
    expect(orgs[0].key).toBe('UN');
    expect(orgs[0].members).toHaveLength(193);
    expect(orgs.find((o) => o.key === 'EU')!.members).toHaveLength(27);
    expect(new Set(orgs.map((o) => orgSlug(o.key))).size).toBe(14);
    expect(orgSlug('ARAB_LEAGUE')).toBe('arab-league');
    expect(mostMemberships()[0].government!.memberships.length).toBeGreaterThanOrEqual(5);
  });

  it('find the 43 monarchies from the head of state', () => {
    const list = monarchies();
    expect(list).toHaveLength(43);
    for (const code of ['GBR', 'JPN', 'SAU', 'ARE', 'VAT', 'AND', 'BEL', 'TON']) expect(isMonarchy(getCountry(code)!)).toBe(true);
    for (const code of ['FRA', 'USA', 'DEU', 'IND', 'BGD', 'ZAF']) expect(isMonarchy(getCountry(code)!)).toBe(false);
  });

  it('have 15 Commonwealth realms that are monarchies in the Commonwealth', () => {
    expect(COMMONWEALTH_REALMS).toHaveLength(15);
    for (const code of COMMONWEALTH_REALMS) {
      const c = getCountry(code)!;
      expect(c.sovereign).toBe(true);
      expect(isMonarchy(c)).toBe(true);
      expect(c.government!.memberships).toContain('COMMONWEALTH');
    }
    expect(SOVEREIGN.length).toBe(195);
  });
});
