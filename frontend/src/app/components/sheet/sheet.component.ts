import {
  AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, HostListener, Input, OnDestroy, Output, ViewChild,
} from '@angular/core';

let sheetSeq = 0;

/**
 * Modal bottom sheet (phone) / centred dialog (≥ 640px).
 * Render it with @if; it focuses itself on open, restores focus on close,
 * closes on Escape or backdrop tap, and locks page scroll while open.
 */
@Component({
  selector: 'app-sheet',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="backdrop" (click)="closed.emit()"></div>
    <section #panel class="panel" role="dialog" aria-modal="true" [attr.aria-labelledby]="titleId" tabindex="-1">
      <div class="grabber" aria-hidden="true"></div>
      <header class="head">
        <div class="titles">
          @if (eyebrow) { <p class="eyebrow">{{ eyebrow }}</p> }
          <h2 [id]="titleId">{{ title }}</h2>
        </div>
        <button type="button" class="close" (click)="closed.emit()" aria-label="Close">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
        </button>
      </header>
      <div class="body"><ng-content></ng-content></div>
    </section>
  `,
  styles: [`
    :host { position: fixed; inset: 0; z-index: 100; display: flex; align-items: flex-end; justify-content: center; }
    .backdrop { position: absolute; inset: 0; background: rgba(2, 6, 23, .55); backdrop-filter: blur(2px); animation: fade .2s ease-out; }
    .panel {
      position: relative; width: 100%; max-height: 92dvh; overflow: auto; overscroll-behavior: contain;
      background: var(--surface); color: var(--ink);
      border-radius: 24px 24px 0 0; box-shadow: var(--shadow-lg);
      padding: 8px 20px calc(20px + var(--safe-bottom));
      animation: up .28s var(--ease);
    }
    .panel:focus { outline: none; }
    .grabber { width: 40px; height: 5px; border-radius: 3px; background: var(--line); margin: 2px auto 10px; }
    .head { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 14px; }
    .titles { flex: 1; min-width: 0; }
    .eyebrow { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--brand); }
    h2 { font-size: 19px; font-weight: 750; letter-spacing: -.01em; }
    .close { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--muted); flex: none; }
    .close:hover { color: var(--ink); }
    @media (min-width: 640px) {
      :host { align-items: center; padding: 24px; }
      .panel { max-width: 440px; border-radius: 24px; padding: 20px 24px 24px; animation: pop .22s var(--ease); }
      .grabber { display: none; }
    }
    @keyframes fade { from { opacity: 0; } }
    @keyframes up { from { transform: translateY(100%); } }
    @keyframes pop { from { transform: translateY(8px) scale(.98); opacity: 0; } }
  `],
})
export class SheetComponent implements AfterViewInit, OnDestroy {
  @Input({ required: true }) title!: string;
  @Input() eyebrow = '';
  @Output() closed = new EventEmitter<void>();
  @ViewChild('panel', { static: true }) panel!: ElementRef<HTMLElement>;

  readonly titleId = `sheet-title-${++sheetSeq}`;
  private returnFocus: HTMLElement | null = null;
  private prevOverflow = '';

  ngAfterViewInit(): void {
    this.returnFocus = document.activeElement as HTMLElement | null;
    this.prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    this.panel.nativeElement.focus();
  }

  ngOnDestroy(): void {
    document.body.style.overflow = this.prevOverflow;
    this.returnFocus?.focus?.();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closed.emit();
  }
}
