import { Button, Card, Chip } from "@heroui/react";
import { RepoSummary } from "../types";

interface RepositoryPageProps {
  repos: RepoSummary[];
  onTogglePin: (repoId: string) => Promise<void>;
}

export default function RepositoryPage({
  repos,
  onTogglePin,
}: RepositoryPageProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">Daftar Repository</h3>
          <p className="text-xs text-muted">
            Pilih atau kelola repository yang sudah dipindai komentarnya oleh remap.
          </p>
        </div>
        <Chip size="sm" variant="soft" color="accent">
          {repos.length} Repository
        </Chip>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {repos.map((repo) => (
          <Card key={repo.id}>
            <Card.Content className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm">{repo.name}</span>
                  <Chip size="sm" variant="soft" color="default">
                    {repo.language}
                  </Chip>
                  {repo.pinned && (
                    <Chip size="sm" variant="soft" color="accent">
                      Pinned
                    </Chip>
                  )}
                </div>
                <p className="text-xs text-muted">{repo.description}</p>
                <p className="text-xs text-muted">
                  {repo.files_count} file • {repo.annotations_count} anotasi •
                  Di-upload {repo.uploaded_at}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant={repo.pinned ? "primary" : "secondary"}
                  onPress={() => onTogglePin(repo.id)}
                >
                  {repo.pinned ? "Unpin" : "Pin"}
                </Button>
              </div>
            </Card.Content>
          </Card>
        ))}
      </div>
    </div>
  );
}
