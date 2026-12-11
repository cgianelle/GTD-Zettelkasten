import { useState } from "react";
import { useNavigate } from "react-router-dom";

const PREFIX_ROUTES: Record<string, string> = {
  p: "/projects",
  wg: "/projects",
  a: "/actions",
  w: "/waiting-for",
  iss: "/issues",
};

function getRoute(id: string): string | null {
  const match = id.match(/^([a-z]+)\d+$/);
  if (!match) return null;
  return PREFIX_ROUTES[match[1]] ?? null;
}

interface IDChipProps {
  id: string;
  clickable?: boolean;
}

export default function IDChip({ id, clickable = true }: IDChipProps) {
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();
  const route = getRoute(id);

  const handleClick = () => {
    if (clickable && route) {
      navigate(`${route}/${encodeURIComponent(id)}`);
    }
  };

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Fallback for environments without clipboard API access
      const el = document.createElement("textarea");
      el.value = id;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-medium bg-gray-800 border border-gray-700 ${
        clickable && route ? "cursor-pointer hover:bg-gray-700" : ""
      }`}
      onClick={handleClick}
    >
      {id}
      <button
        onClick={handleCopy}
        className="text-gray-500 hover:text-gray-300 transition-colors"
        title="Copy ID"
      >
        {copied ? "✓" : "⎘"}
      </button>
    </span>
  );
}
