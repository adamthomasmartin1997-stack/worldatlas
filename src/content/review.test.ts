import { describe, expect, it } from 'vitest';
import { writtenNote } from './countries';

const report = Object.values(import.meta.glob<{ summary: { pieces: number; mismatch: number }; pieces: { id: string; findings: { flags: { kind: string }[] }[] }[] }>('../../public/data/content-review.json', { eager: true, import: 'default' }))[0];

describe('draft checker report', () => {
  it('covers every written piece', () => {
    expect(report.summary.pieces).toBeGreaterThan(1500);
  });
  it('has no numbers that disagree with the data', () => {
    const bad = report.pieces.flatMap((p) => p.findings.filter((f) => f.flags.some((x) => x.kind === 'mismatch')).map(() => p.id));
    expect(bad).toEqual([]);
  });
});

describe('writtenNote', () => {
  it('warns on drafts and says who checked reviewed pages', () => {
    expect(writtenNote({ status: 'draft' })).toContain('Not yet checked');
    expect(writtenNote({ status: 'reviewed', reviewed: { on: '2027-01-02' }, sources: [] })).toBe('Written by Worldwise. Checked by a person on 2027-01-02.');
  });
});
