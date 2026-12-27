import { describe, expect, it } from 'vitest';
import type { ChatLine } from '@wasnt-me/server/protocol';
import { chatNewsAfter, chatRefused, clearChat, noteChatSent, receiveChat, takeRefusedText } from './store';

const line = (id: number) => ({ id, from: 'p', name: 'P', text: 'hi', avatar: { emoji: 'x', color: 'red' } }) as unknown as ChatLine;

describe('which chat lines are news', () => {
  it('counts the history sent on joining as old, and lines after it as news', () => {
    clearChat();
    receiveChat([line(1), line(2)], true);
    expect(chatNewsAfter(0)).toBe(2);
    receiveChat([line(3)]);
    expect(chatNewsAfter(0)).toBe(2);
    // A button that appeared after line 3 came in doesn't treat it as new.
    expect(chatNewsAfter(3)).toBe(3);
  });

  it('forgets the old room history when the chat is cleared', () => {
    receiveChat([line(5)], true);
    clearChat();
    expect(chatNewsAfter(0)).toBe(0);
  });
});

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
