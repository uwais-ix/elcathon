import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FlowDiagram } from '../../../shared/flow-viz/flow-viz.models';
import { OFFER_STREAM_FLOW } from '../../../shared/flow-viz/diagrams/offer-stream-flow';
import { RUN_EXECUTION_FLOW } from '../../../shared/flow-viz/diagrams/run-execution-flow';
import { DATA_PIPELINE_FLOW } from '../../../shared/flow-viz/diagrams/data-pipeline-flow';
import { ADMIN_SYSTEM_FLOW } from '../../../shared/flow-viz/diagrams/admin-system-flow';

interface FlowCard { id: string; name: string; description: string; icon: string; route: string; stepCount: number; diagram: FlowDiagram; }

const allFlows: FlowDiagram[] = [OFFER_STREAM_FLOW, RUN_EXECUTION_FLOW, DATA_PIPELINE_FLOW, ADMIN_SYSTEM_FLOW];

@Component({
  selector: 'app-flow-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="flow-dashboard">
      <div class="page-header">
        <h2>Flow Diagrams</h2>
        <p class="page-subtitle">Interactive visualizations of system processes and execution flows.</p>
      </div>

      <div class="flow-cards">
        <a *ngFor="let card of cards" [routerLink]="card.route" class="flow-card">
          <div class="card-header">
            <div class="card-icon" [style.background]="cardIconBg(card.id)"><i [class]="card.icon"></i></div>
            <div class="card-info"><h4>{{ card.name }}</h4><span class="card-count">{{ card.stepCount }} steps</span></div>
            <i class="pi pi-chevron-right card-arrow"></i>
          </div>
          <p class="card-desc">{{ card.description }}</p>
          <div class="card-preview">
            <div class="preview-steps">
              <span class="preview-dot" *ngFor="let s of card.diagram.steps.slice(0, 5)" [style.background]="stepColor(s.status)"></span>
              <span class="preview-dot preview-more" *ngIf="card.diagram.steps.length > 5">+{{ card.diagram.steps.length - 5 }}</span>
            </div>
            <div class="preview-connections"><span class="preview-conn-label">{{ card.diagram.connections.length }} connections</span></div>
          </div>
        </a>
      </div>

      <div class="arch-card-wrapper">
        <a routerLink="architecture" class="flow-card arch-card">
          <div class="card-header">
            <div class="card-icon" style="background:linear-gradient(135deg,#1e66f5,#8839ef)"><i class="pi pi-sitemap"></i></div>
            <div class="card-info"><h4>System Architecture</h4><span class="card-count">Full system overview</span></div>
            <i class="pi pi-chevron-right card-arrow"></i>
          </div>
          <p class="card-desc">Complete system architecture diagram showing all components, their connections, and data flows across the entire platform.</p>
        </a>
      </div>
    </div>
  `,
  styles: [`
    .flow-dashboard { padding: 1rem 0; }
    .page-header { margin-bottom: 1.5rem; }
    .page-header h2 { margin: 0 0 0.25rem; font-size: 1.3rem; font-weight: 700; color: #4c4f69; }
    .page-subtitle { margin: 0; font-size: 0.85rem; color: #9ca0b0; }
    .flow-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 1rem; }
    @media (max-width: 768px) { .flow-cards { grid-template-columns: 1fr; } }
    .flow-card {
      display: flex; flex-direction: column; gap: 0.6rem; padding: 1.25rem;
      background: #e6e9ef; border: 1px solid #ccd0da; border-radius: 10px;
      text-decoration: none; color: inherit; transition: all 0.2s ease; cursor: pointer;
    }
    .flow-card:hover { border-color: #1e66f5; transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.2); }
    .card-header { display: flex; align-items: center; gap: 0.75rem; }
    .card-icon {
      width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center;
      justify-content: center; font-size: 1.1rem; color: #eff1f5; flex-shrink: 0;
    }
    .card-info { flex: 1; min-width: 0; }
    .card-info h4 { margin: 0; font-size: 0.95rem; font-weight: 600; color: #4c4f69; }
    .card-count { font-size: 0.75rem; color: #9ca0b0; }
    .card-arrow { font-size: 0.8rem; color: #8c8fa1; transition: transform 0.2s ease; }
    .flow-card:hover .card-arrow { transform: translateX(3px); color: #1e66f5; }
    .card-desc { margin: 0; font-size: 0.8rem; color: #9ca0b0; line-height: 1.5; }
    .card-preview { display: flex; align-items: center; gap: 0.75rem; }
    .preview-steps { display: flex; align-items: center; gap: 3px; }
    .preview-dot { width: 8px; height: 8px; border-radius: 50%; }
    .preview-more { width: auto; border-radius: 4px; padding: 0 4px; font-size: 0.6rem; font-weight: 600; background: #ccd0da; color: #9ca0b0; display: flex; align-items: center; }
    .preview-conn-label { font-size: 0.7rem; color: #8c8fa1; }
    .arch-card-wrapper { margin-top: 1rem; }
  `],
})
export class FlowDashboardComponent {
  cards: FlowCard[] = [
    { id: 'offer-stream', name: 'Offer Stream Process', description: 'End-to-end offer stream execution: domain → stream → AI analysis → approval → export.', icon: 'pi pi-sitemap', route: '/admin/flows/stream/strategic', stepCount: OFFER_STREAM_FLOW.steps.length, diagram: OFFER_STREAM_FLOW },
    { id: 'run-execution', name: 'Run Execution', description: 'Lifecycle of a single run: API request → services → persistence → export response.', icon: 'pi pi-play', route: '/admin/flows/run/demo-42', stepCount: RUN_EXECUTION_FLOW.steps.length, diagram: RUN_EXECUTION_FLOW },
    { id: 'data-pipeline', name: 'Data Pipeline', description: 'How data flows through the system: upload → storage → processing → feedback.', icon: 'pi pi-arrow-right-arrow-left', route: '/admin/flows/pipeline', stepCount: DATA_PIPELINE_FLOW.steps.length, diagram: DATA_PIPELINE_FLOW },
    { id: 'admin-system', name: 'Admin System', description: 'Admin and training interactions: user management, audit, feedback loops, skill improvement.', icon: 'pi pi-cog', route: '/admin/flows/training', stepCount: ADMIN_SYSTEM_FLOW.steps.length, diagram: ADMIN_SYSTEM_FLOW },
  ];

  cardIconBg(id: string): string {
    const bg: Record<string, string> = { 'offer-stream': '#1e66f5', 'run-execution': '#40a02b', 'data-pipeline': '#fe640b', 'admin-system': '#8839ef' };
    return bg[id] || '#9ca0b0';
  }

  stepColor(status: string): string {
    const colors: Record<string, string> = { pending: '#8c8fa1', running: '#1e66f5', completed: '#40a02b', failed: '#d20f39', approved: '#40a02b', rejected: '#d20f39' };
    return colors[status] || '#8c8fa1';
  }
}
