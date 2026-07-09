import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FlowDiagram } from '../../../shared/flow-viz/flow-viz.models';
import { OFFER_STREAM_FLOW } from '../../../shared/flow-viz/diagrams/offer-stream-flow';
import { RUN_EXECUTION_FLOW } from '../../../shared/flow-viz/diagrams/run-execution-flow';
import { DATA_PIPELINE_FLOW } from '../../../shared/flow-viz/diagrams/data-pipeline-flow';
import { ADMIN_SYSTEM_FLOW } from '../../../shared/flow-viz/diagrams/admin-system-flow';

interface FlowCard {
  id: string;
  name: string;
  description: string;
  icon: string;
  route: string;
  stepCount: number;
  diagram: FlowDiagram;
}

const allFlows: FlowDiagram[] = [
  OFFER_STREAM_FLOW,
  RUN_EXECUTION_FLOW,
  DATA_PIPELINE_FLOW,
  ADMIN_SYSTEM_FLOW,
];

@Component({
  selector: 'app-flow-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="flow-dashboard">
      <div class="page-header">
        <h2>Flow Diagrams</h2>
        <p class="page-subtitle">Interactive visualizations of system processes, data pipelines, and execution flows.</p>
      </div>

      <div class="flow-cards">
        <a *ngFor="let card of cards" [routerLink]="card.route" class="flow-card">
          <div class="card-header">
            <div class="card-icon" [style.background]="cardIconBg(card.id)">
              <i [class]="card.icon"></i>
            </div>
            <div class="card-info">
              <h4>{{ card.name }}</h4>
              <span class="card-count">{{ card.stepCount }} steps</span>
            </div>
            <i class="pi pi-chevron-right card-arrow"></i>
          </div>
          <p class="card-desc">{{ card.description }}</p>
          <div class="card-preview">
            <div class="preview-steps">
              <span class="preview-dot" *ngFor="let s of card.diagram.steps.slice(0, 5)"
                [style.background]="stepColor(s.status)"></span>
              <span class="preview-dot preview-more" *ngIf="card.diagram.steps.length > 5">
                +{{ card.diagram.steps.length - 5 }}
              </span>
            </div>
            <div class="preview-connections">
              <span class="preview-conn-label">{{ card.diagram.connections.length }} connections</span>
            </div>
          </div>
        </a>
      </div>

      <div class="arch-card-wrapper">
        <a routerLink="architecture" class="flow-card arch-card">
          <div class="card-header">
            <div class="card-icon" style="background: linear-gradient(135deg, #89b4fa, #cba6f7)">
              <i class="pi pi-sitemap"></i>
            </div>
            <div class="card-info">
              <h4>System Architecture</h4>
              <span class="card-count">Full system overview</span>
            </div>
            <i class="pi pi-chevron-right card-arrow"></i>
          </div>
          <p class="card-desc">Complete system architecture diagram showing all components, their connections, and data flows across the entire platform.</p>
          <div class="card-preview">
            <span style="font-size: 0.75rem; color: var(--flow-text-dim, #6c7086)">
              Angular → Spring Boot → PostgreSQL → MinIO → FastAPI → AI Skills
            </span>
          </div>
        </a>
      </div>
    </div>
  `,
  styles: [`
    .flow-dashboard { padding: 1rem 0; }
    .page-header { margin-bottom: 1.5rem; }
    .page-header h2 {
      margin: 0 0 0.25rem;
      font-size: 1.3rem;
      font-weight: 700;
      color: #cdd6f4;
    }
    .page-subtitle {
      margin: 0;
      font-size: 0.85rem;
      color: #6c7086;
    }
    .flow-cards {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 1rem;
    }
    .flow-card {
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
      padding: 1.25rem;
      background: #181825;
      border: 1px solid #313244;
      border-radius: 10px;
      text-decoration: none;
      color: inherit;
      transition: all 0.2s ease;
      cursor: pointer;
    }
    .flow-card:hover {
      border-color: #89b4fa;
      transform: translateY(-2px);
      box-shadow: 0 8px 24px rgba(0,0,0,0.2);
    }
    .card-header {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .card-icon {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.1rem;
      color: #1e1e2e;
      flex-shrink: 0;
    }
    .card-info {
      flex: 1;
      min-width: 0;
    }
    .card-info h4 {
      margin: 0;
      font-size: 0.95rem;
      font-weight: 600;
      color: #cdd6f4;
    }
    .card-count {
      font-size: 0.75rem;
      color: #6c7086;
    }
    .card-arrow {
      font-size: 0.8rem;
      color: #585b70;
      transition: transform 0.2s ease;
    }
    .flow-card:hover .card-arrow {
      transform: translateX(3px);
      color: #89b4fa;
    }
    .card-desc {
      margin: 0;
      font-size: 0.8rem;
      color: #6c7086;
      line-height: 1.5;
    }
    .card-preview {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .preview-steps {
      display: flex;
      align-items: center;
      gap: 3px;
    }
    .preview-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
    }
    .preview-more {
      width: auto;
      border-radius: 4px;
      padding: 0 4px;
      font-size: 0.6rem;
      font-weight: 600;
      background: #313244;
      color: #6c7086;
      display: flex;
      align-items: center;
    }
    .preview-conn-label {
      font-size: 0.7rem;
      color: #585b70;
    }
    .arch-card-wrapper {
      margin-top: 1rem;
    }
  `],
})
export class FlowDashboardComponent {
  cards: FlowCard[] = [
    {
      id: 'offer-stream',
      name: 'Offer Stream Process',
      description: 'End-to-end offer stream execution: domain → stream → AI analysis → approval → export.',
      icon: 'pi pi-sitemap',
      route: '/admin/flows/stream/strategic',
      stepCount: OFFER_STREAM_FLOW.steps.length,
      diagram: OFFER_STREAM_FLOW,
    },
    {
      id: 'run-execution',
      name: 'Run Execution',
      description: 'Lifecycle of a single run: API request → services → persistence → export response.',
      icon: 'pi pi-play',
      route: '/admin/flows/run/demo-42',
      stepCount: RUN_EXECUTION_FLOW.steps.length,
      diagram: RUN_EXECUTION_FLOW,
    },
    {
      id: 'data-pipeline',
      name: 'Data Pipeline',
      description: 'How data flows through the system: upload → storage → processing → feedback.',
      icon: 'pi pi-arrow-right-arrow-left',
      route: '/admin/flows/pipeline',
      stepCount: DATA_PIPELINE_FLOW.steps.length,
      diagram: DATA_PIPELINE_FLOW,
    },
    {
      id: 'admin-system',
      name: 'Admin System',
      description: 'Admin and training interactions: user management, audit, feedback loops, skill improvement.',
      icon: 'pi pi-cog',
      route: '/admin/flows/training',
      stepCount: ADMIN_SYSTEM_FLOW.steps.length,
      diagram: ADMIN_SYSTEM_FLOW,
    },
  ];

  cardIconBg(id: string): string {
    const bg: Record<string, string> = {
      'offer-stream': '#89b4fa',
      'run-execution': '#a6e3a1',
      'data-pipeline': '#fab387',
      'admin-system': '#cba6f7',
    };
    return bg[id] || '#6c7086';
  }

  stepColor(status: string): string {
    const colors: Record<string, string> = {
      pending: '#585b70', running: '#89b4fa', completed: '#a6e3a1',
      failed: '#f38ba8', approved: '#a6e3a1', rejected: '#f38ba8',
    };
    return colors[status] || '#585b70';
  }
}
