import { MESSAGE, type ChatMessage } from "@church/shared";

/** What delivery needs from a Colyseus `Client`, so tests can use plain fakes. */
export interface ChatRecipient {
  sessionId: string;
  send(type: string, message: unknown): void;
}

/**
 * Decides who receives a message from `sender`. Spec 17 passes a predicate that skips players
 * who muted or blocked the sender; until then everyone, the sender included, gets it.
 */
export type RecipientFilter<C extends ChatRecipient = ChatRecipient> = (
  recipient: C,
  sender: C,
) => boolean;

const everyone: RecipientFilter = () => true;

/** The clients that receive a message from `sender`. */
export function chatRecipients<C extends ChatRecipient>(
  clients: readonly C[],
  sender: C,
  filter: RecipientFilter<C> = everyone,
): C[] {
  return clients.filter((client) => filter(client, sender));
}

/**
 * The one place a chat message leaves the server. The text must already have passed the guard
 * and the word filter (invariant 2). Returns how many clients were sent to.
 */
export function deliverChat<C extends ChatRecipient>(
  clients: readonly C[],
  sender: C,
  payload: ChatMessage,
  filter: RecipientFilter<C> = everyone,
): number {
  const recipients = chatRecipients(clients, sender, filter);
  for (const client of recipients) client.send(MESSAGE.chatMessage, payload);
  return recipients.length;
}
