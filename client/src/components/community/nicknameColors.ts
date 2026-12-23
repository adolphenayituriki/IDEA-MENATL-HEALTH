// Solid circles with a white letter, and the matching colour for the name in a chat bubble.
export const solidColors = ['bg-blue-700', 'bg-green-800', 'bg-gold-800', 'bg-rose-500', 'bg-navy-500'];
const nameColors = ['text-blue-700', 'text-green-800', 'text-gold-800', 'text-rose-600', 'text-navy-500'];

export const colorIndex = (alias: string) => [...alias].reduce((sum, char) => sum + char.charCodeAt(0), 0) % solidColors.length;

/** The colour of a nickname in chat, so the same person always reads in the same colour. */
export const nameColor = (alias: string): string => nameColors[colorIndex(alias)];
