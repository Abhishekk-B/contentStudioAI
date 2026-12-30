/**
 * Lightweight class name merger. Filters out falsy values and joins classes cleanly.
 */
export function cn(...inputs) {
  return inputs
    .flat(Infinity)
    .filter((item) => typeof item === 'string' && item.trim().length > 0)
    .join(' ')
}
