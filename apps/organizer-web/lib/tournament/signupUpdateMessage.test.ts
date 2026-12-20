import { describe, it, expect } from 'vitest';
import { courtStatus, courtStatusLine, buildSignupUpdateMessage, groupRsvpNames, signupSnapshot } from './signupUpdateMessage';

describe('courtStatus', () => {
  it('follows the 8 full / 10 max / 12 for a third court rule', () => {
    expect(courtStatus(8)).toEqual({ courts: 2, maxOnCurrentCourts: 10, neededForNextCourt: 4 });
    expect(courtStatus(10)).toEqual({ courts: 2, maxOnCurrentCourts: 10, neededForNextCourt: 2 });
    expect(courtStatus(11)).toEqual({ courts: 2, maxOnCurrentCourts: 10, neededForNextCourt: 1 });
    expect(courtStatus(12)).toEqual({ courts: 3, maxOnCurrentCourts: 14, neededForNextCourt: 4 });
    expect(courtStatus(0)).toEqual({ courts: 0, maxOnCurrentCourts: 0, neededForNextCourt: 4 });
  });
});

describe('courtStatusLine', () => {
  it('asks for players before the first court', () => {
    expect(courtStatusLine(0)).toBe('⏳ 4 more players needed to open the first court.');
    expect(courtStatusLine(3)).toBe('⏳ 1 more player needed to open the first court.');
  });

  it('counts down to filling 2 courts', () => {
    expect(courtStatusLine(5)).toBe('🎾 1 court is on! 3 more players needed to fill 2 courts.');
  });

  it('announces 2 courts full at exactly 8, with the max and the 3rd-court rule', () => {
    expect(courtStatusLine(8)).toBe(
      '✅ 2 courts are all full! Maximum 10 can play on 2 courts. Anything beyond that needs the full 12 so court 3 can be made available.'
    );
  });

  it('shows rotation spots left at 9 and the cap at 10', () => {
    expect(courtStatusLine(9)).toBe(
      '✅ 2 courts are all full! 1 spot left on rotation (max 10). Court 3 opens at 12 players.'
    );
    expect(courtStatusLine(10)).toBe(
      '✅ 2 courts are all full! Maximum of 10 reached on 2 courts. Court 3 opens at 12 players.'
    );
  });

  it('asks for the last player needed for court 3 at 11', () => {
    expect(courtStatusLine(11)).toBe('✅ 2 courts are all full! 1 more player needed to open court 3.');
  });

  it('opens court 3 at 12', () => {
    expect(courtStatusLine(12)).toContain('✅ 3 courts are all full! Maximum 14 can play on 3 courts.');
  });
});

describe('buildSignupUpdateMessage', () => {
  it('lists who is in, waiting, tentative and out, then the court status and link', () => {
    const message = buildSignupUpdateMessage({
      tournamentName: 'Thursday Rumble',
      inNames: ['Ana', 'Ben', 'Cat', 'Dev', 'Eli', 'Fay', 'Gus', 'Hal'],
      waitlistNames: ['Ivy'],
      tentativeNames: ['Jo'],
      outNames: ['Kai', 'Lee'],
      link: 'https://example.com/t/abc',
    });

    expect(message).toContain('🏓 Thursday Rumble — sign-up update');
    expect(message).toContain('✅ IN (8)\n1. Ana\n2. Ben');
    expect(message).toContain('8. Hal');
    expect(message).toContain('⏳ WAITING LIST (1)\n1. Ivy');
    expect(message).toContain('🤔 TENTATIVE (1)\nJo');
    expect(message).toContain('❌ OUT (2)\nKai, Lee');
    expect(message).toContain('✅ 2 courts are all full!');
    expect(message.endsWith('👉 Sign up or drop out here: https://example.com/t/abc')).toBe(true);
  });

  it('leaves out empty optional sections', () => {
    const message = buildSignupUpdateMessage({
      tournamentName: 'Rumble',
      inNames: [],
      waitlistNames: [],
      tentativeNames: [],
      outNames: [],
      link: 'https://example.com/t/abc',
    });

    expect(message).toContain('No one yet');
    expect(message).not.toContain('WAITING LIST');
    expect(message).not.toContain('TENTATIVE');
    expect(message).not.toContain('OUT (');
  });
});

describe('groupRsvpNames', () => {
  it('puts unrostered "in" RSVPs on the waiting list and groups the rest', () => {
    const groups = groupRsvpNames(
      [
        { personId: 'a', status: 'in', name: 'Ana' },
        { personId: 'b', status: 'in', name: 'Ben' },
        { personId: 'c', status: 'out', name: 'Cat' },
        { personId: 'd', status: 'tentative', name: 'Dev' },
        { personId: 'e', status: 'out', name: '' },
      ],
      new Set(['a'])
    );
    expect(groups).toEqual({ waitlistNames: ['Ben'], tentativeNames: ['Dev'], outNames: ['Cat'] });
  });
});

describe('signupSnapshot', () => {
  const base = { inNames: ['Ana'], waitlistNames: [], tentativeNames: [], outNames: ['Ben'] };

  it('is equal for the same groups and changes when someone moves', () => {
    expect(signupSnapshot(base)).toBe(signupSnapshot({ ...base }));
    expect(signupSnapshot(base)).not.toBe(signupSnapshot({ ...base, inNames: ['Ana', 'Ben'], outNames: [] }));
  });
});
