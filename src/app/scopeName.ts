import type { Scope } from '../core/model';
import type { Messages } from '../messages/messages';

export function scopeName({ name }: Scope, { useCases }: Pick<Messages, 'useCases'>): string {
  return name ?? useCases;
}
