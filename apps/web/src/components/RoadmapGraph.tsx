import { memo, useCallback, useEffect, useMemo, useState } from "react";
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
  LuMaximize2,
  LuMinimize2,
  LuSearch,
} from "react-icons/lu";
import {
  RepoRoadmapResponse,
  RoadmapFileNode,
  RoadmapFunction,
} from "../types";
import { getFileIcon, getFolderIcon } from "../utils/fileIcons";

interface RoadmapGraphProps {
  roadmap: RepoRoadmapResponse;
  onOpenFile: (path: string, line: number | null) => void;
}

interface FolderBoxData extends Record<string, unknown> {
  folder: string;
  fileCount: number;
  fnCount: number;
  hasEntry: boolean;
  expanded: boolean;
  onToggleFolder: (folder: string) => void;
}

interface FileBoxData extends Record<string, unknown> {
  file: string;
  isEntry: boolean;
  isActive: boolean;
  functions: RoadmapFunction[];
  expanded: boolean;
  onToggleFile: (file: string) => void;
  onOpenFile: (path: string, line: number | null) => void;
}

function getTopFolder(filePath: string): string {
  const idx = filePath.indexOf("/");
  return idx === -1 ? "(root)" : filePath.slice(0, idx);
}

const FolderBoxNode = memo(function FolderBoxNode({
  data,
}: NodeProps<Node<FolderBoxData>>) {
  return (
    <div
      className={`w-[260px] rounded-2xl border bg-surface text-foreground shadow-sm overflow-hidden transition-colors ${
        data.expanded
          ? "border-[#007AFF] dark:border-[#0A84FF] ring-2 ring-[#007AFF]/20"
          : "border-border"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-[#007AFF] dark:!bg-[#0A84FF] !border-2 !border-surface"
      />

      <button
        type="button"
        onClick={() => data.onToggleFolder(data.folder)}
        className="w-full px-3.5 py-3 flex items-center justify-between gap-2 bg-surface-secondary/70 hover:bg-default/60 transition-colors text-left cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {data.expanded ? (
            <LuChevronDown className="w-4 h-4 shrink-0 text-muted" />
          ) : (
            <LuChevronRight className="w-4 h-4 shrink-0 text-muted" />
          )}
          {getFolderIcon(data.expanded)}
          <span className="text-xs font-semibold truncate">{data.folder}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {data.hasEntry && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-[#34C759]/15 text-[#34C759] dark:text-[#30D158]">
              Entry
            </span>
          )}
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-default/80 text-muted">
            {data.fileCount} file
          </span>
        </div>
      </button>

      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !bg-[#34C759] dark:!bg-[#30D158] !border-2 !border-surface"
      />
    </div>
  );
});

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

      <div className="px-3 py-2 flex items-center justify-between gap-2 bg-surface-secondary/60 border-b border-border">
        <button
          type="button"
          onClick={() => data.onToggleFile(data.file)}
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

const nodeTypes = {
  folderBox: FolderBoxNode,
  fileBox: FileBoxNode,
};

export default function RoadmapGraph({
  roadmap,
  onOpenFile,
}: RoadmapGraphProps) {
  // Default: semua folder tertutup (hanya tampil kotak per folder)
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(
    () => new Set()
  );
  // File yang sedang dibuka isinya (dan otomatis membuka file lain yang terhubung)
  const [expandedFile, setExpandedFile] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!isFullscreen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setIsFullscreen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen]);

  // Kelompokkan node berdasarkan top-level folder
  const folderGroups = useMemo(() => {
    const map = new Map<string, RoadmapFileNode[]>();
    for (const node of roadmap.nodes) {
      const folder = getTopFolder(node.file);
      const list = map.get(folder) ?? [];
      list.push(node);
      map.set(folder, list);
    }
    return Array.from(map.entries()).map(([folder, files]) => ({
      folder,
      files,
      fnCount: files.reduce((acc, f) => acc + f.functions.length, 0),
      hasEntry: files.some((f) => f.file === roadmap.entry),
    }));
  }, [roadmap]);

  const fileNodeMap = useMemo(() => {
    const map = new Map<string, RoadmapFileNode>();
    for (const n of roadmap.nodes) map.set(n.file, n);
    return map;
  }, [roadmap.nodes]);

  // Relasi antar file
  const fileRelations = useMemo(() => {
    const pairs = new Map<
      string,
      { source: string; target: string; label: string }
    >();

    for (const node of roadmap.nodes) {
      for (const fn of node.functions) {
        for (const call of fn.calls) {
          if (!fileNodeMap.has(call.file) || call.file === node.file) continue;
          const key = `${node.file}->${call.file}`;
          if (!pairs.has(key)) {
            pairs.set(key, {
              source: node.file,
              target: call.file,
              label: `${fn.name}() → ${call.function}()`,
            });
          }
        }
      }
    }
    return Array.from(pairs.values());
  }, [roadmap.nodes, fileNodeMap]);

  const handleToggleFolder = useCallback(
    (folder: string) => {
      setExpandedFolders((prev) => {
        const next = new Set(prev);
        if (next.has(folder)) {
          next.delete(folder);
          // Jika folder ditutup, tutup juga file aktif di dalamnya (beserta relasi terbukanya)
          if (expandedFile && getTopFolder(expandedFile) === folder) {
            setExpandedFile(null);
          }
        } else {
          next.add(folder);
        }
        return next;
      });
    },
    [expandedFile]
  );

  const handleToggleFile = useCallback((file: string) => {
    setExpandedFile((prev) => (prev === file ? null : file));
  }, []);

  // Hitung file yang terlihat:
  // 1) File di dalam folder yang sedang dibuka
  // 2) File yang terhubung langsung (calls) dengan `expandedFile`
  // 3) Atau hasil pencarian jika `search` diisi
  const visibleFileNodes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      return roadmap.nodes.filter((n) => n.file.toLowerCase().includes(q));
    }

    const visibleSet = new Set<string>();
    for (const group of folderGroups) {
      if (expandedFolders.has(group.folder)) {
        for (const f of group.files) visibleSet.add(f.file);
      }
    }

    // Ketika sebuah file dibuka, buka juga file lain yang terhubung dengannya
    if (expandedFile) {
      visibleSet.add(expandedFile);
      for (const rel of fileRelations) {
        if (rel.source === expandedFile) visibleSet.add(rel.target);
        if (rel.target === expandedFile) visibleSet.add(rel.source);
      }
    }

    return roadmap.nodes.filter((n) => visibleSet.has(n.file));
  }, [
    roadmap.nodes,
    folderGroups,
    expandedFolders,
    expandedFile,
    fileRelations,
    search,
  ]);

  // Bangun Node Folder + Node File
  const nodes: Node[] = useMemo(() => {
    const built: Node[] = [];
    const q = search.trim().toLowerCase();

    if (!q) {
      // Baris atas: Kotak per Folder
      folderGroups.forEach((group, idx) => {
        const isExpanded = expandedFolders.has(group.folder);
        built.push({
          id: `folder:${group.folder}`,
          type: "folderBox",
          position: { x: idx * 300 + 32, y: 32 },
          data: {
            folder: group.folder,
            fileCount: group.files.length,
            fnCount: group.fnCount,
            hasEntry: group.hasEntry,
            expanded: isExpanded,
            onToggleFolder: handleToggleFolder,
          } satisfies FolderBoxData,
        });
      });
    }

    // Baris bawah: Kotak File yang sedang terbuka / terhubung
    const cols = 4;
    const baseY = q ? 32 : 160;
    visibleFileNodes.forEach((fileNode, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      built.push({
        id: fileNode.file,
        type: "fileBox",
        position: { x: col * 320 + 32, y: baseY + row * 125 },
        data: {
          file: fileNode.file,
          isEntry: roadmap.entry === fileNode.file,
          isActive: expandedFile === fileNode.file,
          functions: fileNode.functions,
          expanded: expandedFile === fileNode.file,
          onToggleFile: handleToggleFile,
          onOpenFile,
        } satisfies FileBoxData,
      });
    });

    return built;
  }, [
    search,
    folderGroups,
    expandedFolders,
    visibleFileNodes,
    roadmap.entry,
    expandedFile,
    handleToggleFolder,
    handleToggleFile,
    onOpenFile,
  ]);

  // Bangun Garis Penghubung (Folder <-> Folder, Folder -> File, File -> File)
  const edges: Edge[] = useMemo(() => {
    const built: Edge[] = [];
    const visibleFileSet = new Set(visibleFileNodes.map((n) => n.file));
    const q = search.trim().toLowerCase();

    if (!q) {
      // 1. Garis Folder <-> Folder (untuk folder yang tertutup)
      const folderPairs = new Set<string>();
      for (const rel of fileRelations) {
        const srcFolder = getTopFolder(rel.source);
        const tgtFolder = getTopFolder(rel.target);
        if (srcFolder === tgtFolder) continue;

        const srcVisibleAsFile = visibleFileSet.has(rel.source);
        const tgtVisibleAsFile = visibleFileSet.has(rel.target);
        if (srcVisibleAsFile && tgtVisibleAsFile) continue;

        const srcId = srcVisibleAsFile ? rel.source : `folder:${srcFolder}`;
        const tgtId = tgtVisibleAsFile ? rel.target : `folder:${tgtFolder}`;
        const edgeId = `${srcId}->${tgtId}`;
        if (folderPairs.has(edgeId)) continue;
        folderPairs.add(edgeId);

        const isHighlighted =
          expandedFile !== null &&
          (rel.source === expandedFile || rel.target === expandedFile);

        built.push({
          id: edgeId,
          source: srcId,
          target: tgtId,
          animated: isHighlighted,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: isHighlighted ? "#007AFF" : "#8e8e93",
          },
          style: {
            stroke: isHighlighted ? "#007AFF" : "#8e8e93",
            strokeWidth: isHighlighted ? 2 : 1,
            opacity: isHighlighted ? 0.9 : 0.35,
          },
        });
      }

      // 2. Garis Folder -> File untuk folder yang dibuka
      for (const fileNode of visibleFileNodes) {
        const folder = getTopFolder(fileNode.file);
        if (!expandedFolders.has(folder)) continue;
        built.push({
          id: `folder:${folder}=>${fileNode.file}`,
          source: `folder:${folder}`,
          target: fileNode.file,
          style: {
            stroke: "#34C759",
            strokeWidth: 1.2,
            strokeDasharray: "4 4",
            opacity: 0.45,
          },
        });
      }
    }

    // 3. Garis File <-> File yang terlihat
    for (const rel of fileRelations) {
      if (!visibleFileSet.has(rel.source) || !visibleFileSet.has(rel.target)) {
        continue;
      }
      const isHighlighted =
        expandedFile !== null &&
        (rel.source === expandedFile || rel.target === expandedFile);

      built.push({
        id: `${rel.source}->${rel.target}`,
        source: rel.source,
        target: rel.target,
        animated: isHighlighted,
        label: isHighlighted ? rel.label : undefined,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: isHighlighted ? "#007AFF" : "#8e8e93",
        },
        style: {
          stroke: isHighlighted ? "#007AFF" : "#8e8e93",
          strokeWidth: isHighlighted ? 2 : 1.2,
          opacity: isHighlighted ? 0.95 : 0.4,
        },
        labelStyle: { fontSize: 10, fill: "#007AFF", fontWeight: 600 },
      });
    }

    return built;
  }, [
    visibleFileNodes,
    search,
    fileRelations,
    expandedFolders,
    expandedFile,
  ]);

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 bg-background p-4 flex flex-col gap-3"
          : "space-y-3"
      }
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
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
          <span className="text-muted">
            {folderGroups.length} folder • {visibleFileNodes.length} file tampil
          </span>
          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-surface hover:bg-default/60 text-foreground transition-colors cursor-pointer"
          >
            {isFullscreen ? (
              <>
                <LuMinimize2 className="w-3.5 h-3.5" />
                <span>Keluar Full Screen</span>
              </>
            ) : (
              <>
                <LuMaximize2 className="w-3.5 h-3.5" />
                <span>Full Screen</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Canvas ReactFlow */}
      <div
        className={`w-full rounded-2xl border border-border bg-surface overflow-hidden ${
          isFullscreen ? "flex-1" : "h-[600px]"
        }`}
      >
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
