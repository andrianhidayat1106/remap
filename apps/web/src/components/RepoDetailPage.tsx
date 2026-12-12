import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Alert, Button, Card, Chip } from "@heroui/react";
import { ROUTES } from "../routes";
import { RepoFileContent, RepoFileNode, RepoTreeResponse } from "../types";

interface RepoDetailPageProps {
  apiBaseUrl: string;
  authHeaders: () => Record<string, string>;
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

export default function RepoDetailPage({
  apiBaseUrl,
  authHeaders,
}: RepoDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [treeData, setTreeData] = useState<RepoTreeResponse | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<RepoFileContent | null>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(
    new Set()
  );
  const [loadingFile, setLoadingFile] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadTree() {
      if (!id) return;
      setError(null);
      try {
        const res = await fetch(`${apiBaseUrl}/api/repos/${id}/tree`, {
          headers: authHeaders(),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data?.error || `HTTP ${res.status}`);
        }
        const data: RepoTreeResponse = await res.json();
        setTreeData(data);

        // Buka semua folder level teratas secara default
        const initialExpanded = new Set<string>();
        for (const node of data.tree) {
          if (node.kind === "folder") initialExpanded.add(node.path);
        }
        setExpandedFolders(initialExpanded);

        const firstFile = findFirstFile(data.tree);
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
        if (res.ok) {
          setFileContent(await res.json());
        }
      } finally {
        setLoadingFile(false);
      }
    }

    loadFile();
  }, [id, selectedPath, apiBaseUrl, authHeaders]);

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
              isFolder ? toggleFolder(node.path) : setSelectedPath(node.path)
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

  const lines = fileContent ? fileContent.content.split("\n") : [];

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
                    {lines.map((line, idx) => (
                      <tr key={idx} className="hover:bg-white/5">
                        <td className="select-none text-right text-[#7d8590] px-4 w-12 align-top">
                          {idx + 1}
                        </td>
                        <td className="pr-4 whitespace-pre">{line || " "}</td>
                      </tr>
                    ))}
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
