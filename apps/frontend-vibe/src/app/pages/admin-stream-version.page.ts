import { DatePipe } from '@angular/common';
import type { ElementRef, OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, effect, HostListener, inject, signal, viewChild } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map, merge } from 'rxjs';

import type { components } from '@elcathon/api-client';

import type { ApiFailure } from '../core/api.service';
import { ApiFailure as TypedApiFailure, ApiService } from '../core/api.service';
import { AsyncResource } from '../core/async-resource';
import { PageFeedbackComponent } from '../shared/page-feedback.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';
import { StructuredContentComponent } from '../shared/structured-content.component';

type AiRuntimeOption = components['schemas']['AiRuntimeOption'];
type CalculationDefinition = components['schemas']['CalculationDefinition'];
type CalculationExpression = components['schemas']['CalculationExpression'];
type CanonicalField = components['schemas']['CanonicalFieldDefinition'];
type ConfigurationGroupKey = components['schemas']['ConfigurationProposalGroupKey'];
type Deliverable = components['schemas']['DeliverableDefinition'];
type Gate = components['schemas']['GateDefinition'];
type InputDefinition = components['schemas']['InputDefinition'];
type Proposal = components['schemas']['StreamConfigurationProposal'];
type RuntimeConfiguration = components['schemas']['GenerationRuntimeConfiguration'];
type StreamVersion = components['schemas']['StreamVersion'];
type StreamVersionValidationSnapshot = components['schemas']['StreamVersionValidationSnapshot'];
type TemplateBinding = components['schemas']['TemplateBinding'];
type TemplateRegion = components['schemas']['TemplateRegion'];
type TemplateVersion = components['schemas']['TemplateVersion'];
type UpdateStreamVersionRequest = components['schemas']['UpdateStreamVersionRequest'];
type WebSection = components['schemas']['WebSectionDefinition'];

const STUDIO_STEPS = [
  { key: 'overview', label: 'Overview', icon: 'pi-home' },
  { key: 'files', label: 'Files Needed', icon: 'pi-folder-open' },
  { key: 'templates', label: 'Templates & Content', icon: 'pi-file-import' },
  { key: 'calculations', label: 'Calculations & Links', icon: 'pi-calculator' },
  { key: 'checks', label: 'Checks', icon: 'pi-verified' },
  { key: 'ai', label: 'AI & Runtime', icon: 'pi-sparkles' },
  { key: 'review', label: 'Review', icon: 'pi-check-circle' },
] as const;

type StudioStep = typeof STUDIO_STEPS[number]['key'];
type SaveState = 'clean' | 'dirty' | 'saving' | 'saved' | 'conflict' | 'invalid';

interface StudioData {
  version: StreamVersion;
  runtimeOptions: AiRuntimeOption[];
  proposals: Proposal[];
}

interface StudioIssue {
  step: StudioStep;
  field?: string;
  message: string;
}

const MEDIA_GROUPS = {
  DOCUMENTS: [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown',
  ],
  SPREADSHEETS: [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
  ],
  TEXT: ['text/plain', 'text/markdown', 'text/csv'],
  PDF: ['application/pdf'],
} as const;

type MediaGroup = keyof typeof MEDIA_GROUPS;
type MediaGroupSelection = MediaGroup | 'CUSTOM';
type GuidedCalculationOperator = Extract<CalculationExpression['operator'],
  'ADD' | 'SUBTRACT' | 'MULTIPLY' | 'DIVIDE' | 'SUM' | 'PERCENT' | 'MIN' | 'MAX'>;
const BYTES_PER_MIB = 1_048_576;
const GUIDED_CALCULATION_OPERATORS: readonly GuidedCalculationOperator[] = [
  'ADD', 'SUBTRACT', 'MULTIPLY', 'DIVIDE', 'SUM', 'PERCENT', 'MIN', 'MAX',
];
const KNOWN_GATE_RULE_TYPES = new Set([
  'NO_UNSUPPORTED_CONTENT',
  'REVIEW_REQUIRED',
  'REQUIRED_FIELDS',
  'CALCULATIONS_VALID',
  'TEMPLATE_BINDINGS_COMPLETE',
]);

function fieldForm(value?: Partial<CanonicalField>) {
  return new FormGroup({
    key: new FormControl(value?.key ?? '', { nonNullable: true, validators: Validators.required }),
    label: new FormControl(value?.label ?? '', { nonNullable: true, validators: Validators.required }),
    description: new FormControl(value?.description ?? '', { nonNullable: true }),
    dataType: new FormControl<CanonicalField['dataType']>(value?.dataType ?? 'TEXT', { nonNullable: true }),
    required: new FormControl(value?.required ?? true, { nonNullable: true }),
    sourcePolicy: new FormControl<CanonicalField['sourcePolicy']>(value?.sourcePolicy ?? 'SOURCE_REQUIRED', { nonNullable: true }),
  });
}

function inputForm(value?: Partial<InputDefinition>) {
  const acceptedMediaTypes = [...(value?.acceptedMediaTypes ?? MEDIA_GROUPS.DOCUMENTS)];
  const maxSizeBytes = value?.maxSizeBytes ?? 25 * BYTES_PER_MIB;
  const displayedMiB = Math.min(25, Math.max(1, Number((maxSizeBytes / BYTES_PER_MIB).toFixed(2))));
  return new FormGroup({
    key: new FormControl(value?.key ?? '', { nonNullable: true, validators: Validators.required }),
    name: new FormControl(value?.name ?? '', { nonNullable: true, validators: Validators.required }),
    required: new FormControl(value?.required ?? true, { nonNullable: true }),
    mediaGroup: new FormControl<MediaGroupSelection>(mediaGroupFor(acceptedMediaTypes), { nonNullable: true }),
    maxSizeMb: new FormControl(displayedMiB, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(25)],
    }),
    originalAcceptedMediaTypes: new FormControl<string[]>(acceptedMediaTypes, { nonNullable: true }),
    originalMaxSizeBytes: new FormControl(maxSizeBytes, { nonNullable: true }),
  });
}

function deliverableForm(value: Deliverable) {
  return new FormGroup({
    key: new FormControl(value.key, { nonNullable: true, validators: Validators.required }),
    kind: new FormControl<Deliverable['kind']>(value.kind, { nonNullable: true }),
    required: new FormControl(value.required, { nonNullable: true }),
    templateVersionId: new FormControl(value.templateVersionId ?? '', { nonNullable: true }),
  });
}

function gateForm(value?: Partial<Gate>) {
  return new FormGroup({
    key: new FormControl(value?.key ?? '', { nonNullable: true, validators: Validators.required }),
    name: new FormControl(value?.name ?? '', { nonNullable: true, validators: Validators.required }),
    severity: new FormControl<Gate['severity']>(value?.severity ?? 'BLOCKING', { nonNullable: true }),
    ruleType: new FormControl(value?.ruleType ?? 'NO_UNSUPPORTED_CONTENT', { nonNullable: true }),
    ruleConfig: new FormControl<Record<string, unknown>>(value?.ruleConfig ?? {}, { nonNullable: true }),
  });
}

function sectionForm(value?: Partial<WebSection>) {
  return new FormGroup({
    key: new FormControl(value?.key ?? '', { nonNullable: true, validators: Validators.required }),
    title: new FormControl(value?.title ?? '', { nonNullable: true, validators: Validators.required }),
    componentType: new FormControl<WebSection['componentType']>(value?.componentType ?? 'RICH_TEXT', { nonNullable: true }),
    fieldKeys: new FormControl<string[]>(value?.fieldKeys ?? [], { nonNullable: true, validators: Validators.required }),
    displayOrder: new FormControl(value?.displayOrder ?? 0, { nonNullable: true, validators: Validators.min(0) }),
  });
}

function calculationForm(value?: CalculationDefinition) {
  const guided = value ? guidedExpression(value.expression) : {
    operator: 'ADD' as GuidedCalculationOperator,
    fieldKeys: [] as string[],
  };
  const advancedExpression = value && !guided ? value.expression : null;
  return new FormGroup({
    key: new FormControl(value?.key ?? '', { nonNullable: true, validators: Validators.required }),
    name: new FormControl(value?.name ?? '', { nonNullable: true, validators: Validators.required }),
    description: new FormControl(value?.description ?? '', { nonNullable: true }),
    outputFieldKey: new FormControl(value?.outputFieldKey ?? '', { nonNullable: true, validators: Validators.required }),
    advanced: new FormControl(Boolean(advancedExpression), { nonNullable: true }),
    advancedExpression: new FormControl<CalculationExpression | null>(advancedExpression),
    operator: new FormControl<GuidedCalculationOperator>(guided?.operator ?? 'ADD', { nonNullable: true }),
    leftFieldKey: new FormControl(guided?.fieldKeys[0] ?? '', {
      nonNullable: true,
      validators: advancedExpression ? [] : Validators.required,
    }),
    rightFieldKey: new FormControl(guided?.fieldKeys[1] ?? '', { nonNullable: true }),
    roundingScale: new FormControl(value?.roundingScale ?? 2, { nonNullable: true, validators: [Validators.min(0), Validators.max(12)] }),
    originalRoundingScale: new FormControl<number | null>(value?.roundingScale ?? null),
    missingInputBehavior: new FormControl<CalculationDefinition['missingInputBehavior']>(value?.missingInputBehavior ?? 'FAIL', { nonNullable: true }),
  });
}

function bindingForm(value?: Partial<TemplateBinding>) {
  return new FormGroup({
    key: new FormControl(value?.key ?? '', { nonNullable: true, validators: Validators.required }),
    templateVersionId: new FormControl(value?.templateVersionId ?? '', { nonNullable: true, validators: Validators.required }),
    regionKey: new FormControl(value?.regionKey ?? '', { nonNullable: true, validators: Validators.required }),
    canonicalFieldKey: new FormControl(value?.canonicalFieldKey ?? '', { nonNullable: true, validators: Validators.required }),
    direction: new FormControl<TemplateBinding['direction']>(value?.direction ?? 'BINDS_TO', { nonNullable: true }),
  });
}

function guidedExpression(expression: CalculationExpression): { operator: GuidedCalculationOperator; fieldKeys: string[] } | null {
  if (!GUIDED_CALCULATION_OPERATORS.some((operator) => operator === expression.operator)) return null;
  const fieldKeys = expression.operands.map((operand) =>
    operand.operator === 'INPUT' && operand.fieldKey && operand.operands.length === 0 ? operand.fieldKey : null);
  if (fieldKeys.some((field) => field === null) || fieldKeys.length < 1 || fieldKeys.length > 2) return null;
  if (['SUBTRACT', 'DIVIDE'].includes(expression.operator) && fieldKeys.length !== 2) return null;
  return { operator: expression.operator as GuidedCalculationOperator, fieldKeys: fieldKeys as string[] };
}

function mediaGroupFor(mediaTypes: string[]): MediaGroupSelection {
  const match = (Object.keys(MEDIA_GROUPS) as MediaGroup[]).find((key) =>
    MEDIA_GROUPS[key].length === mediaTypes.length && MEDIA_GROUPS[key].every((type) => mediaTypes.includes(type)),
  );
  return match ?? 'CUSTOM';
}

@Component({
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, PageFeedbackComponent, StatusBadgeComponent, StructuredContentComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page studio-page">
      <header class="page-header">
        <div>
          <h1>Stream Studio</h1>
          @if (resource.data(); as data) {
            <p>{{ data.version.name || 'Untitled stream' }} · version {{ data.version.versionNumber }}</p>
          } @else {
            <p>Configure a reusable offer stream through guided steps.</p>
          }
        </div>
        <div class="page-actions">
          <a class="button secondary" routerLink="/admin/streams"><i class="pi pi-arrow-left" aria-hidden="true"></i> Streams</a>
          @if (resource.data()?.version?.status === 'DRAFT') {
            <span class="save-state" [attr.data-save-state]="saveState()" role="status" aria-live="polite">{{ saveStateLabel() }}</span>
            @if (hasTransientChanges()) {
              <span class="save-state transient-state" role="status"><i class="pi pi-pencil" aria-hidden="true"></i> Unsubmitted step input</span>
            }
            <button type="button" class="button secondary" [disabled]="savingOrPublishing() || saveState() !== 'dirty'" (click)="save()">
              @if (saveState() === 'saving') { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Saving… }
              @else { <i class="pi pi-save" aria-hidden="true"></i> Save draft }
            </button>
          }
        </div>
      </header>

      <app-page-feedback
        [loading]="resource.loading()"
        loadingLabel="Loading guided stream configuration"
        [error]="resource.error() || actionError()"
        (retry)="retry()"
      />

      @if (resource.data(); as data) {
        <section class="studio-status">
          <div>
            <app-status-badge [value]="data.version.status" />
            <span>Draft revision {{ data.version.draftRevision ?? 0 }}</span>
            @if (data.version.copiedFromVersionId) { <span><i class="pi pi-copy" aria-hidden="true"></i> Reused from a published stream</span> }
          </div>
          <span>{{ completionCount() }} of {{ steps.length }} sections ready</span>
        </section>

        <div class="studio-layout" [attr.inert]="draftMutationLocked() ? '' : null" [attr.aria-busy]="draftMutationLocked()">
          <nav #studioNavigation class="studio-navigation" aria-label="Stream Studio steps">
            @for (step of steps; track step.key; let index = $index) {
              <button
                type="button"
                [class.active]="activeStep() === step.key"
                [attr.aria-current]="activeStep() === step.key ? 'step' : null"
                (click)="goStep(step.key)"
              >
                <span class="step-number">{{ index + 1 }}</span>
                <i class="pi {{ step.icon }}" aria-hidden="true"></i>
                <span>{{ step.label }}</span>
                @if (issuesFor(step.key).length) { <span class="issue-count" [attr.aria-label]="issuesFor(step.key).length + ' issues'">{{ issuesFor(step.key).length }}</span> }
              </button>
            }
          </nav>

          <section #studioMain class="studio-main" tabindex="-1" aria-label="Stream configuration step">
            @if (activeStep() === 'overview') {
              <section aria-labelledby="studio-overview-title">
                <div class="studio-heading"><div><span class="eyebrow">Step 1</span><h2 id="studio-overview-title">Overview</h2><p>Name the stream and review what it contains.</p></div></div>
                @if (readonlyVersion()) { <p class="notice">This version is immutable. Create a new version or duplicate it to make changes.</p> }
                <form class="stack" [formGroup]="overviewForm">
                  <div class="field"><label for="studio-name">Stream name</label><input id="studio-name" formControlName="name" autocomplete="off" [readonly]="readonlyVersion()" />@if (overviewForm.controls.name.touched && overviewForm.controls.name.invalid) { <p class="field-error">Enter a stream name.</p> }</div>
                  <div class="field"><label for="studio-description">Description</label><textarea id="studio-description" formControlName="description" [readonly]="readonlyVersion()" placeholder="Describe when teams should use this stream…"></textarea></div>
                </form>
                <div class="summary-strip" aria-label="Configuration summary">
                  <div><strong>{{ inputs.length }}</strong><span>Files needed</span></div>
                  <div><strong>{{ templates().length }}</strong><span>Templates</span></div>
                  <div><strong>{{ canonicalFields.length }}</strong><span>Content fields</span></div>
                  <div><strong>{{ calculations.length }}</strong><span>Calculations</span></div>
                  <div><strong>{{ gates.length }}</strong><span>Checks</span></div>
                </div>
                <section class="preview-band">
                  <div class="section-header"><div><h3>Web representation preview</h3><p>Representative values show how the configured sections will read in the browser.</p></div></div>
                  <app-structured-content [value]="previewContent()" />
                </section>
              </section>
            }

            @if (activeStep() === 'files') {
              <section aria-labelledby="studio-files-title">
                <div class="studio-heading">
                  <div><span class="eyebrow">Step 2</span><h2 id="studio-files-title">Files Needed</h2><p>Define the customer material required before generation.</p></div>
                  @if (!readonlyVersion()) { <button type="button" class="button secondary" (click)="addInput()"><i class="pi pi-plus" aria-hidden="true"></i> Add file requirement</button> }
                </div>
                @if (inputs.length) {
                  <div class="builder-list">
                    @for (control of inputs.controls; track control; let index = $index) {
                      <article class="builder-row" [formGroup]="control">
                        <div class="builder-row-header"><h3>File requirement {{ index + 1 }}</h3>@if (!readonlyVersion()) { <div class="row-tools"><button type="button" class="icon-button" title="Duplicate requirement" [attr.aria-label]="'Duplicate file requirement ' + (index + 1)" (click)="duplicateInput(index)"><i class="pi pi-copy" aria-hidden="true"></i></button><button type="button" class="icon-button danger-icon" title="Remove requirement" [attr.aria-label]="'Remove file requirement ' + (index + 1)" (click)="inputs.removeAt(index)"><i class="pi pi-trash" aria-hidden="true"></i></button></div> }</div>
                        <div class="builder-grid">
                          <div class="field"><label [for]="'input-name-' + index">Name</label><input [id]="'input-name-' + index" formControlName="name" [readonly]="readonlyVersion()" placeholder="Customer requirements" (blur)="suggestKey(control.controls.name.value, control.controls.key)" /></div>
                          <div class="field"><label [for]="'input-media-' + index">Accepted file type</label><select [id]="'input-media-' + index" formControlName="mediaGroup" [disabled]="readonlyVersion()">@if (control.controls.mediaGroup.value === 'CUSTOM') { <option value="CUSTOM">Custom types (preserved)</option> }<option value="DOCUMENTS">Documents</option><option value="SPREADSHEETS">Spreadsheets</option><option value="TEXT">Text & CSV</option><option value="PDF">PDF only</option></select>@if (control.controls.mediaGroup.value === 'CUSTOM') { <p class="field-hint">The existing custom file types stay unchanged until you choose a preset.</p> }</div>
                          <div class="field"><label [for]="'input-size-' + index">Maximum size (MiB)</label><input [id]="'input-size-' + index" type="number" min="1" max="25" step="0.01" inputmode="decimal" formControlName="maxSizeMb" [readonly]="readonlyVersion()" />@if (inputExactSizePreserved(control)) { <p class="field-hint">The exact existing byte limit stays unchanged until you edit this value.</p> }</div>
                          <label class="check-control"><input type="checkbox" formControlName="required" [disabled]="readonlyVersion()" [attr.aria-label]="'Required file ' + (index + 1)" /> Required before generation</label>
                        </div>
                        <details><summary>Advanced identity</summary><div class="details-content field"><label [for]="'input-key-' + index">Stable key</label><input [id]="'input-key-' + index" formControlName="key" [readonly]="readonlyVersion()" spellcheck="false" /></div></details>
                      </article>
                    }
                  </div>
                } @else {
                  <section class="empty-state"><i class="pi pi-folder-open" aria-hidden="true"></i><h3>No files required yet</h3><p>Add at least one required source file before publication.</p>@if (!readonlyVersion()) { <button type="button" class="button" (click)="addInput()">Add file requirement</button> }</section>
                }
              </section>
            }

            @if (activeStep() === 'templates') {
              <section aria-labelledby="studio-templates-title">
                <div class="studio-heading"><div><span class="eyebrow">Step 3</span><h2 id="studio-templates-title">Templates & Content</h2><p>Import Word or Excel templates and define the fields shown in the web offer.</p></div></div>
                @if (!readonlyVersion()) {
                  <form class="upload-panel" [formGroup]="templateForm" (ngSubmit)="uploadTemplate()">
                    @if (draftCommandBlocked()) {
                      <p class="notice warning command-prerequisite" role="status">Save a valid draft before uploading a template so its analysis is linked to the current revision.</p>
                    }
                    <div class="field"><label for="template-file">Word or Excel template</label><input id="template-file" type="file" accept=".docx,.xlsx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" (change)="selectTemplateFile($event)" /></div>
                    <div class="field"><label for="template-name">Display name</label><input id="template-name" formControlName="name" autocomplete="off" /></div>
                    <div class="field"><label for="template-purpose">Purpose</label><select id="template-purpose" formControlName="purpose"><option value="INPUT">Input template</option><option value="OUTPUT">Output template</option><option value="REFERENCE">Reference template</option></select></div>
                    <button type="submit" class="button" [disabled]="draftCommandBlocked() || uploadingTemplate() || templateForm.invalid || !selectedTemplateFile()"><i class="pi" [class.pi-upload]="!uploadingTemplate()" [class.pi-spin]="uploadingTemplate()" [class.pi-spinner]="uploadingTemplate()" aria-hidden="true"></i> {{ uploadingTemplate() ? 'Analyzing…' : 'Upload & analyze' }}</button>
                  </form>
                }
                @if (templates().length) {
                  <div class="template-list">
                    @for (template of templates(); track template.id) {
                      <details>
                        <summary><span><strong>{{ template.name }}</strong><small>{{ template.fileName }} · {{ formatSize(template.sizeBytes) }}</small></span><app-status-badge [value]="template.status" /></summary>
                        <div class="details-content template-detail">
                          <dl class="template-evidence" aria-label="Template analysis evidence">
                            <div><dt>Integrity</dt><dd><code>SHA-256 {{ template.sha256 }}</code></dd></div>
                            <div><dt>Analyzer</dt><dd>{{ template.analyzerVersion }}</dd></div>
                            <div><dt>Purpose & type</dt><dd>{{ humanize(template.purpose) }} · {{ template.mediaType.includes('wordprocessingml') ? 'Word' : 'Excel' }}</dd></div>
                            <div><dt>Analyzed</dt><dd>{{ template.createdAt | date: 'medium' }}</dd></div>
                            <div><dt>Recorded by</dt><dd><code>{{ template.createdBy }}</code></dd></div>
                          </dl>
                          @if (template.warnings.length) { <div class="notice warning">@for (warning of template.warnings; track warning.code + warning.regionKey) { <p><strong>{{ warning.code }}:</strong> {{ warning.message }}</p> }</div> }
                          <div class="region-grid">
                            @for (region of template.regions; track region.regionKey) {
                              <div><strong>{{ region.label }}</strong><span>{{ humanize(region.kind) }} · {{ humanize(region.dataType) }}</span>@if (region.formulaText) { <code>{{ region.formulaText }}</code> } @if (region.sample) { <small>{{ region.sample }}</small> }</div>
                            }
                          </div>
                        </div>
                      </details>
                    }
                  </div>
                } @else { <p class="notice">No templates are attached. The web offer can still be designed first.</p> }

                <div class="subsection-heading"><div><h3>Canonical content fields</h3><p>One field can drive the web offer and several template targets.</p></div>@if (!readonlyVersion()) { <button type="button" class="button secondary" (click)="addCanonicalField()"><i class="pi pi-plus" aria-hidden="true"></i> Add field</button> }</div>
                <div class="builder-list">
                  @for (control of canonicalFields.controls; track control; let index = $index) {
                    <article class="builder-row" [formGroup]="control">
                      <div class="builder-row-header"><h3>Content field {{ index + 1 }}</h3>@if (!readonlyVersion()) { <button type="button" class="icon-button danger-icon" title="Remove field" [attr.aria-label]="'Remove content field ' + (index + 1)" (click)="canonicalFields.removeAt(index)"><i class="pi pi-trash" aria-hidden="true"></i></button> }</div>
                      <div class="builder-grid">
                        <div class="field"><label [for]="'field-label-' + index">Label</label><input [id]="'field-label-' + index" formControlName="label" [readonly]="readonlyVersion()" (blur)="suggestKey(control.controls.label.value, control.controls.key)" /></div>
                        <div class="field"><label [for]="'field-type-' + index">Data type</label><select [id]="'field-type-' + index" formControlName="dataType" [disabled]="readonlyVersion()">@for (type of dataTypes; track type) { <option [value]="type">{{ humanize(type) }}</option> }</select></div>
                        <div class="field"><label [for]="'field-source-' + index">Value source</label><select [id]="'field-source-' + index" formControlName="sourcePolicy" [disabled]="readonlyVersion()"><option value="SOURCE_REQUIRED">Must come from a source</option><option value="CALCULATED">Calculated</option><option value="OPTIONAL">Optional</option></select></div>
                        <label class="check-control"><input type="checkbox" formControlName="required" [disabled]="readonlyVersion()" /> Required content</label>
                      </div>
                      <div class="field"><label [for]="'field-description-' + index">Description</label><input [id]="'field-description-' + index" formControlName="description" [readonly]="readonlyVersion()" /></div>
                      <details><summary>Advanced identity</summary><div class="details-content field"><label [for]="'field-key-' + index">Stable key</label><input [id]="'field-key-' + index" formControlName="key" [readonly]="readonlyVersion()" spellcheck="false" /></div></details>
                    </article>
                  }
                </div>

                <div class="subsection-heading"><div><h3>Web offer sections</h3><p>Arrange how canonical fields appear in the browser.</p></div>@if (!readonlyVersion()) { <button type="button" class="button secondary" (click)="addWebSection()"><i class="pi pi-plus" aria-hidden="true"></i> Add section</button> }</div>
                <div class="builder-list">
                  @for (control of webSections.controls; track control; let index = $index) {
                    <article class="builder-row" [formGroup]="control">
                      <div class="builder-row-header"><h3>Section {{ index + 1 }}</h3>@if (!readonlyVersion()) { <button type="button" class="icon-button danger-icon" title="Remove section" [attr.aria-label]="'Remove web section ' + (index + 1)" (click)="webSections.removeAt(index)"><i class="pi pi-trash" aria-hidden="true"></i></button> }</div>
                      <div class="builder-grid">
                        <div class="field"><label [for]="'section-title-' + index">Title</label><input [id]="'section-title-' + index" formControlName="title" [readonly]="readonlyVersion()" (blur)="suggestKey(control.controls.title.value, control.controls.key)" /></div>
                        <div class="field"><label [for]="'section-component-' + index">Presentation</label><select [id]="'section-component-' + index" formControlName="componentType" [disabled]="readonlyVersion()">@for (type of componentTypes; track type) { <option [value]="type">{{ humanize(type) }}</option> }</select></div>
                        <fieldset [id]="'section-fields-' + index" class="field selection-field" tabindex="-1"><legend>Content fields</legend><div class="selection-list" [class.invalid-selection]="control.controls.fieldKeys.touched && control.controls.fieldKeys.invalid">@for (field of canonicalFieldValues(); track field.key) { <label class="selection-option"><input type="checkbox" [checked]="control.controls.fieldKeys.value.includes(field.key)" [disabled]="readonlyVersion()" (change)="toggleListValue(control.controls.fieldKeys, field.key, $any($event.target).checked)" /><span>{{ field.label }}</span></label> } @empty { <p>No content fields are available yet.</p> }</div>@if (control.controls.fieldKeys.touched && control.controls.fieldKeys.invalid) { <p class="field-error">Select at least one content field.</p> }</fieldset>
                      </div>
                    </article>
                  }
                </div>
              </section>
            }

            @if (activeStep() === 'calculations') {
              <section aria-labelledby="studio-calculations-title">
                <div class="studio-heading"><div><span class="eyebrow">Step 4</span><h2 id="studio-calculations-title">Calculations & Links</h2><p>Build safe calculations and connect template regions through canonical fields.</p></div></div>
                @if (extractedFormulaSuggestions().length) {
                  <section class="formula-suggestions" aria-labelledby="formula-suggestions-title">
                    <div class="section-header">
                      <div><h3 id="formula-suggestions-title">Extracted formula suggestions</h3><p>Formula text is shown for review and is never executed directly.</p></div>
                      <app-status-badge value="WARNING" label="Review required" />
                    </div>
                    <div class="formula-list">
                      @for (suggestion of extractedFormulaSuggestions(); track suggestion.template.id + suggestion.region.regionKey) {
                        <article>
                          <div>
                            <strong>{{ suggestion.region.label }}</strong>
                            <span>{{ suggestion.template.name }} · {{ formulaLocator(suggestion.region) }}</span>
                            <code>{{ suggestion.region.formulaText }}</code>
                          </div>
                          @if (!readonlyVersion()) {
                            <button type="button" class="button secondary" (click)="useFormulaSuggestion(suggestion.region)">
                              <i class="pi pi-plus" aria-hidden="true"></i>
                              Use as calculation
                            </button>
                          }
                        </article>
                      }
                    </div>
                  </section>
                }
                <div class="subsection-heading"><div><h3>Calculations</h3><p>Only allowlisted operations run; imported formulas remain visible for review.</p></div>@if (!readonlyVersion()) { <button type="button" class="button secondary" (click)="addCalculation()"><i class="pi pi-plus" aria-hidden="true"></i> Add calculation</button> }</div>
                @if (calculationCycleMessage(); as message) {
                  <p class="notice danger" role="alert"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i> {{ message }}</p>
                }
                @if (calculations.length) {
                  <div class="builder-list">
                    @for (control of calculations.controls; track control; let index = $index) {
                      <article class="builder-row" [formGroup]="control">
                        <div class="builder-row-header"><h3>Calculation {{ index + 1 }}</h3>@if (!readonlyVersion()) { <button type="button" class="icon-button danger-icon" title="Remove calculation" [attr.aria-label]="'Remove calculation ' + (index + 1)" (click)="calculations.removeAt(index)"><i class="pi pi-trash" aria-hidden="true"></i></button> }</div>
                        <div class="builder-grid">
                          <div class="field"><label [for]="'calculation-name-' + index">Name</label><input [id]="'calculation-name-' + index" formControlName="name" [readonly]="readonlyVersion()" (blur)="suggestKey(control.controls.name.value, control.controls.key)" /></div>
                          <div class="field"><label [for]="'calculation-output-' + index">Output field</label><select [id]="'calculation-output-' + index" formControlName="outputFieldKey" [disabled]="readonlyVersion()">@for (field of canonicalFieldValues(); track field.key) { <option [value]="field.key">{{ field.label }}</option> }</select></div>
                          <div class="field"><label [for]="'calculation-missing-' + index">When an input is missing</label><select [id]="'calculation-missing-' + index" formControlName="missingInputBehavior" [disabled]="readonlyVersion()"><option value="FAIL">Stop and show an issue</option><option value="ZERO">Use zero</option><option value="OMIT">Leave the result empty</option></select></div>
                          <div class="field"><label [for]="'calculation-rounding-' + index">Decimal places</label><input [id]="'calculation-rounding-' + index" type="number" min="0" max="12" inputmode="numeric" formControlName="roundingScale" [readonly]="readonlyVersion()" /></div>
                        </div>
                        @if (control.controls.advanced.value && control.controls.advancedExpression.value; as expression) {
                          <section class="advanced-expression notice warning" aria-label="Advanced calculation expression">
                            <div><span class="eyebrow">Advanced expression preserved</span><strong>{{ expressionSummary(expression) }}</strong><p>This safe nested expression stays unchanged on guided edits elsewhere.</p></div>
                            @if (!readonlyVersion()) { <button type="button" class="button secondary" (click)="convertAdvancedCalculation(control)"><i class="pi pi-pencil" aria-hidden="true"></i> Convert to guided fields</button> }
                          </section>
                        } @else {
                          <div class="builder-grid guided-expression">
                            <div class="field"><label [for]="'calculation-operator-' + index">Operation</label><select [id]="'calculation-operator-' + index" formControlName="operator" [disabled]="readonlyVersion()">@for (operator of calculationOperators; track operator) { <option [value]="operator">{{ humanize(operator) }}</option> }</select></div>
                            <div class="field"><label [for]="'calculation-left-' + index">First value</label><select [id]="'calculation-left-' + index" formControlName="leftFieldKey" [disabled]="readonlyVersion()"><option value="">Select a field</option>@for (field of canonicalFieldValues(); track field.key) { <option [value]="field.key">{{ field.label }}</option> }</select></div>
                            <div class="field"><label [for]="'calculation-right-' + index">Second value</label><select [id]="'calculation-right-' + index" formControlName="rightFieldKey" [disabled]="readonlyVersion()"><option value="">Select a field</option>@for (field of canonicalFieldValues(); track field.key) { <option [value]="field.key">{{ field.label }}</option> }</select></div>
                          </div>
                        }
                        <p class="notice calculation-sample" role="status"><i class="pi pi-calculator" aria-hidden="true"></i> {{ calculationSample(control) }}</p>
                      </article>
                    }
                  </div>
                } @else { <section class="empty-state compact"><h3>No calculations</h3><p>Add a calculation when template or offer values must be derived deterministically.</p></section> }

                <div class="subsection-heading"><div><h3>Template links</h3><p>Connect each template region to the shared field it reads or writes.</p></div>@if (!readonlyVersion()) { <button type="button" class="button secondary" [disabled]="!templates().length || !canonicalFields.length" (click)="addBinding()"><i class="pi pi-link" aria-hidden="true"></i> Add link</button> }</div>
                @if (bindings.length) {
                  <div class="builder-list" aria-label="Template field links">
                    @for (control of bindings.controls; track control; let index = $index) {
                      <article class="builder-row" [formGroup]="control">
                        <div class="builder-row-header"><h3>Template link {{ index + 1 }}</h3>@if (!readonlyVersion()) { <button type="button" class="icon-button danger-icon" title="Remove link" [attr.aria-label]="'Remove template link ' + (index + 1)" (click)="bindings.removeAt(index)"><i class="pi pi-trash" aria-hidden="true"></i></button> }</div>
                        <div class="builder-grid">
                          <div class="field"><label [for]="'link-template-' + index">Template for link {{ index + 1 }}</label><select [id]="'link-template-' + index" formControlName="templateVersionId" [disabled]="readonlyVersion()">@for (template of templates(); track template.id) { <option [value]="template.id">{{ template.name }}</option> }</select></div>
                          <div class="field"><label [for]="'link-region-' + index">Region for link {{ index + 1 }}</label><select [id]="'link-region-' + index" formControlName="regionKey" [disabled]="readonlyVersion()">@for (region of regionsFor(control.controls.templateVersionId.value); track region.regionKey) { <option [value]="region.regionKey">{{ region.label }}</option> }</select></div>
                          <div class="field"><label [for]="'link-direction-' + index">Direction for link {{ index + 1 }}</label><select [id]="'link-direction-' + index" formControlName="direction" [disabled]="readonlyVersion()"><option value="EXTRACTS_TO">Template to web field</option><option value="BINDS_TO">Web field to template</option></select></div>
                          <div class="field"><label [for]="'link-field-' + index">Canonical field for link {{ index + 1 }}</label><select [id]="'link-field-' + index" formControlName="canonicalFieldKey" [disabled]="readonlyVersion()">@for (field of canonicalFieldValues(); track field.key) { <option [value]="field.key">{{ field.label }}</option> }</select>@if (bindingTypeMismatch(control); as mismatch) { <span class="field-error">{{ mismatch }}</span> }</div>
                        </div>
                      </article>
                    }
                  </div>
                } @else { <section class="empty-state compact"><h3>No template links</h3><p>Upload a template and add canonical fields before creating links.</p></section> }
              </section>
            }

            @if (activeStep() === 'checks') {
              <section aria-labelledby="studio-checks-title">
                <div class="studio-heading"><div><span class="eyebrow">Step 5</span><h2 id="studio-checks-title">Checks</h2><p>Define what must pass before the offer can be approved and exported.</p></div></div>
                <div class="subsection-heading"><div><h3>Quality checks</h3></div>@if (!readonlyVersion()) { <button type="button" class="button secondary" (click)="addGate()"><i class="pi pi-plus" aria-hidden="true"></i> Add check</button> }</div>
                <div class="builder-list">
                  @for (control of gates.controls; track control; let index = $index) {
                    <article class="builder-row" [formGroup]="control">
                      <div class="builder-row-header"><h3>Check {{ index + 1 }}</h3>@if (!readonlyVersion()) { <button type="button" class="icon-button danger-icon" title="Remove check" [attr.aria-label]="'Remove check ' + (index + 1)" (click)="gates.removeAt(index)"><i class="pi pi-trash" aria-hidden="true"></i></button> }</div>
                      <div class="builder-grid">
                        <div class="field"><label [for]="'gate-name-' + index">Name</label><input [id]="'gate-name-' + index" formControlName="name" [readonly]="readonlyVersion()" (blur)="suggestKey(control.controls.name.value, control.controls.key)" /></div>
                        <div class="field"><label [for]="'gate-rule-' + index">What to check</label><select [id]="'gate-rule-' + index" formControlName="ruleType" [disabled]="readonlyVersion()" (change)="gateRuleTypeChanged(control)">@if (!knownGateRuleType(control.controls.ruleType.value)) { <option [value]="control.controls.ruleType.value">Custom check (preserved)</option> }<option value="NO_UNSUPPORTED_CONTENT">Every claim has source support</option><option value="REVIEW_REQUIRED">Reviewer acknowledgement</option><option value="REQUIRED_FIELDS">Required fields are complete</option><option value="CALCULATIONS_VALID">Calculations are valid</option><option value="TEMPLATE_BINDINGS_COMPLETE">Template links are complete</option></select></div>
                        <div class="field"><label [for]="'gate-severity-' + index">Effect</label><select [id]="'gate-severity-' + index" formControlName="severity" [disabled]="readonlyVersion()"><option value="BLOCKING">Block approval</option><option value="ADVISORY">Show warning</option></select></div>
                      </div>
                    </article>
                  }
                </div>

                <div class="subsection-heading"><div><h3>Required deliverables</h3><p>The web offer and trace manifest keep every output aligned.</p></div></div>
                <div class="deliverable-list">
                  @for (control of deliverables.controls; track control; let index = $index) {
                    <div class="deliverable-row" [formGroup]="control">
                      <i class="pi" [class.pi-globe]="control.controls.kind.value === 'WEB_OFFER'" [class.pi-file-word]="control.controls.kind.value === 'DOCX'" [class.pi-file-excel]="control.controls.kind.value === 'XLSX'" [class.pi-list-check]="control.controls.kind.value === 'TRACEABILITY_MANIFEST'" aria-hidden="true"></i>
                      <div><strong>{{ deliverableLabel(control.controls.kind.value) }}</strong><span>{{ deliverableDescription(control.controls.kind.value) }}</span></div>
                      @if (control.controls.kind.value === 'DOCX' || control.controls.kind.value === 'XLSX') {
                        <select [id]="'deliverable-template-' + index" [attr.aria-label]="deliverableLabel(control.controls.kind.value) + ' template'" formControlName="templateVersionId" [disabled]="readonlyVersion()"><option value="">Select output template</option>@for (template of outputTemplates(control.controls.kind.value); track template.id) { <option [value]="template.id">{{ template.name }}</option> }</select>
                      }
                      <app-status-badge [value]="deliverableReady(control.getRawValue()) ? 'COMPLETE' : 'WARNING'" [label]="deliverableReady(control.getRawValue()) ? 'Ready' : 'Needs template'" />
                    </div>
                  }
                </div>
              </section>
            }

            @if (activeStep() === 'ai') {
              <section aria-labelledby="studio-ai-title">
                <div class="studio-heading"><div><span class="eyebrow">Step 6</span><h2 id="studio-ai-title">AI & Runtime</h2><p>Use a safe application preset and ask AI to propose configuration changes.</p></div></div>
                <section class="runtime-panel" [formGroup]="runtimeForm">
                  <div class="section-header"><div><h3>Runtime preset</h3><p>Provider addresses and credentials stay in Spring and are never sent to the browser.</p></div></div>
                  <label class="check-control prominent"><input type="checkbox" formControlName="useDefault" [disabled]="readonlyVersion()" (change)="selectDefaultRuntime()" /> Use the default provider and model</label>
                  <div class="builder-grid">
                    <div class="field"><label for="runtime-preset">Approved preset</label><select id="runtime-preset" formControlName="presetKey" [disabled]="readonlyVersion() || runtimeForm.controls.useDefault.value" (change)="applyRuntimeDefaults()">@for (option of data.runtimeOptions; track option.presetKey + option.presetVersion) { <option [value]="option.presetKey" [disabled]="!option.available">{{ option.displayName }}{{ option.default ? ' · application default' : '' }}{{ option.available ? '' : ' · unavailable' }}</option> }</select></div>
                    @if (runtimeIdentity(); as runtime) {
                      <div class="runtime-identity"><span>{{ runtime.pinned ? 'Pinned runtime' : runtime.provider }}</span><strong>{{ runtime.model }}</strong><small>{{ runtime.provider }} · adapter {{ runtime.adapterVersion }}</small></div>
                    }
                  </div>
                  <div class="parameter-grid">
                    <div class="field"><label for="runtime-temperature">Writing variation</label><input id="runtime-temperature" type="range" [min]="runtimeBound('temperature', 'minimum', 0)" [max]="runtimeBound('temperature', 'maximum', 2)" step="0.1" formControlName="temperature" [disabled]="readonlyVersion()" /><output for="runtime-temperature" aria-live="polite">{{ runtimeForm.controls.temperature.value }}</output></div>
                    <div class="field"><label for="runtime-tokens">Maximum response length</label><input id="runtime-tokens" type="number" [min]="runtimeBound('maxTokens', 'minimum', 256)" [max]="runtimeBound('maxTokens', 'maximum', 8192)" step="256" formControlName="maxTokens" [readonly]="readonlyVersion()" /></div>
                    <div class="field"><label for="runtime-timeout">Timeout (seconds)</label><input id="runtime-timeout" type="number" [min]="runtimeBound('timeoutSeconds', 'minimum', 1)" [max]="runtimeBound('timeoutSeconds', 'maximum', 600)" formControlName="timeoutSeconds" [readonly]="readonlyVersion()" /></div>
                  </div>
                </section>

                @if (!readonlyVersion()) {
                  <form class="ai-brief" [formGroup]="proposalForm" (ngSubmit)="createProposal()">
                    <div class="section-header"><div><h3>Draft configuration with AI</h3><p>AI creates a reviewable proposal. It never changes or publishes the stream automatically.</p></div></div>
                    @if (draftCommandBlocked()) {
                      <p class="notice warning command-prerequisite" role="status">Save a valid draft before generating or applying AI suggestions so they use the configuration you can see.</p>
                    }
                    <div class="field"><label for="configuration-brief">What should this stream accomplish?</label><textarea id="configuration-brief" formControlName="brief" placeholder="Describe the offer, required customer inputs, outputs, calculations, and checks…"></textarea>@if (proposalForm.controls.brief.touched && proposalForm.controls.brief.invalid) { <p class="field-error">Describe the stream in at least 10 characters.</p> }</div>
                    <div class="builder-grid">
                      <fieldset><legend>Generation mode</legend><div class="segmented"><label><input type="radio" formControlName="mode" value="REPLAY" /> Replay</label><label><input type="radio" formControlName="mode" value="LIVE" /> Live</label></div></fieldset>
                    <fieldset class="field selection-field"><legend>Templates to consider</legend><div class="selection-list">@for (template of templates(); track template.id) { <label class="selection-option"><input type="checkbox" [checked]="proposalForm.controls.selectedTemplateVersionIds.value.includes(template.id)" (change)="toggleListValue(proposalForm.controls.selectedTemplateVersionIds, template.id, $any($event.target).checked)" /><span>{{ template.name }}</span></label> } @empty { <p>No templates are attached.</p> }</div></fieldset>
                    </div>
                    <button type="submit" class="button" [disabled]="draftCommandBlocked() || runningProposal()"><i class="pi" [class.pi-sparkles]="!runningProposal()" [class.pi-spin]="runningProposal()" [class.pi-spinner]="runningProposal()" aria-hidden="true"></i> {{ runningProposal() ? 'Generating proposal…' : 'Generate configuration proposal' }}</button>
                  </form>
                }

                @if (data.proposals.length) {
                  <div class="proposal-list">
                    <div class="subsection-heading"><div><h3>Configuration proposals</h3><p>Review and select change groups before applying.</p></div></div>
                    @for (proposal of orderedProposals(data.proposals); track proposal.id) {
                      <article class="proposal">
                        <div class="section-header"><div><h3>{{ proposal.mode }} proposal</h3><p>{{ proposal.createdAt | date:'medium' }} · based on draft revision {{ proposal.baseDraftRevision }}</p></div><app-status-badge [value]="proposal.decision?.outcome ?? proposal.status" /></div>
                        <p>{{ proposal.brief }}</p>
                        @if (proposal.failureMessage) { <p class="notice danger">{{ proposal.failureMessage }}</p> }
                        @if (proposal.decision; as decision) {
                          <p class="notice proposal-decision">
                            <i class="pi" [class.pi-check-circle]="decision.outcome === 'APPLIED'" [class.pi-ban]="decision.outcome === 'DISMISSED'" aria-hidden="true"></i>
                            {{ decision.outcome === 'APPLIED' ? 'Applied' : 'Dismissed' }} by an administrator on {{ decision.decidedAt | date:'medium' }}.
                            @if (decision.outcome === 'APPLIED') { Draft revision {{ decision.resultingDraftRevision }} records the selected changes. }
                          </p>
                        }
                        @if (proposal.groups.length) {
                          <div class="proposal-groups">
                            @for (group of proposal.groups; track group.key) {
                              <div class="proposal-group">
                                <input [id]="'proposal-group-' + proposal.id + '-' + group.key" type="checkbox" [checked]="groupSelected(proposal.id, group.key)" [disabled]="readonlyVersion() || proposal.status !== 'READY_FOR_REVIEW' || !!proposal.decision || decidingProposalId() === proposal.id" (change)="toggleProposalGroup(proposal.id, group.key)" />
                                <label [for]="'proposal-group-' + proposal.id + '-' + group.key"><strong>{{ humanize(group.key) }}</strong><small>{{ group.summary }}</small></label>
                                @if (group.changes.length) { <div class="proposal-changes">@for (change of group.changes; track change.id) { <details><summary><b>{{ humanize(change.operation) }}</b> {{ change.label }}</summary><div class="proposal-diff"><section><span class="eyebrow">Before</span><app-structured-content [value]="changeSummary(change.beforeSummary ?? 'Not configured')" /></section><section><span class="eyebrow">After</span><app-structured-content [value]="changeSummary(change.afterSummary)" /></section></div></details> }</div> }
                              </div>
                            }
                          </div>
                        }
                        @if (!readonlyVersion() && proposal.status === 'READY_FOR_REVIEW' && !proposal.decision) {
                          @if (dismissProposalId() === proposal.id) {
                            <form class="dismiss-panel" (submit)="confirmDismiss($event, proposal)">
                              <div class="field"><label [for]="'dismiss-reason-' + proposal.id">Why are you dismissing this proposal?</label><textarea [id]="'dismiss-reason-' + proposal.id" [formControl]="dismissReason" placeholder="Record why these suggestions should not be applied."></textarea>@if (dismissReason.touched && dismissReason.invalid) { <p class="field-error">Enter a short dismissal reason.</p> }</div>
                              <div class="page-actions"><button type="button" class="button secondary" (click)="cancelDismiss()">Cancel</button><button type="submit" class="button danger" [disabled]="draftCommandBlocked() || decidingProposalId() === proposal.id">@if (decidingProposalId() === proposal.id) { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Dismissing… } @else { <i class="pi pi-ban" aria-hidden="true"></i> Confirm dismissal }</button></div>
                            </form>
                          } @else {
                            <div class="page-actions"><button type="button" class="button secondary" [disabled]="draftCommandBlocked() || decidingProposalId() === proposal.id" (click)="beginDismiss(proposal)">Dismiss</button><button type="button" class="button" [disabled]="draftCommandBlocked() || !proposalSelections()[proposal.id]?.length || decidingProposalId() === proposal.id" (click)="decideProposal(proposal, 'APPLIED')">@if (decidingProposalId() === proposal.id) { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Applying… } @else { <i class="pi pi-check" aria-hidden="true"></i> Apply selected changes }</button></div>
                          }
                        }
                      </article>
                    }
                  </div>
                }
              </section>
            }

            @if (activeStep() === 'review') {
              <section aria-labelledby="studio-review-title">
                <div class="studio-heading"><div><span class="eyebrow">Step 7</span><h2 id="studio-review-title">Review</h2><p>Resolve blocking issues and inspect the compiled definition before publication.</p></div>@if (data.version.status === 'DRAFT') { <button type="button" class="button secondary" [disabled]="validating() || draftCommandBlocked()" (click)="validateDraft(true)"><i class="pi" [class.pi-spin]="validating()" [class.pi-spinner]="validating()" [class.pi-refresh]="!validating()" aria-hidden="true"></i> {{ validating() ? 'Checking…' : 'Run validation' }}</button> }</div>
                @if (validating()) { <p class="notice" role="status"><i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Checking this exact draft revision against publication rules…</p> }
                @if (validationIssues().length) {
                  <section class="validation-summary" role="alert" aria-labelledby="validation-title"><div><h3 id="validation-title">{{ validationIssues().length }} issues need attention</h3><p>Open each item to move to the exact field when available.</p></div><ul>@for (issue of validationIssues(); track issue.step + issue.field + issue.message) { <li><button type="button" class="button text" [attr.data-issue-field]="issue.field ?? null" (click)="goToIssue(issue)">{{ stepLabel(issue.step) }}: {{ issue.message }}</button></li> }</ul></section>
                } @else if (validationReady()) { <p class="notice"><i class="pi pi-check-circle" aria-hidden="true"></i> All guided checks are complete. Server validation passed for draft revision {{ validationSnapshot()?.draftRevision }} and this draft is ready to publish.</p> }
                <div class="review-grid">
                  <section><h3>Files & content</h3><dl class="meta-list"><dt>File requirements</dt><dd>{{ inputs.length }}</dd><dt>Canonical fields</dt><dd>{{ canonicalFields.length }}</dd><dt>Web sections</dt><dd>{{ webSections.length }}</dd></dl></section>
                  <section><h3>Templates & links</h3><dl class="meta-list"><dt>Templates</dt><dd>{{ templates().length }}</dd><dt>Template links</dt><dd>{{ bindings.length }}</dd><dt>Calculations</dt><dd>{{ calculations.length }}</dd></dl></section>
                  <section><h3>Governance</h3><dl class="meta-list"><dt>Checks</dt><dd>{{ gates.length }}</dd><dt>Deliverables</dt><dd>{{ deliverables.length }}</dd><dt>AI runtime</dt><dd>{{ selectedRuntimeOption()?.displayName || 'Not selected' }}</dd></dl></section>
                </div>
                <section class="preview-band"><div class="section-header"><h3>Compiled web preview</h3></div><app-structured-content [value]="previewContent()" /></section>
                @if (data.version.status === 'DRAFT') {
                  <div class="publish-bar"><div><strong>Publish immutable version {{ data.version.versionNumber }}</strong><p>Publishing pins templates, runtime settings, mappings, checks, and definition integrity.</p></div><button type="button" class="button" [disabled]="!validationReady() || savingOrPublishing()" (click)="publish(data.version)">@if (publishing()) { <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Publishing… } @else { <i class="pi pi-check-circle" aria-hidden="true"></i> Publish stream }</button></div>
                } @else { <p class="notice">Published definitions are read-only. Duplicate this stream or create a new version to adapt it.</p> }
              </section>
            }

            <div class="studio-footer">
              <button type="button" class="button secondary" [disabled]="previousStep() === null" (click)="goRelative(-1)"><i class="pi pi-arrow-left" aria-hidden="true"></i> Previous</button>
              <button type="button" class="button secondary" [disabled]="nextStep() === null" (click)="goRelative(1)">Next <i class="pi pi-arrow-right" aria-hidden="true"></i></button>
            </div>
          </section>
        </div>
      } @else if (!resource.loading() && !resource.error()) {
        <section class="empty-state"><h2>Stream version unavailable</h2><p>No stream version matches this identifier.</p></section>
      }

      <dialog #leaveDialog class="leave-dialog" aria-labelledby="leave-dialog-title" (cancel)="keepEditing($event)">
        <div class="leave-dialog-content">
          <div><span class="eyebrow">Unsaved draft</span><h2 id="leave-dialog-title">Discard your changes?</h2></div>
          <p>The saved stream is unchanged. Keep editing to review, save, or submit what you entered.</p>
          <div class="dialog-actions">
            <button #stayButton type="button" class="button secondary" (click)="keepEditing()">Keep editing</button>
            <button type="button" class="button danger" (click)="discardChanges()"><i class="pi pi-trash" aria-hidden="true"></i> Discard changes</button>
          </div>
        </div>
      </dialog>

      <dialog #reloadDialog class="leave-dialog" aria-labelledby="reload-dialog-title">
        <div class="leave-dialog-content">
          <div><span class="eyebrow">Newer saved version</span><h2 id="reload-dialog-title">Reload saved values?</h2></div>
          <p>Reloading replaces the values still visible in this browser. Keep editing to review them first, or reload the newer server version.</p>
          <div class="dialog-actions">
            <button type="button" class="button secondary" (click)="closeReloadDialog()">Keep editing</button>
            <button type="button" class="button danger" (click)="reloadSavedVersion()"><i class="pi pi-refresh" aria-hidden="true"></i> Reload saved version</button>
          </div>
        </div>
      </dialog>
    </div>
  `,
  styles: `
    .studio-page { width: min(100% - 2rem, 100rem); }
    .studio-status { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; padding: 0.7rem 0; border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); color: var(--text-muted); font-size: 0.78rem; }
    .studio-status > div { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
    .studio-layout { display: grid; grid-template-columns: 15rem minmax(0, 1fr); gap: 1.5rem; align-items: start; }
    .studio-navigation { position: sticky; top: 5.8rem; display: grid; border: 1px solid var(--border); border-radius: 7px; overflow: hidden; background: var(--surface); }
    .studio-navigation button { display: grid; grid-template-columns: 1.5rem 1.2rem minmax(0, 1fr) auto; align-items: center; gap: 0.55rem; min-height: 3rem; padding: 0.6rem 0.75rem; border: 0; border-bottom: 1px solid var(--border); background: transparent; color: var(--text-muted); text-align: left; cursor: pointer; }
    .studio-navigation button:last-child { border-bottom: 0; }
    .studio-navigation button:hover { background: var(--surface-raised); color: var(--text); }
    .studio-navigation button.active { border-left: 3px solid var(--accent); background: var(--accent-soft); color: var(--accent-text); }
    .step-number { display: grid; place-items: center; width: 1.35rem; aspect-ratio: 1; border: 1px solid var(--border-strong); border-radius: 50%; font-size: 0.65rem; }
    .issue-count { display: grid; place-items: center; min-width: 1.35rem; min-height: 1.35rem; border-radius: 50%; background: var(--danger-soft); color: var(--danger-text); font-size: 0.68rem; }
    .studio-main { min-width: 0; padding: 1.4rem; border: 1px solid var(--border); border-radius: 7px; background: var(--surface); box-shadow: var(--shadow); }
    .studio-heading, .subsection-heading, .builder-row-header, .publish-bar { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
    .studio-heading { margin-bottom: 1.25rem; }
    .studio-heading p, .subsection-heading p, .publish-bar p { margin: 0.3rem 0 0; color: var(--text-muted); }
    .eyebrow { display: block; margin-bottom: 0.25rem; color: var(--accent-text); font-size: 0.7rem; font-weight: 800; text-transform: uppercase; }
    .summary-strip { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); margin-top: 1.4rem; border: 1px solid var(--border); border-radius: 7px; }
    .summary-strip div { padding: 1rem; border-right: 1px solid var(--border); }
    .summary-strip div:last-child { border-right: 0; }
    .summary-strip strong, .summary-strip span { display: block; }
    .summary-strip strong { font-size: 1.25rem; }
    .summary-strip span { margin-top: 0.2rem; color: var(--text-muted); font-size: 0.75rem; }
    .preview-band { margin-top: 1.5rem; padding: 1.1rem; border-top: 1px solid var(--border); background: var(--surface-raised); }
    .builder-list, .template-list, .proposal-list { display: grid; gap: 0.8rem; }
    .builder-row { padding: 1rem; border: 1px solid var(--border); border-radius: 7px; background: var(--surface-raised); }
    .builder-grid, .parameter-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr)); gap: 0.85rem; margin-top: 0.8rem; }
    .row-tools { display: flex; gap: 0.35rem; }
    .danger-icon { color: var(--danger-text); }
    .check-control { display: inline-flex; align-items: center; gap: 0.5rem; min-height: 2.55rem; margin: 0; color: var(--text); cursor: pointer; }
    .check-control.prominent { margin-bottom: 1rem; font-weight: 750; }
    .check-control input { flex: 0 0 auto; }
    .subsection-heading { align-items: center; margin: 1.6rem 0 0.8rem; padding-top: 1.2rem; border-top: 1px solid var(--border); }
    .upload-panel, .runtime-panel, .ai-brief, .proposal, .validation-summary { padding: 1rem; border: 1px solid var(--border); border-radius: 7px; background: var(--surface-raised); }
    .upload-panel { display: grid; grid-template-columns: minmax(14rem, 2fr) minmax(10rem, 1fr) minmax(9rem, 0.8fr) auto; align-items: end; gap: 0.75rem; }
    .template-list details summary { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
    .template-list summary span, .template-list summary small { display: block; }
    .template-list summary small { margin-top: 0.2rem; color: var(--text-muted); font-weight: 500; }
    .template-detail { padding-top: 0.5rem; }
    .template-evidence { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); gap: 0.65rem; margin: 0 0 0.8rem; padding: 0.75rem; border: 1px solid var(--border); border-radius: 5px; background: var(--surface-raised); }
    .template-evidence div { min-width: 0; }
    .template-evidence dt { color: var(--text-muted); font-size: 0.68rem; font-weight: 750; text-transform: uppercase; }
    .template-evidence dd { margin: 0.2rem 0 0; color: var(--text); font-size: 0.76rem; }
    .region-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 0.5rem; margin-top: 0.7rem; }
    .region-grid > div { display: grid; gap: 0.2rem; padding: 0.65rem; border: 1px solid var(--border); border-radius: 5px; }
    .region-grid span, .region-grid small { color: var(--text-muted); font-size: 0.75rem; }
    code { overflow-wrap: anywhere; font-family: var(--font-mono); font-size: 0.72rem; }
    .formula-suggestions { padding: 1rem; border: 1px solid var(--warning-border); border-radius: 7px; background: var(--warning-soft); }
    .formula-list { display: grid; gap: 0.55rem; }
    .formula-list article { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.7rem; border: 1px solid var(--warning-border); border-radius: 5px; background: var(--surface); }
    .formula-list article div { display: grid; min-width: 0; gap: 0.2rem; }
    .formula-list span { color: var(--text-muted); font-size: 0.75rem; }
    .advanced-expression { display: flex; justify-content: space-between; gap: 1rem; margin-top: 0.8rem; }
    .advanced-expression strong { display: block; overflow-wrap: anywhere; font-family: var(--font-mono); }
    .advanced-expression p { margin: 0.25rem 0 0; }
    .calculation-sample { margin-top: 0.8rem; }
    .selection-list { display: grid; gap: 0.35rem; max-height: 10rem; overflow-y: auto; padding: 0.45rem; border: 1px solid var(--border-strong); border-radius: 5px; background: var(--surface); }
    .selection-option { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 0.55rem; min-height: 2rem; margin: 0; padding: 0.25rem 0.35rem; color: var(--text); cursor: pointer; }
    .selection-option:hover { background: var(--surface-raised); }
    .selection-list p { margin: 0; padding: 0.4rem; color: var(--text-muted); font-size: 0.78rem; }
    .invalid-selection { border-color: var(--danger-border); }
    .deliverable-list { border: 1px solid var(--border); border-radius: 7px; overflow: hidden; }
    .deliverable-row { display: grid; grid-template-columns: auto minmax(12rem, 1fr) minmax(12rem, 0.8fr) auto; align-items: center; gap: 0.8rem; padding: 0.85rem; border-bottom: 1px solid var(--border); }
    .deliverable-row:last-child { border-bottom: 0; }
    .deliverable-row > i { color: var(--accent-text); font-size: 1.2rem; }
    .deliverable-row span { display: block; margin-top: 0.2rem; color: var(--text-muted); font-size: 0.75rem; }
    .runtime-identity { display: grid; align-content: center; gap: 0.15rem; padding: 0.6rem 0.8rem; border-left: 3px solid var(--accent); background: var(--accent-soft); }
    .runtime-identity span, .runtime-identity small { color: var(--text-muted); font-size: 0.72rem; }
    .parameter-grid output { display: inline-block; margin-top: 0.25rem; color: var(--text-muted); }
    .ai-brief { margin-top: 1rem; }
    .proposal { background: var(--surface); }
    .proposal-groups { display: grid; gap: 0.5rem; margin: 1rem 0; }
    .proposal-group { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0.7rem; margin: 0; padding: 0.7rem; border: 1px solid var(--border); border-radius: 5px; color: var(--text); }
    .proposal-group > label { margin: 0; color: var(--text); cursor: pointer; }
    .proposal-group strong, .proposal-group small, .change { display: block; }
    .proposal-group small { margin-top: 0.2rem; color: var(--text-muted); }
    .change { margin-top: 0.45rem; font-size: 0.76rem; }
    .change b { color: var(--accent-text); }
    .proposal-changes { display: grid; grid-column: 2; min-width: 0; gap: 0.35rem; }
    .proposal-changes details { padding: 0.45rem 0; border-top: 1px solid var(--border); }
    .proposal-changes summary { font-size: 0.78rem; cursor: pointer; }
    .proposal-changes app-structured-content { display: block; margin-top: 0.35rem; }
    .proposal-diff { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; margin-top: 0.55rem; }
    .dismiss-panel { display: grid; gap: 0.75rem; margin-top: 0.8rem; padding: 0.8rem; border: 1px solid var(--danger-border); border-radius: 6px; background: var(--danger-soft); }
    .validation-summary { border-color: var(--danger-border); background: var(--danger-soft); }
    .validation-summary ul { margin: 0.8rem 0 0; padding-left: 1rem; }
    .review-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; margin-top: 1rem; }
    .review-grid section { padding: 1rem; border: 1px solid var(--border); border-radius: 7px; }
    .publish-bar { align-items: center; margin-top: 1rem; padding: 1rem; border-top: 1px solid var(--border); }
    .studio-footer { display: flex; justify-content: space-between; gap: 1rem; margin-top: 1.5rem; padding-top: 1rem; border-top: 1px solid var(--border); }
    .save-state { padding: 0.3rem 0.5rem; color: var(--text-muted); font-size: 0.75rem; }
    .leave-dialog { width: min(calc(100% - 2rem), 30rem); padding: 0; border: 1px solid var(--border-strong); border-radius: 7px; background: var(--surface); color: var(--text); box-shadow: 0 24px 64px rgb(0 0 0 / 28%); }
    .leave-dialog::backdrop { background: rgb(10 18 15 / 48%); }
    .leave-dialog-content { display: grid; gap: 1rem; padding: 1.25rem; }
    .leave-dialog-content p { margin: 0; color: var(--text-muted); }
    .dialog-actions { display: flex; justify-content: flex-end; gap: 0.65rem; }
    [data-save-state='dirty'], [data-save-state='conflict'], [data-save-state='invalid'] { color: var(--warning-text); }
    [data-save-state='saved'] { color: var(--success-text); }
    @media (max-width: 960px) {
      .studio-layout { grid-template-columns: 1fr; }
      .studio-navigation { position: static; display: flex; overflow-x: auto; }
      .studio-navigation button { flex: 0 0 auto; min-width: 10rem; border-right: 1px solid var(--border); border-bottom: 0; }
      .studio-navigation button.active { border-left: 0; border-bottom: 3px solid var(--accent); }
      .upload-panel, .review-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 680px) {
      .studio-page { width: min(100% - 1rem, 100rem); }
      .studio-main { padding: 1rem; }
      .studio-heading, .subsection-heading, .publish-bar, .formula-list article, .advanced-expression { flex-direction: column; align-items: stretch; }
      .proposal-diff { grid-template-columns: minmax(0, 1fr); }
      .template-list details summary { flex-wrap: wrap; }
      .summary-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .summary-strip div { border-bottom: 1px solid var(--border); }
      .deliverable-row { grid-template-columns: auto minmax(0, 1fr); }
      .deliverable-row select, .deliverable-row app-status-badge { grid-column: 2; }
    }
  `,
})
export class AdminStreamVersionPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly studioNavigation = viewChild<ElementRef<HTMLElement>>('studioNavigation');
  private readonly studioMain = viewChild.required<ElementRef<HTMLElement>>('studioMain');
  private readonly leaveDialog = viewChild.required<ElementRef<HTMLDialogElement>>('leaveDialog');
  private readonly reloadDialog = viewChild.required<ElementRef<HTMLDialogElement>>('reloadDialog');
  private readonly stayButton = viewChild.required<ElementRef<HTMLButtonElement>>('stayButton');
  private leaveResolver: ((allow: boolean) => void) | null = null;
  private leavePromise: Promise<boolean> | null = null;
  readonly streamVersionId = this.route.snapshot.paramMap.get('streamVersionId') ?? '';
  readonly resource = new AsyncResource<StudioData>();
  readonly actionError = signal<ApiFailure | null>(null);
  readonly saveState = signal<SaveState>('clean');
  readonly publishing = signal(false);
  readonly validating = signal(false);
  readonly validationSnapshot = signal<StreamVersionValidationSnapshot | null>(null);
  readonly uploadingTemplate = signal(false);
  readonly runningProposal = signal(false);
  readonly decidingProposalId = signal<string | null>(null);
  readonly dismissProposalId = signal<string | null>(null);
  readonly selectedTemplateFile = signal<File | null>(null);
  readonly proposalSelections = signal<Record<string, ConfigurationGroupKey[]>>({});
  readonly proposalSelectionDirty = signal(false);
  private readonly transientChangeVersion = signal(0);
  private readonly webViewIdentity = signal({ key: 'primary_offer', name: 'Primary offer' });
  readonly steps = STUDIO_STEPS;
  readonly activeStep = toSignal(this.route.queryParamMap.pipe(map((params) => this.validStep(params.get('step')))), { initialValue: 'overview' as StudioStep });
  readonly dataTypes: readonly CanonicalField['dataType'][] = ['TEXT', 'NUMBER', 'CURRENCY', 'PERCENT', 'DATE', 'BOOLEAN', 'LIST', 'TABLE'];
  readonly componentTypes: readonly WebSection['componentType'][] = ['RICH_TEXT', 'KEY_VALUE', 'METRIC', 'TABLE', 'PRICING_TABLE', 'TIMELINE', 'SOURCE_REFERENCE'];
  readonly calculationOperators = GUIDED_CALCULATION_OPERATORS;

  readonly overviewForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: Validators.required }),
    description: new FormControl('', { nonNullable: true }),
  });
  readonly inputs = new FormArray<ReturnType<typeof inputForm>>([]);
  readonly canonicalFields = new FormArray<ReturnType<typeof fieldForm>>([]);
  readonly webSections = new FormArray<ReturnType<typeof sectionForm>>([]);
  readonly calculations = new FormArray<ReturnType<typeof calculationForm>>([]);
  readonly bindings = new FormArray<ReturnType<typeof bindingForm>>([]);
  readonly gates = new FormArray<ReturnType<typeof gateForm>>([]);
  readonly deliverables = new FormArray<ReturnType<typeof deliverableForm>>([]);
  readonly runtimeForm = new FormGroup({
    useDefault: new FormControl(true, { nonNullable: true }),
    presetKey: new FormControl('', { nonNullable: true, validators: Validators.required }),
    temperature: new FormControl(0.2, { nonNullable: true, validators: [Validators.min(0), Validators.max(2)] }),
    maxTokens: new FormControl(2048, { nonNullable: true, validators: [Validators.min(256), Validators.max(8192)] }),
    timeoutSeconds: new FormControl(120, { nonNullable: true, validators: [Validators.min(1), Validators.max(600)] }),
  });
  readonly templateForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: Validators.required }),
    purpose: new FormControl<TemplateVersion['purpose']>('OUTPUT', { nonNullable: true }),
  });
  readonly proposalForm = new FormGroup({
    mode: new FormControl<Proposal['mode']>('REPLAY', { nonNullable: true }),
    brief: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(10)] }),
    selectedTemplateVersionIds: new FormControl<string[]>([], { nonNullable: true }),
  });
  readonly dismissReason = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.maxLength(2000)] });

  readonly templates = computed(() => this.resource.data()?.version.templates ?? []);
  readonly readonlyVersion = computed(() => this.resource.data()?.version.status !== 'DRAFT');
  readonly hasTransientChanges = computed(() => {
    this.transientChangeVersion();
    return this.selectedTemplateFile() !== null || this.templateForm.dirty || this.proposalForm.dirty
      || this.proposalSelectionDirty() || (this.dismissReason.dirty && Boolean(this.dismissReason.value.trim()));
  });

  selectedRuntimeOption(): AiRuntimeOption | null {
    return this.resource.data()?.runtimeOptions.find((option) =>
      option.presetKey === this.runtimeForm.controls.presetKey.value) ?? null;
  }

  runtimeIdentity(): { provider: string; model: string; adapterVersion: string; pinned: boolean } | null {
    const data = this.resource.data();
    const pinned = data?.version.status !== 'DRAFT' ? data?.version.generationRuntime : null;
    if (pinned?.provider && pinned.model && pinned.adapterVersion) {
      return { provider: pinned.provider, model: pinned.model, adapterVersion: pinned.adapterVersion, pinned: true };
    }
    if (data?.version.status !== 'DRAFT') {
      return { provider: 'Not recorded', model: 'Legacy stream runtime', adapterVersion: 'not recorded', pinned: true };
    }
    const selected = this.selectedRuntimeOption();
    return selected ? { provider: selected.provider, model: selected.model,
      adapterVersion: selected.adapterVersion, pinned: false } : null;
  }

  constructor() {
    effect(() => {
      this.activeStep();
      const navigation = this.studioNavigation();
      if (!navigation) return;
      requestAnimationFrame(() => navigation.nativeElement
        .querySelector<HTMLElement>('[aria-current="step"]')
        ?.scrollIntoView({ block: 'nearest', inline: 'center' }));
    });
    merge(
      this.overviewForm.valueChanges,
      this.inputs.valueChanges,
      this.canonicalFields.valueChanges,
      this.webSections.valueChanges,
      this.calculations.valueChanges,
      this.bindings.valueChanges,
      this.gates.valueChanges,
      this.deliverables.valueChanges,
      this.runtimeForm.controls.presetKey.valueChanges,
      this.runtimeForm.controls.temperature.valueChanges,
      this.runtimeForm.controls.maxTokens.valueChanges,
      this.runtimeForm.controls.timeoutSeconds.valueChanges,
    ).pipe(takeUntilDestroyed()).subscribe(() => this.markDirty());
    merge(
      this.templateForm.valueChanges,
      this.proposalForm.valueChanges,
      this.dismissReason.valueChanges,
    ).pipe(takeUntilDestroyed()).subscribe(() => this.transientStateChanged());
  }

  ngOnInit(): void { void this.initialize(); }

  private async initialize(): Promise<void> {
    const data = await this.load();
    if (data?.version.status === 'DRAFT' && this.activeStep() === 'review') await this.validateDraft();
  }

  load(): Promise<StudioData | null> {
    return this.resource.load(async () => {
      const [versions, runtimeOptions, proposals] = await Promise.all([
        this.api.request(this.api.client.GET('/api/v1/admin/streams')),
        this.api.request(this.api.client.GET('/api/v1/admin/ai-runtime-options')),
        this.api.request(this.api.client.GET('/api/v1/admin/stream-versions/{streamVersionId}/configuration-proposals', { params: { path: { streamVersionId: this.streamVersionId } } })),
      ]);
      const version = versions.find((candidate) => candidate.id === this.streamVersionId);
      if (!version) throw new TypedApiFailure(404, 'STREAM_VERSION_NOT_FOUND', null, 'Return to the stream registry.', [], 'The stream version is unavailable.');
      const data = { version, runtimeOptions, proposals };
      this.hydrate(data);
      return data;
    });
  }

  retry(): void {
    if (!this.resource.data()) {
      void this.load();
      return;
    }
    if (this.saveState() === 'conflict') {
      this.reloadDialog().nativeElement.showModal();
      return;
    }
    this.actionError.set(null);
  }

  markDirty(): void {
    if (!this.readonlyVersion() && this.saveState() !== 'saving') {
      this.saveState.set('dirty');
      this.validationSnapshot.set(null);
    }
  }

  saveStateLabel(): string {
    return ({ clean: 'No unsaved changes', dirty: 'Unsaved changes', saving: 'Saving…', saved: 'Saved', conflict: 'Updated elsewhere', invalid: 'Fix highlighted fields' })[this.saveState()];
  }

  draftCommandBlocked(): boolean {
    return !['clean', 'saved'].includes(this.saveState()) || this.draftMutationLocked();
  }

  draftMutationLocked(): boolean {
    return this.saveState() === 'saving' || this.publishing() || this.uploadingTemplate()
      || this.decidingProposalId() !== null;
  }

  savingOrPublishing(): boolean { return this.saveState() === 'saving' || this.publishing(); }

  async goStep(step: StudioStep): Promise<void> {
    await this.router.navigate([], { relativeTo: this.route, queryParams: { step }, queryParamsHandling: 'merge' });
    queueMicrotask(() => this.studioMain().nativeElement.focus());
    if (step === 'review') await this.validateDraft();
  }

  async goToIssue(issue: StudioIssue): Promise<void> {
    await this.goStep(issue.step);
    const targetId = this.issueTargetId(issue);
    if (!targetId) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const target = document.getElementById(targetId);
      target?.closest('details')?.setAttribute('open', '');
      target?.focus();
    }));
  }

  canDeactivate(): boolean | Promise<boolean> {
    if (this.draftMutationLocked()) return false;
    if (['clean', 'saved'].includes(this.saveState()) && !this.hasTransientChanges()) return true;
    if (this.leavePromise) return this.leavePromise;
    this.leavePromise = new Promise<boolean>((resolve) => {
      this.leaveResolver = resolve;
      this.leaveDialog().nativeElement.showModal();
      queueMicrotask(() => this.stayButton().nativeElement.focus());
    });
    return this.leavePromise;
  }

  keepEditing(event?: Event): void {
    event?.preventDefault();
    this.resolveLeave(false);
  }

  discardChanges(): void {
    this.saveState.set('clean');
    this.resolveLeave(true);
  }

  closeReloadDialog(): void {
    if (this.reloadDialog().nativeElement.open) this.reloadDialog().nativeElement.close();
  }

  async reloadSavedVersion(): Promise<void> {
    this.closeReloadDialog();
    const data = await this.load();
    if (data) this.actionError.set(null);
  }

  @HostListener('window:beforeunload', ['$event'])
  warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.draftCommandBlocked() || this.hasTransientChanges()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  private resolveLeave(allow: boolean): void {
    if (this.leaveDialog().nativeElement.open) this.leaveDialog().nativeElement.close();
    const resolve = this.leaveResolver;
    this.leaveResolver = null;
    this.leavePromise = null;
    resolve?.(allow);
  }

  goRelative(offset: number): void {
    const index = STUDIO_STEPS.findIndex((step) => step.key === this.activeStep());
    const target = STUDIO_STEPS[index + offset];
    if (target) this.goStep(target.key);
  }
  previousStep(): StudioStep | null { const index = STUDIO_STEPS.findIndex((step) => step.key === this.activeStep()); return STUDIO_STEPS[index - 1]?.key ?? null; }
  nextStep(): StudioStep | null { const index = STUDIO_STEPS.findIndex((step) => step.key === this.activeStep()); return STUDIO_STEPS[index + 1]?.key ?? null; }
  stepLabel(step: StudioStep): string { return STUDIO_STEPS.find((item) => item.key === step)?.label ?? step; }

  addInput(): void { this.inputs.push(inputForm()); this.markDirty(); }
  duplicateInput(index: number): void { this.inputs.push(inputForm(this.inputValue(this.inputs.at(index)))); this.markDirty(); }
  addCanonicalField(): void { this.canonicalFields.push(fieldForm()); this.markDirty(); }
  addWebSection(): void {
    const nextOrder = Math.max(-1, ...this.webSections.controls.map((control) => control.controls.displayOrder.value)) + 1;
    this.webSections.push(sectionForm({ displayOrder: nextOrder }));
    this.markDirty();
  }
  addCalculation(): void { this.calculations.push(calculationForm()); this.markDirty(); }
  useFormulaSuggestion(region: TemplateRegion): void {
    const formula = region.formulaText ?? '';
    const operator: CalculationDefinition['expression']['operator'] = /^\s*=\s*SUM/i.test(formula)
      ? 'SUM'
      : formula.includes('*') ? 'MULTIPLY' : formula.includes('/') ? 'DIVIDE' : formula.includes('-') ? 'SUBTRACT' : 'ADD';
    this.calculations.push(calculationForm({
      key: this.slug(region.label),
      name: region.label,
      outputFieldKey: '',
      expression: { operator, operands: [] },
      roundingScale: 2,
      missingInputBehavior: 'FAIL',
    }));
    this.markDirty();
  }
  addGate(): void { this.gates.push(gateForm()); this.markDirty(); }
  toggleListValue(control: FormControl<string[]>, value: string, checked: boolean): void {
    const current = control.value;
    control.setValue(checked ? [...new Set([...current, value])] : current.filter((item) => item !== value));
    control.markAsTouched();
  }

  knownGateRuleType(value: string): boolean { return KNOWN_GATE_RULE_TYPES.has(value); }

  gateRuleTypeChanged(control: ReturnType<typeof gateForm>): void {
    if (control.controls.ruleType.dirty) control.controls.ruleConfig.setValue({});
  }

  inputExactSizePreserved(control: ReturnType<typeof inputForm>): boolean {
    return control.controls.maxSizeMb.pristine
      && control.controls.originalMaxSizeBytes.value !== Math.round(control.controls.maxSizeMb.value * BYTES_PER_MIB);
  }

  convertAdvancedCalculation(control: ReturnType<typeof calculationForm>): void {
    const expression = control.controls.advancedExpression.value;
    if (!expression || !control.controls.advanced.value) return;
    const fields = this.expressionInputKeys(expression);
    const fallback = this.canonicalFieldValues().find((field) =>
      ['NUMBER', 'CURRENCY', 'PERCENT'].includes(field.dataType))?.key ?? '';
    const operator = GUIDED_CALCULATION_OPERATORS.some((candidate) => candidate === expression.operator)
      ? expression.operator as GuidedCalculationOperator
      : 'ADD';
    control.controls.operator.setValue(operator);
    control.controls.leftFieldKey.setValue(fields[0] ?? fallback);
    control.controls.rightFieldKey.setValue(fields[1] ?? '');
    control.controls.leftFieldKey.addValidators(Validators.required);
    control.controls.leftFieldKey.updateValueAndValidity();
    control.controls.advanced.setValue(false);
    control.markAsDirty();
  }

  expressionSummary(expression: CalculationExpression): string {
    if (expression.operator === 'INPUT') return this.fieldLabel(expression.fieldKey ?? 'missing field');
    if (expression.operator === 'CONSTANT') {
      const value = expression.numberValue ?? expression.textValue ?? expression.booleanValue;
      return typeof value === 'string' ? `“${value}”` : String(value ?? 'missing value');
    }
    return `${this.humanize(expression.operator)}(${expression.operands.map((operand) => this.expressionSummary(operand)).join(', ')})`;
  }

  calculationSample(control: ReturnType<typeof calculationForm>): string {
    if (!control.controls.advanced.value && !control.controls.leftFieldKey.value) {
      return 'Sample unavailable: select the first value.';
    }
    if (!control.controls.advanced.value
        && ['SUBTRACT', 'DIVIDE'].includes(control.controls.operator.value)
        && !control.controls.rightFieldKey.value) {
      return 'Sample unavailable: select the second value.';
    }
    const expression = this.calculationExpression(control);
    try {
      const values = new Map(this.canonicalFieldValues().map((field) => [
        field.key,
        this.previewValue(field.dataType, field.label),
      ]));
      const result = this.evaluateSampleExpression(
        expression,
        values,
        control.controls.missingInputBehavior.value,
        control.controls.roundingScale.value,
      );
      if (result === undefined) return 'Sample result: empty when an input is missing.';
      if (typeof result === 'number') {
        return `Sample result: ${new Intl.NumberFormat(undefined, { maximumFractionDigits: 12 }).format(result)}.`;
      }
      return `Sample result: ${typeof result === 'boolean' ? (result ? 'Yes' : 'No') : String(result)}.`;
    } catch (error) {
      return `Sample unavailable: ${error instanceof Error ? error.message : 'complete the calculation inputs'}.`;
    }
  }
  addBinding(): void {
    const template = this.templates()[0];
    const region = template?.regions[0];
    const field = this.canonicalFieldValues()[0];
    this.bindings.push(bindingForm({ key: `binding_${this.bindings.length + 1}`, templateVersionId: template?.id ?? '', regionKey: region?.regionKey ?? '', canonicalFieldKey: field?.key ?? '' }));
    this.markDirty();
  }

  canonicalFieldValues(): CanonicalField[] { return this.canonicalFields.controls.map((control) => control.getRawValue()); }
  regionsFor(templateVersionId: string) { return this.templates().find((template) => template.id === templateVersionId)?.regions ?? []; }
  extractedFormulaSuggestions(): Array<{ template: TemplateVersion; region: TemplateRegion }> {
    return this.templates().flatMap((template) => template.regions
      .filter((region) => region.kind === 'FORMULA' || Boolean(region.formulaText))
      .map((region) => ({ template, region })));
  }
  formulaLocator(region: TemplateRegion): string {
    if (region.locator.sheetName || region.locator.cellReference) return [region.locator.sheetName, region.locator.cellReference].filter(Boolean).join('!');
    if (region.locator.tableIndex !== undefined) return `Table ${region.locator.tableIndex + 1}`;
    return region.regionKey;
  }
  bindingTypeMismatch(control: ReturnType<typeof bindingForm>): string | null {
    const value = control.getRawValue();
    const region = this.regionsFor(value.templateVersionId).find((candidate) => candidate.regionKey === value.regionKey);
    const field = this.canonicalFieldValues().find((candidate) => candidate.key === value.canonicalFieldKey);
    if (!region || !field || region.dataType === 'UNKNOWN') return null;
    const numericTypes = new Set(['NUMBER', 'CURRENCY', 'PERCENT']);
    const compatible = region.dataType === field.dataType || numericTypes.has(region.dataType) && numericTypes.has(field.dataType);
    return compatible ? null : `${this.humanize(region.dataType)} region cannot bind to ${this.humanize(field.dataType)} field.`;
  }

  outputTemplates(kind: Deliverable['kind']): TemplateVersion[] {
    const mediaType = kind === 'DOCX'
      ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    return this.templates().filter((template) => template.purpose === 'OUTPUT' && template.mediaType === mediaType);
  }

  selectTemplateFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.item(0) ?? null;
    this.selectedTemplateFile.set(file);
    if (file && !this.templateForm.controls.name.dirty) this.templateForm.controls.name.setValue(file.name.replace(/\.(docx|xlsx)$/i, ''));
    this.transientStateChanged();
  }

  async uploadTemplate(): Promise<void> {
    this.templateForm.markAllAsTouched();
    const file = this.selectedTemplateFile();
    const version = this.resource.data()?.version;
    if (!file || !version || this.draftCommandBlocked() || this.templateForm.invalid || this.uploadingTemplate()) return;
    this.uploadingTemplate.set(true);
    this.actionError.set(null);
    const value = this.templateForm.getRawValue();
    const templateKey = this.slug(value.name);
    try {
      await this.api.request(this.api.client.POST('/api/v1/admin/stream-versions/{streamVersionId}/templates', {
        params: { path: { streamVersionId: version.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: { templateKey, name: value.name, purpose: value.purpose, expectedDraftRevision: version.draftRevision ?? 0, file: file as unknown as string },
        bodySerializer(body) {
          const form = new FormData();
          form.set('templateKey', body.templateKey);
          form.set('name', body.name);
          form.set('purpose', body.purpose);
          form.set('expectedDraftRevision', String(body.expectedDraftRevision));
          form.set('file', file, file.name);
          return form;
        },
      }));
      this.templateForm.reset({ name: '', purpose: 'OUTPUT' });
      this.selectedTemplateFile.set(null);
      this.transientStateChanged();
      await this.load();
      this.saveState.set('saved');
    } catch (error) {
      this.handleCommandError(error);
    } finally {
      this.uploadingTemplate.set(false);
    }
  }

  selectDefaultRuntime(): void {
    if (this.runtimeForm.controls.useDefault.value) {
      const option = this.resource.data()?.runtimeOptions.find((candidate) => candidate.default && candidate.available);
      if (option) this.runtimeForm.controls.presetKey.setValue(option.presetKey);
    }
  }

  applyRuntimeDefaults(): void {
    const option = this.selectedRuntimeOption();
    if (!option) return;
    const defaultValue = (key: 'temperature' | 'maxTokens' | 'timeoutSeconds', fallback: number) =>
      option.parameterDefinitions.find((parameter) => parameter.key === key)?.defaultValue ?? fallback;
    this.runtimeForm.patchValue({
      temperature: defaultValue('temperature', 0.2),
      maxTokens: defaultValue('maxTokens', 2048),
      timeoutSeconds: defaultValue('timeoutSeconds', 120),
    });
  }

  async createProposal(): Promise<void> {
    this.proposalForm.markAllAsTouched();
    const data = this.resource.data();
    if (!data || this.draftCommandBlocked() || this.proposalForm.invalid || this.runningProposal()) return;
    this.runningProposal.set(true);
    this.actionError.set(null);
    try {
      const accepted = await this.api.request(this.api.client.POST('/api/v1/admin/stream-versions/{streamVersionId}/configuration-proposals', {
        params: { path: { streamVersionId: data.version.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: {
          ...this.proposalForm.getRawValue(),
          expectedDraftRevision: data.version.draftRevision ?? 0,
          runtime: this.runtimeConfiguration(),
        },
      }));
      this.updateProposal(accepted);
      this.proposalForm.markAsPristine();
      this.transientStateChanged();
      const proposals = await this.api.pollUntil(
        () => this.api.request(this.api.client.GET('/api/v1/admin/stream-versions/{streamVersionId}/configuration-proposals', { params: { path: { streamVersionId: data.version.id } } })),
        (items) => items.some((item) => item.id === accepted.id && ['READY_FOR_REVIEW', 'FAILED', 'STALE'].includes(item.status)),
        (items) => this.setProposals(items),
      );
      this.setProposals(proposals);
    } catch (error) {
      this.handleCommandError(error);
    } finally {
      this.runningProposal.set(false);
    }
  }

  orderedProposals(proposals: Proposal[]): Proposal[] { return [...proposals].sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
  groupSelected(proposalId: string, key: ConfigurationGroupKey): boolean { return this.proposalSelections()[proposalId]?.includes(key) ?? false; }
  toggleProposalGroup(proposalId: string, key: ConfigurationGroupKey): void {
    this.proposalSelections.update((current) => {
      const selected = current[proposalId] ?? [];
      return { ...current, [proposalId]: selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key] };
    });
    this.proposalSelectionDirty.set(true);
  }

  beginDismiss(proposal: Proposal): void {
    this.dismissProposalId.set(proposal.id);
    this.dismissReason.reset('');
    this.transientStateChanged();
  }

  cancelDismiss(): void {
    this.dismissProposalId.set(null);
    this.dismissReason.reset('');
    this.transientStateChanged();
  }

  async confirmDismiss(event: SubmitEvent, proposal: Proposal): Promise<void> {
    event.preventDefault();
    this.dismissReason.markAsTouched();
    if (this.dismissReason.invalid) return;
    await this.decideProposal(proposal, 'DISMISSED', this.dismissReason.value.trim());
  }

  async decideProposal(proposal: Proposal, outcome: 'APPLIED' | 'DISMISSED', reason: string | null = null): Promise<void> {
    const version = this.resource.data()?.version;
    if (!version || this.draftCommandBlocked() || proposal.decision || this.decidingProposalId()) return;
    this.decidingProposalId.set(proposal.id);
    this.actionError.set(null);
    try {
      await this.api.request(this.api.client.POST('/api/v1/admin/stream-configuration-proposals/{proposalId}/decisions', {
        params: { path: { proposalId: proposal.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: {
          outcome,
          selectedGroups: outcome === 'APPLIED' ? this.proposalSelections()[proposal.id] ?? [] : [],
          reason: outcome === 'DISMISSED' ? reason : null,
          expectedDraftRevision: version.draftRevision ?? 0,
        },
      }));
      await this.load();
      this.saveState.set('saved');
      this.cancelDismiss();
    } catch (error) {
      this.handleCommandError(error);
    } finally {
      this.decidingProposalId.set(null);
    }
  }

  changeSummary(value: string): unknown {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      return value;
    }
  }

  async save(): Promise<void> {
    const data = this.resource.data();
    if (!data || data.version.status !== 'DRAFT' || this.saveState() !== 'dirty') return;
    this.touchAll();
    if (this.formsInvalid()) {
      this.saveState.set('invalid');
      const firstIssue = this.localValidationIssues()[0];
      if (firstIssue && firstIssue.step !== this.activeStep()) await this.goStep(firstIssue.step);
      queueMicrotask(() => this.focusFirstInvalid());
      return;
    }
    if (!data.version.generationPolicyVersionId) {
      this.actionError.set(new TypedApiFailure(422, 'GENERATION_POLICY_DEFAULT_UNAVAILABLE', null, 'Ask an administrator to configure the application generation policy.', [], 'The application generation policy default is unavailable.'));
      this.saveState.set('invalid');
      return;
    }
    this.saveState.set('saving');
    this.actionError.set(null);
    try {
      const updated = await this.api.request(this.api.client.PUT('/api/v1/admin/stream-versions/{streamVersionId}', {
        params: { path: { streamVersionId: data.version.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: this.updateRequest(data.version),
      }));
      const next = { ...data, version: updated };
      this.resource.data.set(next);
      this.hydrate(next);
      this.saveState.set('saved');
      if (this.activeStep() === 'review') await this.validateDraft(true);
    } catch (error) {
      this.handleSaveError(error);
    }
  }

  async publish(version: StreamVersion): Promise<void> {
    if (!this.validationReady() || this.publishing()) return;
    this.publishing.set(true);
    this.actionError.set(null);
    try {
      const published = await this.api.request(this.api.client.POST('/api/v1/admin/stream-versions/{streamVersionId}/publish', {
        params: { path: { streamVersionId: version.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
      }));
      const data = this.resource.data();
      if (data) { const next = { ...data, version: published }; this.resource.data.set(next); this.hydrate(next); }
    } catch (error) {
      this.handleCommandError(error);
    } finally {
      this.publishing.set(false);
    }
  }

  validationIssues(): StudioIssue[] {
    const version = this.resource.data()?.version;
    const snapshot = this.validationSnapshot();
    if (version && snapshot?.streamVersionId === version.id && snapshot.draftRevision === version.draftRevision
        && !this.draftCommandBlocked()) {
      return snapshot.groups.flatMap((group) => group.issues.map((issue) => ({
        step: group.step,
        field: issue.field,
        message: issue.message,
      })));
    }
    return this.localValidationIssues();
  }

  validationReady(): boolean {
    const version = this.resource.data()?.version;
    const snapshot = this.validationSnapshot();
    return Boolean(version && snapshot?.streamVersionId === version.id
      && snapshot.draftRevision === version.draftRevision && snapshot.valid
      && !['dirty', 'saving', 'conflict', 'invalid'].includes(this.saveState()));
  }

  async validateDraft(force = false): Promise<void> {
    const version = this.resource.data()?.version;
    if (!version || version.status !== 'DRAFT' || this.validating()
        || this.draftCommandBlocked()) return;
    const current = this.validationSnapshot();
    if (!force && current?.streamVersionId === version.id && current.draftRevision === version.draftRevision) return;
    this.validating.set(true);
    this.actionError.set(null);
    try {
      const snapshot = await this.api.request(this.api.client.POST('/api/v1/admin/stream-versions/{streamVersionId}/validations', {
        params: { path: { streamVersionId: version.id }, header: { 'Idempotency-Key': crypto.randomUUID() } },
        body: { expectedDraftRevision: version.draftRevision ?? 0 },
      }));
      this.validationSnapshot.set(snapshot);
    } catch (error) {
      this.handleCommandError(error);
    } finally {
      this.validating.set(false);
    }
  }

  private localValidationIssues(): StudioIssue[] {
    const issues: StudioIssue[] = [];
    if (!this.overviewForm.controls.name.value.trim()) issues.push({ step: 'overview', field: 'name', message: 'Enter a stream name.' });
    if (!this.inputs.length) issues.push({ step: 'files', field: 'inputs', message: 'Add at least one file requirement.' });
    if (this.inputs.invalid) issues.push({ step: 'files', field: 'inputs', message: 'Complete every file requirement.' });
    if (this.inputs.length && !this.inputs.controls.some((control) => control.controls.required.value)) issues.push({ step: 'files', field: 'inputs', message: 'Mark at least one file as required.' });
    if (!this.canonicalFields.length) issues.push({ step: 'templates', field: 'canonicalFields', message: 'Add at least one canonical content field.' });
    if (!this.webSections.length) issues.push({ step: 'templates', field: 'webView.sections', message: 'Add at least one web offer section.' });
    if (this.canonicalFields.invalid || this.webSections.invalid) issues.push({ step: 'templates', field: 'canonicalFields', message: 'Complete every content field and web section.' });
    if (this.templates().length && !this.bindings.length) issues.push({ step: 'calculations', field: 'templateBindings', message: 'Link template regions to canonical fields.' });
    if (this.calculations.invalid || this.bindings.invalid) issues.push({ step: 'calculations', field: 'calculations', message: 'Complete every calculation and template link.' });
    if (this.bindings.controls.some((control) => Boolean(this.bindingTypeMismatch(control)))) issues.push({ step: 'calculations', field: 'templateBindings', message: 'Resolve template and canonical-field type mismatches.' });
    if (this.calculationCycleMessage()) issues.push({ step: 'calculations', field: 'calculations', message: this.calculationCycleMessage()! });
    if (!this.gates.length) issues.push({ step: 'checks', field: 'gates', message: 'Add at least one quality check.' });
    if (this.gates.invalid || this.deliverables.invalid) issues.push({ step: 'checks', field: 'gates', message: 'Complete every check and required deliverable.' });
    if (this.gates.length && !this.gates.controls.some((control) => control.controls.severity.value === 'BLOCKING')) issues.push({ step: 'checks', field: 'gates', message: 'At least one check must block approval.' });
    this.deliverables.controls.forEach((control) => {
      if (!this.deliverableReady(control.getRawValue())) issues.push({ step: 'checks', field: `deliverables.${control.controls.kind.value}.templateVersionId`, message: `Select an output template for the ${this.deliverableLabel(control.controls.kind.value).toLowerCase()}.` });
    });
    if (!this.selectedRuntimeOption()?.available) issues.push({ step: 'ai', field: 'generationRuntime.presetKey', message: 'Select an available AI runtime preset.' });
    if (this.runtimeForm.invalid) issues.push({ step: 'ai', field: 'generationRuntime.parameters', message: 'Keep every runtime setting within its allowed range.' });
    return issues;
  }

  private focusFirstInvalid(): void {
    const root = this.studioMain().nativeElement;
    const invalid = root.querySelector<HTMLElement>(
      'input.ng-invalid, select.ng-invalid, textarea.ng-invalid, .invalid-selection input, fieldset:has(.invalid-selection)',
    );
    invalid?.closest('details')?.setAttribute('open', '');
    invalid?.focus();
  }

  issuesFor(step: StudioStep): StudioIssue[] { return this.validationIssues().filter((issue) => issue.step === step); }
  completionCount(): number { return STUDIO_STEPS.filter((step) => step.key === 'review' || this.issuesFor(step.key).length === 0).length; }

  previewContent(): Record<string, unknown> {
    const fields = new Map(this.canonicalFieldValues().map((field) => [field.key, field]));
    return {
      title: this.overviewForm.controls.name.value || 'Untitled offer stream',
      sections: this.webSections.controls.map((control, index) => {
        const section = control.getRawValue();
        const values = Object.fromEntries(section.fieldKeys.map((key) => {
          const field = fields.get(key);
          return [key, this.previewValue(field?.dataType ?? 'TEXT', field?.label ?? key)];
        }));
        return {
          key: section.key || `section_${index + 1}`,
          title: section.title || `Section ${index + 1}`,
          componentType: section.componentType,
          fields: values,
          citations: section.componentType === 'SOURCE_REFERENCE'
            ? [{ title: 'Example source evidence', source: 'Customer requirements', location: 'Section 1', excerpt: 'Source-backed evidence appears here.' }]
            : [],
        };
      }),
    };
  }

  private previewValue(type: CanonicalField['dataType'], label: string): unknown {
    return ({
      TEXT: `Example ${label.toLowerCase()} content`,
      NUMBER: 4,
      CURRENCY: 1250,
      PERCENT: 95,
      DATE: '2026-07-11',
      BOOLEAN: true,
      LIST: ['First planned item', 'Second planned item'],
      TABLE: [{ item: 'Example row', quantity: 1, totalPrice: 1250, currency: 'USD' }],
    } satisfies Record<CanonicalField['dataType'], unknown>)[type];
  }

  humanize(value: string): string { const lower = value.toLowerCase().replaceAll('_', ' '); return lower.charAt(0).toUpperCase() + lower.slice(1); }
  formatSize(bytes: number): string { return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(bytes / 1_000_000)} MB`; }
  runtimeBound(key: 'temperature' | 'maxTokens' | 'timeoutSeconds', bound: 'minimum' | 'maximum', fallback: number): number {
    return this.selectedRuntimeOption()?.parameterDefinitions.find((parameter) => parameter.key === key)?.[bound] ?? fallback;
  }
  deliverableLabel(kind: Deliverable['kind']): string { return ({ WEB_OFFER: 'Web offer', DOCX: 'Word document', XLSX: 'Pricing workbook', TRACEABILITY_MANIFEST: 'Traceability manifest' })[kind]; }
  deliverableDescription(kind: Deliverable['kind']): string { return ({ WEB_OFFER: 'Readable browser representation', DOCX: 'Final Word response', XLSX: 'Calculated Excel workbook', TRACEABILITY_MANIFEST: 'Complete evidence lineage' })[kind]; }
  deliverableReady(value: ReturnType<ReturnType<typeof deliverableForm>['getRawValue']>): boolean {
    if (!['DOCX', 'XLSX'].includes(value.kind)) return true;
    return this.outputTemplates(value.kind).some((template) => template.id === value.templateVersionId);
  }

  calculationCycleMessage(): string | null {
    const calculations = this.calculations.controls.map((control) => control.getRawValue());
    const outputOwners = new Map<string, string>();
    for (const calculation of calculations) {
      if (!calculation.outputFieldKey) continue;
      if (outputOwners.has(calculation.outputFieldKey)) {
        return `${this.fieldLabel(calculation.outputFieldKey)} is produced by more than one calculation.`;
      }
      outputOwners.set(calculation.outputFieldKey, calculation.name || 'Untitled calculation');
    }

    const dependencies = new Map<string, string[]>();
    for (let index = 0; index < calculations.length; index++) {
      const calculation = calculations[index];
      const control = this.calculations.at(index);
      const output = calculation.outputFieldKey;
      if (!output) continue;
      const inputs = control.controls.advanced.value && control.controls.advancedExpression.value
        ? this.expressionInputKeys(control.controls.advancedExpression.value)
        : [calculation.leftFieldKey, calculation.rightFieldKey].filter(Boolean);
      if (inputs.includes(output)) {
        return `${calculation.name || this.fieldLabel(output)} cannot use its own output as an input.`;
      }
      dependencies.set(output, inputs.filter((input) => outputOwners.has(input)));
    }

    const visiting = new Set<string>();
    const visited = new Set<string>();
    const hasCycle = (field: string): boolean => {
      if (visiting.has(field)) return true;
      if (visited.has(field)) return false;
      visiting.add(field);
      const cyclic = (dependencies.get(field) ?? []).some(hasCycle);
      visiting.delete(field);
      visited.add(field);
      return cyclic;
    };
    return [...dependencies.keys()].some(hasCycle)
      ? 'Calculations contain a dependency loop. Choose inputs that are available before each output.'
      : null;
  }

  suggestKey(label: string, control: FormControl<string>): void { if (!control.dirty || !control.value) control.setValue(this.slug(label)); }

  private calculationExpression(control: ReturnType<typeof calculationForm>): CalculationExpression {
    const advanced = control.controls.advancedExpression.value;
    if (control.controls.advanced.value && advanced) return advanced;
    const value = control.getRawValue();
    return {
      operator: value.operator,
      operands: [value.leftFieldKey, value.rightFieldKey]
        .filter(Boolean)
        .map((fieldKey) => ({ operator: 'INPUT' as const, fieldKey, operands: [] })),
    };
  }

  private expressionInputKeys(expression: CalculationExpression): string[] {
    if (expression.operator === 'INPUT') return expression.fieldKey ? [expression.fieldKey] : [];
    return [...new Set(expression.operands.flatMap((operand) => this.expressionInputKeys(operand)))];
  }

  private evaluateSampleExpression(
    expression: CalculationExpression,
    values: Map<string, unknown>,
    missing: CalculationDefinition['missingInputBehavior'],
    roundingScale: number,
  ): unknown {
    if (expression.operator === 'INPUT') {
      const value = expression.fieldKey ? values.get(expression.fieldKey) : undefined;
      if (value !== undefined && value !== null) return value;
      if (missing === 'ZERO') return 0;
      if (missing === 'OMIT') return undefined;
      throw new Error(`${this.fieldLabel(expression.fieldKey ?? 'input')} needs a sample value`);
    }
    if (expression.operator === 'CONSTANT') {
      const value = expression.numberValue ?? expression.textValue ?? expression.booleanValue;
      if (value === undefined || value === null) throw new Error('the constant needs a value');
      return value;
    }
    const operands = expression.operands.map((operand) =>
      this.evaluateSampleExpression(operand, values, missing, roundingScale));
    if (operands.some((operand) => operand === undefined)) return undefined;
    const numbers = () => operands.map((operand) => this.sampleNumber(operand));
    return (() => {
      switch (expression.operator) {
        case 'ADD':
        case 'SUM': return numbers().reduce((sum, value) => sum + value, 0);
        case 'SUBTRACT': return numbers().slice(1).reduce((value, operand) => value - operand, numbers()[0] ?? 0);
        case 'MULTIPLY': return numbers().reduce((value, operand) => value * operand, 1);
        case 'DIVIDE': {
          const [left, right] = numbers();
          if (left === undefined || right === undefined || right === 0) throw new Error('division needs two values and a non-zero divisor');
          return left / right;
        }
        case 'PERCENT': {
          const [left, right] = numbers();
          if (left === undefined) throw new Error('percent needs a value');
          return right === undefined ? left / 100 : left * right / 100;
        }
        case 'ROUND': return this.roundSample(this.sampleNumber(operands[0]), roundingScale);
        case 'MIN': {
          const values = numbers();
          if (!values.length) throw new Error('minimum needs at least one value');
          return Math.min(...values);
        }
        case 'MAX': {
          const values = numbers();
          if (!values.length) throw new Error('maximum needs at least one value');
          return Math.max(...values);
        }
        case 'IF': {
          if (operands.length < 3) throw new Error('if needs a condition and two results');
          return operands[0] === true ? operands[1] : operands[2];
        }
        default: throw new Error('the expression uses an unsupported operation');
      }
    })();
  }

  private sampleNumber(value: unknown): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('the sample inputs must be numeric');
    return value;
  }

  private roundSample(value: number, scale: number): number {
    const factor = 10 ** Math.min(12, Math.max(0, scale));
    return Math.sign(value) * Math.round((Math.abs(value) + Number.EPSILON) * factor) / factor;
  }

  private issueTargetId(issue: StudioIssue): string | null {
    const field = issue.field ?? '';
    if (field === 'name') return 'studio-name';
    const index = Number(field.match(/\[(\d+)]/)?.[1] ?? 0);
    if (field.startsWith('inputs')) {
      if (!this.inputs.length) return null;
      if (field.endsWith('.key')) return `input-key-${index}`;
      if (field.endsWith('.acceptedMediaTypes')) return `input-media-${index}`;
      if (field.endsWith('.maxSizeBytes')) return `input-size-${index}`;
      return `input-name-${index}`;
    }
    if (field.startsWith('canonicalFields')) {
      if (!this.canonicalFields.length) return null;
      if (field.endsWith('.key')) return `field-key-${index}`;
      if (field.endsWith('.dataType')) return `field-type-${index}`;
      if (field.endsWith('.sourcePolicy')) return `field-source-${index}`;
      return `field-label-${index}`;
    }
    if (field.startsWith('webView.sections')) {
      if (!this.webSections.length) return null;
      if (field.endsWith('.componentType')) return `section-component-${index}`;
      if (field.endsWith('.fieldKeys')) return `section-fields-${index}`;
      return `section-title-${index}`;
    }
    if (field.startsWith('calculations')) {
      if (!this.calculations.length) return null;
      if (field.endsWith('.outputFieldKey')) return `calculation-output-${index}`;
      if (field.endsWith('.roundingScale')) return `calculation-rounding-${index}`;
      if (field.endsWith('.missingInputBehavior')) return `calculation-missing-${index}`;
      return `calculation-name-${index}`;
    }
    if (field.startsWith('templateBindings')) {
      if (!this.bindings.length) return null;
      if (field.endsWith('.regionKey')) return `link-region-${index}`;
      if (field.endsWith('.canonicalFieldKey')) return `link-field-${index}`;
      return `link-template-${index}`;
    }
    if (field.startsWith('gates')) {
      if (!this.gates.length) return null;
      if (field.endsWith('.severity')) return `gate-severity-${index}`;
      if (field.endsWith('.ruleType')) return `gate-rule-${index}`;
      return `gate-name-${index}`;
    }
    if (field.startsWith('deliverables')) {
      const kind = field.match(/deliverables\.([A-Z_]+)/)?.[1];
      const deliverableIndex = kind
        ? this.deliverables.controls.findIndex((control) => control.controls.kind.value === kind)
        : index;
      return deliverableIndex >= 0 ? `deliverable-template-${deliverableIndex}` : null;
    }
    if (field.startsWith('generationRuntime.parameters.temperature')) return 'runtime-temperature';
    if (field.startsWith('generationRuntime.parameters.maxTokens')) return 'runtime-tokens';
    if (field.startsWith('generationRuntime.parameters.timeoutSeconds')) return 'runtime-timeout';
    if (field.startsWith('generationRuntime')) return 'runtime-preset';
    return null;
  }

  private transientStateChanged(): void { this.transientChangeVersion.update((version) => version + 1); }

  private validStep(value: string | null): StudioStep { return STUDIO_STEPS.some((step) => step.key === value) ? value as StudioStep : 'overview'; }
  private slug(value: string): string { return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 100); }
  private fieldLabel(key: string): string { return this.canonicalFieldValues().find((field) => field.key === key)?.label ?? key; }
  private inputValue(control: ReturnType<typeof inputForm>): InputDefinition {
    const value = control.getRawValue();
    return {
      key: value.key,
      name: value.name,
      required: value.required,
      acceptedMediaTypes: control.controls.mediaGroup.pristine || value.mediaGroup === 'CUSTOM'
        ? [...value.originalAcceptedMediaTypes]
        : [...MEDIA_GROUPS[value.mediaGroup]],
      maxSizeBytes: control.controls.maxSizeMb.dirty
        ? Math.round(value.maxSizeMb * BYTES_PER_MIB)
        : value.originalMaxSizeBytes,
    };
  }

  private runtimeConfiguration(): RuntimeConfiguration {
    const option = this.selectedRuntimeOption();
    const value = this.runtimeForm.getRawValue();
    return {
      presetKey: value.presetKey,
      presetVersion: option?.presetVersion ?? null,
      displayName: option?.displayName ?? null,
      provider: option?.provider ?? null,
      model: option?.model ?? null,
      adapterVersion: option?.adapterVersion ?? null,
      parameters: { temperature: value.temperature, maxTokens: value.maxTokens, timeoutSeconds: value.timeoutSeconds },
      configurationHash: null,
    };
  }

  private updateRequest(version: StreamVersion): UpdateStreamVersionRequest {
    return {
      name: this.overviewForm.controls.name.value,
      description: this.overviewForm.controls.description.value || undefined,
      generationPolicyVersionId: version.generationPolicyVersionId!,
      replayPackageVersionId: version.replayPackageVersionId ?? null,
      expectedDraftRevision: version.draftRevision ?? 0,
      schemaVersion: 2,
      inputs: this.inputs.controls.map((control) => this.inputValue(control)),
      canonicalFields: this.canonicalFieldValues(),
      templateBindings: this.bindings.controls.map((control) => control.getRawValue()),
      calculations: this.calculations.controls.map((control) => {
        const value = control.getRawValue();
        return {
          key: value.key,
          name: value.name,
          description: value.description || null,
          outputFieldKey: value.outputFieldKey,
          expression: this.calculationExpression(control),
          roundingScale: control.controls.roundingScale.dirty ? value.roundingScale : value.originalRoundingScale,
          missingInputBehavior: value.missingInputBehavior,
        };
      }),
      webView: { ...this.webViewIdentity(), sections: this.webSections.controls.map((control) => control.getRawValue()) },
      gates: this.gates.controls.map((control) => control.getRawValue()),
      deliverables: this.deliverables.controls.map((control) => { const value = control.getRawValue(); return { key: value.key, kind: value.kind, required: value.required, templateVersionId: value.templateVersionId || null }; }),
      generationRuntime: this.runtimeConfiguration(),
    };
  }

  private hydrate(data: StudioData): void {
    const version = data.version;
    this.overviewForm.reset({ name: version.name, description: version.description ?? '' }, { emitEvent: false });
    this.replaceArray(this.inputs, version.inputs.map((value) => inputForm(value)));
    this.replaceArray(this.canonicalFields, (version.canonicalFields ?? []).map((value) => fieldForm(value)));
    this.replaceArray(this.webSections, [...(version.webView?.sections ?? [])].sort((a, b) => a.displayOrder - b.displayOrder).map((value) => sectionForm(value)));
    this.replaceArray(this.calculations, (version.calculations ?? []).map((value) => calculationForm(value)));
    this.replaceArray(this.bindings, (version.templateBindings ?? []).map((value) => bindingForm(value)));
    this.replaceArray(this.gates, version.gates.map((value) => gateForm(value)));
    this.webViewIdentity.set({
      key: version.webView?.key ?? 'primary_offer',
      name: version.webView?.name ?? 'Primary offer',
    });
    const defaults: Deliverable[] = version.deliverables.length ? version.deliverables : [
      { key: 'web_offer', kind: 'WEB_OFFER', required: true },
      { key: 'offer_docx', kind: 'DOCX', required: true },
      { key: 'pricing_xlsx', kind: 'XLSX', required: true },
      { key: 'traceability_manifest', kind: 'TRACEABILITY_MANIFEST', required: true },
    ];
    this.replaceArray(this.deliverables, defaults.map((value) => deliverableForm(value)));
    const configured = version.generationRuntime;
    const defaultOption = data.runtimeOptions.find((option) => option.default && option.available) ?? data.runtimeOptions.find((option) => option.available);
    this.runtimeForm.reset({
      useDefault: !configured || configured.presetKey === defaultOption?.presetKey,
      presetKey: configured?.presetKey ?? defaultOption?.presetKey ?? '',
      temperature: configured?.parameters.temperature ?? this.parameterDefault(defaultOption, 'temperature', 0.2),
      maxTokens: configured?.parameters.maxTokens ?? this.parameterDefault(defaultOption, 'maxTokens', 2048),
      timeoutSeconds: configured?.parameters.timeoutSeconds ?? this.parameterDefault(defaultOption, 'timeoutSeconds', 120),
    }, { emitEvent: false });
    this.proposalSelections.set(Object.fromEntries(data.proposals.map((proposal) => [proposal.id, proposal.groups.map((group) => group.key)])));
    this.proposalSelectionDirty.set(false);
    this.saveState.set('clean');
  }

  private replaceArray<T extends FormGroup>(target: FormArray<T>, values: T[]): void { target.clear({ emitEvent: false }); values.forEach((value) => target.push(value, { emitEvent: false })); }
  private parameterDefault(option: AiRuntimeOption | undefined, key: 'temperature' | 'maxTokens' | 'timeoutSeconds', fallback: number): number { return option?.parameterDefinitions.find((parameter) => parameter.key === key)?.defaultValue ?? fallback; }
  private formsInvalid(): boolean { return [this.overviewForm, this.inputs, this.canonicalFields, this.webSections, this.calculations, this.bindings, this.gates, this.deliverables, this.runtimeForm].some((control) => control.invalid); }
  private touchAll(): void { [this.overviewForm, this.inputs, this.canonicalFields, this.webSections, this.calculations, this.bindings, this.gates, this.deliverables, this.runtimeForm].forEach((control) => control.markAllAsTouched()); }
  private handleSaveError(error: unknown): void {
    const failure = error as ApiFailure;
    this.actionError.set(failure);
    this.saveState.set(failure?.status === 409 ? 'conflict' : 'dirty');
  }
  private handleCommandError(error: unknown): void {
    const failure = error as ApiFailure;
    this.actionError.set(failure);
    if (failure?.status === 409) this.saveState.set('conflict');
  }
  private updateProposal(proposal: Proposal): void { const data = this.resource.data(); if (data) this.resource.data.set({ ...data, proposals: [...data.proposals.filter((item) => item.id !== proposal.id), proposal] }); }
  private setProposals(proposals: Proposal[]): void { const data = this.resource.data(); if (data) { this.resource.data.set({ ...data, proposals }); this.proposalSelections.update((current) => ({ ...current, ...Object.fromEntries(proposals.map((proposal) => [proposal.id, current[proposal.id] ?? proposal.groups.map((group) => group.key)])) })); } }
}
