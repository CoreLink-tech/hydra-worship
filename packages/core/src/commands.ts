import type { BibleReference } from './types.js';
export type Command = {
  type:
    | 'show-slide'
    | 'next'
    | 'previous'
    | 'blank'
    | 'logo'
    | 'go-to-reference'
    | 'load-item';
  payload?: unknown;
};
export type Suggestion = {
  type: 'go-to-reference' | 'load-item';
  reference?: BibleReference;
  confidence: number;
  source: string;
};
export type CommandHandler = (c: Command) => void;
export class CommandController {
  private handler: CommandHandler;
  constructor(handler: CommandHandler) {
    this.handler = handler;
  }
  dispatch(c: Command) {
    this.handler(c);
  }
  confirm(s: Suggestion) {
    this.dispatch({ type: s.type, payload: s.reference });
  }
}
