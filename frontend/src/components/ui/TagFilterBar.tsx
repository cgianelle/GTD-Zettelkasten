interface TagFilterBarProps {
  tags: string[];
  activeTag: string;
  onChange: (tag: string) => void;
}

const PILL = "px-2 py-0.5 rounded text-xs transition-colors";
const PILL_ACTIVE = "bg-purple-700 text-white";
const PILL_IDLE = "bg-gray-800 text-gray-400 hover:text-gray-200";

/** "All" plus one toggle pill per tag. Renders nothing when there are no tags. */
export default function TagFilterBar({ tags, activeTag, onChange }: TagFilterBarProps) {
  if (tags.length === 0) return null;
  return (
    <div className="flex gap-2 flex-wrap mb-2" role="group" aria-label="Filter by tag" data-testid="tag-filter">
      <button
        type="button"
        onClick={() => onChange("")}
        aria-pressed={activeTag === ""}
        className={`${PILL} ${activeTag === "" ? PILL_ACTIVE : PILL_IDLE}`}
      >
        All
      </button>
      {tags.map((tag) => (
        <button
          type="button"
          key={tag}
          onClick={() => onChange(tag === activeTag ? "" : tag)}
          aria-pressed={activeTag === tag}
          data-testid={`tag-filter-${tag}`}
          className={`${PILL} ${activeTag === tag ? PILL_ACTIVE : PILL_IDLE}`}
        >
          {tag}
        </button>
      ))}
    </div>
  );
}

interface TagChipProps {
  tag: string;
  active: boolean;
  onToggle: () => void;
}

/** Small clickable tag inside a list card; clicking toggles the page's tag filter without opening the card. */
export function TagChip({ tag, active, onToggle }: TagChipProps) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-pressed={active}
      className={`text-xs px-1.5 py-0.5 rounded hover:bg-purple-800/40 transition-colors ${
        active ? "bg-purple-700 text-white" : "bg-purple-900/40 text-purple-300"
      }`}
    >
      {tag}
    </button>
  );
}
