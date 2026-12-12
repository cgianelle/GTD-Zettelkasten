import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type NodeTypes,
  Handle,
  Position,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useGraph } from "../hooks/useGraph";
import { useNavigate } from "react-router-dom";

const ENTITY_COLORS: Record<string, string> = {
  project: "#3b82f6",
  working_group: "#6366f1",
  action: "#22c55e",
  waiting_for: "#f59e0b",
  note: "#a855f7",
  someday: "#6b7280",
  inbox: "#ef4444",
  agenda: "#f97316",
};

const ENTITY_ROUTES: Record<string, string> = {
  project: "/projects",
  working_group: "/projects",
  action: "/actions",
  waiting_for: "/waiting-for",
  note: "/notes",
  someday: "/someday",
  inbox: "/inbox",
  agenda: "/agenda",
};

function EntityNode({ data }: { data: { label: string; entity_type: string; status: string; id: string; collapsed?: boolean } }) {
  const color = ENTITY_COLORS[data.entity_type] ?? "#6b7280";
  const isCollapsible = data.entity_type === "project" || data.entity_type === "working_group";
  return (
    <div
      className="px-3 py-2 rounded-lg border text-xs max-w-[180px] shadow-lg transition-opacity"
      style={{
        backgroundColor: `${color}${data.collapsed ? "10" : "20"}`,
        borderColor: `${color}${data.collapsed ? "40" : "60"}`,
        color: data.collapsed ? "#6b7280" : "#e5e7eb",
        opacity: data.collapsed ? 0.65 : 1,
        cursor: isCollapsible ? "pointer" : "default",
      }}
      title={isCollapsible ? (data.collapsed ? "Click to show links" : "Click to hide links") : undefined}
    >
      <Handle type="target" position={Position.Top} style={{ background: color }} />
      <div className="text-[10px] opacity-60 mb-0.5 capitalize flex items-center gap-1">
        {data.entity_type.replace("_", " ")}
        {data.collapsed && <span style={{ color: "#6b7280" }}>·</span>}
      </div>
      <div className="font-medium leading-snug line-clamp-2">{data.label}</div>
      {data.collapsed && (
        <div className="text-[9px] mt-0.5" style={{ color: "#4b5563" }}>links hidden</div>
      )}
      <Handle type="source" position={Position.Bottom} style={{ background: color }} />
    </div>
  );
}

const nodeTypes: NodeTypes = { entity: EntityNode };

export default function GraphPage() {
  const [includeArchived, setIncludeArchived] = useState(false);
  const [entityFilter, setEntityFilter] = useState<string[]>([]);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const navigate = useNavigate();

  const { data: graphData, isLoading } = useGraph({ include_archived: includeArchived });

  // Build React Flow nodes and edges from API data
  const rfNodes = useMemo((): Node[] => {
    if (!graphData) return [];
    const filtered = entityFilter.length
      ? graphData.nodes.filter((n) => entityFilter.includes(n.entity_type))
      : graphData.nodes;

    // Simple grid layout — React Flow will let users drag them around
    return filtered.map((n, i) => ({
      id: n.id,
      type: "entity",
      position: {
        x: (i % 8) * 220,
        y: Math.floor(i / 8) * 120,
      },
      data: {
        label: n.label,
        entity_type: n.entity_type,
        status: n.status,
        id: n.id,
      },
    }));
  }, [graphData, entityFilter]);

  const nodeIdSet = useMemo(() => new Set(rfNodes.map((n) => n.id)), [rfNodes]);

  const rfEdges = useMemo((): Edge[] => {
    if (!graphData) return [];
    return graphData.edges
      .filter((e) => nodeIdSet.has(e.source) && nodeIdSet.has(e.target))
      .filter((e) => !collapsedIds.has(e.source) && !collapsedIds.has(e.target))
      .map((e, i) => ({
        id: `edge-${i}`,
        source: e.source,
        target: e.target,
        label: e.edge_type.replace("_", " "),
        style: { stroke: "#4b5563" },
        labelStyle: { fontSize: 9, fill: "#9ca3af" },
        animated: e.edge_type === "belongs_to",
      }));
  }, [graphData, nodeIdSet, collapsedIds]);

  const [nodes, setNodes, onNodesChange] = useNodesState(rfNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(rfEdges);

  useEffect(() => { setNodes(rfNodes); }, [rfNodes]);
  useEffect(() => { setEdges(rfEdges); }, [rfEdges]);

  const onNodeDoubleClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      const entityType = (node.data as { entity_type: string }).entity_type;
      const route = ENTITY_ROUTES[entityType];
      if (route) navigate(`${route}/${encodeURIComponent(node.id)}`);
    },
    [navigate]
  );

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      const entityType = (node.data as { entity_type: string }).entity_type;
      if (entityType !== "project" && entityType !== "working_group") return;

      setCollapsedIds((prev) => {
        const next = new Set(prev);
        if (next.has(node.id)) next.delete(node.id);
        else next.add(node.id);
        return next;
      });

      setNodes((nds) =>
        nds.map((n) =>
          n.id === node.id
            ? { ...n, data: { ...n.data, collapsed: !(n.data as { collapsed?: boolean }).collapsed } }
            : n
        )
      );
    },
    [setNodes]
  );

  const ALL_ENTITY_TYPES = ["project", "working_group", "action", "waiting_for", "note", "someday", "inbox", "agenda"];

  if (isLoading) return <div className="flex items-center justify-center h-full text-gray-500">Loading graph...</div>;

  return (
    <div className="flex flex-col h-full -m-6">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-2 bg-gray-900 border-b border-gray-800 flex-shrink-0 flex-wrap">
        <span className="text-xs text-gray-400">Filter by type:</span>
        {ALL_ENTITY_TYPES.map((type) => {
          const color = ENTITY_COLORS[type];
          const active = entityFilter.length === 0 || entityFilter.includes(type);
          return (
            <button
              key={type}
              onClick={() => {
                setEntityFilter((prev) => {
                  if (prev.length === 0) return ALL_ENTITY_TYPES.filter((t) => t !== type);
                  if (prev.includes(type)) return prev.filter((t) => t !== type);
                  return [...prev, type];
                });
              }}
              className="flex items-center gap-1.5 px-2 py-0.5 rounded text-xs transition-opacity capitalize"
              style={{
                backgroundColor: active ? `${color}30` : "transparent",
                color: active ? color : "#4b5563",
                border: `1px solid ${active ? color : "#374151"}`,
              }}
            >
              {type.replace("_", " ")}
            </button>
          );
        })}
        <label className="flex items-center gap-1 text-xs text-gray-400 ml-auto cursor-pointer">
          <input
            type="checkbox"
            data-testid="include-archived"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
          />
          Include archived
        </label>
        <span className="text-xs text-gray-600 ml-2">Click project/group to toggle links</span>
        {collapsedIds.size > 0 && (
          <button
            onClick={() => {
              setCollapsedIds(new Set());
              setNodes((nds) => nds.map((n) => ({ ...n, data: { ...n.data, collapsed: false } })));
            }}
            className="text-xs text-gray-400 hover:text-gray-200 underline"
          >
            show all ({collapsedIds.size} hidden)
          </button>
        )}
        {rfNodes.length > 0 && (
          <span className="text-xs text-gray-500">{rfNodes.length} nodes, {rfEdges.length} edges</span>
        )}
      </div>

      {/* Graph canvas */}
      <div className="flex-1">
        {rfNodes.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-4xl mb-3">🕸</p>
              <p className="text-gray-500">No items to show in the graph.</p>
              <p className="text-xs text-gray-600 mt-1">Add projects, actions, and notes to see connections.</p>
            </div>
          </div>
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={onNodeClick}
            onNodeDoubleClick={onNodeDoubleClick}
            nodeTypes={nodeTypes}
            fitView
            colorMode="dark"
          >
            <Background color="#1f2937" gap={20} />
            <Controls />
            <MiniMap
              nodeColor={(n) => ENTITY_COLORS[(n.data as { entity_type: string }).entity_type] ?? "#6b7280"}
              style={{ backgroundColor: "#111827" }}
            />
          </ReactFlow>
        )}
      </div>
    </div>
  );
}
