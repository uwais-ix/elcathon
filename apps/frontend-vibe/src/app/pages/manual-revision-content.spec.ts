import {
  applyManualFieldEdits,
  editableManualFields,
  hasComplexManualFields,
} from './manual-revision-content';

describe('manual revision content', () => {
  const schemaTwo = {
    title: 'Offer title',
    schemaVersion: 2,
    webViewKey: 'offer',
    fields: {
      executive_summary: 'Original summary',
      response_hours: 4,
      emergency_cover: true,
      service_rows: [{ service: 'Inspection' }],
    },
    sections: [
      {
        key: 'summary',
        title: 'Executive summary',
        componentType: 'RICH_TEXT',
        fields: { executive_summary: 'Original summary' },
      },
      {
        key: 'metrics',
        title: 'Service metrics',
        componentType: 'METRIC',
        fields: { response_hours: 4, emergency_cover: true },
      },
    ],
  };

  it('exposes schema-two canonical scalar fields without exposing document metadata', () => {
    expect(editableManualFields(schemaTwo, 2)).toEqual([
      { key: 'executive_summary', kind: 'text', value: 'Original summary' },
      { key: 'response_hours', kind: 'number', value: '4' },
      { key: 'emergency_cover', kind: 'boolean', value: 'true' },
    ]);
    expect(hasComplexManualFields(schemaTwo, 2)).toBe(true);
  });

  it('updates canonical fields and their web-section projections while preserving complex content', () => {
    const updated = applyManualFieldEdits(schemaTwo, 2, [
      { key: 'executive_summary', kind: 'text', value: 'Reviewed summary' },
      { key: 'response_hours', kind: 'number', value: '6.5' },
      { key: 'emergency_cover', kind: 'boolean', value: 'false' },
    ]);

    expect(updated['title']).toBe('Offer title');
    expect(updated['schemaVersion']).toBe(2);
    expect(updated['fields']).toEqual({
      executive_summary: 'Reviewed summary',
      response_hours: 6.5,
      emergency_cover: false,
      service_rows: [{ service: 'Inspection' }],
    });
    expect(updated['sections']).toEqual([
      expect.objectContaining({ fields: { executive_summary: 'Reviewed summary' } }),
      expect.objectContaining({ fields: { response_hours: 6.5, emergency_cover: false } }),
    ]);
    expect(schemaTwo.fields.executive_summary).toBe('Original summary');
  });

  it('rejects invalid numeric and boolean coercion', () => {
    expect(() => applyManualFieldEdits(schemaTwo, 2, [
      { key: 'response_hours', kind: 'number', value: 'not a number' },
    ])).toThrow(/finite number/);
    expect(() => applyManualFieldEdits(schemaTwo, 2, [
      { key: 'emergency_cover', kind: 'boolean', value: 'sometimes' },
    ])).toThrow(/true or false/);
  });

  it('retains schema-one top-level scalar editing', () => {
    expect(applyManualFieldEdits({ executive_summary: 'Original', nested: { retained: true } }, 1, [
      { key: 'executive_summary', kind: 'text', value: 'Reviewed' },
    ])).toEqual({ executive_summary: 'Reviewed', nested: { retained: true } });
  });
});
