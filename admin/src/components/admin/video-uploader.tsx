import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { useTranslation } from "react-i18next";
import { AlertCircle, CheckCircle2, Loader2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { watchUploadJob } from "@/lib/authenticated-sse";
import { useAdminTasks } from "@/lib/admin-tasks-context";
import { cn } from "@/lib/utils";

export function VideoUploader({
  onUploadSuccess,
  token,
}: {
  onUploadSuccess: (url: string) => void;
  token: string;
}) {
  const { t } = useTranslation();
  const { startTask, updateTask, completeTask, failTask } = useAdminTasks();
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "uploading" | "processing" | "done" | "error">("idle");

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles[0]) setFile(acceptedFiles[0]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "video/mp4": [".mp4"] },
    multiple: false,
  });

  const handleUpload = async () => {
    if (!file) return;

    const jobId = crypto.randomUUID();
    setStatus("uploading");
    setProgress(0);
    setMessage(t("Connexion au serveur..."));

    const taskId = startTask(`HLS · ${file.name}`, t("Connexion au serveur..."));

    const stopWatching = watchUploadJob(jobId, token, (event, data) => {
      if (event === "progress") {
        const nextPct = data.percent || 0;
        setProgress((p) => {
          const val = Math.max(p, nextPct);
          updateTask(taskId, { progress: val, detail: data.message });
          return val;
        });
        setMessage(data.message);
        if (data.step === "transcode" || data.step === "upload") setStatus("processing");
      } else if (event === "complete") {
        setStatus("done");
        setProgress(100);
        completeTask(taskId, t("Vidéo prête !"));
        setTimeout(() => onUploadSuccess(data.url), 1200);
      } else if (event === "error") {
        const errMsg = data.message || t("Erreur lors du traitement");
        setMessage(errMsg);
        setStatus("error");
        failTask(taskId, errMsg);
      }
    });

    const formData = new FormData();
    formData.append("video", file);
    formData.append("filename", file.name.replace(".mp4", ""));
    formData.append("jobId", jobId);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "https://api.haitiannud.com/api/upload-video");
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        const pct = Math.round((e.loaded / e.total) * 100);
        const scaled = Math.round(pct * 0.1);
        const msg = t("Envoi du fichier... ({{pct}}%)", { pct });
        setProgress(scaled);
        setMessage(msg);
        updateTask(taskId, { progress: scaled, detail: msg });
      }
    };

    xhr.onload = () => {
      if (xhr.status === 200) {
        setStatus("processing");
        const msg = t("Fichier reçu, transcodage en cours...");
        setMessage(msg);
        updateTask(taskId, { detail: msg });
      } else {
        stopWatching();
        const errMsg = t("Erreur d'upload (Session invalide)");
        setStatus("error");
        setMessage(errMsg);
        failTask(taskId, errMsg);
      }
    };

    xhr.onerror = () => {
      stopWatching();
      const errMsg = t("Connexion au serveur impossible");
      setStatus("error");
      setMessage(errMsg);
      failTask(taskId, errMsg);
    };

    xhr.send(formData);
  };

  return (
    <div className="py-2">
      {status === "idle" && !file && (
        <div
          {...getRootProps()}
          className={cn(
            "cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-colors",
            isDragActive
              ? "border-primary bg-surface-2"
              : "border-border-strong bg-surface-2/40 hover:border-foreground/40"
          )}
        >
          <input {...getInputProps()} />
          <UploadCloud className="mx-auto mb-3 h-9 w-9 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">
            {isDragActive ? t("Déposez le MP4 ici...") : t("Glissez un MP4 ou cliquez")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">MP4 → HLS adaptatif</p>
        </div>
      )}

      {file && status === "idle" && (
        <div className="space-y-4 rounded-2xl border border-border bg-surface-2/50 p-5 text-center">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{t("Fichier :")}</p>
            <p className="truncate font-mono text-sm font-medium text-foreground">{file.name}</p>
          </div>
          <div className="flex flex-col gap-2">
            <Button type="button" onClick={() => void handleUpload()} className="w-full rounded-xl">
              {t("Lancer la conversion HLS")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setFile(null)}
              className="w-full rounded-xl text-xs text-muted-foreground"
            >
              {t("Annuler")}
            </Button>
          </div>
        </div>
      )}

      {(status === "uploading" || status === "processing") && (
        <div className="space-y-3 rounded-2xl border border-border bg-surface-2/50 p-5 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-foreground" />
          <p className="text-sm font-medium text-foreground">{message}</p>
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-3">
            <div
              className="h-full rounded-full bg-primary transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-right font-mono text-xs tabular-nums text-muted-foreground">{progress}%</p>
        </div>
      )}

      {status === "done" && (
        <div className="rounded-2xl border border-success/30 bg-success/10 p-5 text-center text-success">
          <CheckCircle2 className="mx-auto mb-2 h-8 w-8" />
          <p className="text-sm font-semibold">{t("Vidéo prête !")}</p>
        </div>
      )}

      {status === "error" && (
        <div className="space-y-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-5 text-center text-destructive">
          <AlertCircle className="mx-auto h-8 w-8" />
          <p className="text-sm font-semibold">{message}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => setStatus("idle")} className="rounded-xl">
            {t("Réessayer")}
          </Button>
        </div>
      )}
    </div>
  );
}
