import { createContext, use } from 'react';
import type { Messages } from '../messages/messages';

export const MessagesContext = createContext<Messages | null>(null);

export function useMessages(): Messages {
  const value = use(MessagesContext);
  if (!value) throw new Error('MessagesContext の外で使っています');
  return value;
}
