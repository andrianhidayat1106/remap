import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, Chip, Tabs } from "@heroui/react";
import { repoDetailPath } from "../routes";
import {
  DailyActivityDot,
  RepoHistoryItem,
  RepoSummary,
} from "../types";

interface HomePageProps {
  repos: RepoSummary[];
  dailyActivity: DailyActivityDot[];
  history: RepoHistoryItem[];
  onTogglePin: (repoId: string) => Promise<void>;
  onOpenRepo: () => void;
}

type ProductivityFilter = "all" | "explanations" | "uploads";

export default function HomePage({
  repos,
  dailyActivity,
  history,
  onTogglePin,
  onOpenRepo,
}: HomePageProps) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<ProductivityFilter>("all");
  const [selectedDay, setSelectedDay] = useState<DailyActivityDot | null>(
    dailyActivity[dailyActivity.length - 1] ?? null
  );
  const [pinningId, setPinningId] = useState<string | null>(null);

  const sortedRepos = useMemo(() => {
    return [...repos].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [repos]);

  const pinnedCount = useMemo(
    () => repos.filter((r) => r.pinned).length,
    [repos]
  );

  const totalAnnotations = useMemo(
    () => repos.reduce((acc, r) => acc + r.annotations_count, 0),
    [repos]
  );

  function getDotCount(day: DailyActivityDot): number {
    if (filter === "explanations") return day.explanation_updates;
    if (filter === "uploads") return day.repo_uploads;
    return day.explanation_updates + day.repo_uploads;
  }

  function getDotVisual(day: DailyActivityDot) {
    const count = getDotCount(day);
    if (count === 0) {
      return {
        sizeClass: "w-3 h-3",
        colorClass: "bg-default-200 border border-border",
      };
    }

    const isUploadFocused =
      filter === "uploads" ||
      (filter === "all" && day.repo_uploads > 0);

    const sizeClass =
      count >= 5
        ? "w-6 h-6"
        : count >= 3
          ? "w-5 h-5"
          : "w-4 h-4";

    const colorClass = isUploadFocused
      ? "bg-success text-success-foreground shadow-sm"
      : "bg-accent text-accent-foreground shadow-sm";

    return { sizeClass, colorClass };
  }

  async function handlePinClick(repoId: string) {
    setPinningId(repoId);
    try {
      await onTogglePin(repoId);
    } finally {
      setPinningId(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* Ringkasan Singkat */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <Card.Content className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted">Total Repository</p>
              <p className="text-2xl font-bold">{repos.length}</p>
            </div>
            <Chip size="sm" variant="soft" color="default">
              {pinnedCount} di-pin
            </Chip>
          </Card.Content>
        </Card>

        <Card>
          <Card.Content className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted">Total Penjelasan</p>
              <p className="text-2xl font-bold">{totalAnnotations}</p>
            </div>
            <Chip size="sm" variant="soft" color="accent">
              Tag :x= / :!=
            </Chip>
          </Card.Content>
        </Card>

        <Card>
          <Card.Content className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted">Aktivitas 14 Hari</p>
              <p className="text-2xl font-bold">
                {dailyActivity.reduce(
                  (acc, d) => acc + d.explanation_updates + d.repo_uploads,
                  0
                )}
              </p>
            </div>
            <Chip size="sm" variant="soft" color="success">
              Aktif
            </Chip>
          </Card.Content>
        </Card>
      </section>

      {/* Grafik Productivity: Titik-Titik Harian */}
      <section>
        <Card>
          <Card.Header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <Card.Title>Grafik Productivity (Titik-Titik Harian)</Card.Title>
              <Card.Description>
                Pantau hari apa saja kamu memperbarui penjelasan kode atau meng-upload repository baru.
              </Card.Description>
            </div>

            <Tabs
              selectedKey={filter}
              onSelectionChange={(key) => setFilter(key as ProductivityFilter)}
            >
              <Tabs.ListContainer>
                <Tabs.List aria-label="Filter grafik produktivitas">
                  <Tabs.Tab id="all">
                    Semua
                    <Tabs.Indicator />
                  </Tabs.Tab>
                  <Tabs.Tab id="explanations">
                    Update Penjelasan
                    <Tabs.Indicator />
                  </Tabs.Tab>
                  <Tabs.Tab id="uploads">
                    Upload Repo
                    <Tabs.Indicator />
                  </Tabs.Tab>
                </Tabs.List>
              </Tabs.ListContainer>
            </Tabs>
          </Card.Header>

          <Card.Content className="space-y-5">
            {/* Dot Timeline */}
            <div className="overflow-x-auto pb-2">
              <div className="min-w-[600px] grid grid-cols-14 gap-2 items-end pt-4 px-2">
                {dailyActivity.map((day) => {
                  const count = getDotCount(day);
                  const { sizeClass, colorClass } = getDotVisual(day);
                  const isSelected = selectedDay?.date === day.date;

                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      title={`${day.label}: ${day.explanation_updates} update penjelasan, ${day.repo_uploads} upload repo`}
                      className={`flex flex-col items-center gap-2 p-1.5 rounded-lg transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-default/70 ring-1 ring-accent"
                          : "hover:bg-default/40"
                      }`}
                    >
                      <span className="text-[11px] font-medium text-muted h-4">
                        {count > 0 ? count : ""}
                      </span>
                      <div className="h-8 flex items-center justify-center">
                        <span
                          className={`rounded-full transition-all flex items-center justify-center ${sizeClass} ${colorClass}`}
                        />
                      </div>
                      <span className="text-[10px] text-muted whitespace-nowrap">
                        {day.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Legenda + Detail Titik Terpilih */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-border text-xs">
              <div className="flex flex-wrap items-center gap-4 text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-default-200 border border-border inline-block" />
                  Tidak ada aktivitas
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3.5 h-3.5 rounded-full bg-accent inline-block" />
                  Update penjelasan
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3.5 h-3.5 rounded-full bg-success inline-block" />
                  Upload repo
                </span>
              </div>

              {selectedDay && (
                <div className="text-foreground">
                  <strong>{selectedDay.label}:</strong>{" "}
                  {selectedDay.explanation_updates} update penjelasan,{" "}
                  {selectedDay.repo_uploads} upload repo
                  {selectedDay.highlights.length > 0 && (
                    <span className="text-muted">
                      {" "}
                      — {selectedDay.highlights.join(" • ")}
                    </span>
                  )}
                </div>
              )}
            </div>
          </Card.Content>
        </Card>
      </section>

      {/* Ringkasan Penjelasan Repo (Bisa di-Pin) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">
              Ringkasan Penjelasan Repository
            </h3>
            <p className="text-xs text-muted">
              Pin repository penting agar selalu tampil di bagian paling atas.
            </p>
          </div>
          <Button variant="secondary" size="sm" onPress={onOpenRepo}>
            Lihat Semua Repo
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sortedRepos.map((repo) => (
            <Card key={repo.id}>
              <Card.Header className="flex flex-row items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => navigate(repoDetailPath(repo.id))}
                      className="text-left hover:text-accent transition-colors cursor-pointer"
                    >
                      <Card.Title className="truncate">{repo.title || repo.name}</Card.Title>
                    </button>
                    <Chip size="sm" variant="soft" color="default">
                      {repo.language}
                    </Chip>
                    {repo.pinned && (
                      <Chip size="sm" variant="soft" color="accent">
                        Pinned
                      </Chip>
                    )}
                  </div>
                  <Card.Description>{repo.description}</Card.Description>
                </div>

                <Button
                  size="sm"
                  variant={repo.pinned ? "primary" : "secondary"}
                  isPending={pinningId === repo.id}
                  onPress={() => handlePinClick(repo.id)}
                >
                  {repo.pinned ? "Unpin" : "Pin"}
                </Button>
              </Card.Header>

              <Card.Content className="space-y-3 text-sm">
                <div className="p-3 rounded-lg bg-default/40 border border-border text-xs leading-relaxed">
                  <span className="font-semibold text-foreground">
                    Ringkasan terbaru:{" "}
                  </span>
                  <span className="text-muted">{repo.latest_explanation}</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <span>
                    {repo.files_count} file • {repo.annotations_count} anotasi
                  </span>
                  <span>
                    Upload: {repo.uploaded_at} • Update: {repo.explanation_updated_at}
                  </span>
                </div>
              </Card.Content>
            </Card>
          ))}
        </div>
      </section>

      {/* History Terbaru List Repo */}
      <section>
        <Card>
          <Card.Header>
            <Card.Title>History Terbaru List Repo</Card.Title>
            <Card.Description>
              Riwayat terbaru kapan repository di-upload dan kapan penjelasannya diperbarui.
            </Card.Description>
          </Card.Header>

          <Card.Content className="divide-y divide-border">
            {history.map((item) => {
              const isUpload = item.action === "repo_uploaded";
              return (
                <div
                  key={item.id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">
                        {item.repo_name}
                      </span>
                      <Chip
                        size="sm"
                        variant="soft"
                        color={isUpload ? "success" : "accent"}
                      >
                        {isUpload ? "Upload Repo" : "Update Penjelasan"}
                      </Chip>
                    </div>
                    <p className="text-xs text-muted">{item.summary}</p>
                  </div>
                  <span className="text-xs text-muted whitespace-nowrap">
                    {item.timestamp}
                  </span>
                </div>
              );
            })}
          </Card.Content>
        </Card>
      </section>
    </div>
  );
}
