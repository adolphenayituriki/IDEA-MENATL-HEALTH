import { describe, expect, it } from 'vitest';
import { titleFromMessage } from '../src/routes/chat.js';

describe('titleFromMessage', () => {
  it('keeps short messages as they are', () => {
    expect(titleFromMessage('  I feel anxious about exams.  ')).toBe('I feel anxious about exams.');
  });

  it('uses only the first line', () => {
    expect(titleFromMessage('Feeling lonely\nI moved to Kigali last month')).toBe('Feeling lonely');
  });

  it('cuts long messages at a word boundary and adds an ellipsis', () => {
    const title = titleFromMessage('I think the pressure comes from my family expecting top marks every single term');
    expect(title.length).toBeLessThanOrEqual(49);
    expect(title.endsWith('…')).toBe(true);
    expect(title).toBe('I think the pressure comes from my family…');
  });
});
