import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ApiService, Stream } from '../../services/api.service';
import { TableRowSelectEvent } from 'primeng/table';

@Component({
  selector: 'app-stream-list',
  standalone: true,
  imports: [CommonModule, TableModule, TagModule],
  template: `
    <div class="stream-list">
      <h2>Offer Streams</h2>
      <p-table
        [value]="streams"
        [loading]="loading"
        [paginator]="true"
        [rows]="20"
        [rowsPerPageOptions]="[10, 20, 50]"
        selectionMode="single"
        (onRowSelect)="onRowSelect($event)"
        styleClass="p-datatable-striped"
      >
        <ng-template pTemplate="header">
          <tr>
            <th pSortableColumn="name">Name <p-sortIcon field="name" /></th>
            <th pSortableColumn="domainKey">
              Domain <p-sortIcon field="domainKey" />
            </th>
            <th pSortableColumn="version">
              Version <p-sortIcon field="version" />
            </th>
            <th pSortableColumn="status">
              Status <p-sortIcon field="status" />
            </th>
          </tr>
        </ng-template>
        <ng-template pTemplate="body" let-stream>
          <tr [pSelectableRow]="stream" class="cursor-pointer">
            <td>{{ stream.name }}</td>
            <td>{{ stream.domainKey }}</td>
            <td>{{ stream.version }}</td>
            <td>
              <p-tag
                [value]="stream.status"
                [severity]="getStatusSeverity(stream.status)"
              />
            </td>
          </tr>
        </ng-template>
        <ng-template pTemplate="emptymessage">
          <tr>
            <td colspan="4" class="text-center p-4">
              {{ loading ? 'Loading...' : 'No streams found.' }}
            </td>
          </tr>
        </ng-template>
      </p-table>
    </div>
  `,
  styles: [
    `
      .stream-list {
        max-width: 1200px;
        margin: 0 auto;
      }
      .stream-list h2 {
        margin: 0 0 1rem 0;
        font-weight: 600;
        font-size: 1.5rem;
      }
      .cursor-pointer {
        cursor: pointer;
      }
    `,
  ],
})
export class StreamListComponent implements OnInit {
  streams: Stream[] = [];
  loading = true;

  constructor(
    private api: ApiService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.api.getStreams().subscribe({
      next: (data) => {
        this.streams = data;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      },
    });
  }

  onRowSelect(event: TableRowSelectEvent<Stream>): void {
    const data = event.data;
    if (data && !Array.isArray(data)) {
      this.router.navigate(['/stream', data.key]);
    }
  }

  getStatusSeverity(
    status: string,
  ): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (status?.toLowerCase()) {
      case 'active':
        return 'success';
      case 'inactive':
        return 'warn';
      case 'draft':
        return 'info';
      case 'archived':
        return 'secondary';
      default:
        return 'info';
    }
  }
}
