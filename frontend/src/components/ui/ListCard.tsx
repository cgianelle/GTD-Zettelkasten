import { ReactNode } from "react";

interface ListCardProps {
  /** Entity id, exposed as data-id so tests and scripts can find the row without relying on text. */
  entityId: string;
  testId: string;
  children: ReactNode;
  className?: string;
}

/**
 * A card whose whole surface activates through one real button (see CardActivator).
 * Other interactive children must be wrapped in `.relative.z-10` (use CardAction) to stay clickable.
 */
export default function ListCard({ entityId, testId, children, className = "" }: ListCardProps) {
  return (
    <div
      data-testid={testId}
      data-id={entityId}
      className={`card relative hover:border-gray-600 transition-colors ${className}`}
    >
      {children}
    </div>
  );
}

interface CardActivatorProps {
  onActivate: () => void;
  children: ReactNode;
  className?: string;
  label?: string;
}

/** Keyboard- and screen-reader-accessible primary action; its ::after stretches over the whole card. */
export function CardActivator({ onActivate, children, className = "", label }: CardActivatorProps) {
  return (
    <button
      type="button"
      onClick={onActivate}
      aria-label={label}
      className={`text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-blue-500 focus-visible:after:rounded-xl ${className}`}
    >
      {children}
    </button>
  );
}

/** Wrapper that lifts secondary controls above the stretched activator. */
export function CardAction({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`relative z-10 ${className}`}>{children}</span>;
}
