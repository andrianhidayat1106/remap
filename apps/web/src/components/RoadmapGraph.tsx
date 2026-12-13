import { useMemo, useState } from "react";
import {
  Background,
  Controls,
  Edge,
  Handle,
  MarkerType,
  MiniMap,
  Node,
  NodeProps,
  Position,
  ReactFlow,
} from "@xyflow/react";
import { Chip } from "@heroui/react";
import {
  LuArrowRight,
  LuChevronDown,
  LuChevronRight,
  LuCode,
  LuExternalLink,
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
  functions: RoadmapFunction[];
  expanded: boolean;
  onToggleExpand: (file: string) => void;
  onOpenFile: (path: string, line: number | null) => void;
}

function FileBoxNode({ data }: NodeProps<Node<FileBoxData>>) {
  return (
    <div className="w-[290px] rounded-2xl border border-border bg-surface text-foreground shadow-md overflow-hidden">
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-[#007AFF] dark:!bg-[#0A84FF] !border-2 !border-surface"
      />

      {/* Kotak Header */}
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-surface-secondary/70 border-b border-border">
        <button
          type="button"
          onClick={() => data.onToggleExpand(data.file)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
        >
          {data.expanded ? (
            <LuChevronDown className="w-4 h-4 shrink-0 text-muted" />
          ) : (
            <LuChevronRight className="w-4 h-4 shrink-0 text-muted" />
          )}
          {getFileIcon(data.file)}
          <code className="text-xs font-semibold truncate">{data.file}</code>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {data.isEntry && (
            <Chip size="sm" variant="soft" color="success">
              Entry
            </Chip>
          )}
          <Chip size="sm" variant="soft" color="default">
            {data.functions.length} fn
          </Chip>
          <button
            type="button"
            title="Buka file di Code Viewer"
            onClick={() => data.onOpenFile(data.file, 1)}
            className="p-1 rounded-lg hover:bg-default/80 text-[#007AFF] dark:text-[#0A84FF] cursor-pointer"
          >
            <LuExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Isi Kotak (ketika dibuka/expanded) */}
      {data.expanded && (
        <div className="p-3 space-y-2.5 max-h-[300px] overflow-y-auto">
          {data.functions.length === 0 ? (
            <p className="text-[11px] text-muted">Tidak ada fungsi terdaftar.</p>
          ) : (
            data.functions.map((fn, idx) => (
              <div
                key={`${fn.name}-${idx}`}
                className="p-2.5 rounded-xl bg-default/40 border border-border space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => data.onOpenFile(data.file, fn.line)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007AFF] dark:text-[#0A84FF] hover:underline cursor-pointer"
                  >
                    <LuCode className="w-3.5 h-3.5" />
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
                        className="w-full text-left inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#007AFF]/10 hover:bg-[#007AFF]/20 dark:bg-[#0A84FF]/15 dark:hover:bg-[#0A84FF]/25 text-[#007AFF] dark:text-[#0A84FF] text-[11px] font-mono transition-colors cursor-pointer"
                      >
                        <LuArrowRight className="w-3 h-3 shrink-0" />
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
        className="!w-2.5 !h-2.5 !bg-[#34C759] dark:!bg-[#30D158] !border-2 !border-surface"
      />
    </div>
  );
}

const nodeTypes = { fileBox: FileBoxNode };

export default function RoadmapGraph({
  roadmap,
  onOpenFile,
}: RoadmapGraphProps) {
  const [expandedFiles, setExpandedFiles] = useState<Set<string>>(
    () => new Set()
  );

  function handleToggleExpand(file: string) {
    setExpandedFiles((prev) => {
      const next = new Set(prev);
      if (next.has(file)) {
        next.delete(file);
      } else {
        next.add(file);
      }
      return next;
    });
  }

  const { nodes, edges } = useMemo(() => {
    const fileSet = new Set(roadmap.nodes.map((n) => n.file));

    // Susun kotak secara horizontal/grid rapi (2 baris atau per kolom 350px)
    const builtNodes: Node<FileBoxData>[] = roadmap.nodes.map((node, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      return {
        id: node.file,
        type: "fileBox",
        position: { x: col * 360 + 40, y: row * 240 + 40 },
        data: {
          file: node.file,
          isEntry: roadmap.entry === node.file,
          functions: node.functions,
          expanded: expandedFiles.has(node.file),
          onToggleExpand: handleToggleExpand,
          onOpenFile,
        },
      };
    });

    const builtEdges: Edge[] = [];
    const seenEdgeIds = new Set<string>();

    for (const node of roadmap.nodes) {
      for (const fn of node.functions) {
        for (const call of fn.calls) {
          if (!fileSet.has(call.file)) continue;
          const edgeId = `${node.file}->${call.file}:${fn.name}->${call.function}`;
          if (seenEdgeIds.has(edgeId)) continue;
          seenEdgeIds.add(edgeId);

          builtEdges.push({
            id: edgeId,
            source: node.file,
            target: call.file,
            label: `${fn.name}() → ${call.function}()`,
            animated: true,
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: "#007AFF",
            },
            style: { stroke: "#007AFF", strokeWidth: 2 },
            labelStyle: { fontSize: 11, fill: "#6e6e73", fontWeight: 500 },
          });
        }
      }
    }

    return { nodes: builtNodes, edges: builtEdges };
  }, [roadmap, expandedFiles, onOpenFile]);

  return (
    <div className="h-[620px] w-full rounded-2xl border border-border bg-surface overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        minZoom={0.25}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={20} size={1} />
        <Controls showInteractive={false} />
        <MiniMap
          pannable
          zoomable
          className="!bg-surface !border !border-border !rounded-xl"
        />
      </ReactFlow>
    </div>
  );
}
