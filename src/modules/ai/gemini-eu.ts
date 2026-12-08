import { getEnv } from '@/lib/env';
import { logStructured } from '@/lib/logger';
import { sanitizePhi } from './phi-sanitizer';

export type ClinicalSummaryLocale = 'de' | 'en';
export type ClinicalSummaryFocus = 'soap' | 'homework' | 'risk-screening';

export interface ClinicalSummaryInput {
  sessionNotes: string;
  locale: ClinicalSummaryLocale;
  focus: ClinicalSummaryFocus;
  correlationId: string;
}

export interface ClinicalSummarySection {
  heading: string;
  content: string;
}

export interface ClinicalStructuredOutput {
  title: string;
  sections: ClinicalSummarySection[];
  clinicalDisclaimer: string;
}

export interface ClinicalSummaryResult {
  mode: 'mock' | 'live';
  region: string;
  model: string;
  correlationId: string;
  sanitizedInput: string;
  redactionCount: number;
  redactedCategories: string[];
  structuredOutput: ClinicalStructuredOutput;
}

const GEMINI_TIMEOUT_MS = 15_000;

function hasUnnegatedRiskCue(text: string): boolean {
  const withoutNegations = text.replace(
    /(?:keine?r?\s+(?:akute[nr]?\s+|hinweise\s+auf\s+)?|ohne\s+(?:akute[nr]?\s+)?|no\s+(?:acute\s+)?|denies\s+)(?:suizidalität|suizid\w*|selbstverletz\w*|eigengefährdung|fremdgefährdung|suicid\w*|self-harm)/gi,
    '',
  );
  return /suizid|selbstverletz|eigengefährdung|fremdgefährdung|akute\s+krise|hoffnungslos|suicid|self-harm|acute\s+crisis/i.test(
    withoutNegations,
  );
}

function detectThemes(sanitizedText: string, locale: ClinicalSummaryLocale): string[] {
  const lower = sanitizedText.toLowerCase();
  const themes: string[] = [];

  const rules: Array<{ pattern: RegExp; de: string; en: string }> = [
    {
      pattern: /schlaf|insomn|sleep|müdigkeit|fatigue/,
      de: 'Schlafregulation & Erholung',
      en: 'Sleep regulation & recovery',
    },
    {
      pattern: /angst|panik|sorg|anspannung|anxiety|panic|worry|tension/,
      de: 'Angst- & Anspannungssymptomatik',
      en: 'Anxiety & tension symptomatology',
    },
    {
      pattern: /arbeit|beruf|team|präsentation|stress|burnout|überlast|work|pressure/,
      de: 'Berufliche Belastung & Stressbewältigung',
      en: 'Occupational strain & stress coping',
    },
    {
      pattern: /stimmung|depress|antrieb|traurig|mood|depressiv/,
      de: 'Affektlage & Antrieb',
      en: 'Mood & behavioral activation',
    },
  ];

  for (const rule of rules) {
    if (rule.pattern.test(lower)) {
      themes.push(locale === 'de' ? rule.de : rule.en);
    }
  }

  if (hasUnnegatedRiskCue(sanitizedText)) {
    themes.push(
      locale === 'de'
        ? 'Akute Belastungs-/Risikoindikatoren (sofortige klinische Prüfung)'
        : 'Acute distress/risk indicators (immediate clinical review)',
    );
  }

  if (themes.length === 0) {
    themes.push(
      locale === 'de'
        ? 'Allgemeine psychotherapeutische Verlaufsreflexion'
        : 'General psychotherapy progress reflection',
    );
  }

  return themes;
}

function buildMockStructuredOutput(
  sanitizedInput: string,
  locale: ClinicalSummaryLocale,
  focus: ClinicalSummaryFocus,
  redactionCount: number,
): ClinicalStructuredOutput {
  const themes = detectThemes(sanitizedInput, locale);
  const themeSummary = themes.join(', ');
  const hasRiskCue = hasUnnegatedRiskCue(sanitizedInput);

  if (locale === 'en') {
    const disclaimer =
      'AI-assisted clinical documentation draft (pseudonymized input, EU europe-west3). Not a medical diagnosis; must be reviewed and signed by a licensed psychotherapist before entering the FHIR record.';

    if (focus === 'homework') {
      return {
        title: 'Between-Session Therapeutic Homework & Exercises',
        sections: [
          {
            heading: 'Primary Focus Areas',
            content: `Derived from pseudonymized session notes (${redactionCount} PHI markers redacted): ${themeSummary}.`,
          },
          {
            heading: 'Cognitive & Behavioral Exercise',
            content:
              'Maintain a brief structured 3-column thought and trigger log once per day (situation, automatic appraisal, balanced alternative perspective) for 5 minutes.',
          },
          {
            heading: 'Somatic Regulation Practice',
            content:
              'Practice 4-6 paced breathing or progressive muscle relaxation (10 minutes in the evening) and note subjective tension (0-10) before and after.',
          },
          {
            heading: 'Next Session Check-In Prompt',
            content:
              'Bring one concrete situation where an early coping strategy helped interrupt escalation, plus any barriers encountered.',
          },
        ],
        clinicalDisclaimer: disclaimer,
      };
    }

    if (focus === 'risk-screening') {
      return {
        title: 'Structured Clinical Risk & Safety Screening Draft',
        sections: [
          {
            heading: 'Detected Stress & Risk Indicators',
            content: hasRiskCue
              ? `Potential crisis/risk wording detected in pseudonymized notes (${themeSummary}). Immediate direct practitioner assessment and safety-plan verification recommended.`
              : `No explicit acute self-harm wording detected in pseudonymized notes. Active clinical themes: ${themeSummary}.`,
          },
          {
            heading: 'Protective Factors to Verify',
            content:
              'Confirm social support availability, therapeutic alliance stability, daily structure, and adherence to existing coping routines.',
          },
          {
            heading: 'Safety Planning & Escalation Path',
            content:
              'Verify emergency contact availability (112 / crisis helpline 0800 111 0 111 in Germany) and document clinical risk appraisal directly in the FHIR Encounter.',
          },
        ],
        clinicalDisclaimer: disclaimer,
      };
    }

    return {
      title: 'Structured SOAP Psychotherapy Session Summary',
      sections: [
        {
          heading: 'S — Subjective',
          content: `Pseudonymized self-report highlights: ${themeSummary}. Direct patient identifiers (${redactionCount}) were scrubbed prior to synthesis.`,
        },
        {
          heading: 'O — Objective',
          content:
            'Telehealth session completed; client engaged reflectively with symptom tracking and collaborative goal exploration.',
        },
        {
          heading: 'A — Assessment',
          content: `Clinical themes center on ${themeSummary}. Symptom trajectory warrants continued structured CBT/psychodynamic intervention and routine outcome monitoring (PHQ-9 / GAD-7).`,
        },
        {
          heading: 'P — Plan',
          content:
            'Continue weekly 50-minute individual psychotherapy sessions (EBM-35425 / GOP-870), review daily regulation exercises at next appointment, and document signed progress note in Medplum FHIR.',
        },
      ],
      clinicalDisclaimer: disclaimer,
    };
  }

  // German default ('de')
  const disclaimer =
    'KI-gestützter Dokumentationsentwurf auf Basis pseudonymisierter Eingaben (EU-Region europe-west3). Keine heilkundliche Diagnose — verbindliche Prüfung und Freigabe durch approbierte Psychotherapeutin/Psychotherapeuten vor Übernahme in die FHIR-Akte erforderlich.';

  if (focus === 'homework') {
    return {
      title: 'Therapeutische Übungen & Hausaufgaben zwischen den Sitzungen',
      sections: [
        {
          heading: 'Adressierte Schwerpunktthemen',
          content: `Abgeleitet aus den pseudonymisierten Sitzungsnotizen (${redactionCount} PHI-Merkmale vorab entfernt): ${themeSummary}.`,
        },
        {
          heading: 'Kognitive & verhaltensorientierte Übung',
          content:
            'Tägliches 5-Minuten-Gedanken- und Auslöserprotokoll (Situation, automatischer Gedanke, realistische Alternativbewertung) an mindestens 4 Tagen bis zur nächsten Sitzung.',
        },
        {
          heading: 'Achtsamkeits- & Körperregulation',
          content:
            'Abendliche Atemübung (4 Sekunden Einatmen, 6 Sekunden Ausatmen) oder kurze Progressive Muskelentspannung (10 Minuten) mit vorher/nachher Anspannungsskala (0–10).',
        },
        {
          heading: 'Reflexionsimpuls für die nächste Sitzung',
          content:
            'Eine konkrete Alltagssituation mitbringen, in der eine Bewältigungsstrategie wirksam eingesetzt werden konnte, sowie etwaige Hürden notieren.',
        },
      ],
      clinicalDisclaimer: disclaimer,
    };
  }

  if (focus === 'risk-screening') {
    return {
      title: 'Strukturiertes Risiko- & Sicherheitsscreening (Entwurf)',
      sections: [
        {
          heading: 'Erkannte Belastungs- & Risikohinweise',
          content: hasRiskCue
            ? `Hinweis auf mögliche Krisen-/Risikosignale im pseudonymisierten Text (${themeSummary}). Unmittelbare direkte klinische Abklärung und Prüfung des Notfallplans empfohlen.`
            : `Keine expliziten Hinweise auf akute Eigen- oder Fremdgefährdung im pseudonymisierten Text erkannt. Aktive Belastungsthemen: ${themeSummary}.`,
        },
        {
          heading: 'Zu prüfende Schutzfaktoren',
          content:
            'Tragfähigkeit des sozialen Netzes, Absprachefähigkeit, therapeutische Arbeitsbeziehung sowie vorhandene Alltags- und Bewältigungsressourcen klinisch verifizieren.',
        },
        {
          heading: 'Sicherheitsplan & Eskalationspfad',
          content:
            'Notfallkontakte (112, TelefonSeelsorge 0800 111 0 111, ärztlicher Bereitschaftsdienst 116 117) aktuell halten und die klinische Risikoeinschätzung im FHIR-Encounter dokumentieren.',
        },
      ],
      clinicalDisclaimer: disclaimer,
    };
  }

  return {
    title: 'Strukturierte SOAP-Verlaufsdokumentation (Psychotherapie)',
    sections: [
      {
        heading: 'S — Subjektiv',
        content: `Pseudonymisierter Berichtsschwerpunkt: ${themeSummary}. Alle erkannten Patientenidentifikatoren (${redactionCount}) wurden vor der KI-Verarbeitung automatisch pseudonymisiert.`,
      },
      {
        heading: 'O — Objektiv',
        content:
          'Videositzung planmäßig durchgeführt; strukturierte Mitarbeit bei der Exploration von Auslösern, Belastungsmustern und Bewältigungsstrategien.',
      },
      {
        heading: 'A — Assessment (Klinische Einordnung)',
        content: `Zentrale klinische Themenfelder: ${themeSummary}. Kontinuierliche psychotherapeutische Begleitung sowie standardisierte Verlaufsdiagnostik (z. B. PHQ-9 / GAD-7) indiziert.`,
      },
      {
        heading: 'P — Plan & Weiteres Vorgehen',
        content:
          'Fortführung der 50-minütigen Einzeltherapie (EBM-35425 / GOP-870), Evaluation der Alltagsübungen in der Folgesitzung und signierte Ablage im Medplum FHIR Encounter.',
      },
    ],
    clinicalDisclaimer: disclaimer,
  };
}

function isValidStructuredOutput(value: unknown): value is ClinicalStructuredOutput {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.title !== 'string' ||
    typeof candidate.clinicalDisclaimer !== 'string' ||
    !Array.isArray(candidate.sections) ||
    candidate.sections.length === 0
  ) {
    return false;
  }
  return candidate.sections.every(
    (section) =>
      section !== null &&
      typeof section === 'object' &&
      typeof (section as Record<string, unknown>).heading === 'string' &&
      typeof (section as Record<string, unknown>).content === 'string',
  );
}

function buildGeminiPrompt(
  sanitizedNotes: string,
  locale: ClinicalSummaryLocale,
  focus: ClinicalSummaryFocus,
): string {
  const languageInstruction =
    locale === 'de'
      ? 'Respond exclusively in formal German suitable for German licensed psychotherapists (DSGVO-compliant clinical phrasing).'
      : 'Respond exclusively in formal clinical English suitable for licensed psychotherapists.';

  const focusInstruction: Record<ClinicalSummaryFocus, string> = {
    soap: 'Produce a 4-section SOAP clinical note (Subjective, Objective, Assessment, Plan).',
    homework:
      'Produce 3-4 structured between-session therapeutic homework and self-regulation exercise sections.',
    'risk-screening':
      'Produce a 3-section structured clinical risk-screening and protective-factors review draft.',
  };

  return [
    'You are a clinical documentation assistant for an EU psychotherapy practice.',
    languageInstruction,
    focusInstruction[focus],
    'The input below has already been pseudonymized (placeholders like [PERSON_1], [DATE_1], [INSURANCE_ID_1]). Never attempt to guess or reconstruct real identities.',
    'Return valid JSON matching exactly: {"title": string, "sections": [{"heading": string, "content": string}], "clinicalDisclaimer": string}.',
    '',
    'Pseudonymized session notes:',
    sanitizedNotes,
  ].join('\n');
}

async function callGeminiEuApi(
  apiKey: string,
  model: string,
  region: string,
  sanitizedNotes: string,
  locale: ClinicalSummaryLocale,
  focus: ClinicalSummaryFocus,
  correlationId: string,
): Promise<ClinicalStructuredOutput> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        'X-Correlation-ID': correlationId,
        'X-Preferred-Region': region,
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: buildGeminiPrompt(sanitizedNotes, locale, focus) }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Gemini API returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Gemini API returned empty candidate text');
    }

    const parsed: unknown = JSON.parse(rawText);
    if (!isValidStructuredOutput(parsed)) {
      throw new Error('Gemini API response JSON failed schema validation');
    }

    return parsed;
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateClinicalSummary(
  input: ClinicalSummaryInput,
): Promise<ClinicalSummaryResult> {
  // HARD COMPLIANCE BOUNDARY: Always pseudonymize PHI before any model call or mock generation
  const sanitized = sanitizePhi(input.sessionNotes);

  const env = getEnv();
  const region = env.GEMINI_REGION?.trim() || 'europe-west3';
  const model = env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const apiKey = env.GEMINI_API_KEY?.trim() || '';

  if (apiKey.length > 0) {
    try {
      const liveOutput = await callGeminiEuApi(
        apiKey,
        model,
        region,
        sanitized.sanitizedText,
        input.locale,
        input.focus,
        input.correlationId,
      );

      logStructured(
        'INFO',
        'ai.gemini-eu',
        'Generated live clinical summary using pseudonymized input',
        input.correlationId,
        {
          mode: 'live',
          region,
          model,
          focus: input.focus,
          locale: input.locale,
          redactionCount: sanitized.redactionCount,
          redactedCategories: sanitized.redactedCategories,
        },
      );

      return {
        mode: 'live',
        region,
        model,
        correlationId: input.correlationId,
        sanitizedInput: sanitized.sanitizedText,
        redactionCount: sanitized.redactionCount,
        redactedCategories: sanitized.redactedCategories,
        structuredOutput: liveOutput,
      };
    } catch (error) {
      logStructured(
        'WARNING',
        'ai.gemini-eu',
        'Gemini EU live call failed; falling back to deterministic clinical mock',
        input.correlationId,
        {
          region,
          model,
          focus: input.focus,
          locale: input.locale,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      );
    }
  }

  const structuredOutput = buildMockStructuredOutput(
    sanitized.sanitizedText,
    input.locale,
    input.focus,
    sanitized.redactionCount,
  );

  return {
    mode: 'mock',
    region,
    model,
    correlationId: input.correlationId,
    sanitizedInput: sanitized.sanitizedText,
    redactionCount: sanitized.redactionCount,
    redactedCategories: sanitized.redactedCategories,
    structuredOutput,
  };
}
