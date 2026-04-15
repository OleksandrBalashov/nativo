import {
  SUPPORTED_COUNTRIES,
  SERVICE_LANGUAGES,
  COUNTRY_CURRENCIES,
  COUNTRY_VERIFICATION,
  GERMAN_CITIES,
  POLISH_CITIES,
  CZECH_CITIES,
  AUSTRIAN_CITIES,
  DUTCH_CITIES,
  CITIES_BY_COUNTRY,
  getCitiesForCountry,
  TIME_SLOTS,
  NOTIFICATION_TYPES,
  REVIEW_TAGS,
} from '@/lib/constants';

// ---------------------------------------------------------------------------
// SUPPORTED_COUNTRIES
// ---------------------------------------------------------------------------
describe('SUPPORTED_COUNTRIES', () => {
  it('has 21 countries', () => {
    expect(SUPPORTED_COUNTRIES).toHaveLength(21);
  });

  it('each country has code, label_uk, label_ru, label_de, label_en', () => {
    SUPPORTED_COUNTRIES.forEach((country) => {
      expect(country).toHaveProperty('code');
      expect(country).toHaveProperty('label_uk');
      expect(country).toHaveProperty('label_ru');
      expect(country).toHaveProperty('label_de');
      expect(country).toHaveProperty('label_en');

      expect(typeof country.code).toBe('string');
      expect(country.code.length).toBe(2);
      expect(typeof country.label_uk).toBe('string');
      expect(typeof country.label_ru).toBe('string');
      expect(typeof country.label_de).toBe('string');
      expect(typeof country.label_en).toBe('string');
    });
  });

  it('contains Germany (DE)', () => {
    const de = SUPPORTED_COUNTRIES.find((c) => c.code === 'DE');
    expect(de).toBeDefined();
    expect(de!.label_en).toBe('Germany');
  });

  it('contains Poland (PL)', () => {
    const pl = SUPPORTED_COUNTRIES.find((c) => c.code === 'PL');
    expect(pl).toBeDefined();
    expect(pl!.label_en).toBe('Poland');
  });

  it('all country codes are unique', () => {
    const codes = SUPPORTED_COUNTRIES.map((c) => c.code);
    const uniqueCodes = new Set(codes);
    expect(uniqueCodes.size).toBe(codes.length);
  });
});

// ---------------------------------------------------------------------------
// SERVICE_LANGUAGES
// ---------------------------------------------------------------------------
describe('SERVICE_LANGUAGES', () => {
  it('has at least 10 languages', () => {
    expect(SERVICE_LANGUAGES.length).toBeGreaterThanOrEqual(10);
  });

  it('each language has code and multilingual labels', () => {
    SERVICE_LANGUAGES.forEach((lang) => {
      expect(lang).toHaveProperty('code');
      expect(lang).toHaveProperty('label_uk');
      expect(lang).toHaveProperty('label_en');
      expect(typeof lang.code).toBe('string');
    });
  });

  it('includes Ukrainian', () => {
    const uk = SERVICE_LANGUAGES.find((l) => l.code === 'uk');
    expect(uk).toBeDefined();
    expect(uk!.label_en).toBe('Ukrainian');
  });
});

// ---------------------------------------------------------------------------
// COUNTRY_CURRENCIES
// ---------------------------------------------------------------------------
describe('COUNTRY_CURRENCIES', () => {
  it('has entries for major countries', () => {
    expect(COUNTRY_CURRENCIES).toHaveProperty('DE');
    expect(COUNTRY_CURRENCIES).toHaveProperty('PL');
    expect(COUNTRY_CURRENCIES).toHaveProperty('GB');
    expect(COUNTRY_CURRENCIES).toHaveProperty('CZ');
  });

  it('each entry has code, symbol, and name', () => {
    Object.values(COUNTRY_CURRENCIES).forEach((currency) => {
      expect(currency).toHaveProperty('code');
      expect(currency).toHaveProperty('symbol');
      expect(currency).toHaveProperty('name');
      expect(typeof currency.code).toBe('string');
      expect(typeof currency.symbol).toBe('string');
      expect(typeof currency.name).toBe('string');
    });
  });

  it('Germany uses EUR', () => {
    expect(COUNTRY_CURRENCIES.DE.code).toBe('EUR');
    expect(COUNTRY_CURRENCIES.DE.symbol).toBe('€');
  });

  it('Poland uses PLN', () => {
    expect(COUNTRY_CURRENCIES.PL.code).toBe('PLN');
    expect(COUNTRY_CURRENCIES.PL.symbol).toBe('zł');
  });

  it('UK uses GBP', () => {
    expect(COUNTRY_CURRENCIES.GB.code).toBe('GBP');
    expect(COUNTRY_CURRENCIES.GB.symbol).toBe('£');
  });
});

// ---------------------------------------------------------------------------
// COUNTRY_VERIFICATION
// ---------------------------------------------------------------------------
describe('COUNTRY_VERIFICATION', () => {
  it('has entries for key countries', () => {
    expect(COUNTRY_VERIFICATION).toHaveProperty('DE');
    expect(COUNTRY_VERIFICATION).toHaveProperty('PL');
    expect(COUNTRY_VERIFICATION).toHaveProperty('GB');
  });

  it('each entry has type, label, placeholder, and description', () => {
    Object.values(COUNTRY_VERIFICATION).forEach((v) => {
      expect(v).toHaveProperty('type');
      expect(v).toHaveProperty('label');
      expect(v).toHaveProperty('placeholder');
      expect(v).toHaveProperty('description');
    });
  });

  it('Germany verification type is gewerbe', () => {
    expect(COUNTRY_VERIFICATION.DE.type).toBe('gewerbe');
  });
});

// ---------------------------------------------------------------------------
// City lists
// ---------------------------------------------------------------------------
describe('GERMAN_CITIES', () => {
  it('has a large number of cities', () => {
    expect(GERMAN_CITIES.length).toBeGreaterThan(500);
  });

  it('includes Berlin', () => {
    expect(GERMAN_CITIES).toContain('Berlin');
  });

  it('includes Munich', () => {
    expect(GERMAN_CITIES).toContain('Munich');
  });

  it('all entries are non-empty strings', () => {
    GERMAN_CITIES.forEach((city) => {
      expect(typeof city).toBe('string');
      expect(city.length).toBeGreaterThan(0);
    });
  });
});

describe('POLISH_CITIES', () => {
  it('has cities', () => {
    expect(POLISH_CITIES.length).toBeGreaterThan(0);
  });

  it('includes Warszawa', () => {
    expect(POLISH_CITIES).toContain('Warszawa');
  });
});

describe('CZECH_CITIES', () => {
  it('has cities', () => {
    expect(CZECH_CITIES.length).toBeGreaterThan(0);
  });

  it('includes Praha', () => {
    expect(CZECH_CITIES).toContain('Praha');
  });
});

describe('AUSTRIAN_CITIES', () => {
  it('has cities', () => {
    expect(AUSTRIAN_CITIES.length).toBeGreaterThan(0);
  });

  it('includes Wien', () => {
    expect(AUSTRIAN_CITIES).toContain('Wien');
  });
});

describe('DUTCH_CITIES', () => {
  it('has cities', () => {
    expect(DUTCH_CITIES.length).toBeGreaterThan(0);
  });

  it('includes Amsterdam', () => {
    expect(DUTCH_CITIES).toContain('Amsterdam');
  });
});

// ---------------------------------------------------------------------------
// getCitiesForCountry
// ---------------------------------------------------------------------------
describe('getCitiesForCountry', () => {
  it('returns German cities for DE', () => {
    expect(getCitiesForCountry('DE')).toBe(GERMAN_CITIES);
  });

  it('returns Polish cities for PL', () => {
    expect(getCitiesForCountry('PL')).toBe(POLISH_CITIES);
  });

  it('returns Czech cities for CZ', () => {
    expect(getCitiesForCountry('CZ')).toBe(CZECH_CITIES);
  });

  it('returns Austrian cities for AT', () => {
    expect(getCitiesForCountry('AT')).toBe(AUSTRIAN_CITIES);
  });

  it('returns Dutch cities for NL', () => {
    expect(getCitiesForCountry('NL')).toBe(DUTCH_CITIES);
  });

  it('falls back to German cities for unknown country codes', () => {
    expect(getCitiesForCountry('XX')).toBe(GERMAN_CITIES);
    expect(getCitiesForCountry('FR')).toBe(GERMAN_CITIES);
  });

  it('always returns an array', () => {
    expect(Array.isArray(getCitiesForCountry('DE'))).toBe(true);
    expect(Array.isArray(getCitiesForCountry('XX'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// CITIES_BY_COUNTRY
// ---------------------------------------------------------------------------
describe('CITIES_BY_COUNTRY', () => {
  it('maps DE, PL, CZ, AT, NL', () => {
    expect(CITIES_BY_COUNTRY).toHaveProperty('DE');
    expect(CITIES_BY_COUNTRY).toHaveProperty('PL');
    expect(CITIES_BY_COUNTRY).toHaveProperty('CZ');
    expect(CITIES_BY_COUNTRY).toHaveProperty('AT');
    expect(CITIES_BY_COUNTRY).toHaveProperty('NL');
  });

  it('all values are arrays of strings', () => {
    Object.values(CITIES_BY_COUNTRY).forEach((cities) => {
      expect(Array.isArray(cities)).toBe(true);
      expect(cities.length).toBeGreaterThan(0);
      cities.forEach((city) => {
        expect(typeof city).toBe('string');
      });
    });
  });
});

// ---------------------------------------------------------------------------
// TIME_SLOTS
// ---------------------------------------------------------------------------
describe('TIME_SLOTS', () => {
  it('has 4 time slots', () => {
    expect(TIME_SLOTS).toHaveLength(4);
  });

  it('each slot has key, label, and icon', () => {
    TIME_SLOTS.forEach((slot) => {
      expect(slot).toHaveProperty('key');
      expect(slot).toHaveProperty('label');
      expect(slot).toHaveProperty('icon');
    });
  });
});

// ---------------------------------------------------------------------------
// NOTIFICATION_TYPES
// ---------------------------------------------------------------------------
describe('NOTIFICATION_TYPES', () => {
  it('has entries', () => {
    expect(Object.keys(NOTIFICATION_TYPES).length).toBeGreaterThan(0);
  });

  it('each entry has icon and color', () => {
    Object.values(NOTIFICATION_TYPES).forEach((nt) => {
      expect(nt).toHaveProperty('icon');
      expect(nt).toHaveProperty('color');
      expect(typeof nt.color).toBe('string');
    });
  });
});

// ---------------------------------------------------------------------------
// REVIEW_TAGS
// ---------------------------------------------------------------------------
describe('REVIEW_TAGS', () => {
  it('has tags', () => {
    expect(REVIEW_TAGS.length).toBeGreaterThan(0);
  });

  it('all tags are non-empty strings', () => {
    REVIEW_TAGS.forEach((tag) => {
      expect(typeof tag).toBe('string');
      expect(tag.length).toBeGreaterThan(0);
    });
  });

  it('contains known tags', () => {
    expect(REVIEW_TAGS).toContain('punctual');
    expect(REVIEW_TAGS).toContain('professional');
    expect(REVIEW_TAGS).toContain('quality');
  });
});
