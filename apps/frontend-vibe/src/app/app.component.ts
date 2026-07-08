import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <div class="app-layout app-dark">
      <header class="app-header">
        <h1>Elcathon</h1>
        <span class="app-subtitle">Offer Engine</span>
      </header>
      <main class="app-content">
        <router-outlet />
      </main>
    </div>
  `,
})
export class AppComponent {}
