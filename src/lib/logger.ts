export type LogSeverity = 'INFO' | 'WARNING' | 'ERROR';

export interface StructuredLogEntry {
  severity: LogSeverity;
  timestamp: string;
  component: string;
  message: string;
  correlationId: string;
  meta?: Record<string, unknown>;
}

const PHI_REDACTION_PLACEHOLDER = '[REDACTED_PHI]';

const PHI_SENSITIVE_KEYS = new Set<string>([
  'name',
  'givenname',
  'familyname',
  'email',
  'phone',
  'birthdate',
  'notes',
  'transcript',
  'clinicaltext',
  'insurancenumber',
  'sessionnotes',
  'fullname',
  'patientname',
]);

function scrubValue(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(item, depth + 1));
  }

  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sanitized: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(record)) {
      if (PHI_SENSITIVE_KEYS.has(key.toLowerCase())) {
        sanitized[key] = PHI_REDACTION_PLACEHOLDER;
      } else {
        sanitized[key] = scrubValue(val, depth + 1);
      }
    }
    return sanitized;
  }

  return value;
}

export function scrubPhiMeta(
  meta?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!meta) {
    return undefined;
  }
  return scrubValue(meta, 0) as Record<string, unknown>;
}

export function createCorrelationId(existing?: string | null): string {
  const trimmed = existing?.trim();
  if (trimmed && trimmed.length >= 4 && trimmed.length <= 128 && /^[a-zA-Z0-9._:-]+$/.test(trimmed)) {
    return trimmed;
  }

  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return `praxis-${globalThis.crypto.randomUUID()}`;
  }

  return `praxis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function logStructured(
  severity: LogSeverity,
  component: string,
  message: string,
  correlationId: string,
  meta?: Record<string, unknown>
): StructuredLogEntry {
  const sanitizedMeta = scrubPhiMeta(meta);
  const entry: StructuredLogEntry = {
    severity,
    timestamp: new Date().toISOString(),
    component,
    message,
    correlationId,
    ...(sanitizedMeta ? { meta: sanitizedMeta } : {}),
  };

  if (process.env.NODE_ENV === 'test') {
    return entry;
  }

  const serialized = JSON.stringify(entry);
  if (severity === 'ERROR') {
    console.error(serialized);
  } else if (severity === 'WARNING') {
    console.warn(serialized);
  } else {
    console.info(serialized);
  }

  return entry;
}
