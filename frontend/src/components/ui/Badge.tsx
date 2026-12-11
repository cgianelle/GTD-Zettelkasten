const STATUS_COLORS: Record<string, string> = {
  "planning": "bg-gray-700 text-gray-300",
  "in-progress": "bg-blue-900 text-blue-300",
  "blocked": "bg-red-900 text-red-300",
  "paused": "bg-yellow-900 text-yellow-300",
  "completed": "bg-green-900 text-green-300",
  "abandoned": "bg-gray-800 text-gray-500",
  "open": "bg-blue-900 text-blue-300",
  "received": "bg-green-900 text-green-300",
  "removed": "bg-gray-800 text-gray-500",
  "active": "bg-blue-900 text-blue-300",
  "promoted": "bg-purple-900 text-purple-300",
  "processed": "bg-green-900 text-green-300",
  "never-ending": "bg-indigo-900 text-indigo-300",
};

interface BadgeProps {
  label: string;
  className?: string;
}

export default function Badge({ label, className = "" }: BadgeProps) {
  const colorClass = STATUS_COLORS[label.toLowerCase()] ?? "bg-gray-700 text-gray-300";
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium capitalize ${colorClass} ${className}`}>
      {label}
    </span>
  );
}
