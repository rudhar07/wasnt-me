import { describe, expect, it } from 'vitest';
import { chatRefused, clearChat, noteChatSent, takeRefusedText } from './store';

describe('chat message turned down by the server', () => {
  it('offers the refused message back once', () => {
    clearChat();
    noteChatSent('it was the butler');
    chatRefused();
    expect(takeRefusedText()).toBe('it was the butler');
    expect(takeRefusedText()).toBeNull();
  });

  it('never offers back a message that went through', () => {
    clearChat();
    noteChatSent('first');
    chatRefused();
    takeRefusedText();
    noteChatSent('second, sent fine');
    expect(takeRefusedText()).toBeNull();
  });
});
