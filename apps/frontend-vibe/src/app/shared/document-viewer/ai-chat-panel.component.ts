import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { TextareaModule } from 'primeng/textarea';
import { Subscription } from 'rxjs';
import {
  ChatMessage,
  Suggestion,
  AiContext,
  AiResponse,
} from './document-viewer.models';
import { DocumentViewerService } from './document-viewer.service';

@Component({
  selector: 'app-ai-chat-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DrawerModule,
    TextareaModule,
  ],
  template: `
    <p-drawer
      [(visible)]="visible"
      [style]="{ width: '380px' }"
      position="right"
      [closable]="false"
      [modal]="false"
      [blockScroll]="false"
      (onHide)="onHide()"
    >
      <div class="ai-panel">
        <div class="ai-panel-header">
          <div class="ai-avatar">AI</div>
          <h3>AI Assistant</h3>
          <button
            pButton
            icon="pi pi-times"
            class="p-button-rounded p-button-text p-button-sm ai-panel-close"
            (click)="closePanel()"
          ></button>
        </div>

        @if (context) {
          <div class="ai-context-bar">
            <span class="context-label">Analyzing: </span>{{ context.label }}
          </div>
        }

        <div class="ai-messages" #messagesContainer>
          @if (messages.length === 0) {
            <div class="ai-welcome">
              <div class="welcome-icon">
                <i class="pi pi-wave-pulse"></i>
              </div>
              <p>Select any cell or paragraph in the document to analyze it, or type a question below.</p>
              <div class="welcome-hints">
                <span>Try asking:</span>
                <button
                  pButton
                  label="Explain this value"
                  class="p-button-text p-button-sm"
                  (click)="sendQuickQuery('explain')"
                ></button>
                <button
                  pButton
                  label="Suggest improvements"
                  class="p-button-text p-button-sm"
                  (click)="sendQuickQuery('improve')"
                ></button>
              </div>
            </div>
          }

          @for (msg of messages; track msg.id) {
            <div class="ai-message" [class.user]="msg.role === 'user'">
              <div
                class="msg-avatar"
                [class.user-avatar]="msg.role === 'user'"
                [class.ai-avatar]="msg.role === 'ai'"
              >
                {{ msg.role === 'user' ? 'U' : 'AI' }}
              </div>
              <div
                class="msg-bubble"
                [class.user-bubble]="msg.role === 'user'"
                [class.ai-bubble]="msg.role === 'ai'"
              >
                <p [innerHTML]="msg.text"></p>
                @if (msg.suggestions && msg.suggestions.length > 0) {
                  <div class="ai-suggestions">
                    @for (sug of msg.suggestions; track sug.id) {
                      <div class="suggestion-card">
                        <div class="sug-content">
                          <div class="sug-title">{{ sug.title }}</div>
                          <div class="sug-desc">{{ sug.description }}</div>
                        </div>
                        <div class="sug-actions">
                          <button
                            pButton
                            icon="pi pi-check"
                            class="p-button-rounded p-button-text p-button-xs"
                            (click)="applySuggestion(sug)"
                          ></button>
                          <button
                            pButton
                            icon="pi pi-thumbs-up"
                            class="p-button-rounded p-button-text p-button-xs"
                            [class.feedback-given]="sug.rating === 1"
                            (click)="rateSuggestion(sug, 1)"
                          ></button>
                          <button
                            pButton
                            icon="pi pi-thumbs-down"
                            class="p-button-rounded p-button-text p-button-xs"
                            [class.feedback-given]="sug.rating === 0"
                            (click)="rateSuggestion(sug, 0)"
                          ></button>
                        </div>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>
          }

          @if (loading) {
            <div class="ai-message">
              <div class="msg-avatar ai-avatar">AI</div>
              <div class="msg-bubble ai-bubble">
                <div class="typing-indicator">
                  <span></span><span></span><span></span>
                </div>
              </div>
            </div>
          }
        </div>

        <div class="ai-input-area">
          <div class="input-row">
            <textarea
              pTextarea
              [(ngModel)]="queryText"
              [rows]="2"
              placeholder="Ask about this content..."
              (keydown.enter)="!shiftPressed && sendQuery()"
              (keydown.shift.enter)="shiftPressed = true"
              (keyup.enter)="shiftPressed = false"
            ></textarea>
            <button
              pButton
              icon="pi pi-send"
              [loading]="loading"
              [disabled]="!queryText.trim()"
              (click)="sendQuery()"
            ></button>
          </div>
        </div>
      </div>
    </p-drawer>
  `,
  styles: [`
    :host ::ng-deep {
      .p-drawer {
        background: #eff1f5;
        border-left: 1px solid #ccd0da;
      }
      .p-drawer-content {
        padding: 0;
        height: 100%;
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }
      [pTextarea] {
        background: #e6e9ef;
        border-color: #ccd0da;
        color: #4c4f69;
        font-size: 0.8rem;
        width: 100%;
        border-radius: 6px;
        padding: 0.5rem;
      }
      [pTextarea]:focus {
        border-color: #1e66f5;
        outline: none;
      }

      .p-button.p-button-text {
        color: #9ca0b0;
      }
      .p-button.p-button-text:hover {
        color: #4c4f69;
        background: rgba(137, 180, 250, 0.1);
      }

      .feedback-given {
        color: #1e66f5 !important;
      }
    }

    .ai-panel {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .ai-panel-header {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem;
      border-bottom: 1px solid #ccd0da;
      flex-shrink: 0;

      .ai-avatar {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: linear-gradient(135deg, #1e66f5, #8839ef);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.75rem;
        color: #eff1f5;
        font-weight: 700;
        flex-shrink: 0;
      }

      h3 {
        margin: 0;
        font-size: 0.9rem;
        font-weight: 600;
        color: #4c4f69;
      }

      .ai-panel-close {
        margin-left: auto;
      }
    }

    .ai-context-bar {
      padding: 0.5rem 0.75rem;
      background: rgba(137, 180, 250, 0.08);
      border-bottom: 1px solid #ccd0da;
      font-size: 0.78rem;
      color: #9ca0b0;
      flex-shrink: 0;

      .context-label {
        font-weight: 600;
        color: #1e66f5;
      }
    }

    .ai-messages {
      flex: 1;
      overflow-y: auto;
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .ai-message {
      display: flex;
      gap: 0.5rem;

      &.user {
        flex-direction: row-reverse;
      }

      .msg-avatar {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.65rem;
        font-weight: 700;

        &.user-avatar {
          background: #ccd0da;
          color: #4c4f69;
        }

        &.ai-avatar {
          background: linear-gradient(135deg, #1e66f5, #8839ef);
          color: #eff1f5;
        }
      }

      .msg-bubble {
        max-width: 85%;
        padding: 0.5rem 0.75rem;
        border-radius: 8px;
        font-size: 0.8rem;
        line-height: 1.45;

        &.user-bubble {
          background: #1e66f5;
          color: #eff1f5;
          border-bottom-right-radius: 2px;
        }

        &.ai-bubble {
          background: #e6e9ef;
          color: #4c4f69;
          border: 1px solid #ccd0da;
          border-bottom-left-radius: 2px;
        }

        p {
          margin: 0 0 0.5rem;

          &:last-child {
            margin-bottom: 0;
          }
        }
      }
    }

    .ai-suggestions {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      margin-top: 0.5rem;
    }

    .suggestion-card {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.4rem 0.5rem;
      background: rgba(137, 180, 250, 0.06);
      border: 1px solid rgba(137, 180, 250, 0.15);
      border-radius: 6px;
      cursor: default;
      transition: background 0.15s;

      &:hover {
        background: rgba(137, 180, 250, 0.1);
      }

      .sug-content {
        flex: 1;
        min-width: 0;
      }

      .sug-title {
        font-weight: 600;
        font-size: 0.78rem;
        color: #4c4f69;
      }

      .sug-desc {
        font-size: 0.72rem;
        color: #9ca0b0;
        margin-top: 1px;
      }

      .sug-actions {
        display: flex;
        gap: 0.25rem;
        flex-shrink: 0;
      }
    }

    .ai-input-area {
      padding: 0.75rem;
      border-top: 1px solid #ccd0da;
      flex-shrink: 0;

      .input-row {
        display: flex;
        gap: 0.5rem;
        align-items: flex-end;
      }

      textarea {
        flex: 1;
        resize: none;
      }
    }

    .ai-welcome {
      text-align: center;
      padding: 1.5rem 1rem;
      color: #9ca0b0;
      font-size: 0.8rem;
      line-height: 1.5;

      .welcome-icon {
        font-size: 2rem;
        margin-bottom: 0.75rem;
        color: #1e66f5;
        opacity: 0.5;
      }

      .welcome-hints {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.25rem;
        margin-top: 1rem;

        span {
          font-size: 0.72rem;
          color: #9ca0b0;
          margin-bottom: 0.25rem;
        }
      }
    }

    .typing-indicator {
      display: flex;
      gap: 0.3rem;
      padding: 0.25rem 0;

      span {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #9ca0b0;
        animation: typing 1.4s infinite;

        &:nth-child(2) { animation-delay: 0.2s; }
        &:nth-child(3) { animation-delay: 0.4s; }
      }
    }

    @keyframes typing {
      0%, 60%, 100% { opacity: 0.3; transform: translateY(0); }
      30% { opacity: 1; transform: translateY(-4px); }
    }
  `],
})
export class AiChatPanelComponent implements OnInit, OnDestroy {
  @Input() visible = false;
  @Input() context: AiContext | null = null;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() suggestionApplied = new EventEmitter<Suggestion>();
  @Output() suggestionRated = new EventEmitter<{ suggestion: Suggestion; rating: number }>();

  messages: ChatMessage[] = [];
  queryText = '';
  loading = false;
  shiftPressed = false;

  private subs: Subscription[] = [];

  constructor(private viewerService: DocumentViewerService) {}

  ngOnInit(): void {}

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  onHide(): void {
    this.visible = false;
    this.visibleChange.emit(false);
  }

  closePanel(): void {
    this.onHide();
  }

  sendQuery(): void {
    const text = this.queryText.trim();
    if (!text || this.loading) return;

    this.addUserMessage(text);
    this.queryText = '';
    this.simulateAiResponse(text);
  }

  sendQuickQuery(type: string): void {
    this.queryText = type;
    this.sendQuery();
  }

  applySuggestion(suggestion: Suggestion): void {
    suggestion.accepted = true;
    this.suggestionApplied.emit(suggestion);
    this.addUserMessage(`Applied: ${suggestion.title}`);
  }

  rateSuggestion(suggestion: Suggestion, rating: number): void {
    suggestion.rating = rating;
    this.suggestionRated.emit({ suggestion, rating });
    this.viewerService.submitFeedback(suggestion.id, rating, '').subscribe();
  }

  private addUserMessage(text: string): void {
    this.messages.push({
      id: `msg-${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date(),
    });
  }

  private simulateAiResponse(query: string): void {
    this.loading = true;

    this.viewerService
      .analyzeContent(
        this.context
          ? { text: this.context.content }
          : { text: query },
        query,
      )
      .subscribe({
        next: (response: AiResponse) => {
          this.messages.push({
            id: `msg-${Date.now()}`,
            role: 'ai',
            text: response.message,
            suggestions: response.suggestions,
            timestamp: new Date(),
          });
          this.loading = false;
        },
        error: () => {
          this.messages.push({
            id: `msg-${Date.now()}`,
            role: 'ai',
            text: 'Sorry, I encountered an error analyzing this content. Please try again.',
            timestamp: new Date(),
          });
          this.loading = false;
        },
      });
  }
}
