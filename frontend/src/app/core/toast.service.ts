import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  message: string;
  kind: 'success' | 'error' | 'info';
  action?: { label: string; run: () => void };
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private nextId = 1;

  show(message: string, kind: Toast['kind'] = 'success', opts: { action?: Toast['action']; durationMs?: number } = {}): void {
    const toast: Toast = { id: this.nextId++, message, kind, action: opts.action };
    // One toast at a time keeps the bottom of the screen clear on phones.
    this.toasts.set([toast]);
    const duration = opts.durationMs ?? (opts.action ? 8000 : 3200);
    if (duration > 0) setTimeout(() => this.dismiss(toast.id), duration);
  }

  error(message: string): void { this.show(message, 'error'); }

  dismiss(id: number): void {
    this.toasts.update(list => list.filter(t => t.id !== id));
  }
}
