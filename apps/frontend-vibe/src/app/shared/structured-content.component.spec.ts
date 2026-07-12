import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { StructuredContentComponent } from './structured-content.component';

describe('StructuredContentComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [StructuredContentComponent] }).compileComponents();
  });

  function render(value: unknown): ComponentFixture<StructuredContentComponent> {
    const fixture = TestBed.createComponent(StructuredContentComponent);
    fixture.componentRef.setInput('value', value);
    fixture.detectChanges();
    return fixture;
  }

  function documentWith(componentType: string, content: Record<string, unknown>) {
    return {
      sections: [{ key: componentType.toLowerCase(), title: `${componentType} example`, componentType, ...content }],
    };
  }

  it('renders rich text as escaped paragraphs without creating supplied markup', () => {
    const fixture = render(documentWith('RICH_TEXT', {
      value: ['A traced maintenance response.', '<img src=x onerror=alert(1)>'],
    }));

    expect(fixture.nativeElement.querySelectorAll('.rich-text p')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.querySelector('pre')).toBeNull();
  });

  it('unwraps a canonical text field in a rich-text section', () => {
    const fixture = render(documentWith('RICH_TEXT', {
      fields: { executiveSummary: 'A readable web offer.' },
    }));

    expect(fixture.nativeElement.querySelector('.rich-text p')?.textContent).toContain('A readable web offer.');
    expect(fixture.nativeElement.textContent).not.toContain('Executive summary');
  });

  it('renders key-value fields as an accessible definition list', () => {
    const fixture = render(documentWith('KEY_VALUE', {
      fields: { contractOwner: 'Facilities team', emergencyCover: true },
    }));

    expect(fixture.nativeElement.querySelector('.key-value-list')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.key-value-list dt')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('Contract owner');
    expect(fixture.nativeElement.textContent).toContain('Yes');
  });

  it('renders metric items with labels, values, units, and supporting detail', () => {
    const fixture = render(documentWith('METRIC', {
      items: [{ label: 'Response time', value: 4, unit: 'hours', trend: 'Within target' }],
    }));

    expect(fixture.nativeElement.querySelector('.metric-grid')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.metric-value')?.textContent).toContain('4');
    expect(fixture.nativeElement.textContent).toContain('hours');
    expect(fixture.nativeElement.textContent).toContain('Within target');
  });

  it('renders regular table items with column headers and rows', () => {
    const fixture = render(documentWith('TABLE', {
      items: [
        { activity: 'Inspection', owner: 'Operations' },
        { activity: 'Repair', owner: 'Engineering' },
      ],
    }));

    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('th')?.textContent).toContain('Activity');
    expect(fixture.nativeElement.textContent).toContain('Engineering');
  });

  it('renders a typed table held by a canonical field', () => {
    const fixture = render(documentWith('TABLE', {
      fields: {
        deliveryPlan: [
          { activity: 'Inspect', owner: 'Operations' },
          { activity: 'Repair', owner: 'Engineering' },
        ],
      },
    }));

    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('Engineering');
    expect(fixture.nativeElement.textContent).not.toContain('Not supplied');
  });

  it('zips equal-length canonical field arrays into table rows', () => {
    const fixture = render(documentWith('TABLE', {
      fields: {
        activity: ['Inspect', 'Repair'],
        owner: ['Operations', 'Engineering'],
      },
    }));

    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('Activity');
    expect(fixture.nativeElement.textContent).toContain('Engineering');
  });

  it('renders pricing rows with currency-aware numeric columns', () => {
    const fixture = render(documentWith('PRICING_TABLE', {
      items: [{ item: 'Inspection', quantity: 2, totalPrice: 160, currency: 'USD' }],
    }));

    expect(fixture.nativeElement.querySelector('.pricing-table')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.numeric-value')?.textContent).toMatch(/160\.00|\$160/);
    expect(fixture.nativeElement.textContent).toContain('Inspection');
  });

  it('renders timeline items in order with time and descriptive content', () => {
    const fixture = render(documentWith('TIMELINE', {
      items: [
        { date: 'Week 1', title: 'Mobilise', description: 'Confirm the site plan.' },
        { date: 'Week 2', title: 'Inspect', description: 'Record initial condition.' },
      ],
    }));

    expect(fixture.nativeElement.querySelectorAll('.document-timeline > li')).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('time')?.textContent).toContain('Week 1');
    expect(fixture.nativeElement.textContent).toContain('Record initial condition.');
  });

  it('renders a typed timeline held by a canonical field', () => {
    const fixture = render(documentWith('TIMELINE', {
      fields: {
        mobilisationPlan: [
          { date: 'Week 1', title: 'Mobilise', description: 'Confirm the site plan.' },
        ],
      },
    }));

    expect(fixture.nativeElement.querySelectorAll('.document-timeline > li')).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Confirm the site plan.');
  });

  it('renders production citation identity and structured locators without turning them into links', () => {
    const fixture = render(documentWith('SOURCE_REFERENCE', {
      citations: [{
        id: 'a0901f7e-7c13-3cd8-a5ed-995289d08293',
        sourceVersionId: 'd7679633-cd69-4033-9bd4-a2ece77c40c2',
        sourceChunkId: 'beaf496a-4d6e-3a31-9d4e-91f1e4c7f7cc',
        locator: { page: 8, paragraph: 2 },
        excerpt: 'Four-hour response.',
        supportType: 'DIRECT',
      }],
    }));

    expect(fixture.nativeElement.querySelector('.source-references cite')?.textContent)
      .toContain('d7679633-cd69-4033-9bd4-a2ece77c40c2');
    expect(fixture.nativeElement.textContent).toContain('Page: 8');
    expect(fixture.nativeElement.textContent).toContain('Paragraph: 2');
    expect(fixture.nativeElement.textContent).toContain('Four-hour response.');
    expect(fixture.nativeElement.querySelector('a')).toBeNull();
  });

  it('preserves the recursive fallback for legacy nested values', () => {
    const fixture = render({
      executiveSummary: 'A traced response',
      pricing: { totalAmount: 12500, approved: true },
    });

    expect(fixture.nativeElement.textContent).toContain('Executive summary');
    expect(fixture.nativeElement.textContent).toContain('Total amount');
    expect(fixture.nativeElement.textContent).toContain('12,500');
    expect(fixture.nativeElement.textContent).not.toContain('[object Object]');
  });

  it('preserves generic tables for legacy arrays of records', () => {
    const fixture = render([
      { item: 'Inspection', quantity: 2, price: 80 },
      { item: 'Repair', quantity: 1, price: 140 },
    ]);

    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(fixture.nativeElement.textContent).toContain('Inspection');
    expect(fixture.nativeElement.textContent).toContain('Quantity');
  });

  it('isolates an unknown component without exposing its payload or hiding valid sections', () => {
    const fixture = render({ sections: [
      { key: 'summary', title: 'Executive summary', componentType: 'RICH_TEXT', value: 'Visible content' },
      { key: 'unsafe', title: 'Injected content', componentType: 'CUSTOM_HTML', value: '<script>alert(1)</script>' },
    ] });

    expect(fixture.nativeElement.querySelector('.structured-document')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('script')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Visible content');
    expect(fixture.nativeElement.textContent).toContain('Unsupported section');
    expect(fixture.nativeElement.textContent).toContain('could not be displayed safely');
    expect(fixture.nativeElement.textContent).not.toContain('<script>alert(1)</script>');
  });
});
