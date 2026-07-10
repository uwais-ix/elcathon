import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { CheckboxModule } from 'primeng/checkbox';
import { CardModule } from 'primeng/card';
import { MessageModule } from 'primeng/message';
import { HttpClient } from '@angular/common/http';
import { DocumentViewerConfiguration, DEFAULT_DOCUMENT_VIEWER_CONFIG } from '../../../shared/document-viewer/config/document-viewer.config';
import { DocumentViewerConfigService } from '../../../shared/document-viewer/config/document-viewer-config.service';
import { ErrorService } from '../../../shared/error-handling/error.service';

interface ToggleOption {
  key: string;
  label: string;
  enabled: boolean;
}

@Component({
  selector: 'app-document-config',
  standalone: true,
  imports: [
    CommonModule, FormsModule, ButtonModule, ToggleSwitchModule,
    CheckboxModule, CardModule, MessageModule,
  ],
  template: `
    <div class="doc-config-page">
      <h2>Document Viewer Configuration</h2>
      <p class="subtitle">Configure the document viewer behavior, AI modes, and supported file types.</p>

      @if (saved) {
        <p-message severity="success" text="Configuration saved successfully." styleClass="mb-3"></p-message>
      }

      <div class="config-section">
        <p-card header="General Settings">
          <div class="config-row">
            <span class="config-label">Document Viewer Enabled</span>
            <p-toggleswitch [(ngModel)]="config.enabled"></p-toggleswitch>
          </div>
          <div class="config-row">
            <span class="config-label">AI Features Enabled</span>
            <p-toggleswitch [(ngModel)]="config.aiEnabled"></p-toggleswitch>
          </div>
          <div class="config-row">
            <span class="config-label">Formula Evaluation Enabled</span>
            <p-toggleswitch [(ngModel)]="config.formulaEvaluationEnabled"></p-toggleswitch>
          </div>
        </p-card>
      </div>

      <div class="config-section">
        <p-card header="Supported Document Types">
          <div class="checkbox-group">
            @for (opt of typeOptions; track opt.key) {
              <div class="checkbox-item">
                <p-checkbox
                  [binary]="true"
                  [(ngModel)]="opt.enabled"
                  (onChange)="updateTypes()"
                  [inputId]="'type-' + opt.key"
                ></p-checkbox>
                <label [for]="'type-' + opt.key" class="checkbox-label">{{ opt.label }}</label>
              </div>
            }
          </div>
        </p-card>
      </div>

      <div class="config-section">
        <p-card header="Analysis Modes">
          <div class="checkbox-group">
            @for (mode of modeOptions; track mode.key) {
              <div class="checkbox-item">
                <p-checkbox
                  [binary]="true"
                  [(ngModel)]="mode.enabled"
                  (onChange)="updateModes()"
                  [inputId]="'mode-' + mode.key"
                ></p-checkbox>
                <label [for]="'mode-' + mode.key" class="checkbox-label">{{ mode.label }}</label>
              </div>
            }
          </div>
        </p-card>
      </div>

      <div class="config-actions">
        <button pButton label="Save Configuration" icon="pi pi-save" (click)="saveConfig()"></button>
        <button pButton label="Reset to Defaults" class="p-button-outlined p-button-secondary" icon="pi pi-refresh" (click)="resetConfig()"></button>
      </div>
    </div>
  `,
  styles: [`
    .doc-config-page { max-width: 800px; }
    h2 { color: #4c4f69; font-size: 1.25rem; margin: 0 0 0.25rem; }
    .subtitle { color: #9ca0b0; font-size: 0.85rem; margin: 0 0 1.5rem; }
    .config-section { margin-bottom: 1rem; }
    .config-row {
      display: flex; align-items: center; justify-content: space-between;
      padding: 0.5rem 0; border-bottom: 1px solid #ccd0da;
    }
    .config-row:last-child { border-bottom: none; }
    .config-label { color: #4c4f69; font-size: 0.875rem; }
    .checkbox-group { display: flex; flex-direction: column; gap: 0.5rem; }
    .checkbox-item {
      display: flex; align-items: center; gap: 0.5rem;
    }
    .checkbox-label { color: #4c4f69; font-size: 0.875rem; cursor: pointer; }
    .config-actions {
      display: flex; gap: 0.75rem; margin-top: 1.5rem; padding-top: 1.5rem;
      border-top: 1px solid #ccd0da;
    }
  `],
})
export class DocumentConfigComponent implements OnInit, OnDestroy {
  config: DocumentViewerConfiguration = { ...DEFAULT_DOCUMENT_VIEWER_CONFIG };
  saved = false;
  private subs: Subscription[] = [];

  typeOptions: ToggleOption[] = [
    { key: 'xlsx', label: 'Excel (.xlsx)', enabled: true },
    { key: 'docx', label: 'Word (.docx)', enabled: true },
    { key: 'pptx', label: 'PowerPoint (.pptx)', enabled: true },
    { key: 'pdf', label: 'PDF (.pdf)', enabled: false },
  ];

  modeOptions: ToggleOption[] = [
    { key: 'explain', label: 'Explain', enabled: true },
    { key: 'improve', label: 'Suggest Improvements', enabled: true },
    { key: 'calculate', label: 'Calculate', enabled: true },
    { key: 'findRelated', label: 'Find Related', enabled: true },
    { key: 'compare', label: 'Compare', enabled: false },
  ];

  constructor(
    private http: HttpClient,
    private configService: DocumentViewerConfigService,
    private errorService: ErrorService,
  ) {}

  ngOnInit(): void {
    this.subs.push(
      this.configService.config$.subscribe(c => {
        this.config = { ...c };
        this.syncOptions();
      }),
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  private syncOptions(): void {
    for (const opt of this.typeOptions) {
      opt.enabled = this.config.supportedTypes.includes(opt.key);
    }
    const modes = this.config.analysisModes;
    this.modeOptions.forEach(m => {
      (m as any).enabled = (modes as any)[m.key] === true;
    });
  }

  updateTypes(): void {
    this.config.supportedTypes = this.typeOptions.filter(t => t.enabled).map(t => t.key);
  }

  updateModes(): void {
    const modes = { ...this.config.analysisModes };
    this.modeOptions.forEach(m => {
      (modes as any)[m.key] = m.enabled;
    });
    this.config.analysisModes = modes as any;
  }

  saveConfig(): void {
    this.updateTypes();
    this.updateModes();
    this.subs.push(
      this.http.put('/api/config/document-viewer', this.config).subscribe({
        next: (res) => {
          this.configService.updateConfig(res as any);
          this.saved = true;
          setTimeout(() => this.saved = false, 3000);
        },
        error: (err) => {
          this.configService.updateConfig(this.config);
          this.saved = true;
          setTimeout(() => this.saved = false, 3000);
          this.errorService.showError('Failed to save configuration', err.status);
        },
      }),
    );
  }

  resetConfig(): void {
    this.config = { ...DEFAULT_DOCUMENT_VIEWER_CONFIG };
    this.syncOptions();
    this.saveConfig();
  }
}
