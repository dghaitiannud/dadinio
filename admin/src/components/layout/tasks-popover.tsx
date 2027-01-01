import { useState } from "react";
import { useTranslation } from "react-i18next";
import { formatDistanceToNow } from "date-fns";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Loader2,
  XCircle,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useAdminTasks } from "@/lib/admin-tasks-context";
import { useDateLocale } from "@/lib/date-locale";
import { cn } from "@/lib/utils";

export interface TopbarActivityItem {
  id: string;
  actor_email: string | null;
  action: string;
  entity_type: string;
  summary: string;
  created_at: string;
}

interface TasksPopoverProps {
  recentActivity: TopbarActivityItem[];
  onOpenLogs: () => void;
}

export function TasksPopover({ recentActivity, onOpenLogs }: TasksPopoverProps) {
  const { t } = useTranslation();
  const dateLocale = useDateLocale();
  const { tasks, activeCount, clearCompleted } = useAdminTasks();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"tasks" | "activity">("tasks");

  const inProgress = tasks.filter((item) => item.status === "in_progress");
  const finished = tasks.filter((item) => item.status !== "in_progress");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("admin.tasks_center_title", { defaultValue: "Tâches et activité" })}
          className="relative h-9 w-9 rounded-full text-muted-foreground hover:bg-surface-2 hover:text-foreground"
        >
          {activeCount > 0 ? (
            <Loader2 className="h-[18px] w-[18px] animate-spin text-foreground" />
          ) : (
            <ClipboardList className="h-[18px] w-[18px]" strokeWidth={1.75} />
          )}
          {activeCount > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-vip" />
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[360px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border border-border-strong bg-popover p-0 shadow-[var(--admin-shadow-md)]"
      >
        <div
          role="tablist"
          aria-label={t("admin.tasks_center_title", { defaultValue: "Tâches et activité" })}
          className="grid grid-cols-2 border-b border-border"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "tasks"}
            onClick={() => setTab("tasks")}
            className={cn(
              "admin-tab relative py-3 text-xs font-semibold tracking-wide transition-colors",
              tab === "tasks"
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t("admin.tasks_tab_mine", { defaultValue: "Vos tâches" })}
            {activeCount > 0 && (
              <span className="ml-1.5 rounded-full bg-vip-subtle px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-vip">
                {activeCount}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "activity"}
            onClick={() => setTab("activity")}
            className={cn(
              "admin-tab relative py-3 text-xs font-semibold tracking-wide transition-colors",
              tab === "activity"
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t("admin.tasks_tab_activity", { defaultValue: "Activité récente" })}
          </button>
        </div>

        {tab === "tasks" ? (
          <div className="max-h-[360px] overflow-y-auto">
            {tasks.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <ClipboardList className="mx-auto mb-2.5 h-8 w-8 text-muted-foreground/40" strokeWidth={1.5} />
                <p className="text-sm font-medium text-foreground">
                  {t("admin.tasks_empty_title", { defaultValue: "Aucune tâche en cours" })}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("admin.tasks_empty_desc", {
                    defaultValue: "Les exports CSV/JSON, conversions HLS et synchronisations apparaîtront ici.",
                  })}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {inProgress.length > 0 && (
                  <div className="p-3.5">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {t("admin.tasks_in_progress", { defaultValue: "En cours" })}
                    </p>
                    <ul className="space-y-2.5">
                      {inProgress.map((task) => (
                        <li key={task.id} className="flex items-start gap-2.5">
                          <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-foreground" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-foreground">{task.title}</p>
                            {task.detail && (
                              <p className="mt-0.5 truncate text-xs text-muted-foreground">{task.detail}</p>
                            )}
                            {typeof task.progress === "number" && (
                              <div className="mt-1.5 flex items-center gap-2">
                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
                                  <div
                                    className="h-full rounded-full bg-primary transition-all duration-200"
                                    style={{ width: `${Math.min(100, Math.max(0, task.progress))}%` }}
                                  />
                                </div>
                                <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                                  {task.progress}%
                                </span>
                              </div>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {finished.length > 0 && (
                  <div className="p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {t("admin.tasks_completed", { defaultValue: "Terminées" })}
                      </p>
                      <button
                        type="button"
                        onClick={clearCompleted}
                        className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
                      >
                        {t("admin.tasks_clear", { defaultValue: "Effacer" })}
                      </button>
                    </div>
                    <ul className="space-y-2.5">
                      {finished.map((task) => (
                        <li key={task.id} className="flex items-start gap-2.5">
                          {task.status === "completed" ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                          ) : (
                            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-foreground">{task.title}</p>
                            {task.detail && (
                              <p className="mt-0.5 text-xs text-muted-foreground">{task.detail}</p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="max-h-[360px] overflow-y-auto">
            {recentActivity.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <Activity className="mx-auto mb-2.5 h-8 w-8 text-muted-foreground/40" strokeWidth={1.5} />
                <p className="text-sm text-muted-foreground">{t("admin.logs_empty")}</p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {recentActivity.slice(0, 8).map((item) => (
                  <li key={item.id} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {item.action}
                      </span>
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        {formatDistanceToNow(new Date(item.created_at), {
                          addSuffix: true,
                          locale: dateLocale,
                        })}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-foreground">{item.summary}</p>
                    {item.actor_email && (
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{item.actor_email}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-border bg-surface-2/50 px-4 py-2.5 text-xs text-muted-foreground">
          <span>{t("admin.tasks_footer_note", { defaultValue: "Journal d'opérations en direct" })}</span>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenLogs();
            }}
            className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"
          >
            {t("admin.view_all_logs")}
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
