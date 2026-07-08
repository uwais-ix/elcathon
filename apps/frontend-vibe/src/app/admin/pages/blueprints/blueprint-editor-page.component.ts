import { Component, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BlueprintEditorComponent } from '../../../shared/blueprint-editor/blueprint-editor.component';
import { BlueprintService } from '../../../shared/blueprint-editor/blueprint.service';
import { BlueprintGraph } from '../../../shared/blueprint-editor/blueprint.models';

@Component({
  selector: 'app-blueprint-editor-page',
  standalone: true,
  imports: [BlueprintEditorComponent],
  template: `
    <app-blueprint-editor
      [blueprintId]="blueprintId()"
      (graphSaved)="onGraphSaved($event)"
    />
  `,
})
export class AdminBlueprintEditorPageComponent {
  blueprintId = signal<string | null>(null);

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private service: BlueprintService,
  ) {
    this.blueprintId.set(this.route.snapshot.paramMap.get('id'));
  }

  onGraphSaved(graph: BlueprintGraph): void {
    this.router.navigate(['/admin', 'blueprints']);
  }
}
