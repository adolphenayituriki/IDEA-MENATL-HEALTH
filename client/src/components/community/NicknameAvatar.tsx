import { colorIndex, solidColors } from './nicknameColors';

const softColors = [
  'bg-blue-100 text-blue-800',
  'bg-green-100 text-green-800',
  'bg-gold-100 text-gold-800',
  'bg-rose-100 text-rose-800',
  'bg-navy-100 text-navy-800'
];

const sizes = { sm: 'h-7 w-7 text-xs', md: 'h-9 w-9 text-sm', lg: 'h-12 w-12 text-lg' } as const;

/** Colour comes from the nickname so the same nickname always looks the same. */
export function NicknameAvatar({ alias, size = 'md', solid = false }: { alias: string; size?: keyof typeof sizes; solid?: boolean }) {
  const index = colorIndex(alias);
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${sizes[size]} ${solid ? `${solidColors[index]} text-white` : softColors[index]}`}
    >
      {alias.charAt(0).toUpperCase()}
    </span>
  );
}
