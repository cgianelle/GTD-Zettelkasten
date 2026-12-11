export type ProjectStatus =
  | "planning"
  | "in-progress"
  | "blocked"
  | "paused"
  | "completed"
  | "abandoned";

export interface Project {
  id: string;
  item_type: "project" | "working_group";
  name: string | null;
  objective: string;
  links: string[];
  related_ids: string[];
  target_date: string | null;
  status: ProjectStatus;
  priority: number;
  raci_responsible: string[];
  raci_consulted: string[];
  created_at: string;
  archived_at: string | null;
}

export interface NextAction {
  id: string;
  project_ids: string[];
  description: string;
  notes: string[];
  linked_note_ids: string[];
  delegates: string[];
  tags: string[];
  deadline: string | null;
  status: "open" | "completed" | "removed";
  created_at: string;
  completed_at: string | null;
}

export interface WaitingFor {
  id: string;
  project_ids: string[];
  who: string[];
  description: string;
  notes: string[];
  linked_note_ids: string[];
  tags: string[];
  status: "open" | "received" | "removed";
  created_at: string;
  resolved_at: string | null;
  follow_up_date: string | null;
}

export interface Note {
  id: string;
  reference_ids: string[];
  linked_note_ids: string[];
  date: string;
  details: string;
  tags: string[];
  created_at: string;
}

export interface Someday {
  id: string;
  objective: string;
  links: string[];
  project_ids: string[];
  status: "active" | "promoted" | "removed";
  created_at: string;
}

export interface InboxItem {
  id: string;
  content: string;
  notes: string[];
  status: "open" | "processed" | "removed";
  created_at: string;
  processed_at: string | null;
}

export interface GraphNode {
  id: string;
  label: string;
  entity_type: string;
  status: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  edge_type: string;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface Agenda {
  id: string;
  project_id: string | null;
  who: string[];
  topic: string;
  notes: string | null;
  linked_note_ids: string[];
  linked_agenda_ids: string[];
  date: string | null;
  status: "open" | "completed";
  completed_at: string | null;
  created_at: string;
}

export interface SearchResult {
  id: string;
  entity_type: string;
  title: string;
  status: string;
}

export type IssueStatus = "backlog" | "todo" | "in-progress" | "in-review" | "done";

export interface Issue {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: IssueStatus;
  priority: number;
  linked_note_ids: string[];
  owner_id: number;
  created_at: string;
  resolved_at: string | null;
}

export interface HeatmapEntry {
  project_id: string;
  project_name: string;
  item_type: string;
  status: string;
  total: number;
  buckets: number[];
}

export interface HeatmapData {
  period: string;
  bucket_labels: string[];
  entries: HeatmapEntry[];
}
