export type PhiCategory = 'email' | 'insurance_id' | 'date' | 'phone' | 'person';

export interface PhiSanitizationResult {
  sanitizedText: string;
  redactionCount: number;
  redactedCategories: string[];
  containsPhi: boolean;
}

const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

// Combined German GKV/PKV/KVNR health insurance IDs (left-to-right single pass):
// 1. Prefixed formats (PKV P987654321, GKV-123456789, KVNR-123456789)
// 2. Official German KVNR (1 uppercase letter + 9 digits, e.g. A123456789 / P987654321)
// 3. Labeled numeric/alphanumeric numbers (e.g. "Versichertennummer: 9876543210")
const INSURANCE_ID_PATTERN =
  /\b(?:PKV|GKV|KVNR)[ \t-]?(?=[A-Z0-9-]*\d)[A-Z0-9-]{6,14}\b|\b[A-Z]\d{9}\b|(?<=(?:[Vv]ersichertennummer|[Vv]ersicherungsnummer|[Kk]rankenkassennummer|KVNR)[ \t]*[:#]?[ \t]*)(?=[A-Z0-9-]*\d{5})[A-Z0-9-]{6,20}\b/g;

// Dates / DOB: DD.MM.YYYY, D.M.YYYY, YYYY-MM-DD, DD/MM/YYYY
const DATE_PATTERN =
  /\b(?:(?:0?[1-9]|[12]\d|3[01])\.(?:0?[1-9]|1[0-2])\.(?:19|20)\d{2}|(?:19|20)\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])|(?:0?[1-9]|[12]\d|3[01])\/(?:0?[1-9]|1[0-2])\/(?:19|20)\d{2})\b/g;

// German international (+49 / 0049) and national landline/mobile (0... / (0...)) phone numbers
const GERMAN_PHONE_PATTERN =
  /(?:\+49|0049)[ \t./-]*(?:\(0\)[ \t./-]*)?\d(?:[ \t./-]*\d){6,13}(?!\d)|(?<![A-Za-z0-9+])(?:\(0\d{2,5}\)[ \t./-]*\d(?:[ \t./-]*\d){4,11}|0(?:1[5-7]\d|[2-9]\d{1,4})[ \t./-]*\d(?:[ \t./-]*\d){4,11})(?!\d)/g;

const NAME_TOKEN =
  '(?:[A-ZÄÖÜ][a-zäöüßéèêáàâíìîóòôúùû]+(?:-[A-ZÄÖÜ][a-zäöüßéèêáàâíìîóòôúùû]+)*|[A-ZÄÖÜ]\\.)';

const PERSON_PATTERN = new RegExp(
  `\\b((?:Herrn?|Frau|Fr\\.|Hr\\.|Patient(?:in)?|Klient(?:in)?|Mrs?\\.|Ms\\.)(?:[ \\t]+(?:Prof\\.|Dr\\.|med\\.|rer\\.[ \\t]*nat\\.|phil\\.))*|(?:Prof\\.[ \\t]+)?Dr\\.(?:[ \\t]+(?:med\\.|rer\\.[ \\t]*nat\\.|phil\\.))*)(?::[ \\t]*|[ \\t]+)(${NAME_TOKEN}(?:[ \\t]+(?:(?:von|van|de|zu|der)[ \\t]+)?${NAME_TOKEN}){0,2})`,
  'g',
);

const CLINICAL_NON_NAME_WORDS = new Set([
  'schlafstörungen',
  'angst',
  'angststörung',
  'depression',
  'panik',
  'panikattacken',
  'erschöpfung',
  'trauma',
  'therapie',
  'diagnose',
  'verlauf',
  'anamnese',
  'befund',
  'medikation',
  'symptome',
  'symptomatik',
  'stimmung',
  'schlaf',
  'belastung',
  'fortschritt',
  'keine',
  'kein',
  'stabil',
  'unauffällig',
]);

class CategoryPseudonymizer {
  private readonly counters = new Map<PhiCategory, number>();
  private readonly mappings = new Map<PhiCategory, Map<string, string>>();
  private readonly categoriesSet = new Set<PhiCategory>();
  private totalRedactions = 0;

  replaceValue(category: PhiCategory, tokenPrefix: string, rawValue: string): string {
    const normalizedKey = rawValue.trim().toLowerCase();
    let categoryMap = this.mappings.get(category);
    if (!categoryMap) {
      categoryMap = new Map<string, string>();
      this.mappings.set(category, categoryMap);
    }

    let placeholder = categoryMap.get(normalizedKey);
    if (!placeholder) {
      const nextIndex = (this.counters.get(category) ?? 0) + 1;
      this.counters.set(category, nextIndex);
      placeholder = `[${tokenPrefix}_${nextIndex}]`;
      categoryMap.set(normalizedKey, placeholder);
    }

    this.categoriesSet.add(category);
    this.totalRedactions += 1;
    return placeholder;
  }

  get redactionCount(): number {
    return this.totalRedactions;
  }

  get redactedCategories(): string[] {
    return Array.from(this.categoriesSet);
  }
}

export function sanitizePhi(text: string): PhiSanitizationResult {
  if (!text) {
    return {
      sanitizedText: '',
      redactionCount: 0,
      redactedCategories: [],
      containsPhi: false,
    };
  }

  const pseudonymizer = new CategoryPseudonymizer();
  let output = text;

  // 1. Emails
  output = output.replace(EMAIL_PATTERN, (match) =>
    pseudonymizer.replaceValue('email', 'EMAIL', match),
  );

  // 2. German health insurance IDs (GKV / PKV / KVNR) before phone numbers to avoid digit overlap
  output = output.replace(INSURANCE_ID_PATTERN, (match) =>
    pseudonymizer.replaceValue('insurance_id', 'INSURANCE_ID', match),
  );

  // 3. Dates / DOB
  output = output.replace(DATE_PATTERN, (match) =>
    pseudonymizer.replaceValue('date', 'DATE', match),
  );

  // 4. German phone numbers
  output = output.replace(GERMAN_PHONE_PATTERN, (match) =>
    pseudonymizer.replaceValue('phone', 'PHONE', match),
  );

  // 5. Explicit Patient/Herr/Frau/Dr. <Name> patterns
  output = output.replace(
    PERSON_PATTERN,
    (fullMatch, prefix: string, nameCandidate: string) => {
      const candidateParts = nameCandidate.trim().split(/[ \t]+/);
      const isGenericRolePrefix = /^(?:patient(?:in)?|klient(?:in)?)$/i.test(
        prefix.trim(),
      );
      if (
        isGenericRolePrefix &&
        candidateParts.length === 1 &&
        CLINICAL_NON_NAME_WORDS.has(candidateParts[0].toLowerCase())
      ) {
        return fullMatch;
      }
      return pseudonymizer.replaceValue('person', 'PERSON', fullMatch);
    },
  );

  const redactionCount = pseudonymizer.redactionCount;
  return {
    sanitizedText: output,
    redactionCount,
    redactedCategories: pseudonymizer.redactedCategories,
    containsPhi: redactionCount > 0,
  };
}
