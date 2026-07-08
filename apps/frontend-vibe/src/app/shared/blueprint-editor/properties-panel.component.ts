import { Component, input, output, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BlueprintNode, NODE_TYPE_META } from './blueprint.models';

@Component({
  selector: 'app-properties-panel',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="properties-panel">
      @let n = node();
      @if (n; as node) {
        @let meta = NODE_TYPE_META[node.type];
        <div class="panel-header" [style.border-left]="'3px solid ' + (meta?.color || '#89b4fa')">
          <span class="panel-icon">{{ meta?.icon }}</span>
          <h4>{{ meta?.label || 'Node' }}</h4>
        </div>

        <div class="panel-section">
          <label class="prop-label">Name</label>
          <input class="prop-input" type="text" [ngModel]="node.label" (ngModelChange)="onLabelChange($event)" />
        </div>

        <div class="panel-section">
          <label class="prop-label">Type</label>
          <div class="prop-value">{{ meta?.label }} <span class="prop-muted">({{ node.type }})</span></div>
        </div>

        <div class="panel-section">
          <label class="prop-label">Node ID</label>
          <div class="prop-mono">{{ node.id }}</div>
        </div>

        @if (node.inputs.length > 0) {
          <div class="panel-section">
            <label class="prop-label">Inputs</label>
            @for (port of node.inputs; track port.id) {
              <div class="port-info">
                <span class="port-dot input"></span>
                <span>{{ port.name }}</span>
                <span class="prop-muted">({{ port.connected ? 'connected' : 'open' }})</span>
              </div>
            }
          </div>
        }

        @if (node.outputs.length > 0) {
          <div class="panel-section">
            <label class="prop-label">Outputs</label>
            @for (port of node.outputs; track port.id) {
              <div class="port-info">
                <span class="port-dot output"></span>
                <span>{{ port.name }}</span>
                <span class="prop-muted">({{ port.connected ? 'connected' : 'open' }})</span>
              </div>
            }
          </div>
        }

        <div class="panel-section">
          <label class="prop-label">Configuration</label>
          <div class="config-area">
            @switch (node.type) {
              @case ('CALCULATION') {
                <div class="config-field">
                  <span class="config-field-label">Operation</span>
                  <select class="prop-input" [ngModel]="node.config['operation'] || 'sum'" (ngModelChange)="onConfigChange({ ...node.config, operation: $event })">
                    <option value="sum">Sum</option>
                    <option value="average">Average</option>
                    <option value="multiply">Multiply</option>
                    <option value="divide">Divide</option>
                    <option value="subtract">Subtract</option>
                    <option value="count">Count</option>
                    <option value="custom">Custom Expression</option>
                  </select>
                </div>
              }
              @case ('CONDITION') {
                <div class="config-field">
                  <span class="config-field-label">Expression</span>
                  <input class="prop-input" type="text" placeholder="e.g. value > 10" [ngModel]="node.config['expression'] || ''" (ngModelChange)="onConfigChange({ ...node.config, expression: $event })" />
                </div>
              }
              @case ('FILTER') {
                <div class="config-field">
                  <span class="config-field-label">Criteria</span>
                  <input class="prop-input" type="text" placeholder="e.g. status === 'active'" [ngModel]="node.config['criteria'] || ''" (ngModelChange)="onConfigChange({ ...node.config, criteria: $event })" />
                </div>
              }
              @case ('GATE') {
                <div class="config-field">
                  <span class="config-field-label">Required Approvers</span>
                  <input class="prop-input" type="number" min="1" [ngModel]="node.config['requiredApprovers'] || 1" (ngModelChange)="onConfigChange({ ...node.config, requiredApprovers: +$event })" />
                </div>
              }
              @case ('APPROVAL') {
                <div class="config-field">
                  <span class="config-field-label">Required Approvers</span>
                  <input class="prop-input" type="number" min="1" [ngModel]="node.config['requiredApprovers'] || 1" (ngModelChange)="onConfigChange({ ...node.config, requiredApprovers: +$event })" />
                </div>
              }
              @case ('AI_SKILL') {
                <div class="config-field">
                  <span class="config-field-label">AI Skill</span>
                  <select class="prop-input" [ngModel]="node.config['skill'] || 'summarize'" (ngModelChange)="onConfigChange({ ...node.config, skill: $event })">
                    <option value="summarize">Summarize</option>
                    <option value="classify">Classify</option>
                    <option value="extract">Extract Data</option>
                    <option value="generate">Generate Text</option>
                    <option value="analyze">Analyze Sentiment</option>
                  </select>
                </div>
                <div class="config-field">
                  <span class="config-field-label">System Prompt</span>
                  <textarea class="prop-input prop-textarea" rows="3" placeholder="Optional..." [ngModel]="node.config['systemPrompt'] || ''" (ngModelChange)="onConfigChange({ ...node.config, systemPrompt: $event })"></textarea>
                </div>
              }
              @case ('NOTIFICATION') {
                <div class="config-field">
                  <span class="config-field-label">Channel</span>
                  <select class="prop-input" [ngModel]="node.config['channel'] || 'email'" (ngModelChange)="onConfigChange({ ...node.config, channel: $event })">
                    <option value="email">Email</option>
                    <option value="slack">Slack</option>
                    <option value="webhook">Webhook</option>
                  </select>
                </div>
              }
              @case ('EXPORT') {
                <div class="config-field">
                  <span class="config-field-label">Format</span>
                  <select class="prop-input" [ngModel]="node.config['format'] || 'docx'" (ngModelChange)="onConfigChange({ ...node.config, format: $event })">
                    <option value="docx">DOCX</option>
                    <option value="xlsx">XLSX</option>
                    <option value="pdf">PDF</option>
                  </select>
                </div>
              }
              @case ('INPUT') {
                <div class="config-field">
                  <span class="config-field-label">Source</span>
                  <select class="prop-input" [ngModel]="node.config['source'] || 'manual'" (ngModelChange)="onConfigChange({ ...node.config, source: $event })">
                    <option value="manual">Manual Entry</option>
                    <option value="api">API Call</option>
                    <option value="file">File Upload</option>
                    <option value="database">Database</option>
                  </select>
                </div>
              }
              @case ('TRANSFORM') {
                <div class="config-field">
                  <span class="config-field-label">Template</span>
                  <textarea class="prop-input prop-textarea" rows="3" placeholder="e.g. [value.name] - [value.amount]" [ngModel]="node.config['template'] || ''" (ngModelChange)="onConfigChange({ ...node.config, template: $event })"></textarea>
                </div>
              }
              @case ('AGGREGATE') {
                <div class="config-field">
                  <span class="config-field-label">Group By</span>
                  <input class="prop-input" type="text" placeholder="Field name" [ngModel]="node.config['groupBy'] || ''" (ngModelChange)="onConfigChange({ ...node.config, groupBy: $event })" />
                </div>
              }
            }
          </div>
        </div>

        <div class="panel-section">
          <label class="prop-label">Raw Config (JSON)</label>
          <textarea class="prop-input prop-textarea prop-mono" rows="4" [value]="jsonConfig()" (change)="onJsonConfigChange($event)"></textarea>
        </div>

        @if (node.type === 'CALCULATION' && node.config['operation'] === 'custom') {
          <div class="panel-section">
            <label class="prop-label">Custom Formula</label>
            <textarea class="prop-input prop-textarea prop-mono" rows="3" placeholder="e.g. (A + B) * 100 / 2" [ngModel]="node.config['formula'] || ''" (ngModelChange)="onConfigChange({ ...node.config, formula: $event })"></textarea>
          </div>
        }
      } @else {
        <div class="panel-empty">
          <div class="panel-empty-icon">⊡</div>
          <p>Select a node to edit its properties</p>
        </div>
      }
    </div>
  `,
  styles: [`
    .properties-panel {
      width: 260px;
      background: #181825;
      border-left: 1px solid #313244;
      flex-shrink: 0;
      margin-top: 44px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
    }
    .panel-header {
      padding: 0.75rem 1rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      border-bottom: 1px solid #313244;
      h4 { margin: 0; font-size: 0.85rem; font-weight: 600; }
      .panel-icon { font-size: 1rem; }
    }
    .panel-section {
      padding: 0.6rem 1rem;
      border-bottom: 1px solid #313244;
    }
    .prop-label {
      display: block;
      font-size: 0.65rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #6c7086;
      margin-bottom: 0.3rem;
    }
    .prop-input {
      width: 100%;
      padding: 0.4rem 0.5rem;
      background: #1e1e2e;
      border: 1px solid #313244;
      border-radius: 4px;
      color: #cdd6f4;
      font-size: 0.8rem;
      outline: none;
      box-sizing: border-box;
      &:focus { border-color: #89b4fa; }
    }
    .prop-textarea { resize: vertical; min-height: 50px; font-family: inherit; }
    .prop-mono { font-family: 'JetBrains Mono', 'Fira Code', monospace; font-size: 0.75rem; color: #6c7086; }
    .prop-value { font-size: 0.85rem; }
    .prop-muted { color: #6c7086; font-size: 0.75rem; }
    .port-info { display: flex; align-items: center; gap: 0.4rem; font-size: 0.8rem; margin: 0.2rem 0; }
    .port-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
    .port-dot.input { background: #89b4fa; }
    .port-dot.output { background: #a6e3a1; }
    .config-area { display: flex; flex-direction: column; gap: 0.5rem; }
    .config-field { display: flex; flex-direction: column; gap: 0.25rem; }
    .config-field-label { font-size: 0.75rem; color: #a6adc8; }
    .panel-empty {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      flex: 1; color: #6c7086; padding: 2rem; text-align: center;
      .panel-empty-icon { font-size: 2rem; margin-bottom: 0.5rem; }
      p { font-size: 0.85rem; margin: 0; }
    }
  `],
})
export class PropertiesPanelComponent {
  readonly node = input<BlueprintNode | null>(null);
  readonly labelChange = output<string>();
  readonly configChange = output<Record<string, unknown>>();

  NODE_TYPE_META = NODE_TYPE_META;

  jsonConfig = computed(() => JSON.stringify(this.node()?.config || {}, null, 2));

  onLabelChange(label: string): void {
    this.labelChange.emit(label);
  }

  onConfigChange(config: Record<string, unknown>): void {
    this.configChange.emit(config);
  }

  onJsonConfigChange(event: Event): void {
    try {
      const parsed = JSON.parse((event.target as HTMLTextAreaElement).value);
      this.configChange.emit(parsed);
    } catch { /* ignore invalid JSON */ }
  }
}
