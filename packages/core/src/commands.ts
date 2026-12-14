import type { BibleReference } from './types.js';

export type GoLivePayload = { slideId: string };
export type ClearPayload = { reason?: 'operator' | 'navigation' | 'system' };
export type Command =
  | { type: 'show-slide'; payload: { slideId: string } }
  | { type: 'next' }
  | { type: 'previous' }
  | { type: 'blank' }
  | { type: 'logo' }
  | { type: 'go-to-reference'; payload: BibleReference }
  | { type: 'load-item'; payload: { itemId: string } }
  | { type: 'go-live'; payload: GoLivePayload }
  | { type: 'clear'; payload: ClearPayload };

export type Suggestion = {
  type: 'go-to-reference' | 'load-item';
  reference?: BibleReference;
  confidence: number;
  source: string;
};

export type CommandHandler = (command: Command) => void;

export class CommandController {
  private handler: CommandHandler;

  constructor(handler: CommandHandler = () => undefined) {
    this.handler = handler;
  }

  setHandler(handler: CommandHandler): void {
    this.handler = handler;
  }

  dispatch(command: Command): void {
    this.handler(command);
  }

  confirm(suggestion: Suggestion): void {
    if (suggestion.type === 'go-to-reference' && suggestion.reference) {
      this.dispatch({ type: suggestion.type, payload: suggestion.reference });
    }
  }

  goLive(payload: GoLivePayload): void {
    this.dispatch({ type: 'go-live', payload });
  }

  clear(payload: ClearPayload = {}): void {
    this.dispatch({ type: 'clear', payload });
  }
}
