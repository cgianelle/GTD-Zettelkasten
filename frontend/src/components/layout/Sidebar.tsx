import { NavLink, Link } from "react-router-dom";
import { useFavorites } from "../../hooks/useFavorites";
import { useProjects } from "../../hooks/useProjects";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: "⊞" },
  { to: "/inbox", label: "Inbox", icon: "📥" },
  { to: "/projects", label: "Projects", icon: "📁" },
  { to: "/working-groups", label: "Working Groups", icon: "👥" },
  { to: "/actions", label: "Next Actions", icon: "✅" },
  { to: "/waiting-for", label: "Waiting For", icon: "⏳" },
  { to: "/agenda", label: "Agenda", icon: "🗓" },
  { to: "/notes", label: "Notes", icon: "📝" },
  { to: "/someday", label: "Someday", icon: "💡" },
  { to: "/graph", label: "Graph", icon: "🕸" },
  { to: "/heatmap", label: "Heat Map", icon: "🌡" },
  { to: "/history", label: "History", icon: "📚" },
  { to: "/import", label: "Import", icon: "⬆" },
];

export default function Sidebar() {
  const { favorites } = useFavorites();
  const { data: allProjects = [] } = useProjects({});
  const favoriteProjects = allProjects.filter((p) => favorites.includes(p.id));

  return (
    <aside aria-label="Sidebar" className="w-56 flex-shrink-0 bg-gray-900 border-r border-gray-800 flex flex-col">
      <div className="px-4 py-5 border-b border-gray-800">
        <h1 className="text-sm font-bold text-gray-100 tracking-wide">GTD + ZK</h1>
        <p className="text-xs text-gray-500 mt-0.5">Getting Things Done</p>
      </div>
      <nav aria-label="Main" className="flex-1 py-3 overflow-y-auto min-h-0">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            data-testid={`nav-${item.to.slice(1)}`}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-2 text-sm transition-colors ${
                isActive
                  ? "bg-gray-800 text-white font-medium"
                  : "text-gray-400 hover:text-gray-100 hover:bg-gray-800/50"
              }`
            }
          >
            <span className="text-base leading-none">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}

        {favoriteProjects.length > 0 && (
          <div className="mt-3 border-t border-gray-800 pt-3">
            <p className="px-4 text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
              ★ Favorites
            </p>
            {favoriteProjects.map((p) => (
              <Link
                key={p.id}
                to={`/projects/${encodeURIComponent(p.id)}`}
                data-testid={`favorite-${p.id}`}
                className="flex items-center gap-2 px-4 py-1.5 text-xs text-gray-400 hover:text-gray-100 hover:bg-gray-800/50 transition-colors truncate"
                title={p.objective}
              >
                <span className="text-amber-400 flex-shrink-0">★</span>
                <span className="truncate">{p.name ?? p.objective}</span>
              </Link>
            ))}
          </div>
        )}
      </nav>
    </aside>
  );
}
