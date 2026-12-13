import { useState, useRef, useEffect } from "react";

interface SuggestionItem {
  value: string;
  label: string;
  sublabel?: string;
}

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  suggestionItems?: SuggestionItem[];
  /** Id for the text input, so a <label htmlFor> can target it. */
  id?: string;
  testId?: string;
}

export default function TagInput({ value, onChange, placeholder = "Add item...", suggestions, suggestionItems, id, testId }: TagInputProps) {
  const [input, setInput] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Normalise both prop shapes into SuggestionItem[]
  const allItems: SuggestionItem[] = suggestionItems
    ?? suggestions?.map((s) => ({ value: s, label: s }))
    ?? [];

  const filtered = input.trim()
    ? allItems.filter(
        (s) =>
          (s.label.toLowerCase().includes(input.toLowerCase()) ||
            s.sublabel?.toLowerCase().includes(input.toLowerCase()) ||
            s.value.toLowerCase().includes(input.toLowerCase())) &&
          !value.includes(s.value)
      ).slice(0, 8)
    : [];

  const add = (val: string = input) => {
    const trimmed = val.trim();
    if (trimmed && !value.includes(trimmed)) {
      onChange([...value, trimmed]);
    }
    setInput("");
    setShowSuggestions(false);
  };

  const remove = (tag: string) => onChange(value.filter((t) => t !== tag));

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-700 rounded text-xs text-gray-200"
          >
            {tag}
            <button
              type="button"
              onClick={() => remove(tag)}
              aria-label={`Remove ${tag}`}
              className="text-gray-400 hover:text-gray-100"
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <div className="relative flex gap-2" ref={containerRef}>
        <div className="relative flex-1">
          <input
            id={id}
            data-testid={testId}
            type="text"
            value={input}
            onChange={(e) => { setInput(e.target.value); setShowSuggestions(true); }}
            onFocus={() => setShowSuggestions(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); add(); }
              if (e.key === "Escape") setShowSuggestions(false);
            }}
            placeholder={placeholder}
            className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500"
          />
          {showSuggestions && filtered.length > 0 && (
            <ul className="absolute z-20 top-full mt-1 left-0 right-0 bg-gray-800 border border-gray-700 rounded shadow-lg max-h-56 overflow-y-auto">
              {filtered.map((s) => (
                <li
                  key={s.value}
                  onMouseDown={(e) => { e.preventDefault(); add(s.value); }}
                  className="px-3 py-2 hover:bg-gray-700 cursor-pointer"
                >
                  <span className="text-xs font-mono text-blue-400">{s.label}</span>
                  {s.sublabel && (
                    <p className="text-xs text-gray-400 mt-0.5 truncate">{s.sublabel}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        <button
          type="button"
          onClick={() => add()}
          data-testid={testId ? `${testId}-add` : undefined}
          className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded text-sm text-gray-200"
        >
          Add
        </button>
      </div>
    </div>
  );
}
