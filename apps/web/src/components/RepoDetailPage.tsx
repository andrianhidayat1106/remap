import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Alert, Button, Card, Chip, Tabs } from "@heroui/react";
import { motion } from "framer-motion";
import {
  LuArrowLeft,
  LuArrowRight,
  LuBookOpen,
  LuChevronDown,
  LuChevronRight,
  LuCode,
  LuCompass,
  LuExternalLink,
  LuGitBranch,
  LuLightbulb,
  LuSparkles,
  LuTag,
  LuTriangleAlert,
  LuUndo2,
} from "react-icons/lu";
import { ROUTES } from "../routes";
import {
  ParsedAnnotationTag,
  RepoFileContent,
  RepoFileNode,
  RepoRoadmapResponse,
  RepoTreeResponse,
} from "../types";
import { getFileIcon, getFolderIcon } from "../utils/fileIcons";
import { highlightCodeLines } from "../utils/syntaxHighlight";

interface RepoDetailPageProps {
  apiBaseUrl: string;
  authHeaders: () => Record<string, string>;
}

type RepoViewTab = "code" | "roadmap";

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
        Icon: LuTriangleAlert,
      };
    case "why":
      return {
        rowBg: "bg-indigo-500/10 border-l-2 border-indigo-400",
        badgeClass: "bg-indigo-500/20 text-indigo-300",
        Icon: LuLightbulb,
      };
    case "concept":
      return {
        rowBg: "bg-emerald-500/10 border-l-2 border-emerald-400",
        badgeClass: "bg-emerald-500/20 text-emerald-300",
        Icon: LuBookOpen,
      };
    case "path":
      return {
        rowBg: "bg-purple-500/10 border-l-2 border-purple-400",
        badgeClass: "bg-purple-500/20 text-purple-300",
        Icon: LuCompass,
      };
    case "category":
      return {
        rowBg: "bg-slate-500/10 border-l-2 border-slate-400",
        badgeClass: "bg-slate-500/20 text-slate-300",
        Icon: LuTag,
      };
    default:
      return {
        rowBg: "bg-sky-500/10 border-l-2 border-sky-400",
        badgeClass: "bg-sky-500/20 text-sky-300",
        Icon: LuSparkles,
      };
  }
}

export default function RepoDetailPage({
  apiBaseUrl,
  authHeaders,
}: RepoDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [viewTab, setViewTab] = useState<RepoViewTab>("code");
  const [treeData, setTreeData] = useState<RepoTreeResponse | null>(null);
  const [roadmap, setRoadmap] = useState<RepoRoadmapResponse | null>(null);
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

  const highlightedLines = useMemo(() => {
    if (!fileContent) return [];
    return highlightCodeLines(fileContent.content, fileContent.path);
  }, [fileContent]);

  useEffect(() => {
    async function loadTreeAndRoadmap() {
      if (!id) return;
      setError(null);
      try {
        const [treeRes, roadmapRes] = await Promise.all([
          fetch(`${apiBaseUrl}/api/repos/${id}/tree`, {
            headers: authHeaders(),
          }),
          fetch(`${apiBaseUrl}/api/repos/${id}/roadmap`, {
            headers: authHeaders(),
          }),
        ]);

        const treeText = await treeRes.text();
        const data = treeText ? JSON.parse(treeText) : {};
        if (!treeRes.ok) {
          throw new Error(data?.error || `HTTP ${treeRes.status}`);
        }
        const treeResp = data as RepoTreeResponse;
        setTreeData(treeResp);

        if (roadmapRes.ok) {
          const rmText = await roadmapRes.text();
          if (rmText) {
            setRoadmap(JSON.parse(rmText) as RepoRoadmapResponse);
          }
        }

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

    loadTreeAndRoadmap();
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
    if (viewTab === "code" && highlightLine && lineRefs.current[highlightLine]) {
      lineRefs.current[highlightLine]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [viewTab, fileContent, highlightLine]);

  function openFile(targetPath: string, targetLine: number | null = null) {
    const resolved =
      allFilePaths.find((p) => p === targetPath) ??
      allFilePaths.find((p) => p.endsWith(`/${targetPath}`)) ??
      allFilePaths.find((p) => p.split("/").pop() === targetPath) ??
      targetPath;

    if (selectedPath && selectedPath !== resolved) {
      setHistoryStack((prev) => [...prev, selectedPath]);
    }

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
    setViewTab("code");
  }

  function handleBackFile() {
    if (historyStack.length === 0) return;
    const prevFile = historyStack[historyStack.length - 1];
    setHistoryStack((prev) => prev.slice(0, -1));
    setSelectedPath(prevFile);
    setHighlightLine(null);
    setViewTab("code");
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
            style={{ paddingLeft: `${depth * 14 + 8}px` }}
            className={`w-full text-left py-1.5 pr-2.5 rounded-lg text-xs flex items-center gap-1.5 transition-colors cursor-pointer ${
              isSelected
                ? "bg-[#007AFF] dark:bg-[#0A84FF] text-white font-medium"
                : "hover:bg-default/60 text-foreground"
            }`}
          >
            {isFolder ? (
              <>
                {isExpanded ? (
                  <LuChevronDown className="w-3.5 h-3.5 shrink-0 text-muted" />
                ) : (
                  <LuChevronRight className="w-3.5 h-3.5 shrink-0 text-muted" />
                )}
                {getFolderIcon(isExpanded)}
              </>
            ) : (
              <>
                <span className="w-3.5 shrink-0" />
                {getFileIcon(node.name)}
              </>
            )}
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
          <LuArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali</span>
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
    return <p className="text-sm text-muted">Memuat...</p>;
  }

  const parsedLines = fileContent?.parsed_lines ?? [];

  return (
    <div className="space-y-4">
      {/* Header Repo Detail + View Switcher (Code | Roadmap) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            size="sm"
            variant="secondary"
            isIconOnly
            aria-label="Kembali ke Repository"
            onPress={() => navigate(ROUTES.REPOSITORY)}
          >
            <LuArrowLeft className="w-4 h-4" />
          </Button>
          {historyStack.length > 0 && (
            <Button size="sm" variant="secondary" onPress={handleBackFile}>
              <LuUndo2 className="w-3.5 h-3.5" />
              <span>Sebelumnya</span>
            </Button>
          )}
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold">{treeData.repo.title}</h3>
            <code className="text-xs px-1.5 py-0.5 rounded bg-default/60 text-muted">
              {treeData.repo.name}
            </code>
            <Chip size="sm" variant="soft" color="accent">
              {treeData.repo.language}
            </Chip>
          </div>
        </div>

        <Tabs
          selectedKey={viewTab}
          onSelectionChange={(key) => setViewTab(key as RepoViewTab)}
        >
          <Tabs.ListContainer>
            <Tabs.List aria-label="Mode tampilan repository">
              <Tabs.Tab id="code">
                <span className="inline-flex items-center gap-1.5">
                  <LuCode className="w-3.5 h-3.5" />
                  Code
                </span>
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="roadmap">
                <span className="inline-flex items-center gap-1.5">
                  <LuGitBranch className="w-3.5 h-3.5" />
                  Roadmap
                </span>
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>
        </Tabs>
      </div>

      {viewTab === "roadmap" ? (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="space-y-4"
        >
          {/* Roadmap Info Header */}
          <Card className="rounded-2xl">
            <Card.Content className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#5856D6]/12 text-[#5856D6] dark:bg-[#5E5CE6]/20 dark:text-[#5E5CE6] flex items-center justify-center">
                  <LuGitBranch className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold">
                    Code Roadmap ({roadmap?.nodes.length ?? 0} file)
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <Chip
                  size="sm"
                  variant="soft"
                  color={roadmap?.source === "file" ? "success" : "accent"}
                >
                  {roadmap?.source === "file"
                    ? "remap-roadmap.json"
                    : "Auto Scan"}
                </Chip>
                {roadmap?.entry && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() => openFile(roadmap.entry!, 1)}
                  >
                    {getFileIcon(roadmap.entry)}
                    <span>Entry: {roadmap.entry}</span>
                    <LuExternalLink className="w-3 h-3" />
                  </Button>
                )}
              </div>
            </Card.Content>
          </Card>

          {/* Roadmap Nodes */}
          {!roadmap || roadmap.nodes.length === 0 ? (
            <Card className="rounded-2xl">
              <Card.Content className="p-8 text-center space-y-2">
                <p className="text-sm font-medium">
                  Belum ada fungsi yang terpetakan
                </p>
                <p className="text-xs text-muted">
                  Tambahkan <code>remap-roadmap.json</code> di folder repo atau gunakan kode dengan definisi fungsi.
                </p>
              </Card.Content>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {roadmap.nodes.map((node, idx) => (
                <motion.div
                  key={node.file}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: idx * 0.04 }}
                >
                  <Card className="rounded-2xl h-full">
                    <Card.Header className="pb-2 flex flex-row items-center justify-between gap-2 border-b border-border">
                      <button
                        type="button"
                        onClick={() => openFile(node.file, 1)}
                        className="flex items-center gap-2 min-w-0 hover:text-[#007AFF] dark:hover:text-[#0A84FF] transition-colors cursor-pointer"
                      >
                        {getFileIcon(node.file)}
                        <code className="text-xs font-semibold truncate">
                          {node.file}
                        </code>
                        <LuExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                      </button>
                      <Chip size="sm" variant="soft" color="default">
                        {node.functions.length} fn
                      </Chip>
                    </Card.Header>

                    <Card.Content className="p-4 space-y-3">
                      {node.functions.map((fn, fIdx) => (
                        <div
                          key={`${fn.name}-${fIdx}`}
                          className="p-3 rounded-xl bg-default/40 border border-border space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => openFile(node.file, fn.line)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007AFF] dark:text-[#0A84FF] hover:underline cursor-pointer"
                            >
                              <LuCode className="w-3.5 h-3.5" />
                              <span>{fn.name}()</span>
                            </button>
                            {fn.line && (
                              <span className="text-[11px] text-muted">
                                baris {fn.line}
                              </span>
                            )}
                          </div>

                          {fn.summary && (
                            <p className="text-xs text-muted">{fn.summary}</p>
                          )}

                          {fn.calls.length > 0 && (
                            <div className="pt-1 flex flex-wrap gap-1.5">
                              {fn.calls.map((call, cIdx) => (
                                <button
                                  key={`${call.file}-${call.function}-${cIdx}`}
                                  type="button"
                                  onClick={() => openFile(call.file, call.line)}
                                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#007AFF]/10 hover:bg-[#007AFF]/20 dark:bg-[#0A84FF]/15 dark:hover:bg-[#0A84FF]/25 text-[#007AFF] dark:text-[#0A84FF] text-[11px] font-mono transition-colors cursor-pointer"
                                >
                                  <LuArrowRight className="w-3 h-3 shrink-0" />
                                  {getFileIcon(call.file)}
                                  <span>
                                    {call.file}:{call.function}()
                                    {call.line ? `:${call.line}` : ""}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </Card.Content>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      ) : (
        /* VS Code / GitHub-like File Tree + Colorful Code Viewer */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <Card className="lg:col-span-4 xl:col-span-3 rounded-2xl">
            <Card.Header className="pb-2">
              <Card.Title className="text-xs uppercase tracking-wider text-muted">
                Explorer
              </Card.Title>
            </Card.Header>
            <Card.Content className="p-2 max-h-[580px] overflow-y-auto space-y-0.5">
              {treeData.tree.length === 0 ? (
                <p className="text-xs text-muted p-2">Kosong</p>
              ) : (
                renderNodes(treeData.tree)
              )}
            </Card.Content>
          </Card>

          <Card className="lg:col-span-8 xl:col-span-9 rounded-2xl overflow-hidden">
            <Card.Header className="border-b border-border py-2.5 px-4 flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {selectedPath && getFileIcon(selectedPath)}
                <code className="text-xs font-medium truncate">
                  {selectedPath ?? "Pilih file"}
                </code>
              </div>
              {fileContent && (
                <span className="text-xs text-muted shrink-0">
                  {fileContent.lines_count} baris
                </span>
              )}
            </Card.Header>

            <Card.Content className="p-0">
              {loadingFile ? (
                <p className="text-xs text-muted p-4">Memuat...</p>
              ) : !fileContent ? (
                <p className="text-xs text-muted p-4">
                  Pilih file di Explorer.
                </p>
              ) : (
                <motion.div
                  key={selectedPath ?? "code"}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.16 }}
                  className="overflow-x-auto bg-[#0d1117] text-[#e6edf3] font-mono text-xs leading-6 py-3"
                >
                  <table className="w-full border-collapse">
                    <tbody>
                      {parsedLines.map((line) => {
                        const isTarget = highlightLine === line.line_number;
                        const ann = line.annotation;
                        const style = ann ? getAnnotationStyle(ann.tag) : null;
                        const AnnIcon = style?.Icon;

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
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${style?.badgeClass}`}
                                  >
                                    {AnnIcon && <AnnIcon className="w-3 h-3" />}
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
                                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 text-sky-300 font-mono text-[11px] cursor-pointer"
                                        >
                                          {getFileIcon(seg.file)}
                                          <span>{seg.text}</span>
                                          <LuExternalLink className="w-3 h-3" />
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
                                          className="inline-flex items-center gap-1 text-sky-300 underline"
                                        >
                                          <span>{seg.text}</span>
                                          <LuExternalLink className="w-3 h-3" />
                                        </a>
                                      );
                                    }
                                    return (
                                      <span
                                        key={sIdx}
                                        className="text-[#e6edf3]"
                                      >
                                        {seg.text}
                                      </span>
                                    );
                                  })}
                                </div>
                              ) : (
                                <span
                                  className="font-mono"
                                  dangerouslySetInnerHTML={{
                                    __html:
                                      highlightedLines[line.line_number - 1] ||
                                      " ",
                                  }}
                                />
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </motion.div>
              )}
            </Card.Content>
          </Card>
        </div>
      )}
    </div>
  );
}
