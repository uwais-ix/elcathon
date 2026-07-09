import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FlowVizComponent } from '../../../shared/flow-viz/flow-viz.component';
import { FlowDiagram, FlowStep, FlowConnection } from '../../../shared/flow-viz/flow-viz.models';

const SYSTEM_ARCHITECTURE_FLOW: FlowDiagram = {
  id: 'system-architecture',
  name: 'System Architecture',
  description: 'Complete system architecture showing all components, their interactions, and data flows.',
  layout: 'horizontal',
  steps: [
    {
      id: 'angular-frontend',
      label: 'Angular Frontend',
      description: 'PrimeNG-based SPA. Stream workspace, admin panel, document viewer, and blueprint editor.',
      type: 'render',
      status: 'completed',
      icon: 'pi pi-window',
      metadata: { pages: 12, components: 45, routes: 30 },
    },
    {
      id: 'spring-boot',
      label: 'Spring Boot API',
      description: 'REST API backend. Run management, resource upload, artifact generation, user admin.',
      type: 'api_call',
      status: 'completed',
      icon: 'pi pi-server',
      metadata: { controllers: 8, endpoints: 35, jpa: 'Spring Data' },
    },
    {
      id: 'postgresql',
      label: 'PostgreSQL',
      description: 'Primary database. Runs, resources, artifacts, users, templates, audit logs.',
      type: 'database',
      status: 'completed',
      icon: 'pi pi-database',
      metadata: { tables: 14, orm: 'Hibernate/JPA' },
    },
    {
      id: 'minio-s3',
      label: 'MinIO (S3)',
      description: 'Object storage for uploaded documents (PDF, DOCX, XLSX) and generated artifacts.',
      type: 'storage',
      status: 'completed',
      icon: 'pi pi-box',
      metadata: { buckets: ['resources', 'exports'], compatible: 'AWS S3' },
    },
    {
      id: 'fastapi',
      label: 'FastAPI Export',
      description: 'Python FastAPI service for document export and produce endpoint.',
      type: 'process',
      status: 'running',
      icon: 'pi pi-send',
      metadata: { endpoints: ['/produce', '/export', '/status'] },
    },
    {
      id: 'ai-skills',
      label: 'AI Skills',
      description: 'Document analysis, classification, evaluation, and suggestion generation.',
      type: 'ai_skill',
      status: 'completed',
      icon: 'pi pi-bolt',
      metadata: { skills: ['analyzer', 'classifier', 'evaluator'], model: 'v2.3' },
    },
    {
      id: 'gate-service',
      label: 'Gate Service',
      description: 'Quality gates enforcing artifact completeness, confidence thresholds, and consistency checks.',
      type: 'gate',
      status: 'pending',
      icon: 'pi pi-shield',
      metadata: { gates: ['completeness', 'confidence', 'consistency'] },
    },
    {
      id: 'audit-aop',
      label: 'Audit (AOP)',
      description: 'Cross-cutting audit aspect capturing all administrative actions.',
      type: 'database',
      status: 'completed',
      icon: 'pi pi-history',
      metadata: { aspect: '@AuditLog', table: 'audit_log' },
    },
  ],
  connections: [
    { id: 'arch-angular-spring', sourceId: 'angular-frontend', targetId: 'spring-boot', label: 'REST API', type: 'data' },
    { id: 'arch-spring-db', sourceId: 'spring-boot', targetId: 'postgresql', label: 'JPA', type: 'data' },
    { id: 'arch-spring-s3', sourceId: 'spring-boot', targetId: 'minio-s3', label: 'S3Client', type: 'data' },
    { id: 'arch-spring-fastapi', sourceId: 'spring-boot', targetId: 'fastapi', label: 'HTTP', type: 'control' },
    { id: 'arch-spring-skills', sourceId: 'spring-boot', targetId: 'ai-skills', label: 'invokes', type: 'control' },
    { id: 'arch-skills-gate', sourceId: 'ai-skills', targetId: 'gate-service', label: 'validates', type: 'control' },
    { id: 'arch-spring-audit', sourceId: 'spring-boot', targetId: 'audit-aop', label: 'audits', type: 'reference' },
    { id: 'arch-fastapi-angular', sourceId: 'fastapi', targetId: 'angular-frontend', label: 'WebSocket', type: 'reference', animated: true },
  ],
};

@Component({
  selector: 'app-system-architecture-flow',
  standalone: true,
  imports: [CommonModule, FlowVizComponent, RouterLink],
  template: `
    <div class="flow-page">
      <div class="flow-page-header">
        <a routerLink="/admin/flows" class="back-link"><i class="pi pi-arrow-left"></i> Flows</a>
        <div class="header-info">
          <h3>System Architecture</h3>
        </div>
        <span class="component-count">{{ diagram.steps.length }} components</span>
      </div>

      <div class="legend-bar">
        <span class="legend-item"><span class="legend-swatch data"></span> Data flow</span>
        <span class="legend-item"><span class="legend-swatch control"></span> Control flow</span>
        <span class="legend-item"><span class="legend-swatch reference"></span> Reference</span>
      </div>

      <div class="flow-container">
        <app-flow-viz
          [diagram]="diagram"
          (stepClick)="onStepClick($event)"
        ></app-flow-viz>
      </div>
    </div>
  `,
  styles: [`
    .flow-page { display: flex; flex-direction: column; height: 100%; }
    .flow-page-header {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-bottom: 0.5rem;
      flex-shrink: 0;
    }
    .back-link {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.85rem;
      color: #89b4fa;
      text-decoration: none;
      padding: 0.35rem 0.6rem;
      border-radius: 6px;
      transition: background 0.15s;
    }
    .back-link:hover { background: rgba(137, 180, 250, 0.1); }
    .header-info { flex: 1; }
    .header-info h3 { margin: 0; font-size: 1.1rem; font-weight: 700; color: #cdd6f4; }
    .component-count {
      font-size: 0.8rem;
      color: #6c7086;
    }
    .legend-bar {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-bottom: 0.5rem;
      padding: 0.4rem 0.75rem;
      background: #181825;
      border: 1px solid #313244;
      border-radius: 6px;
      flex-shrink: 0;
    }
    .legend-item {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.75rem;
      color: #6c7086;
    }
    .legend-swatch {
      width: 16px;
      height: 3px;
      border-radius: 2px;
    }
    .legend-swatch.data { background: #89b4fa; }
    .legend-swatch.control { background: #fab387; }
    .legend-swatch.reference { background: #6c7086; }
    .flow-container { flex: 1; min-height: 400px; border-radius: 8px; overflow: hidden; }
  `],
})
export class SystemArchitectureFlowComponent {
  diagram: FlowDiagram = SYSTEM_ARCHITECTURE_FLOW;

  onStepClick(step: FlowStep): void {
    console.log('Architecture step click:', step.id, step.label);
  }
}
