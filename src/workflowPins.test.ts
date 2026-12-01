// @vitest-environment node
import { describe, expect, it } from 'vitest';
import ci from '../.github/workflows/ci.yml?raw';
import codeql from '../.github/workflows/codeql.yml?raw';

// A tag like v4 can be moved to different code by whoever controls the
// action's repo. A full commit SHA cannot. Dependabot keeps the SHAs current.

const workflows: Record<string, string> = { 'ci.yml': ci, 'codeql.yml': codeql };

function actionRefs(text: string): string[] {
  return [...text.matchAll(/^\s*(?:-\s*)?uses:\s*(\S+)/gm)].map((m) => m[1]);
}

describe('GitHub workflows', () => {
  for (const [name, text] of Object.entries(workflows)) {
    it(`${name} pins every action to a full commit SHA`, () => {
      const refs = actionRefs(text);
      expect(refs.length).toBeGreaterThan(0);
      const unpinned = refs.filter((ref) => !/@[0-9a-f]{40}$/.test(ref));
      expect(unpinned).toEqual([]);
    });

    it(`${name} never runs with a write token on pull request code`, () => {
      expect(text).not.toMatch(/pull_request_target/);
      expect(text).toMatch(/^permissions:\n {2}contents: read$/m);
    });
  }
});
