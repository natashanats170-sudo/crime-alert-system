import { anonymise } from '../src/services/anonymiser.js';

const base = {
  incident_type: 'theft',
  lat: -1.286389,
  lng: 36.817223,
  occurred_at: '2026-03-10T10:37:45.000Z',
};

describe('anonymise', () => {
  test('rounds coordinates to 3 decimals', () => {
    const r = anonymise(base);
    expect(r.lat).toBe(-1.286);
    expect(r.lng).toBe(36.817);
  });

  test('snaps the time down to a 15 minute block', () => {
    expect(anonymise(base).occurred_at).toBe('2026-03-10T10:30:00.000Z');
  });

  test('removes phone numbers from the description', () => {
    const r = anonymise({ ...base, description: 'Call me on +254712345678 now' });
    expect(r.description).toBe('Call me on [removed] now');
  });

  test('removes email addresses from the description', () => {
    const r = anonymise({ ...base, description: 'Write to john.doe@example.com please' });
    expect(r.description).toBe('Write to [removed] please');
  });

  test('turns an empty description into null', () => {
    expect(anonymise({ ...base, description: '   ' }).description).toBeNull();
  });

  test('drops unknown fields such as ip or device', () => {
    const r = anonymise({ ...base, ip: '1.2.3.4', device: 'abc' });
    expect(Object.keys(r).sort()).toEqual(['description', 'incident_type', 'lat', 'lng', 'occurred_at']);
  });

  test('keeps harmless text unchanged', () => {
    expect(anonymise({ ...base, description: 'Two men on a motorbike' }).description).toBe('Two men on a motorbike');
  });
});
