import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AsyncPipe, DatePipe } from '@angular/common';
import { ApiService, Resource, Artifact, Gate, ExportResult } from '../../services/api.service';
import { switchMap, map, tap } from 'rxjs/operators';

@Component({
  selector: 'app-run-workspace',
  standalone: true,
  imports: [RouterLink, AsyncPipe, DatePipe],
  template: `
    @if (vm$ | async; as vm) {
      <div class="workspace-page">
        <a routerLink="/stream/{{ vm.run.streamKey }}" class="back-link">&larr; Stream</a>
        <div class="page-heading">
          <div>
            <h1>{{ vm.run.name }}</h1>
            <p class="text-muted mono">Run #{{ vm.run.id }} &middot; {{ vm.run.status }}</p>
          </div>
          <span class="badge" [class.badge-green]="vm.run.status === 'COMPLETED'"
                [class.badge-yellow]="vm.run.status === 'PENDING'"
                [class.badge-blue]="vm.run.status === 'RUNNING'"
                [class.badge-red]="vm.run.status === 'FAILED'">
            {{ vm.run.status }}
          </span>
        </div>

        <!-- Resources -->
        <section class="workspace-section">
          <h2>Resources</h2>
          <div
            class="drop-zone"
            (dragover)="$event.preventDefault()"
            (drop)="onDrop($event, vm.run.id)"
            [class.dragover]="dragOver"
            (dragenter)="dragOver = true"
            (dragleave)="dragOver = false"
            (click)="triggerUpload(vm.run.id)">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="opacity:0.4"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            <p>Drop files or tap to upload</p>
          </div>
          <input #fileInput type="file" accept=".pdf,.docx,.xlsx,.txt,.json" style="display:none" (change)="onFileSelected($event, vm.run.id)" />
          @if (resources.length > 0) {
            <div class="resource-list">
              @for (r of resources; track r.id) {
                <div class="resource-row card">
                  <div class="resource-info">
                    <span class="mono">{{ r.filename }}</span>
                    <span class="badge badge-blue">{{ r.type }}</span>
                    <span class="text-muted">{{ (r.size / 1024).toFixed(1) }} KB</span>
                  </div>
                  <span class="badge" [class.badge-green]="r.status === 'READY'" [class.badge-yellow]="r.status === 'PROCESSING'">{{ r.status }}</span>
                </div>
              }
            </div>
          }
          @if (resources.length === 0) {
            <div class="text-muted" style="padding:1rem 0">No resources uploaded.</div>
          }
        </section>

        <!-- Analysis -->
        <section class="workspace-section">
          <h2>Analysis</h2>
          @if (artifacts.length === 0) {
            <div class="text-muted" style="padding:1rem 0">No artifacts yet.</div>
          }
          @for (a of artifacts; track a.id; let i = $index) {
            <div class="card artifact-card" (click)="toggleArtifact(i)">
              <div class="artifact-header">
                <div class="artifact-info">
                  <span class="mono">{{ a.name }}</span>
                  <span class="badge badge-blue">{{ a.type }}</span>
                </div>
                <div class="artifact-meta">
                  <span class="badge" [class.badge-green]="a.status === 'COMPLETED'"
                        [class.badge-yellow]="a.status === 'ANALYZING'"
                        [class.badge-red]="a.status === 'FAILED'">{{ a.status }}</span>
                  <span class="expand-icon">{{ expandedArtifact === i ? '▾' : '▸' }}</span>
                </div>
              </div>
              @if (expandedArtifact === i) {
                <div class="artifact-trace">
                  @for (t of a.sourceTrace; track $index) {
                    <div class="trace-step">
                      <span class="trace-dot" [style.background]="t.status === 'COMPLETED' ? 'var(--color-green)' : t.status === 'FAILED' ? 'var(--color-red)' : 'var(--color-overlay-0)'"></span>
                      <span class="trace-name">{{ t.resourceName }}</span>
                      <span class="trace-step-name mono">{{ t.step }}</span>
                      <span class="trace-time text-muted">{{ t.timestamp | date:'shortTime' }}</span>
                      <span class="badge" [class.badge-green]="t.status === 'COMPLETED'" [class.badge-red]="t.status === 'FAILED'">{{ t.status }}</span>
                    </div>
                  }
                </div>
              }
            </div>
          }
        </section>

        <!-- Gates -->
        <section class="workspace-section">
          <h2>Gates</h2>
          @if (gates.length === 0) {
            <div class="text-muted" style="padding:1rem 0">No gates evaluated.</div>
          }
          <div class="gates-grid">
            @for (g of gates; track g.id) {
              <div class="gate-card card" [class.gate-pass]="g.status === 'PASS'" [class.gate-fail]="g.status === 'FAIL'">
                <div class="gate-top">
                  <span class="gate-icon">
                    @switch (g.status) {
                      @case ('PASS') { <span class="text-green">&#10003;</span> }
                      @case ('FAIL') { <span class="text-red">&#10007;</span> }
                      @case ('PENDING') { <span class="text-yellow">&#9679;</span> }
                      @case ('SKIPPED') { <span class="text-muted">&#8212;</span> }
                    }
                  </span>
                  <span class="badge" [class.badge-green]="g.status === 'PASS'"
                        [class.badge-red]="g.status === 'FAIL'"
                        [class.badge-yellow]="g.status === 'PENDING'">{{ g.status }}</span>
                </div>
                <h4>{{ g.name }}</h4>
                <p class="text-muted" style="font-size:0.8125rem;margin-top:0.25rem">{{ g.message }}</p>
              </div>
            }
          </div>
        </section>

        <!-- Export -->
        <section class="workspace-section">
          <h2>Export</h2>
          <div class="card export-card">
            <p style="margin-bottom:1rem">Generate export package for this run.</p>
            <div class="export-actions">
              <button class="btn btn-primary" (click)="doExport(vm.run.id)" [disabled]="exporting">
                {{ exporting ? 'Processing...' : 'Trigger Export' }}
              </button>
              @if (exportResult?.downloadUrl) {
                <a [href]="exportResult!.downloadUrl" class="btn btn-secondary">Download</a>
              }
            </div>
            @if (exportResult) {
              <div class="export-status mt-2">
                <span class="badge" [class.badge-green]="exportResult.status === 'COMPLETED'" [class.badge-yellow]="exportResult.status === 'PROCESSING'">{{ exportResult.status }}</span>
              </div>
            }
          </div>
        </section>
      </div>
    }
  `,
  styles: [`
    .workspace-page { max-width: 1000px; }
    .back-link { display: inline-block; margin-bottom: 1rem; font-size: 0.875rem; color: var(--color-overlay-0); }
    .back-link:hover { color: var(--color-text); }
    .page-heading { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 2rem; gap: 1rem; }
    .page-heading h1 { margin-bottom: 0.25rem; }
    @media (max-width: 480px) { .page-heading { flex-direction: column; } }
    .workspace-section { margin-bottom: 2rem; }
    .workspace-section h2 { font-size: 1.125rem; margin-bottom: 0.75rem; padding-bottom: 0.5rem; border-bottom: 1px solid var(--color-surface-2); }
    .drop-zone { border: 2px dashed var(--color-surface-3); border-radius: var(--radius-md); padding: 2.5rem 1.5rem; text-align: center; cursor: pointer; transition: all var(--transition-fast); color: var(--color-overlay-0); }
    .drop-zone:hover, .dragover { border-color: var(--color-blue); background: rgba(137,180,250,0.05); color: var(--color-text); }
    .drop-zone:active { background: rgba(137,180,250,0.1); }
    .drop-zone p { margin-top: 0.5rem; }
    @media (max-width: 480px) { .drop-zone { padding: 1.5rem 1rem; } }
    .resource-list { display: flex; flex-direction: column; gap: 0.5rem; margin-top: 0.75rem; }
    .resource-row { display: flex; align-items: center; justify-content: space-between; padding: 0.75rem 1rem; }
    .resource-info { display: flex; align-items: center; gap: 0.75rem; overflow: hidden; }
    .resource-info .mono { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    @media (max-width: 480px) { .resource-info { flex-wrap: wrap; gap: 0.375rem; } }
    .artifact-card { cursor: pointer; margin-bottom: 0.5rem; transition: border-color var(--transition-fast); }
    .artifact-card:hover { border-color: var(--color-surface-3); }
    .artifact-header { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .artifact-info { display: flex; align-items: center; gap: 0.75rem; overflow: hidden; }
    .artifact-info .mono { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .artifact-meta { display: flex; align-items: center; gap: 0.75rem; flex-shrink: 0; }
    .expand-icon { color: var(--color-overlay-0); font-size: 0.75rem; }
    .artifact-trace { margin-top: 1rem; padding-top: 0.75rem; border-top: 1px solid var(--color-surface-2); display: flex; flex-direction: column; gap: 0.5rem; }
    .trace-step { display: flex; align-items: center; gap: 0.75rem; font-size: 0.8125rem; padding: 0.375rem 0; flex-wrap: wrap; }
    .trace-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
    .trace-name { flex: 1; min-width: 80px; }
    .trace-step-name { color: var(--color-overlay-0); }
    .gates-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 0.75rem; }
    @media (max-width: 480px) { .gates-grid { grid-template-columns: 1fr; } }
    .gate-card { transition: border-color var(--transition-fast); }
    .gate-pass { border-left: 3px solid var(--color-green); }
    .gate-fail { border-left: 3px solid var(--color-red); }
    .gate-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.5rem; }
    .gate-icon { font-size: 1.25rem; font-weight: 700; }
    .export-card { padding: 1.5rem; }
    .export-actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }
    .export-status { display: flex; align-items: center; gap: 0.5rem; }
  `],
})
export class RunWorkspaceComponent {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);

  dragOver = false;
  resources: Resource[] = [];
  artifacts: Artifact[] = [];
  gates: Gate[] = [];
  exportResult: ExportResult | null = null;
  exporting = false;
  expandedArtifact: number | null = null;

  vm$ = this.route.paramMap.pipe(
    switchMap((params) => {
      const id = Number(params.get('id')!);
      return this.api.getRun(id).pipe(
        tap((run) => {
          this.api.getResources(run.id).subscribe((r) => (this.resources = r));
          this.api.getArtifacts(run.id).subscribe((a) => (this.artifacts = a));
          this.api.getGates(run.id).subscribe((g) => (this.gates = g));
        }),
        map((run) => ({ run }))
      );
    })
  );

  toggleArtifact(index: number) { this.expandedArtifact = this.expandedArtifact === index ? null : index; }

  triggerUpload(runId: number) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.docx,.xlsx,.txt,.json';
    input.onchange = (e: any) => {
      const file = e.target?.files?.[0];
      if (file) this.api.uploadResource(runId, file).subscribe((r) => this.resources.push(r));
    };
    input.click();
  }

  onFileSelected(event: Event, runId: number) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) this.api.uploadResource(runId, file).subscribe((r) => this.resources.push(r));
  }

  onDrop(event: DragEvent, runId: number) {
    event.preventDefault();
    this.dragOver = false;
    const files = event.dataTransfer?.files;
    if (files?.length) this.api.uploadResource(runId, files[0]).subscribe((r) => this.resources.push(r));
  }

  doExport(runId: number) {
    this.exporting = true;
    this.api.triggerExport(runId).subscribe({ next: (res) => { this.exportResult = res; this.exporting = false; }, error: () => (this.exporting = false) });
  }
}
