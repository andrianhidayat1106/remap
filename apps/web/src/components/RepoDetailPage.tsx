import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Alert, Button, Card, Chip } from "@heroui/react";
import { ROUTES } from "../routes";
import {
  ParsedAnnotationTag,
  RepoFileContent,
  RepoFileNode,
  RepoTreeResponse,
} from "../types";

interface RepoDetailPageProps {
  apiBaseUrl: string;
  authHeaders: () => Record<string, string>;
}

function collectAllFilePaths(nodes: RepoFileNode[]): string[] {
  const out: string[] = [];
  for (const node of nodes) {
    if (node.kind === "file") {
      out.push(node.path);
    } else if (node.children.length > 0) {
      out.push(...collectAllFilePaths(node.children));
    }
  }
  return out;
}

function findFirstFile(nodes: RepoFileNode[]): string | null {
  for (const node of nodes) {
    if (node.kind === "file") return node.path;
    if (node.children.length > 0) {
      const found = findFirstFile(node.children);
      if (found) return found;
    }
  }
  return null;
}

function getAnnotationStyle(tag: ParsedAnnotationTag["tag"]) {
  switch (tag) {
    case "warning":
      return {
        rowBg: "bg-amber-500/10 border-l-2 border-amber-400",
        badgeClass: "bg-amber-500/20 text-amber-300",
      };
    case "why":
      return {
        rowBg: "bg-indigo-500/10 border-l-2 border-indigo-400",
        badgeClass: "bg-indigo-500/20 text-indigo-300",
      };
    case "concept":
      return {
        rowBg: "bg-emerald-500/10 border-l-2 border-emerald-400",
        badgeClass: "bg-emerald-500/20 text-emerald-300",
      };
    case "path":
      return {
        rowBg: "bg-purple-500/10 border-l-2 border-purple-400",
        badgeClass: "bg-purple-500/20 text-purple-300",
      };
    case "category":
      return {
        rowBg: "bg-slate-500/10 border-l-2 border-slate-400",
        badgeClass: "bg-slate-500/20 text-slate-300",
      };
    default:
      return {
        rowBg: "bg-sky-500/10 border-l-2 border-sky-400",
        badgeClass: "bg-sky-500/20 text-sky-300",
      };
  }
}

export default function RepoDetailPage({
  apiBaseUrl,
  authHeaders,
}: RepoDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [treeData, setTreeData] = useState<RepoTreeResponse | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [highlightLine, setHighlightLine] = useState<number | null>(null);
  const [historyStack, setHistoryStack] = useState<string[]>([]);
  const [fileContent, setFileContent] = useState<RepoFileContent | null>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(
    new Set()
  );
  const [loadingFile, setLoadingFile] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lineRefs = useRef<Record<number, HTMLTableRowElement | null>>({});

  const allFilePaths = useMemo(
    () => (treeData ? collectAllFilePaths(treeData.tree) : []),
    [treeData]
  );

  useEffect(() => {
    async function loadTree() {
      if (!id) return;
      setError(null);
      try {
        const res = await fetch(`${apiBaseUrl}/api/repos/${id}/tree`, {
          headers: authHeaders(),
        });
        const text = await res.text();
        const data = text ? JSON.parse(text) : {};
        if (!res.ok) {
          throw new Error(data?.error || `HTTP ${res.status}`);
        }
        const treeResp = data as RepoTreeResponse;
        setTreeData(treeResp);

        const initialExpanded = new Set<string>();
        for (const node of treeResp.tree) {
          if (node.kind === "folder") initialExpanded.add(node.path);
        }
        setExpandedFolders(initialExpanded);

        const firstFile = findFirstFile(treeResp.tree);
        if (firstFile) {
          setSelectedPath(firstFile);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    }

    loadTree();
  }, [id, apiBaseUrl, authHeaders]);

  useEffect(() => {
    async function loadFile() {
      if (!id || !selectedPath) return;
      setLoadingFile(true);
      try {
        const res = await fetch(
          `${apiBaseUrl}/api/repos/${id}/file?path=${encodeURIComponent(
            selectedPath
          )}`,
          { headers: authHeaders() }
        );
        const text = await res.text();
        if (res.ok && text) {
          setFileContent(JSON.parse(text) as RepoFileContent);
        }
      } finally {
        setLoadingFile(false);
      }
    }

    loadFile();
  }, [id, selectedPath, apiBaseUrl, authHeaders]);

  useEffect(() => {
    if (highlightLine && lineRefs.current[highlightLine]) {
      lineRefs.current[highlightLine]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [fileContent, highlightLine]);

  function openFile(targetPath: string, targetLine: number | null = null) {
    // Cocokkan path persis atau berdasarkan suffix/basename di tree
    const resolved =
      allFilePaths.find((p) => p === targetPath) ??
      allFilePaths.find((p) => p.endsWith(`/${targetPath}`)) ??
      allFilePaths.find((p) => p.split("/").pop() === targetPath) ??
      targetPath;

    if (selectedPath && selectedPath !== resolved) {
      setHistoryStack((prev) => [...prev, selectedPath]);
    }

    // Pastikan folder induknya terbuka di sidebar
    const parts = resolved.split("/");
    if (parts.length > 1) {
      setExpandedFolders((prev) => {
        const next = new Set(prev);
        let acc = "";
        for (let i = 0; i < parts.length - 1; i++) {
          acc = acc ? `${acc}/${parts[i]}` : parts[i];
          next.add(acc);
        }
        return next;
      });
    }

    setSelectedPath(resolved);
    setHighlightLine(targetLine);
  }

  function handleBackFile() {
    if (historyStack.length === 0) return;
    const prevFile = historyStack[historyStack.length - 1];
    setHistoryStack((prev) => prev.slice(0, -1));
    setSelectedPath(prevFile);
    setHighlightLine(null);
  }

  function toggleFolder(path: string) {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }

  function renderNodes(nodes: RepoFileNode[], depth = 0) {
    return nodes.map((node) => {
      const isFolder = node.kind === "folder";
      const isExpanded = expandedFolders.has(node.path);
      const isSelected = selectedPath === node.path;

      return (
        <div key={node.path}>
          <button
            type="button"
            onClick={() =>
              isFolder ? toggleFolder(node.path) : openFile(node.path, null)
            }
            style={{ paddingLeft: `${depth * 14 + 10}px` }}
            className={`w-full text-left py-1.5 pr-3 rounded-lg text-xs flex items-center gap-2 transition-colors cursor-pointer ${
              isSelected
                ? "bg-accent text-accent-foreground font-medium"
                : "hover:bg-default/60 text-foreground"
            }`}
          >
            <span className="shrink-0 opacity-75">
              {isFolder ? (isExpanded ? "▾" : "▸") : "📄"}
            </span>
            <span className="truncate">{node.name}</span>
          </button>

          {isFolder && isExpanded && node.children.length > 0 && (
            <div>{renderNodes(node.children, depth + 1)}</div>
          )}
        </div>
      );
    });
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Button
          size="sm"
          variant="secondary"
          onPress={() => navigate(ROUTES.REPOSITORY)}
        >
          ← Kembali ke Repository
        </Button>
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>{error}</Alert.Description>
          </Alert.Content>
        </Alert>
      </div>
    );
  }

  if (!treeData) {
    return <p className="text-sm text-muted">Memuat struktur repository...</p>;
  }

  const parsedLines = fileContent?.parsed_lines ?? [];

  return (
    <div className="space-y-4">
      {/* Header Repo Detail */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <Button
            size="sm"
            variant="secondary"
            onPress={() => navigate(ROUTES.REPOSITORY)}
          >
            ← Kembali
          </Button>
          {historyStack.length > 0 && (
            <Button size="sm" variant="secondary" onPress={handleBackFile}>
              ↩ File Sebelumnya
            </Button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold">{treeData.repo.title}</h3>
              <code className="text-xs px-1.5 py-0.5 rounded bg-default/60 text-muted">
                {treeData.repo.name}
              </code>
              <Chip size="sm" variant="soft" color="accent">
                {treeData.repo.language}
              </Chip>
            </div>
            <p className="text-xs text-muted">{treeData.repo.description}</p>
          </div>
        </div>

        <Chip size="sm" variant="soft" color="default">
          {treeData.repo.files_count} file
        </Chip>
      </div>

      {/* GitHub-like File Tree + Code Viewer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Sidebar File & Folder */}
        <Card className="lg:col-span-4 xl:col-span-3">
          <Card.Header className="pb-2">
            <Card.Title className="text-sm">Files</Card.Title>
          </Card.Header>
          <Card.Content className="p-2 max-h-[560px] overflow-y-auto space-y-0.5">
            {treeData.tree.length === 0 ? (
              <p className="text-xs text-muted p-2">Tidak ada file.</p>
            ) : (
              renderNodes(treeData.tree)
            )}
          </Card.Content>
        </Card>

        {/* UI Code Viewer */}
        <Card className="lg:col-span-8 xl:col-span-9 overflow-hidden">
          <Card.Header className="border-b border-border py-3 px-4 flex flex-row items-center justify-between gap-2">
            <code className="text-xs font-medium">
              {selectedPath ?? "Pilih file di sebelah kiri"}
            </code>
            {fileContent && (
              <span className="text-xs text-muted">
                {fileContent.lines_count} baris
              </span>
            )}
          </Card.Header>

          <Card.Content className="p-0">
            {loadingFile ? (
              <p className="text-xs text-muted p-4">Memuat isi file...</p>
            ) : !fileContent ? (
              <p className="text-xs text-muted p-4">
                Pilih file dari sidebar untuk melihat kode.
              </p>
            ) : (
              <div className="overflow-x-auto bg-[#0d1117] text-[#e6edf3] font-mono text-xs leading-6 py-3">
                <table className="w-full border-collapse">
                  <tbody>
                    {parsedLines.map((line) => {
                      const isTarget = highlightLine === line.line_number;
                      const ann = line.annotation;
                      const style = ann ? getAnnotationStyle(ann.tag) : null;

                      return (
                        <tr
                          key={line.line_number}
                          ref={(el) => {
                            lineRefs.current[line.line_number] = el;
                          }}
                          className={`${
                            isTarget
                              ? "bg-yellow-500/20 ring-1 ring-yellow-400/60"
                              : style
                                ? style.rowBg
                                : "hover:bg-white/5"
                          }`}
                        >
                          <td className="select-none text-right text-[#7d8590] px-4 w-12 align-top">
                            {line.line_number}
                          </td>
                          <td className="pr-4 whitespace-pre-wrap break-words">
                            {ann ? (
                              <div className="flex flex-wrap items-center gap-1.5 py-0.5 font-sans">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${style?.badgeClass}`}
                                >
                                  {ann.label}
                                </span>
                                {ann.segments.map((seg, sIdx) => {
                                  if (seg.kind === "file_link" && seg.file) {
                                    return (
                                      <button
                                        key={sIdx}
                                        type="button"
                                        onClick={() =>
                                          openFile(seg.file!, seg.line)
                                        }
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 text-sky-300 font-mono text-[11px] underline decoration-sky-400/60 cursor-pointer"
                                      >
                                        📄 {seg.text} ↗
                                      </button>
                                    );
                                  }
                                  if (seg.kind === "symbol") {
                                    return (
                                      <code
                                        key={sIdx}
                                        className="px-1.5 py-0.5 rounded bg-white/10 text-amber-200 font-mono text-[11px]"
                                      >
                                        {seg.text}
                                      </code>
                                    );
                                  }
                                  if (seg.kind === "url") {
                                    return (
                                      <a
                                        key={sIdx}
                                        href={seg.text}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-sky-300 underline"
                                      >
                                        {seg.text} ↗
                                      </a>
                                    );
                                  }
                                  return (
                                    <span key={sIdx} className="text-[#e6edf3]">
                                      {seg.text}
                                    </span>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="font-mono">{line.raw || " "}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card.Content>
        </Card>
      </div>
    </div>
  );
}
