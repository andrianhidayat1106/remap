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
  accountCreatedAt: string;
  repos: RepoSummary[];
  dailyActivity: DailyActivityDot[];
  history: RepoHistoryItem[];
  onTogglePin: (repoId: string) => Promise<void>;
  onOpenRepo: () => void;
}

type ProductivityFilter = "all" | "explanations" | "uploads";

const MONTH_ABBR = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export default function HomePage({
  accountCreatedAt,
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

  // Kelompokkan 365 hari menjadi kolom mingguan (7 baris per minggu)
  const weeks = useMemo(() => {
    const cols: DailyActivityDot[][] = [];
    for (let i = 0; i < dailyActivity.length; i += 7) {
      cols.push(dailyActivity.slice(i, i + 7));
    }
    return cols;
  }, [dailyActivity]);

  const totalYearActivity = useMemo(
    () =>
      dailyActivity.reduce(
        (acc, d) => acc + d.explanation_updates + d.repo_uploads,
        0
      ),
    [dailyActivity]
  );

  function getDotCount(day: DailyActivityDot): number {
    if (filter === "explanations") return day.explanation_updates;
    if (filter === "uploads") return day.repo_uploads;
    return day.explanation_updates + day.repo_uploads;
  }

  function getDotClass(day: DailyActivityDot): string {
    const count = getDotCount(day);
    if (count === 0) {
      return "bg-default-200/70 border border-border/60";
    }

    const isUploadDay =
      filter === "uploads" || (filter === "all" && day.repo_uploads > 0);

    if (isUploadDay) {
      return count >= 4
        ? "bg-success"
        : "bg-success/75";
    }

    if (count >= 5) return "bg-accent";
    if (count >= 3) return "bg-accent/75";
    return "bg-accent/45";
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
              <p className="text-xs text-muted">Aktivitas 1 Tahun</p>
              <p className="text-2xl font-bold">{totalYearActivity}</p>
            </div>
            <Chip size="sm" variant="soft" color="success">
              Sejak {accountCreatedAt}
            </Chip>
          </Card.Content>
        </Card>
      </section>

      {/* Grafik Productivity Ringkas 1 Tahun (Titik-Titik Harian) */}
      <section>
        <Card>
          <Card.Header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <Card.Title>
                Grafik Productivity (1 Tahun • Sejak {accountCreatedAt})
              </Card.Title>
              <Card.Description>
                Ringkasan titik harian update penjelasan kode & upload repository selama 1 tahun terakhir.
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

          <Card.Content className="space-y-4">
            {/* Compact 53-Week Dot Grid */}
            <div className="overflow-x-auto pb-1">
              <div className="inline-flex flex-col gap-1.5 min-w-full">
                {/* Label Bulan */}
                <div className="flex gap-1 text-[10px] text-muted pl-1">
                  {weeks.map((week, wIdx) => {
                    const firstDay = week[0];
                    const monthNum = firstDay
                      ? parseInt(firstDay.date.split("-")[1], 10)
                      : 0;
                    const prevWeek = weeks[wIdx - 1]?.[0];
                    const prevMonthNum = prevWeek
                      ? parseInt(prevWeek.date.split("-")[1], 10)
                      : 0;
                    const showLabel = wIdx === 0 || monthNum !== prevMonthNum;
                    return (
                      <div key={wIdx} className="w-3 shrink-0">
                        {showLabel ? MONTH_ABBR[monthNum - 1] ?? "" : ""}
                      </div>
                    );
                  })}
                </div>

                {/* Titik Harian (53 kolom x 7 baris) */}
                <div className="flex gap-1">
                  {weeks.map((week, wIdx) => (
                    <div key={wIdx} className="flex flex-col gap-1">
                      {week.map((day) => {
                        const isSelected = selectedDay?.date === day.date;
                        return (
                          <button
                            key={day.date}
                            type="button"
                            onMouseEnter={() => setSelectedDay(day)}
                            onClick={() => setSelectedDay(day)}
                            title={`${day.label}: ${day.explanation_updates} update penjelasan, ${day.repo_uploads} upload repo`}
                            className={`w-3 h-3 rounded-full transition-transform cursor-pointer ${getDotClass(
                              day
                            )} ${
                              isSelected
                                ? "ring-2 ring-foreground scale-125"
                                : "hover:scale-125"
                            }`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Legenda + Detail Titik Terpilih */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border text-xs">
              <div className="flex flex-wrap items-center gap-4 text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-default-200/70 border border-border/60 inline-block" />
                  Kosong
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-accent inline-block" />
                  Update penjelasan
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-success inline-block" />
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

        {sortedRepos.length === 0 ? (
          <Card>
            <Card.Content className="p-8 text-center space-y-3">
              <p className="font-medium text-sm">Belum ada repository</p>
              <p className="text-xs text-muted">
                Upload folder repository pertamamu di halaman Repository untuk mulai membaca kode dan anotasi.
              </p>
              <div>
                <Button size="sm" onPress={onOpenRepo}>
                  + Upload Repository
                </Button>
              </div>
            </Card.Content>
          </Card>
        ) : (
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
                      <Card.Title className="truncate">
                        {repo.title || repo.name}
                      </Card.Title>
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
        )}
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
            {history.length === 0 ? (
              <p className="text-xs text-muted py-4 text-center">
                Belum ada riwayat aktivitas. Riwayat akan muncul otomatis setelah kamu meng-upload atau memperbarui repository.
              </p>
            ) : (
              history.map((item) => {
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
              })
            )}
          </Card.Content>
        </Card>
      </section>
    </div>
  );
}
