import { ChangeDetectionStrategy, Component, computed, forwardRef, input } from '@angular/core';

const SECTION_TYPES = [
  'RICH_TEXT',
  'KEY_VALUE',
  'METRIC',
  'TABLE',
  'PRICING_TABLE',
  'TIMELINE',
  'SOURCE_REFERENCE',
] as const;

type SectionType = typeof SECTION_TYPES[number];

interface StructuredDocument {
  sections: StructuredSection[];
}

interface StructuredSection {
  key: string;
  title: string;
  componentType: SectionType;
  fields?: unknown;
  value?: unknown;
  items: unknown[];
  citations: unknown[];
}

interface DisplayMetric {
  label: string;
  value: unknown;
  unit: string;
  detail: string;
}

interface DisplayTimelineItem {
  title: string;
  when: string;
  description: unknown;
}

interface DisplayCitation {
  title: string;
  source: string;
  location: string;
  excerpt: string;
}

@Component({
  selector: 'app-structured-content',
  standalone: true,
  imports: [forwardRef(() => StructuredContentComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (document(); as document) {
      <article class="structured-document" aria-label="Offer content">
        @if (document.sections.length) {
          @for (section of document.sections; track section.key + ':' + $index) {
            <section class="document-section" [attr.aria-label]="section.title">
              <h3>{{ section.title }}</h3>

              @switch (section.componentType) {
                @case ('RICH_TEXT') {
                  <div class="rich-text">
                    @if (richTextBlocks(section).length) {
                      @for (paragraph of richTextBlocks(section); track $index) {
                        <p>{{ paragraph }}</p>
                      }
                    } @else if (sectionContent(section) !== undefined) {
                      <app-structured-content [value]="sectionContent(section)" />
                    } @else {
                      <p class="structured-empty">Not supplied</p>
                    }
                  </div>
                }

                @case ('KEY_VALUE') {
                  @if (keyValueEntries(section).length) {
                    <dl class="key-value-list">
                      @for (entry of keyValueEntries(section); track entry[0] + ':' + $index) {
                        <div class="key-value-row">
                          <dt>{{ humanize(entry[0]) }}</dt>
                          <dd><app-structured-content [value]="entry[1]" /></dd>
                        </div>
                      }
                    </dl>
                  } @else {
                    <p class="structured-empty">Not supplied</p>
                  }
                }

                @case ('METRIC') {
                  @if (metrics(section).length) {
                    <ul class="metric-grid" aria-label="{{ section.title }} metrics">
                      @for (metric of metrics(section); track metric.label + ':' + $index) {
                        <li>
                          <span class="metric-label">{{ metric.label }}</span>
                          <strong class="metric-value">{{ formatScalar(metric.value) }}</strong>
                          @if (metric.unit) { <span class="metric-unit">{{ metric.unit }}</span> }
                          @if (metric.detail) { <small>{{ metric.detail }}</small> }
                        </li>
                      }
                    </ul>
                  } @else {
                    <p class="structured-empty">Not supplied</p>
                  }
                }

                @case ('TABLE') {
                  @if (tableRows(section).length) {
                    <div class="structured-table-wrap">
                      <table>
                        <caption>{{ section.title }}</caption>
                        <thead>
                          <tr>
                            @for (column of tableColumns(section); track column) {
                              <th scope="col">{{ humanize(column) }}</th>
                            }
                          </tr>
                        </thead>
                        <tbody>
                          @for (row of tableRows(section); track $index) {
                            <tr>
                              @for (column of tableColumns(section); track column) {
                                <td>{{ readableSummary(row[column]) }}</td>
                              }
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  } @else {
                    <p class="structured-empty">Not supplied</p>
                  }
                }

                @case ('PRICING_TABLE') {
                  @if (tableRows(section).length) {
                    <div class="structured-table-wrap pricing-table">
                      <table>
                        <caption>{{ section.title }}</caption>
                        <thead>
                          <tr>
                            @for (column of tableColumns(section); track column) {
                              <th scope="col">{{ humanize(column) }}</th>
                            }
                          </tr>
                        </thead>
                        <tbody>
                          @for (row of tableRows(section); track $index) {
                            <tr>
                              @for (column of tableColumns(section); track column) {
                                <td [class.numeric-value]="isPricingColumn(column)">{{ formatPricingCell(row, column) }}</td>
                              }
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  } @else {
                    <p class="structured-empty">Not supplied</p>
                  }
                }

                @case ('TIMELINE') {
                  @if (timelineItems(section).length) {
                    <ol class="document-timeline">
                      @for (item of timelineItems(section); track item.title + ':' + $index) {
                        <li>
                          <div class="timeline-marker" aria-hidden="true"></div>
                          <div>
                            @if (item.when) { <time>{{ item.when }}</time> }
                            <strong>{{ item.title }}</strong>
                            @if (hasContent(item.description)) {
                              <app-structured-content [value]="item.description" />
                            }
                          </div>
                        </li>
                      }
                    </ol>
                  } @else {
                    <p class="structured-empty">Not supplied</p>
                  }
                }

                @case ('SOURCE_REFERENCE') {
                  @if (sourceReferences(section).length) {
                    <ol class="source-references">
                      @for (citation of sourceReferences(section); track citation.title + ':' + $index) {
                        <li>
                          <cite>{{ citation.title }}</cite>
                          @if (citation.source && citation.source !== citation.title) {
                            <span>{{ citation.source }}</span>
                          }
                          @if (citation.location) { <small>{{ citation.location }}</small> }
                          @if (citation.excerpt) { <p>{{ citation.excerpt }}</p> }
                        </li>
                      }
                    </ol>
                  } @else {
                    <p class="structured-empty">Not supplied</p>
                  }
                }
              }
            </section>
          }
        } @else {
          <p class="structured-empty">No offer content is available yet.</p>
        }
      </article>
    } @else if (isEmpty()) {
      <p class="structured-empty">Not supplied</p>
    } @else if (isScalar()) {
      <span class="structured-scalar">{{ formatScalar(value()) }}</span>
    } @else if (objectEntries().length) {
      <dl class="structured-fields">
        @for (entry of objectEntries(); track entry[0]) {
          <div class="structured-field">
            <dt>{{ humanize(entry[0]) }}</dt>
            <dd><app-structured-content [value]="entry[1]" /></dd>
          </div>
        }
      </dl>
    } @else if (genericTableRows().length) {
      <div class="structured-table-wrap">
        <table>
          <thead>
            <tr>
              @for (column of genericTableColumns(); track column) {
                <th scope="col">{{ humanize(column) }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of genericTableRows(); track $index) {
              <tr>
                @for (column of genericTableColumns(); track column) {
                  <td>{{ readableSummary(row[column]) }}</td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <ul class="structured-list">
        @for (item of listItems(); track $index) {
          <li><app-structured-content [value]="item" /></li>
        }
      </ul>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .structured-document { display: grid; gap: 1.25rem; }
    .document-section { min-width: 0; padding-bottom: 1.25rem; border-bottom: 1px solid var(--border); }
    .document-section:last-child { padding-bottom: 0; border-bottom: 0; }
    .document-section h3 { margin: 0 0 0.8rem; font-size: 1rem; }
    .structured-empty { margin: 0; color: var(--text-muted); font-style: italic; }
    .structured-scalar { overflow-wrap: anywhere; white-space: pre-wrap; }
    .rich-text { display: grid; gap: 0.65rem; line-height: 1.55; }
    .rich-text p { margin: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
    .structured-fields, .key-value-list { display: grid; gap: 0.7rem; margin: 0; }
    .structured-field, .key-value-row { display: grid; grid-template-columns: minmax(8rem, 0.45fr) minmax(0, 1fr); gap: 0.8rem; padding-bottom: 0.7rem; border-bottom: 1px solid var(--border); }
    .structured-field:last-child, .key-value-row:last-child { padding-bottom: 0; border-bottom: 0; }
    dt, .metric-label { color: var(--text-muted); font-size: 0.78rem; font-weight: 750; }
    dd { min-width: 0; margin: 0; }
    .metric-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr)); gap: 0.75rem; margin: 0; padding: 0; list-style: none; }
    .metric-grid li { min-width: 0; padding: 0.8rem; border-left: 3px solid var(--accent); background: var(--surface-raised); }
    .metric-grid span, .metric-grid strong, .metric-grid small { display: block; overflow-wrap: anywhere; }
    .metric-value { margin-top: 0.25rem; font-size: 1.35rem; font-variant-numeric: tabular-nums; }
    .metric-unit, .metric-grid small { margin-top: 0.2rem; color: var(--text-muted); font-size: 0.75rem; }
    .structured-list { display: grid; gap: 0.45rem; margin: 0; padding-left: 1.15rem; }
    .structured-table-wrap { width: 100%; max-width: 100%; min-width: 0; overflow-x: auto; border: 1px solid var(--border); border-radius: 6px; }
    table { min-width: 100%; }
    th, td { max-width: 24rem; overflow-wrap: anywhere; white-space: normal; }
    caption { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
    .pricing-table tbody tr:last-child { font-weight: 750; }
    .numeric-value { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .document-timeline { display: grid; gap: 0; margin: 0; padding: 0; list-style: none; }
    .document-timeline li { position: relative; display: grid; grid-template-columns: 1rem minmax(0, 1fr); gap: 0.7rem; padding-bottom: 1rem; }
    .document-timeline li:not(:last-child)::before { position: absolute; top: 0.85rem; bottom: 0; left: 0.32rem; width: 1px; background: var(--border-strong); content: ''; }
    .timeline-marker { z-index: 1; width: 0.65rem; height: 0.65rem; margin-top: 0.2rem; border: 2px solid var(--accent); border-radius: 50%; background: var(--surface); }
    .document-timeline time, .document-timeline strong { display: block; }
    .document-timeline time { margin-bottom: 0.15rem; color: var(--text-muted); font-size: 0.72rem; }
    .document-timeline app-structured-content { display: block; margin-top: 0.35rem; color: var(--text-muted); }
    .source-references { display: grid; gap: 0.8rem; margin: 0; padding-left: 1.4rem; }
    .source-references li { padding-left: 0.25rem; }
    .source-references cite { display: block; font-style: normal; font-weight: 750; }
    .source-references span, .source-references small { display: block; margin-top: 0.15rem; color: var(--text-muted); }
    .source-references p { margin: 0.4rem 0 0; line-height: 1.45; overflow-wrap: anywhere; }
    @media (max-width: 560px) {
      .structured-field, .key-value-row { grid-template-columns: 1fr; gap: 0.25rem; }
      .metric-grid { grid-template-columns: 1fr 1fr; }
      .structured-table-wrap table { min-width: 32rem; }
    }
    @media (max-width: 360px) {
      .metric-grid { grid-template-columns: 1fr; }
    }
  `,
})
export class StructuredContentComponent {
  readonly value = input<unknown>(null);

  readonly document = computed<StructuredDocument | null>(() => this.parseDocument(this.value()));

  readonly isEmpty = computed(() => {
    const value = this.value();
    return value === null || value === undefined || value === '' ||
      (Array.isArray(value) && value.length === 0) ||
      (this.isRecord(value) && Object.keys(value).length === 0);
  });

  readonly isScalar = computed(() => ['string', 'number', 'boolean'].includes(typeof this.value()));

  readonly objectEntries = computed<[string, unknown][]>(() => {
    const value = this.value();
    return this.isRecord(value) ? Object.entries(value) : [];
  });

  readonly genericTableRows = computed<Record<string, unknown>[]>(() => this.recordRows(this.value()));

  readonly genericTableColumns = computed(() => this.columnsFor(this.genericTableRows()));

  readonly listItems = computed<unknown[]>(() => Array.isArray(this.value()) ? this.value() as unknown[] : []);

  humanize(value: string): string {
    const spaced = value
      .replace(/[_-]+/g, ' ')
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .trim();
    return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : 'Value';
  }

  formatScalar(value: unknown): string {
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (typeof value === 'number') return new Intl.NumberFormat().format(value);
    return String(value ?? '');
  }

  readableSummary(value: unknown): string {
    if (Array.isArray(value)) return value.map((item) => this.readableSummary(item)).join(', ');
    if (this.isRecord(value)) {
      return Object.entries(value)
        .map(([key, nested]) => `${this.humanize(key)}: ${this.readableSummary(nested)}`)
        .join('; ');
    }
    return this.formatScalar(value);
  }

  richTextBlocks(section: StructuredSection): string[] {
    const content = this.sectionContent(section);
    if (this.isScalarValue(content)) return [this.formatScalar(content)];
    if (Array.isArray(content) && content.every((item) => this.isScalarValue(item))) {
      return content.map((item) => this.formatScalar(item));
    }
    if (this.isRecord(content)) {
      const values = Object.values(content);
      if (values.length === 1 && this.isScalarValue(values[0])) return [this.formatScalar(values[0])];
      if (values.length === 1 && Array.isArray(values[0])
          && values[0].every((item) => this.isScalarValue(item))) {
        return values[0].map((item) => this.formatScalar(item));
      }
    }
    return [];
  }

  sectionContent(section: StructuredSection): unknown {
    if (section.value !== undefined) return section.value;
    if (section.items.length) return section.items;
    return section.fields;
  }

  keyValueEntries(section: StructuredSection): [string, unknown][] {
    const source = section.fields ?? section.value ?? (section.items.length ? section.items : undefined);
    if (this.isRecord(source)) return Object.entries(source);
    if (!Array.isArray(source)) return [];
    return source.flatMap((item, index) => {
      if (!this.isRecord(item)) return [[`Item ${index + 1}`, item] as [string, unknown]];
      const label = this.firstText(item, ['label', 'key', 'name', 'title']) || `Item ${index + 1}`;
      const value = this.firstDefined(item, ['value', 'content', 'detail']) ?? this.withoutKeys(item, ['label', 'key', 'name', 'title']);
      return [[label, value] as [string, unknown]];
    });
  }

  metrics(section: StructuredSection): DisplayMetric[] {
    const source = section.items.length ? section.items : section.fields ?? section.value;
    if (this.isRecord(source)) {
      return Object.entries(source).map(([key, value]) => this.metricFrom(key, value));
    }
    if (!Array.isArray(source)) return [];
    return source.map((item, index) => {
      if (!this.isRecord(item)) return this.metricFrom(`Metric ${index + 1}`, item);
      return {
        label: this.firstText(item, ['label', 'name', 'title', 'key']) || `Metric ${index + 1}`,
        value: this.firstDefined(item, ['value', 'amount', 'metric']) ?? '',
        unit: this.firstText(item, ['unit', 'suffix']),
        detail: this.firstText(item, ['detail', 'trend', 'description']),
      };
    });
  }

  tableRows(section: StructuredSection): Record<string, unknown>[] {
    const source = section.items.length ? section.items : section.value ?? section.fields;
    if (this.isRecord(source)) {
      const entries = Object.entries(source);
      const nestedTable = entries.length === 1 ? this.recordRows(entries[0]?.[1]) : [];
      if (nestedTable.length) return nestedTable;

      const columnValues = entries.map(([, value]) => value);
      if (columnValues.length && columnValues.every((value) => Array.isArray(value))) {
        const rowCount = (columnValues[0] as unknown[]).length;
        if (columnValues.every((value) => (value as unknown[]).length === rowCount)) {
          return Array.from({ length: rowCount }, (_, index) => Object.fromEntries(
            entries.map(([key, value]) => [key, (value as unknown[])[index]]),
          ));
        }
      }

      return [source];
    }
    return this.recordRows(source);
  }

  tableColumns(section: StructuredSection): string[] {
    return this.columnsFor(this.tableRows(section));
  }

  isPricingColumn(column: string): boolean {
    return /(?:amount|cost|price|rate|subtotal|tax|total)$/i.test(column);
  }

  formatPricingCell(row: Record<string, unknown>, column: string): string {
    const value = row[column];
    if (typeof value !== 'number' || !this.isPricingColumn(column)) return this.readableSummary(value);
    const currency = typeof row['currency'] === 'string' && /^[A-Z]{3}$/.test(row['currency']) ? row['currency'] : null;
    return currency
      ? new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value)
      : new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  }

  timelineItems(section: StructuredSection): DisplayTimelineItem[] {
    const source = this.sectionArray(section);
    return source.map((item, index) => {
      if (!this.isRecord(item)) return { title: this.formatScalar(item), when: '', description: undefined };
      return {
        title: this.firstText(item, ['title', 'label', 'name', 'event']) || `Step ${index + 1}`,
        when: this.firstText(item, ['date', 'time', 'when', 'period']),
        description: this.firstDefined(item, ['description', 'detail', 'value']),
      };
    });
  }

  sourceReferences(section: StructuredSection): DisplayCitation[] {
    const source = section.citations.length
      ? section.citations
      : this.sectionArray(section);
    return source.map((item, index) => {
      if (!this.isRecord(item)) {
        const text = this.formatScalar(item);
        return { title: text || `Source ${index + 1}`, source: '', location: '', excerpt: '' };
      }
      const sourceName = this.firstText(item, [
        'source',
        'sourceName',
        'document',
        'documentName',
        'sourceVersionId',
      ]);
      const locator = this.firstDefined(item, ['location', 'locator', 'page', 'section']);
      return {
        title: this.firstText(item, ['title', 'label', 'name']) || sourceName || `Source ${index + 1}`,
        source: sourceName,
        location: locator === undefined ? '' : this.readableSummary(locator),
        excerpt: this.firstText(item, ['excerpt', 'quote', 'description', 'text']),
      };
    });
  }

  hasContent(value: unknown): boolean {
    return value !== null && value !== undefined && value !== '';
  }

  private parseDocument(value: unknown): StructuredDocument | null {
    if (!this.isRecord(value) || !Array.isArray(value['sections'])) return null;
    const sections = value['sections'].map((section, index) => this.parseSection(section) ?? ({
      key: `unsupported_${index + 1}`,
      title: 'Unsupported section',
      componentType: 'RICH_TEXT' as const,
      value: 'This section could not be displayed safely.',
      items: [],
      citations: [],
    }));
    return { sections };
  }

  private parseSection(value: unknown): StructuredSection | null {
    if (!this.isRecord(value)) return null;
    const key = typeof value['key'] === 'string' ? value['key'].trim() : '';
    const title = typeof value['title'] === 'string' ? value['title'].trim() : '';
    const componentType = value['componentType'];
    if (!key || !title || !SECTION_TYPES.some((type) => type === componentType)) return null;
    return {
      key,
      title,
      componentType: componentType as SectionType,
      fields: value['fields'],
      value: value['value'],
      items: Array.isArray(value['items']) ? value['items'] : [],
      citations: Array.isArray(value['citations']) ? value['citations'] : [],
    };
  }

  private metricFrom(label: string, value: unknown): DisplayMetric {
    if (!this.isRecord(value)) return { label: this.humanize(label), value, unit: '', detail: '' };
    return {
      label: this.firstText(value, ['label', 'name', 'title']) || this.humanize(label),
      value: this.firstDefined(value, ['value', 'amount', 'metric']) ?? '',
      unit: this.firstText(value, ['unit', 'suffix']),
      detail: this.firstText(value, ['detail', 'trend', 'description']),
    };
  }

  private recordRows(value: unknown): Record<string, unknown>[] {
    return Array.isArray(value) && value.length > 0 && value.every((item) => this.isRecord(item))
      ? value as Record<string, unknown>[]
      : [];
  }

  private sectionArray(section: StructuredSection): unknown[] {
    if (section.items.length) return section.items;
    if (Array.isArray(section.value)) return section.value;
    if (Array.isArray(section.fields)) return section.fields;
    if (!this.isRecord(section.fields)) return [];

    const arrayValues = Object.values(section.fields).filter((value): value is unknown[] => Array.isArray(value));
    return arrayValues.length === 1 ? arrayValues[0] : [];
  }

  private columnsFor(rows: Record<string, unknown>[]): string[] {
    const columns = new Set<string>();
    rows.forEach((row) => Object.keys(row).forEach((key) => columns.add(key)));
    return [...columns];
  }

  private firstText(value: Record<string, unknown>, keys: string[]): string {
    const match = this.firstDefined(value, keys);
    return this.isScalarValue(match) ? this.formatScalar(match) : '';
  }

  private firstDefined(value: Record<string, unknown>, keys: string[]): unknown {
    const key = keys.find((candidate) => value[candidate] !== undefined && value[candidate] !== null);
    return key ? value[key] : undefined;
  }

  private withoutKeys(value: Record<string, unknown>, keys: string[]): Record<string, unknown> {
    return Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key)));
  }

  private isScalarValue(value: unknown): value is string | number | boolean {
    return ['string', 'number', 'boolean'].includes(typeof value);
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value && typeof value === 'object' && !Array.isArray(value));
  }
}
