export type ManualFieldKind = 'text' | 'number' | 'boolean';

export interface ManualFieldValue {
  key: string;
  kind: ManualFieldKind;
  value: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function editableSource(content: Record<string, unknown>, schemaVersion: number): Record<string, unknown> {
  if (schemaVersion >= 2 && isRecord(content['fields'])) return content['fields'];
  return content;
}

function kindOf(value: unknown): ManualFieldKind | null {
  if (typeof value === 'string') return 'text';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'boolean') return 'boolean';
  return null;
}

export function editableManualFields(
  normalizedContent: Record<string, unknown>,
  schemaVersion: number,
): ManualFieldValue[] {
  return Object.entries(editableSource(normalizedContent, schemaVersion)).flatMap(([key, value]) => {
    const kind = kindOf(value);
    return kind ? [{ key, kind, value: String(value) }] : [];
  });
}

export function hasComplexManualFields(
  normalizedContent: Record<string, unknown>,
  schemaVersion: number,
): boolean {
  return Object.values(editableSource(normalizedContent, schemaVersion)).some((value) =>
    value !== null && typeof value === 'object');
}

export function applyManualFieldEdits(
  normalizedContent: Record<string, unknown>,
  schemaVersion: number,
  edits: ManualFieldValue[],
): Record<string, unknown> {
  const next = structuredClone(normalizedContent);
  const target = editableSource(next, schemaVersion);

  for (const edit of edits) {
    const existingKind = kindOf(target[edit.key]);
    if (!existingKind || existingKind !== edit.kind) {
      throw new Error(`Manual field ${edit.key} no longer matches its loaded type.`);
    }
    target[edit.key] = coerce(edit);
  }

  if (schemaVersion >= 2 && Array.isArray(next['sections'])) {
    next['sections'] = next['sections'].map((section) => {
      if (!isRecord(section) || !isRecord(section['fields'])) return section;
      const projectedFields = { ...section['fields'] };
      for (const edit of edits) {
        if (Object.hasOwn(projectedFields, edit.key)) projectedFields[edit.key] = target[edit.key];
      }
      return { ...section, fields: projectedFields };
    });
  }

  return next;
}

function coerce(field: ManualFieldValue): string | number | boolean {
  if (field.kind === 'text') return field.value;
  if (field.kind === 'boolean') {
    if (field.value === 'true') return true;
    if (field.value === 'false') return false;
    throw new Error(`Manual field ${field.key} must be true or false.`);
  }
  const value = Number(field.value);
  if (!field.value.trim() || !Number.isFinite(value)) {
    throw new Error(`Manual field ${field.key} must be a finite number.`);
  }
  return value;
}
