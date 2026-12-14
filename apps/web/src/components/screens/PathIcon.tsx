/**
 * One Phosphor icon drawn from a single copied path, in the one weight a screen uses. Importing
 * the Phosphor component instead ships all six weights of it (thin to duotone) with the page: the
 * start page, the case loader and the dead-end screens are the first things a phone downloads.
 * To add one, copy the weight's path from @phosphor-icons/react/dist/defs/<Name>.es.js.
 */
export function PathIcon({ d, className, size = '1em' }: { d: string; className?: string; size?: number | string }) {
  return (
    <svg aria-hidden xmlns="http://www.w3.org/2000/svg" width={size} height={size} fill="currentColor" viewBox="0 0 256 256" className={className}>
      <path d={d} />
    </svg>
  );
}
