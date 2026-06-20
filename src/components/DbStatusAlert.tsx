import { useState, useEffect } from "react";
import { Database, AlertTriangle, CheckCircle2, RefreshCw, X } from "lucide-react";

interface DbStatus {
  connected: boolean;
  error: string | null;
  mode: "postgres" | "local";
  urlConfigured: boolean;
}

export default function DbStatusAlert() {
  const [status, setStatus] = useState<DbStatus | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [minimized, setMinimized] = useState(false);

  async function fetchStatus() {
    try {
      const res = await fetch("/api/db-status");
      const data = await res.json();
      setStatus(data);
    } catch (err) {
      console.error("Status fetch failed:", err);
    }
  }

  useEffect(() => {
    fetchStatus();
    // Periodically fetch status to update
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  async function handleRetry() {
    setRetrying(true);
    try {
      const res = await fetch("/api/db-retry", { method: "POST" });
      const data = await res.json();
      setStatus(data);
    } catch (err) {
      console.error("Retry failed:", err);
    } finally {
      setRetrying(false);
    }
  }

  if (!status) return null;
  if (minimized) {
    return (
      <div id="db-status-badge" className="fixed bottom-4 right-4 z-50">
        <button
          onClick={() => setMinimized(false)}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-full shadow-md border transition-all ${
            status.mode === "postgres" && status.connected
              ? "bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
              : "bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100"
          }`}
        >
          <Database size={14} className={retrying ? "animate-spin" : ""} />
          <span>{status.mode === "postgres" && status.connected ? "Db Online" : "Db Offline (Local Mode)"}</span>
        </button>
      </div>
    );
  }

  // If Postgres is fully connected, show a simple success top banner or hide it.
  // We'll show an alert if there is a configured URL but it is UNREACHABLE, or if they haven't configured Postgres yet.
  return (
    <div id="db-status-container" className="w-full max-w-4xl mx-auto px-4 mt-4">
      {status.mode === "local" && status.urlConfigured ? (
        <div className="bg-red-50 border-l-4 border-red-500 rounded-lg p-4 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="p-1.5 bg-red-100 text-red-700 rounded-full mt-0.5 md:mt-0">
              <AlertTriangle size={18} />
            </span>
            <div>
              <h4 className="text-sm font-semibold text-red-950">Database Connection Error</h4>
              <p className="text-xs text-red-700 mt-0.5">
                {status.error || "PostgreSQL database is currently unreachable. KuisIn automatically fell back to offline local storage mode so you won't lose work."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end md:self-auto">
            <button
              onClick={handleRetry}
              disabled={retrying}
              className="flex items-center gap-1 text-xs px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-md font-medium transition disabled:brightness-90"
            >
              <RefreshCw size={14} className={retrying ? "animate-spin" : ""} />
              {retrying ? "Trying..." : "Retry Connection"}
            </button>
            <button
              onClick={() => setMinimized(true)}
              className="p-1 text-red-500 hover:bg-red-100 rounded-md"
              title="Minimize status"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      ) : !status.urlConfigured ? (
        <div className="bg-blue-50 border-l-4 border-blue-500 rounded-lg p-4 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="p-1.5 bg-blue-100 text-blue-700 rounded-full mt-0.5 md:mt-0">
              <Database size={18} />
            </span>
            <div>
              <h4 className="text-sm font-semibold text-blue-950">Local Buffer Active</h4>
              <p className="text-xs text-blue-700 mt-0.5">
                KuisIn is saving quizzes using local server persistence. To stream instantly to your PostgreSQL database, paste your connection string inside the environment key <strong>DATABASE_URL</strong> in the Secrets menu.
              </p>
            </div>
          </div>
          <button
            onClick={() => setMinimized(true)}
            className="text-xs font-semibold text-blue-700 hover:bg-blue-100 px-2.5 py-1.5 rounded-md transition self-end md:self-auto"
          >
            Acknowledge & Use local
          </button>
        </div>
      ) : (
        // Postgres is fully connected! Provide a subtle green success badge
        <div className="bg-green-50 border border-green-200 rounded-lg py-2 px-4 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-2 text-green-700">
            <CheckCircle2 size={16} />
            <span className="text-xs font-medium">PostgreSQL Database Connected Successfully</span>
          </div>
          <button
            onClick={() => setMinimized(true)}
            className="text-[10px] uppercase font-semibold text-green-600 tracking-wider hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
