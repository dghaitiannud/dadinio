import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

export type AdminTaskStatus = "in_progress" | "completed" | "failed";

export interface AdminTaskItem {
  id: string;
  title: string;
  detail?: string;
  status: AdminTaskStatus;
  progress?: number;
  createdAt: string;
  completedAt?: string;
}

interface AdminTasksContextValue {
  tasks: AdminTaskItem[];
  activeCount: number;
  startTask: (title: string, detail?: string) => string;
  updateTask: (id: string, patch: Partial<Omit<AdminTaskItem, "id" | "createdAt">>) => void;
  completeTask: (id: string, detail?: string) => void;
  failTask: (id: string, detail?: string) => void;
  clearCompleted: () => void;
}

const AdminTasksContext = createContext<AdminTasksContextValue>({
  tasks: [],
  activeCount: 0,
  startTask: () => "",
  updateTask: () => undefined,
  completeTask: () => undefined,
  failTask: () => undefined,
  clearCompleted: () => undefined,
});

export function AdminTasksProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<AdminTaskItem[]>([]);

  const startTask = useCallback((title: string, detail?: string): string => {
    const id = typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const next: AdminTaskItem = {
      id,
      title,
      detail,
      status: "in_progress",
      createdAt: new Date().toISOString(),
    };

    setTasks((prev) => [next, ...prev].slice(0, 25));
    return id;
  }, []);

  const updateTask = useCallback(
    (id: string, patch: Partial<Omit<AdminTaskItem, "id" | "createdAt">>) => {
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    },
    []
  );

  const completeTask = useCallback((id: string, detail?: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status: "completed",
              progress: 100,
              detail: detail ?? t.detail,
              completedAt: new Date().toISOString(),
            }
          : t
      )
    );
  }, []);

  const failTask = useCallback((id: string, detail?: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status: "failed",
              detail: detail ?? t.detail,
              completedAt: new Date().toISOString(),
            }
          : t
      )
    );
  }, []);

  const clearCompleted = useCallback(() => {
    setTasks((prev) => prev.filter((t) => t.status === "in_progress"));
  }, []);

  const activeCount = tasks.filter((t) => t.status === "in_progress").length;

  return (
    <AdminTasksContext.Provider
      value={{
        tasks,
        activeCount,
        startTask,
        updateTask,
        completeTask,
        failTask,
        clearCompleted,
      }}
    >
      {children}
    </AdminTasksContext.Provider>
  );
}

export function useAdminTasks() {
  return useContext(AdminTasksContext);
}
