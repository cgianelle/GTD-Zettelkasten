import { useState, useRef, useEffect } from "react";

interface SuggestionItem {
  value: string;
  label: string;
  sublabel?: string;
}

interface ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  items: SuggestionItem[];
  id?: string;
  testId?: string;
}

export default function Combobox({ value, onChange, placeholder = "Search...", items, id, testId }: ComboboxProps) {
  const [input, setInput] = useState(value);
  const [showDropdown, setShowDropdown] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Keep local input in sync when value changes externally
  useEffect(() => {
    setInput(value);
  }, [value]);

  const filtered = items
    .filter((item) => {
      if (!input.trim()) return true;
      const q = input.toLowerCase();
      return (
        item.value.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.sublabel?.toLowerCase().includes(q)
      );
    })
    .slice(0, 10);

  const select = (item: SuggestionItem) => {
    onChange(item.value);
    setInput(item.value);
    setShowDropdown(false);
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
        // Reset input to last committed value if user didn't pick one
        setInput(value);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [value]);

  return (
    <div className="relative" ref={containerRef}>
      <input
        id={id}
        data-testid={testId}
        type="text"
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          onChange(e.target.value);
          setShowDropdown(true);
        }}
        onFocus={() => setShowDropdown(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setShowDropdown(false);
            setInput(value);
          }
          if (e.key === "Enter") {
            e.preventDefault();
            if (filtered.length === 1) select(filtered[0]);
            else setShowDropdown(false);
          }
        }}
        placeholder={placeholder}
        className="input w-full"
        autoComplete="off"
      />
      {showDropdown && filtered.length > 0 && (
        <ul className="absolute z-20 top-full mt-1 left-0 right-0 bg-gray-800 border border-gray-700 rounded shadow-lg max-h-56 overflow-y-auto">
          {filtered.map((item) => (
            <li
              key={item.value}
              onMouseDown={(e) => { e.preventDefault(); select(item); }}
              className="px-3 py-2 hover:bg-gray-700 cursor-pointer"
            >
              <span className="text-xs font-mono text-blue-400">{item.label}</span>
              {item.sublabel && (
                <p className="text-xs text-gray-400 mt-0.5 truncate">{item.sublabel}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
