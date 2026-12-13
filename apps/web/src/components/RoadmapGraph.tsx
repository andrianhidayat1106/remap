import { memo, useCallback, useMemo, useState } from "react";
import {
  Background,
  Controls,
  Edge,
  Handle,
  MarkerType,
  Node,
  NodeProps,
  Position,
  ReactFlow,
} from "@xyflow/react";
import { Input } from "@heroui/react";
import {
  LuArrowRight,
  LuChevronDown,
  LuChevronRight,
  LuCode,
  LuExternalLink,
  LuSearch,
} from "react-icons/lu";
import { RepoRoadmapResponse, RoadmapFunction } from "../types";
import { getFileIcon } from "../utils/fileIcons";

interface RoadmapGraphProps {
  roadmap: RepoRoadmapResponse;
  onOpenFile: (path: string, line: number | null) => void;
}

interface FileBoxData extends Record<string, unknown> {
  file: string;
  isEntry: boolean;
  isActive: boolean;
  functions: RoadmapFunction[];
  expanded: boolean;
  onToggleExpand: (file: string) => void;
  onOpenFile: (path: string, line: number | null) => void;
}

const FileBoxNode = memo(function FileBoxNode({
  data,
}: NodeProps<Node<FileBoxData>>) {
  return (
    <div
      className={`w-[280px] rounded-2xl border bg-surface text-foreground shadow-sm overflow-hidden ${
        data.isActive
          ? "border-[#007AFF] dark:border-[#0A84FF] ring-2 ring-[#007AFF]/25"
          : "border-border"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2 !h-2 !bg-[#007AFF] dark:!bg-[#0A84FF] !border !border-surface"
      />

      {/* Kotak Header */}
      <div className="px-3 py-2 flex items-center justify-between gap-2 bg-surface-secondary/70 border-b border-border">
        <button
          type="button"
          onClick={() => data.onToggleExpand(data.file)}
          className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
        >
          {data.expanded ? (
            <LuChevronDown className="w-3.5 h-3.5 shrink-0 text-muted" />
          ) : (
            <LuChevronRight className="w-3.5 h-3.5 shrink-0 text-muted" />
          )}
          {getFileIcon(data.file)}
          <code className="text-[11px] font-semibold truncate">
            {data.file}
          </code>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {data.isEntry && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-[#34C759]/15 text-[#34C759] dark:text-[#30D158]">
              Entry
            </span>
          )}
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-default/80 text-muted">
            {data.functions.length} fn
          </span>
          <button
            type="button"
            title="Buka di Code Viewer"
            onClick={() => data.onOpenFile(data.file, 1)}
            className="p-1 rounded-lg hover:bg-default/80 text-[#007AFF] dark:text-[#0A84FF] cursor-pointer"
          >
            <LuExternalLink className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Isi Kotak (hanya dirender saat dibuka) */}
      {data.expanded && (
        <div className="p-2.5 space-y-2 max-h-[260px] overflow-y-auto">
          {data.functions.length === 0 ? (
            <p className="text-[11px] text-muted">Tidak ada fungsi.</p>
          ) : (
            data.functions.map((fn, idx) => (
              <div
                key={`${fn.name}-${idx}`}
                className="p-2 rounded-xl bg-default/40 border border-border space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => data.onOpenFile(data.file, fn.line)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#007AFF] dark:text-[#0A84FF] hover:underline cursor-pointer"
                  >
                    <LuCode className="w-3 h-3" />
                    <span>{fn.name}()</span>
                  </button>
                  {fn.line && (
                    <span className="text-[10px] text-muted">:{fn.line}</span>
                  )}
                </div>

                {fn.summary && (
                  <p className="text-[11px] text-muted leading-snug">
                    {fn.summary}
                  </p>
                )}

                {fn.calls.length > 0 && (
                  <div className="pt-1 flex flex-col gap-1">
                    {fn.calls.map((call, cIdx) => (
                      <button
                        key={`${call.file}-${call.function}-${cIdx}`}
                        type="button"
                        onClick={() => data.onOpenFile(call.file, call.line)}
                        className="w-full text-left inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#007AFF]/10 hover:bg-[#007AFF]/20 dark:bg-[#0A84FF]/15 dark:hover:bg-[#0A84FF]/25 text-[#007AFF] dark:text-[#0A84FF] text-[10px] font-mono cursor-pointer"
                      >
                        <LuArrowRight className="w-2.5 h-2.5 shrink-0" />
                        {getFileIcon(call.file)}
                        <span className="truncate">
                          {call.file}:{call.function}()
                          {call.line ? `:${call.line}` : ""}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <Handle
        type="source"
        position={Position.Right}
        className="!w-2 !h-2 !bg-[#34C759] dark:!bg-[#30D158] !border !border-surface"
      />
    </div>
  );
});

const nodeTypes = { fileBox: FileBoxNode };

export default function RoadmapGraph({
  roadmap,
  onOpenFile,
}: RoadmapGraphProps) {
  const [expandedFiles, setExpandedFiles] = useState<Set<string>>(
    () => new Set()
  );
  const [activeFile, setActiveFile] = useState<string | null>(
    roadmap.entry ?? roadmap.nodes[0]?.file ?? null
  );
  const [search, setSearch] = useState("");
  const [focusConnected, setFocusConnected] = useState(false);

  const handleToggleExpand = useCallback((file: string) => {
    setActiveFile(file);
    setExpandedFiles((prev) => {
      const next = new Set(prev);
      if (next.has(file)) {
        next.delete(file);
      } else {
        next.add(file);
      }
      return next;
    });
  }, []);

  // Kumpulkan pasangan relasi unik antar file (1 garis per pasangan source -> target)
  const fileRelations = useMemo(() => {
    const fileSet = new Set(roadmap.nodes.map((n) => n.file));
    const pairs = new Map<
      string,
      { source: string; target: string; labels: string[] }
    >();

    for (const node of roadmap.nodes) {
      for (const fn of node.functions) {
        for (const call of fn.calls) {
          if (!fileSet.has(call.file) || call.file === node.file) continue;
          const key = `${node.file}->${call.file}`;
          const existing = pairs.get(key);
          const lbl = `${fn.name}() → ${call.function}()`;
          if (existing) {
            if (existing.labels.length < 2 && !existing.labels.includes(lbl)) {
              existing.labels.push(lbl);
            }
          } else {
            pairs.set(key, {
              source: node.file,
              target: call.file,
              labels: [lbl],
            });
          }
        }
      }
    }

    return Array.from(pairs.values());
  }, [roadmap]);

  const visibleRoadmapNodes = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = roadmap.nodes;

    if (q) {
      list = list.filter((n) => n.file.toLowerCase().includes(q));
    } else if (focusConnected && activeFile) {
      const connected = new Set<string>([activeFile]);
      for (const rel of fileRelations) {
        if (rel.source === activeFile) connected.add(rel.target);
        if (rel.target === activeFile) connected.add(rel.source);
      }
      list = list.filter((n) => connected.has(n.file));
    }

    return list;
  }, [roadmap.nodes, search, focusConnected, activeFile, fileRelations]);

  const nodes: Node<FileBoxData>[] = useMemo(() => {
    const cols = 4;
    return visibleRoadmapNodes.map((node, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      return {
        id: node.file,
        type: "fileBox",
        position: { x: col * 330 + 32, y: row * 120 + 32 },
        data: {
          file: node.file,
          isEntry: roadmap.entry === node.file,
          isActive: activeFile === node.file,
          functions: node.functions,
          expanded: expandedFiles.has(node.file),
          onToggleExpand: handleToggleExpand,
          onOpenFile,
        },
      };
    });
  }, [
    visibleRoadmapNodes,
    roadmap.entry,
    activeFile,
    expandedFiles,
    handleToggleExpand,
    onOpenFile,
  ]);

  const edges: Edge[] = useMemo(() => {
    const visibleSet = new Set(visibleRoadmapNodes.map((n) => n.file));

    return fileRelations
      .filter((rel) => visibleSet.has(rel.source) && visibleSet.has(rel.target))
      .map((rel) => {
        const isHighlighted =
          activeFile !== null &&
          (rel.source === activeFile || rel.target === activeFile);

        return {
          id: `${rel.source}->${rel.target}`,
          source: rel.source,
          target: rel.target,
          animated: isHighlighted,
          label: isHighlighted ? rel.labels[0] : undefined,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: isHighlighted ? "#007AFF" : "#8e8e93",
          },
          style: {
            stroke: isHighlighted ? "#007AFF" : "#8e8e93",
            strokeWidth: isHighlighted ? 2 : 1,
            opacity: isHighlighted ? 0.95 : 0.25,
          },
          labelStyle: { fontSize: 10, fill: "#007AFF", fontWeight: 600 },
        };
      });
  }, [visibleRoadmapNodes, fileRelations, activeFile]);

  return (
    <div className="space-y-3">
      {/* Toolbar ringan */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <LuSearch className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
          <Input
            aria-label="Cari file di roadmap"
            placeholder="Cari file..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 text-xs"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setFocusConnected((prev) => !prev)}
            className={`px-3 py-1.5 rounded-xl border transition-colors cursor-pointer ${
              focusConnected
                ? "bg-[#007AFF] dark:bg-[#0A84FF] text-white border-transparent"
                : "bg-surface border-border text-foreground hover:bg-default/60"
            }`}
          >
            {focusConnected ? "Fokus Terhubung: Aktif" : "Fokus Terhubung"}
          </button>
          <span className="text-muted">
            {visibleRoadmapNodes.length} file • {edges.length} garis
          </span>
        </div>
      </div>

      {/* Canvas ReactFlow tervirtualisasi */}
      <div className="h-[600px] w-full rounded-2xl border border-border bg-surface overflow-hidden">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onlyRenderVisibleElements
          fitView
          minZoom={0.15}
          maxZoom={2}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={24} size={1} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </div>
  );
}
