import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { TabsModule } from 'primeng/tabs';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { TagModule } from 'primeng/tag';
import { FileUploadModule } from 'primeng/fileupload';
import { MessageModule } from 'primeng/message';
import { TooltipModule } from 'primeng/tooltip';
import { ApiService, StreamRun, Artifact, Gate, ResourceInfo } from '../../services/api.service';
import { trackById } from '../../shared/performance/track-by';
import { ErrorService } from '../../shared/error-handling/error.service';

@Component({
  selector: 'app-run-workspace',
  standalone: true,
  imports: [
    CommonModule, TabsModule, TableModule, ButtonModule, CardModule,
    TagModule, FileUploadModule, MessageModule, TooltipModule,
  ],
  template: `
    <div class="run-workspace">
      <button
        pButton icon="pi pi-arrow-left" label="Back"
        class="p-button-text mb-3" (click)="goBack()"
      ></button>

      <h2 *ngIf="run">Run: {{ run.streamKey }} / {{ run.id }}</h2>

      <p-card [style]="{ 'margin-bottom': '1.5rem' }" *ngIf="run">
        <div class="run-meta">
          <span class="info-label">Status:</span>
          <p-tag [value]="run.status" [severity]="getStatusSeverity(run.status)" />
          <span class="info-label ml-3">Created:</span>
          <span>{{ run.createdAt | date: 'medium' }}</span>
        </div>
      </p-card>

      <p-tabs [(value)]="activeTab">
        <p-tablist>
          <p-tab value="0"><i class="pi pi-upload"></i> <span class="tab-label">Resources</span></p-tab>
          <p-tab value="1"><i class="pi pi-file"></i> <span class="tab-label">Artifacts</span></p-tab>
          <p-tab value="2"><i class="pi pi-check-circle"></i> <span class="tab-label">Gates</span></p-tab>
          <p-tab value="3"><i class="pi pi-download"></i> <span class="tab-label">Export</span></p-tab>
        </p-tablist>
        <p-tabpanels>
          <p-tabpanel value="0">
            <div class="tab-content">
              <p-fileUpload
                mode="basic" chooseLabel="Upload Resource"
                [auto]="true" (onUpload)="onUpload($event)"
                [customUpload]="true"
                accept=".pdf,.docx,.xlsx,.txt,.json"
              ></p-fileUpload>

              <div class="table-scroll">
                <p-table [value]="resources" [loading]="resourcesLoading" class="mt-3">
                  <ng-template pTemplate="header">
                    <tr>
                      <th>File Name</th>
                      <th>Type</th>
                      <th>Size</th>
                      <th>Uploaded</th>
                      <th></th>
                    </tr>
                  </ng-template>
                  <ng-template pTemplate="body" let-resource>
                    <tr>
                      <td>{{ resource.fileName }}</td>
                      <td>{{ resource.fileType }}</td>
                      <td>{{ resource.fileSize | number }} bytes</td>
                      <td>{{ resource.uploadedAt | date: 'short' }}</td>
                      <td>
                        <button pButton icon="pi pi-eye"
                          class="p-button-rounded p-button-text p-button-sm"
                          [pTooltip]="'Open in AI Viewer'"
                          (click)="openDocumentViewer(resource)"
                        ></button>
                      </td>
                    </tr>
                  </ng-template>
                  <ng-template pTemplate="emptymessage">
                    <tr><td colspan="5" class="text-center p-4">No resources uploaded yet.</td></tr>
                  </ng-template>
                </p-table>
              </div>
            </div>
          </p-tabpanel>

          <p-tabpanel value="1">
            <div class="tab-content">
              <div class="table-scroll">
                <p-table [value]="artifacts" [loading]="artifactsLoading">
                  <ng-template pTemplate="header">
                    <tr>
                      <th>Type</th>
                      <th>Content</th>
                      <th>Source</th>
                      <th>Confidence</th>
                      <th></th>
                    </tr>
                  </ng-template>
                  <ng-template pTemplate="body" let-artifact>
                    <tr>
                      <td><p-tag [value]="artifact.type" severity="info" /></td>
                      <td class="content-cell" [title]="artifact.content.length > 200 ? artifact.content : ''">{{ artifact.content.length > 200 ? (artifact.content | slice:0:200) + '...' : artifact.content }}</td>
                      <td class="source-cell" [title]="artifact.sourceTrace">{{ artifact.sourceTrace }}</td>
                      <td>
                        <p-tag [value]="(artifact.confidence | percent) ?? ''"
                          [severity]="getConfidenceSeverity(artifact.confidence)" />
                      </td>
                      <td>
                        <button pButton icon="pi pi-eye"
                          class="p-button-rounded p-button-text p-button-sm"
                          [pTooltip]="'Open in AI Viewer'"
                          (click)="openDocumentViewer(artifact)"
                        ></button>
                      </td>
                    </tr>
                  </ng-template>
                  <ng-template pTemplate="emptymessage">
                    <tr><td colspan="5" class="text-center p-4">No artifacts generated yet.</td></tr>
                  </ng-template>
                </p-table>
              </div>
            </div>
          </p-tabpanel>

          <p-tabpanel value="2">
            <div class="tab-content gates-grid">
              <div *ngFor="let gate of gates; trackBy: trackById"
                class="gate-card"
                [class.gate-pass]="gate.status === 'pass'"
                [class.gate-fail]="gate.status === 'fail'"
              >
                <p-tag [value]="gate.status.toUpperCase()"
                  [severity]="getGateSeverity(gate.status)"
                  [style]="{ 'font-size': '0.85rem' }"
                />
                <span class="gate-name">{{ gate.name }}</span>
                <span class="gate-message" *ngIf="gate.message">{{ gate.message }}</span>
              </div>
              <div *ngIf="gates.length === 0" class="text-center p-4">No gates evaluated yet.</div>
            </div>
          </p-tabpanel>

          <p-tabpanel value="3">
            <div class="tab-content">
              <p-card>
                <ng-template pTemplate="title">Export Pack</ng-template>
                <p>Generate the final export pack for this run.</p>
                <button pButton icon="pi pi-file-export" label="Trigger Export"
                  [loading]="exporting" (click)="triggerExport()"
                ></button>
                <div *ngIf="exportUrl" class="export-ready">
                  <p-message severity="success" text="Export ready!"></p-message>
                  <a pButton icon="pi pi-download" label="Download Export"
                    [href]="exportUrl" target="_blank" class="p-button-success mt-2"
                  ></a>
                </div>
              </p-card>
            </div>
          </p-tabpanel>
        </p-tabpanels>
      </p-tabs>
    </div>
  `,
  styles: [`
    .run-workspace { max-width: 1200px; margin: 0 auto; }
    .run-workspace h2 { margin: 0 0 1rem; font-weight: 600; font-size: 1.25rem; }
    .run-meta { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .info-label { font-weight: 600; color: #9ca0b0; }
    .tab-content { padding: 1rem 0; }
    .table-scroll { overflow-x: auto; }
    .table-scroll table { min-width: 600px; }
    .content-cell { max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .source-cell { max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .gates-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 1rem; }
    @media (max-width: 480px) {
      .gates-grid { grid-template-columns: 1fr; }
    }
    .gate-card {
      display: flex; flex-direction: column; gap: 0.5rem; padding: 1rem;
      background: #eff1f5; border: 1px solid #ccd0da; border-radius: 6px;
      border-left: 4px solid #9ca0b0;
    }
    .gate-pass { border-left-color: #40a02b; }
    .gate-fail { border-left-color: #d20f39; }
    .gate-name { font-weight: 600; color: #4c4f69; }
    .gate-message { color: #9ca0b0; font-size: 0.875rem; }
    .export-ready { margin-top: 1rem; display: flex; flex-direction: column; gap: 0.5rem; }
    .mb-3 { margin-bottom: 1rem; }
    .ml-3 { margin-left: 1rem; }
    .mt-2 { margin-top: 0.5rem; }
    .mt-3 { margin-top: 1rem; }

    @media (max-width: 768px) {
      .tab-label { display: none; }
    }
  `],
})
export class RunWorkspaceComponent implements OnInit, OnDestroy {
  activeTab: string | number = '0';
  run: StreamRun | null = null;
  resources: ResourceInfo[] = [];
  artifacts: Artifact[] = [];
  gates: Gate[] = [];
  resourcesLoading = false;
  artifactsLoading = false;
  exporting = false;
  exportUrl: string | null = null;
  private runId: string | null = null;
  protected trackById = trackById;
  private subs: Subscription[] = [];

  constructor(
    private route: ActivatedRoute,
    private api: ApiService,
    public router: Router,
    private errorService: ErrorService,
  ) {}

  ngOnInit(): void {
    this.runId = this.route.snapshot.paramMap.get('id');
    if (this.runId) {
      this.loadRun();
      this.loadResources();
      this.loadArtifacts();
      this.loadGates();
    }
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  runError: string | null = null;
  resourcesError: string | null = null;
  artifactsError: string | null = null;
  gatesError: string | null = null;

  private loadRun(): void {
    if (!this.runId) return;
    this.runError = null;
    this.errorService.setLoading(true);
    this.subs.push(
      this.api.getRun(this.runId).subscribe({
        next: (data) => { this.run = data; this.errorService.setLoading(false); },
        error: (err) => { this.runError = 'Failed to load run details.'; this.errorService.setLoading(false); this.errorService.showError('Failed to load run details', err.status); console.error(err); },
      }),
    );
  }

  private loadResources(): void {
    if (!this.runId) return;
    this.resourcesLoading = true;
    this.resourcesError = null;
    this.subs.push(
      this.api.getResources(this.runId).subscribe({
        next: (data) => { this.resources = data; this.resourcesLoading = false; },
        error: (err) => { this.resourcesLoading = false; this.resourcesError = 'Failed to load resources.'; this.errorService.showError('Failed to load resources', err.status); console.error(err); },
      }),
    );
  }

  private loadArtifacts(): void {
    if (!this.runId) return;
    this.artifactsLoading = true;
    this.artifactsError = null;
    this.subs.push(
      this.api.getArtifacts(this.runId).subscribe({
        next: (data) => { this.artifacts = data; this.artifactsLoading = false; },
        error: (err) => { this.artifactsLoading = false; this.artifactsError = 'Failed to load artifacts.'; this.errorService.showError('Failed to load artifacts', err.status); console.error(err); },
      }),
    );
  }

  private loadGates(): void {
    if (!this.runId) return;
    this.gatesError = null;
    this.subs.push(
      this.api.getGates(this.runId).subscribe({
        next: (data) => (this.gates = data),
        error: (err) => { this.gatesError = 'Failed to load gates.'; this.errorService.showError('Failed to load gates', err.status); console.error(err); },
      }),
    );
  }

  onUpload(event: { files: File[] }): void {
    if (!this.runId || !event.files?.length) return;
    this.subs.push(
      this.api.uploadResource(this.runId, event.files[0]).subscribe({
        next: () => this.loadResources(),
        error: (err) => this.errorService.showError('Failed to upload resource', err.status),
      }),
    );
  }

  triggerExport(): void {
    if (!this.runId) return;
    this.exporting = true;
    this.errorService.setLoading(true);
    this.subs.push(
      this.api.triggerExport(this.runId).subscribe({
        next: (result) => { this.exportUrl = result.downloadUrl; this.exporting = false; this.errorService.setLoading(false); },
        error: (err) => { this.exporting = false; this.errorService.setLoading(false); this.errorService.showError('Failed to trigger export', err.status); },
      }),
    );
  }

  openDocumentViewer(item: ResourceInfo | Artifact): void {
    const isResource = (x: ResourceInfo | Artifact): x is ResourceInfo => 'fileName' in x;
    const fileName = isResource(item) ? item.fileName : `${item.type} ${item.id}`;
    const ext = isResource(item) ? item.fileType?.toLowerCase() || 'xlsx' : 'xlsx';
    const docType = ext.includes('xls') ? 'xlsx' : ext.includes('doc') ? 'docx' : ext.includes('ppt') ? 'pptx' : 'pdf';
    this.router.navigate(['/document-viewer', encodeURIComponent(fileName)], {
      queryParams: { type: docType, name: fileName, runId: this.runId || '' },
    });
  }

  goBack(): void { this.router.navigate(['/']); }

  getStatusSeverity(status: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (status?.toLowerCase()) {
      case 'completed': case 'complete': return 'success';
      case 'running': case 'processing': return 'info';
      case 'failed': return 'danger';
      case 'pending': return 'warn';
      default: return 'info';
    }
  }

  getConfidenceSeverity(confidence: number): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    if (confidence >= 0.8) return 'success';
    if (confidence >= 0.5) return 'warn';
    return 'danger';
  }

  getGateSeverity(status: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (status) { case 'pass': return 'success'; case 'fail': return 'danger'; default: return 'warn'; }
  }
}
