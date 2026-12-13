import { ChangeEvent, FormEvent, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Chip,
  Form,
  Input,
  Label,
  TextField,
} from "@heroui/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  LuCode,
  LuFileCode2,
  LuFolderGit2,
  LuFolderOpen,
  LuFolderPlus,
  LuMessageSquareText,
  LuPencil,
  LuPin,
  LuPinOff,
  LuTrash2,
  LuX,
} from "react-icons/lu";
import { repoDetailPath } from "../routes";
import {
  CreateRepoRequest,
  RepoFileInput,
  RepoSummary,
  UpdateRepoRequest,
} from "../types";

interface RepositoryPageProps {
  repos: RepoSummary[];
  onCreateRepo: (payload: CreateRepoRequest) => Promise<void>;
  onUpdateRepo: (repoId: string, payload: UpdateRepoRequest) => Promise<void>;
  onDeleteRepo: (repoId: string) => Promise<void>;
  onTogglePin: (repoId: string) => Promise<void>;
}

const IGNORED_SEGMENTS = new Set([
  "node_modules",
  ".git",
  "target",
  "dist",
  "build",
  ".next",
  ".DS_Store",
]);

const BINARY_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".icns",
  ".woff",
  ".woff2",
  ".ttf",
  ".pdf",
  ".zip",
  ".tar",
  ".gz",
  ".exe",
  ".dmg",
  ".dll",
  ".so",
  ".dylib",
]);

const MAX_FILE_BYTES = 512 * 1024;
const MAX_ROADMAP_FILE_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
const MAX_FILES_COUNT = 500;

const ROADMAP_NAMES = new Set([
  "remap-readme.md",
  "remap-roadmap.md",
  "remap-roadmap.json",
]);

export default function RepositoryPage({
  repos,
  onCreateRepo,
  onUpdateRepo,
  onDeleteRepo,
  onTogglePin,
}: RepositoryPageProps) {
  const navigate = useNavigate();
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState("");
  const [repoName, setRepoName] = useState("");
  const [description, setDescription] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<RepoFileInput[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");

  async function handleFolderChange(e: ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setError(null);
    const parsedFiles: RepoFileInput[] = [];
    let detectedFolderName = "";
    let totalBytes = 0;

    for (const file of Array.from(fileList)) {
      const rel = file.webkitRelativePath || file.name;
      const segments = rel.split("/").filter(Boolean);
      if (!detectedFolderName && segments.length > 1) {
        detectedFolderName = segments[0];
      }

      if (segments.some((seg) => IGNORED_SEGMENTS.has(seg))) {
        continue;
      }
      const lowerName = file.name.toLowerCase();
      if (
        lowerName === ".ds_store" ||
        Array.from(BINARY_EXTENSIONS).some((ext) => lowerName.endsWith(ext))
      ) {
        continue;
      }
      const isRoadmapFile = ROADMAP_NAMES.has(lowerName);
      const sizeLimit = isRoadmapFile ? MAX_ROADMAP_FILE_BYTES : MAX_FILE_BYTES;
      if (file.size > sizeLimit) {
        continue;
      }
      if (
        parsedFiles.length >= MAX_FILES_COUNT ||
        totalBytes + file.size > MAX_TOTAL_BYTES
      ) {
        break;
      }

      const relativePath =
        segments.length > 1 ? segments.slice(1).join("/") : file.name;

      try {
        const content = await file.text();
        if (content.includes("\u0000")) continue;
        totalBytes += content.length;
        parsedFiles.push({ path: relativePath, content });
      } catch {
        // Lewati file non-teks
      }
    }

    if (detectedFolderName) {
      setRepoName(detectedFolderName);
      if (!title.trim()) {
        setTitle(detectedFolderName);
      }
    }

    setUploadedFiles(parsedFiles);
    if (parsedFiles.length === 0) {
      setError("Folder tidak memiliki file kode yang dapat dibaca.");
    }
  }

  async function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (uploadedFiles.length === 0) {
      setError("Pilih folder terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      await onCreateRepo({
        title: title.trim() || repoName.trim(),
        name: repoName.trim(),
        description: description.trim() || undefined,
        files: uploadedFiles,
      });

      setTitle("");
      setRepoName("");
      setDescription("");
      setUploadedFiles([]);
      setShowAddForm(false);
      if (folderInputRef.current) {
        folderInputRef.current.value = "";
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(repo: RepoSummary) {
    setEditingId(repo.id);
    setEditTitle(repo.title);
    setEditDescription(repo.description);
  }

  async function handleSaveEdit(repoId: string) {
    await onUpdateRepo(repoId, {
      title: editTitle,
      description: editDescription,
    });
    setEditingId(null);
  }

  return (
    <div className="space-y-5">
      {/* Header Aksi */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#5856D6]/12 text-[#5856D6] dark:bg-[#5E5CE6]/20 dark:text-[#5E5CE6] flex items-center justify-center">
            <LuFolderGit2 className="w-4 h-4" />
          </div>
          <h3 className="text-base font-semibold">Repository</h3>
          <Chip size="sm" variant="soft" color="accent">
            {repos.length}
          </Chip>
        </div>

        <Button
          size="sm"
          variant={showAddForm ? "secondary" : "primary"}
          onPress={() => {
            setShowAddForm((prev) => !prev);
            setError(null);
          }}
        >
          {showAddForm ? (
            <>
              <LuX className="w-3.5 h-3.5" />
              <span>Tutup</span>
            </>
          ) : (
            <>
              <LuFolderPlus className="w-3.5 h-3.5" />
              <span>Tambah Repo</span>
            </>
          )}
        </Button>
      </div>

      {/* Form Tambah Repository (AnimatePresence) */}
      <AnimatePresence>
        {showAddForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <Card className="rounded-2xl border border-[#007AFF]/25">
              <Card.Header className="flex flex-row items-center gap-2">
                <LuFolderPlus className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF]" />
                <Card.Title className="text-sm">
                  Upload Folder Repository
                </Card.Title>
              </Card.Header>

              <Card.Content className="space-y-4">
                {error && (
                  <Alert status="danger">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Description>{error}</Alert.Description>
                    </Alert.Content>
                  </Alert>
                )}

                <Form onSubmit={handleCreateSubmit} className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      ref={folderInputRef}
                      type="file"
                      multiple
                      webkitdirectory=""
                      onChange={handleFolderChange}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onPress={() => folderInputRef.current?.click()}
                    >
                      <LuFolderOpen className="w-4 h-4 text-[#FF9500]" />
                      <span>Pilih Folder</span>
                    </Button>
                    <span className="text-xs text-muted">
                      {uploadedFiles.length > 0
                        ? `${uploadedFiles.length} file (${repoName})`
                        : "Belum dipilih"}
                    </span>
                    {uploadedFiles.some((f) =>
                      ROADMAP_NAMES.has(
                        (f.path.split("/").pop() ?? f.path).toLowerCase()
                      )
                    ) && (
                      <Chip size="sm" variant="soft" color="success">
                        Roadmap terdeteksi
                      </Chip>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <TextField
                      isRequired
                      fullWidth
                      value={title}
                      onChange={setTitle}
                    >
                      <Label>Judul</Label>
                      <Input placeholder="Contoh: Aplikasi Kasir Go" />
                    </TextField>

                    <TextField
                      isRequired
                      fullWidth
                      value={repoName}
                      onChange={setRepoName}
                    >
                      <Label>Nama Repo</Label>
                      <Input placeholder="Otomatis dari folder" />
                    </TextField>
                  </div>

                  <TextField
                    fullWidth
                    value={description}
                    onChange={setDescription}
                  >
                    <Label>Deskripsi</Label>
                    <Input placeholder="Opsional" />
                  </TextField>

                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onPress={() => setShowAddForm(false)}
                    >
                      Batal
                    </Button>
                    <Button type="submit" isPending={submitting}>
                      Simpan
                    </Button>
                  </div>
                </Form>
              </Card.Content>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* List Repository */}
      {repos.length === 0 ? (
        <Card className="rounded-2xl">
          <Card.Content className="p-10 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-default/60 mx-auto flex items-center justify-center text-muted">
              <LuFolderGit2 className="w-5 h-5" />
            </div>
            <p className="font-medium text-sm">Belum ada repository</p>
          </Card.Content>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {repos.map((repo, idx) => {
            const isEditing = editingId === repo.id;

            return (
              <motion.div
                key={repo.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: idx * 0.03 }}
              >
                <Card className="rounded-2xl">
                  <Card.Content className="p-4 space-y-3">
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <TextField
                            fullWidth
                            value={editTitle}
                            onChange={setEditTitle}
                          >
                            <Label>Judul</Label>
                            <Input />
                          </TextField>
                          <TextField
                            fullWidth
                            value={editDescription}
                            onChange={setEditDescription}
                          >
                            <Label>Deskripsi</Label>
                            <Input />
                          </TextField>
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onPress={() => setEditingId(null)}
                          >
                            Batal
                          </Button>
                          <Button
                            size="sm"
                            onPress={() => handleSaveEdit(repo.id)}
                          >
                            Simpan
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div
                          className="space-y-1 cursor-pointer min-w-0 flex-1"
                          onClick={() => navigate(repoDetailPath(repo.id))}
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm hover:text-[#007AFF] dark:hover:text-[#0A84FF] transition-colors">
                              {repo.title}
                            </span>
                            <code className="text-xs px-1.5 py-0.5 rounded bg-default/60 text-muted">
                              {repo.name}
                            </code>
                            <Chip size="sm" variant="soft" color="default">
                              {repo.language}
                            </Chip>
                            {repo.pinned && (
                              <Chip size="sm" variant="soft" color="accent">
                                <LuPin className="w-3 h-3" />
                              </Chip>
                            )}
                          </div>
                          <div className="flex items-center gap-4 text-xs text-muted">
                            <span className="inline-flex items-center gap-1">
                              <LuFileCode2 className="w-3.5 h-3.5 text-[#007AFF] dark:text-[#0A84FF]" />
                              {repo.files_count}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <LuMessageSquareText className="w-3.5 h-3.5 text-[#5856D6] dark:text-[#5E5CE6]" />
                              {repo.annotations_count}
                            </span>
                            <span>{repo.uploaded_at}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            size="sm"
                            variant="primary"
                            onPress={() => navigate(repoDetailPath(repo.id))}
                          >
                            <LuCode className="w-3.5 h-3.5" />
                            <span>Code</span>
                          </Button>
                          <Button
                            size="sm"
                            isIconOnly
                            variant={repo.pinned ? "primary" : "secondary"}
                            aria-label={repo.pinned ? "Unpin" : "Pin"}
                            onPress={() => onTogglePin(repo.id)}
                          >
                            {repo.pinned ? (
                              <LuPinOff className="w-3.5 h-3.5" />
                            ) : (
                              <LuPin className="w-3.5 h-3.5" />
                            )}
                          </Button>
                          <Button
                            size="sm"
                            isIconOnly
                            variant="secondary"
                            aria-label="Edit"
                            onPress={() => startEdit(repo)}
                          >
                            <LuPencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            isIconOnly
                            variant="danger-soft"
                            aria-label="Hapus"
                            onPress={() => onDeleteRepo(repo.id)}
                          >
                            <LuTrash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card.Content>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
