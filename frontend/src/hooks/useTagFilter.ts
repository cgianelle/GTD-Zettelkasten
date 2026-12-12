import { useMemo, useState } from "react";

interface Tagged {
  tags: string[];
}

/** Client-side tag filtering: the distinct sorted tags, the active tag, and the items that match it. */
export function useTagFilter<T extends Tagged>(items: T[]) {
  const [activeTag, setActiveTag] = useState("");

  const allTags = useMemo(() => [...new Set(items.flatMap((item) => item.tags))].sort(), [items]);
  const visible = useMemo(
    () => (activeTag ? items.filter((item) => item.tags.includes(activeTag)) : items),
    [items, activeTag]
  );
  const toggleTag = (tag: string) => setActiveTag((current) => (current === tag ? "" : tag));

  return { allTags, visible, activeTag, setActiveTag, toggleTag };
}
