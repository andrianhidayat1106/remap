import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, Chip, Tabs } from "@heroui/react";
import { motion } from "framer-motion";
import {
  LuActivity,
  LuCalendarDays,
  LuFileCode2,
  LuFolderGit2,
  LuHistory,
  LuMessageSquareText,
  LuPin,
  LuPinOff,
  LuPlus,
  LuSparkles,
  LuUpload,
} from "react-icons/lu";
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
    dailyActivity[0] ?? null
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

  const yearRangeLabel = useMemo(() => {
    if (dailyActivity.length === 0) return "2026-2027";
    const startY = dailyActivity[0].date.slice(0, 4);
    const endY = dailyActivity[dailyActivity.length - 1].date.slice(0, 4);
    return startY === endY ? startY : `${startY}-${endY}`;
  }, [dailyActivity]);

  function getDotCount(day: DailyActivityDot): number {
    if (filter === "explanations") return day.explanation_updates;
    if (filter === "uploads") return day.repo_uploads;
    return day.explanation_updates + day.repo_uploads;
  }

  function getDotClass(day: DailyActivityDot): string {
    const count = getDotCount(day);
    if (count === 0) {
      return "bg-black/8 dark:bg-white/10 border border-black/5 dark:border-white/10";
    }

    const isUploadDay =
      filter === "uploads" || (filter === "all" && day.repo_uploads > 0);

    if (isUploadDay) {
      return "bg-[#34C759] dark:bg-[#30D158]";
    }

    if (count >= 5) return "bg-[#007AFF] dark:bg-[#0A84FF]";
    if (count >= 3) return "bg-[#007AFF]/75 dark:bg-[#0A84FF]/75";
    return "bg-[#007AFF]/45 dark:bg-[#0A84FF]/45";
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
    <div className="space-y-6">
      {/* Stat Cards (Apple Solid Colors) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0 }}
        >
          <Card className="rounded-2xl">
            <Card.Content className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#5856D6]/12 text-[#5856D6] dark:bg-[#5E5CE6]/20 dark:text-[#5E5CE6] flex items-center justify-center">
                  <LuFolderGit2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-muted">Repository</p>
                  <p className="text-2xl font-semibold tracking-tight">
                    {repos.length}
                  </p>
                </div>
              </div>
              <Chip size="sm" variant="soft" color="accent">
                <LuPin className="w-3 h-3" />
                <span>{pinnedCount}</span>
              </Chip>
            </Card.Content>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.05 }}
        >
          <Card className="rounded-2xl">
            <Card.Content className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF] flex items-center justify-center">
                  <LuSparkles className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-muted">Penjelasan</p>
                  <p className="text-2xl font-semibold tracking-tight">
                    {totalAnnotations}
                  </p>
                </div>
              </div>
              <Chip size="sm" variant="soft" color="default">
                :x= / :!=
              </Chip>
            </Card.Content>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.1 }}
        >
          <Card className="rounded-2xl">
            <Card.Content className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#34C759]/12 text-[#34C759] dark:bg-[#30D158]/20 dark:text-[#30D158] flex items-center justify-center">
                  <LuCalendarDays className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-muted">Aktivitas {yearRangeLabel}</p>
                  <p className="text-2xl font-semibold tracking-tight">
                    {totalYearActivity}
                  </p>
                </div>
              </div>
              <Chip size="sm" variant="soft" color="success">
                {accountCreatedAt}
              </Chip>
            </Card.Content>
          </Card>
        </motion.div>
      </section>

      {/* Grafik Productivity (2026-2027 sejak akun dibuat) */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, delay: 0.12 }}
      >
        <Card className="rounded-2xl">
          <Card.Header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF] flex items-center justify-center">
                <LuActivity className="w-4 h-4" />
              </div>
              <div>
                <Card.Title className="text-sm font-semibold">
                  Productivity {yearRangeLabel}
                </Card.Title>
                <Card.Description className="text-xs">
                  Mulai {accountCreatedAt}
                </Card.Description>
              </div>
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
                    Penjelasan
                    <Tabs.Indicator />
                  </Tabs.Tab>
                  <Tabs.Tab id="uploads">
                    Upload
                    <Tabs.Indicator />
                  </Tabs.Tab>
                </Tabs.List>
              </Tabs.ListContainer>
            </Tabs>
          </Card.Header>

          <Card.Content className="space-y-4">
            <div className="overflow-x-auto pb-1">
              <div className="w-full flex flex-col gap-1.5 min-w-[640px]">
                <div className="w-full flex gap-1 text-[10px] text-muted">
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
                      <div key={wIdx} className="flex-1 min-w-0 text-center">
                        {showLabel ? MONTH_ABBR[monthNum - 1] ?? "" : ""}
                      </div>
                    );
                  })}
                </div>

                <div className="w-full flex gap-1">
                  {weeks.map((week, wIdx) => (
                    <div key={wIdx} className="flex-1 min-w-0 flex flex-col gap-1">
                      {week.map((day) => {
                        const isSelected = selectedDay?.date === day.date;
                        return (
                          <motion.button
                            key={day.date}
                            type="button"
                            whileHover={{ scale: 1.3 }}
                            whileTap={{ scale: 0.95 }}
                            onMouseEnter={() => setSelectedDay(day)}
                            onClick={() => setSelectedDay(day)}
                            title={`${day.label}: ${day.explanation_updates} penjelasan, ${day.repo_uploads} upload`}
                            className={`w-full aspect-square max-w-[14px] mx-auto rounded-full cursor-pointer ${getDotClass(
                              day
                            )} ${
                              isSelected ? "ring-2 ring-foreground" : ""
                            }`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border text-xs">
              <div className="flex flex-wrap items-center gap-4 text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-black/8 dark:bg-white/10 border border-black/5 dark:border-white/10 inline-block" />
                  0
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#007AFF] dark:bg-[#0A84FF] inline-block" />
                  Penjelasan
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#34C759] dark:bg-[#30D158] inline-block" />
                  Upload
                </span>
              </div>

              {selectedDay && (
                <div className="text-foreground">
                  <strong>{selectedDay.label}:</strong>{" "}
                  {selectedDay.explanation_updates} penjelasan •{" "}
                  {selectedDay.repo_uploads} upload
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
      </motion.section>

      {/* 1 Baris 2 Kolom: Pinned Repo & History Terbaru */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Kolom 1: Ringkasan Repo + Pin */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LuPin className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF]" />
              <h3 className="text-sm font-semibold">Pinned & Repository</h3>
            </div>
            <Button variant="secondary" size="sm" onPress={onOpenRepo}>
              <LuPlus className="w-3.5 h-3.5" />
              <span>Repository</span>
            </Button>
          </div>

          {sortedRepos.length === 0 ? (
            <Card className="rounded-2xl">
              <Card.Content className="p-8 text-center space-y-3">
                <div className="w-10 h-10 rounded-full bg-default/60 mx-auto flex items-center justify-center text-muted">
                  <LuFolderGit2 className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium">Belum ada repository</p>
                <div>
                  <Button size="sm" onPress={onOpenRepo}>
                    <LuUpload className="w-3.5 h-3.5" />
                    <span>Upload Repo</span>
                  </Button>
                </div>
              </Card.Content>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {sortedRepos.map((repo, idx) => (
              <motion.div
                key={repo.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.04 }}
                whileHover={{ y: -2 }}
              >
                <Card className="rounded-2xl h-full">
                  <Card.Header className="flex flex-row items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => navigate(repoDetailPath(repo.id))}
                          className="text-left hover:text-[#007AFF] dark:hover:text-[#0A84FF] transition-colors cursor-pointer"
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
                            <LuPin className="w-3 h-3" />
                          </Chip>
                        )}
                      </div>
                    </div>

                    <Button
                      size="sm"
                      isIconOnly
                      variant={repo.pinned ? "primary" : "secondary"}
                      isPending={pinningId === repo.id}
                      aria-label={repo.pinned ? "Unpin" : "Pin"}
                      onPress={() => handlePinClick(repo.id)}
                    >
                      {repo.pinned ? (
                        <LuPinOff className="w-3.5 h-3.5" />
                      ) : (
                        <LuPin className="w-3.5 h-3.5" />
                      )}
                    </Button>
                  </Card.Header>

                  <Card.Content className="space-y-3 text-xs">
                    <p className="text-muted line-clamp-2">
                      {repo.latest_explanation}
                    </p>

                    <div className="flex items-center justify-between text-muted">
                      <span className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1">
                          <LuFileCode2 className="w-3.5 h-3.5 text-[#007AFF] dark:text-[#0A84FF]" />
                          {repo.files_count}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <LuMessageSquareText className="w-3.5 h-3.5 text-[#5856D6] dark:text-[#5E5CE6]" />
                          {repo.annotations_count}
                        </span>
                      </span>
                      <span>{repo.uploaded_at}</span>
                    </div>
                  </Card.Content>
                </Card>
              </motion.div>
              ))}
            </div>
          )}
        </section>

        {/* Kolom 2: History Terbaru */}
        <section className="space-y-3">
          <div className="flex items-center justify-between h-8">
            <div className="flex items-center gap-2">
              <LuHistory className="w-4 h-4 text-[#34C759] dark:text-[#30D158]" />
              <h3 className="text-sm font-semibold">History Terbaru</h3>
            </div>
          </div>

          <Card className="rounded-2xl">
            <Card.Content className="p-4 divide-y divide-border">
              {history.length === 0 ? (
                <p className="text-xs text-muted py-6 text-center">
                  Belum ada aktivitas.
                </p>
              ) : (
                history.map((item) => {
                  const isUpload = item.action === "repo_uploaded";
                  return (
                    <div
                      key={item.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            isUpload
                              ? "bg-[#34C759]/15 text-[#34C759] dark:text-[#30D158]"
                              : "bg-[#007AFF]/15 text-[#007AFF] dark:text-[#0A84FF]"
                          }`}
                        >
                          {isUpload ? (
                            <LuUpload className="w-3.5 h-3.5" />
                          ) : (
                            <LuSparkles className="w-3.5 h-3.5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="font-medium text-xs block truncate">
                            {item.repo_name}
                          </span>
                          <span className="text-xs text-muted block truncate">
                            {item.summary}
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] text-muted whitespace-nowrap">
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
    </div>
  );
}
