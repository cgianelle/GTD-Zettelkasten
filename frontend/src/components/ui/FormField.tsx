import { ReactNode, useId } from "react";

interface FormFieldProps {
  label: string;
  /** Render prop: receives the generated id so the control can be bound to its label. */
  children: (controlId: string) => ReactNode;
  className?: string;
}

/** A label permanently bound to its control (`htmlFor`/`id`), for screen readers and test queries alike. */
export default function FormField({ label, children, className }: FormFieldProps) {
  const controlId = useId();
  return (
    <div className={className}>
      <label htmlFor={controlId} className="block text-xs text-gray-400 mb-1">
        {label}
      </label>
      {children(controlId)}
    </div>
  );
}
