import { useState, useEffect, MouseEvent } from "react";
import { Calendar, Trash2, BookOpen, Clock, AlertCircle, RefreshCw, BarChart2 } from "lucide-react";
import { Quiz } from "../types";
import { useAuth } from "../lib/auth-context.tsx";

interface QuizHistoryProps {
  onReviewQuiz: (quiz: Quiz) => void;
  onGenerateNew: () => void;
}

export default function QuizHistory({ onReviewQuiz, onGenerateNew }: QuizHistoryProps) {
  const { token } = useAuth();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function loadQuizzes() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/quizzes", {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });
      if (!res.ok) {
        throw new Error("Unable to fetch quiz list.");
      }
      const data = await res.json();
      setQuizzes(data);
    } catch (err: any) {
      console.error(err);
      setError("Failed to fetch historical quizzes. Database connection might be transiently offline.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) {
      loadQuizzes();
    }
  }, [token]);

  async function handleDelete(id: string, e: MouseEvent) {
    e.stopPropagation(); // Avoid triggering card click (Review item)
    if (!confirm("Are you sure you want to remove this quiz from your history?")) return;

    setDeletingId(id);
    try {
      const res = await fetch(`/api/quizzes/${id}`, { 
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });
      if (!res.ok) throw new Error();
      setQuizzes((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      alert("Failed to delete quiz database entry.");
    } finally {
      setDeletingId(null);
    }
  }

  // Format date safely
  function formatDate(isoString: string) {
    try {
      const dt = new Date(isoString);
      return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(dt);
    } catch (e) {
      return isoString;
    }
  }

  // Get score performance design configuration
  function getScoreBadgeProps(score: number | null) {
    if (score === null) {
      return {
        label: "NOT TAKEN",
        styleClass: "bg-slate-100 text-slate-500 border-slate-200",
      };
    }
    if (score >= 80) {
      return {
        label: `${score}%`,
        styleClass: "bg-green-50 text-green-700 border-green-200 font-bold",
      };
    }
    if (score >= 50) {
      return {
        label: `${score}%`,
        styleClass: "bg-amber-50 text-amber-700 border-amber-200 font-bold",
      };
    }
    return {
      label: `${score}%`,
      styleClass: "bg-red-50 text-red-700 border-red-200 font-bold",
    };
  }

  return (
    <div id="quiz-history-dashboard" className="max-w-4xl mx-auto my-6 px-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 text-left border-b border-slate-200 pb-4">
        <div>
          <span className="text-[10px] font-bold text-blue-600 uppercase tracking-[0.2em] block mb-1">Archive</span>
          <h2 className="text-xl font-bold text-slate-800 font-sans tracking-tight">Quiz History Registry</h2>
        </div>
        <button
          onClick={loadQuizzes}
          className="flex items-center gap-1.5 self-start sm:self-auto text-xs font-semibold text-slate-500 hover:text-blue-600 bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-xs transition"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          Sync Registry
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 text-center">
          <RefreshCw size={24} className="animate-spin text-blue-600 mx-auto mb-3" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Loading academic history...</p>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center my-4 text-left">
          <AlertCircle size={24} className="text-red-500 mb-2" />
          <h4 className="text-sm font-bold text-red-900">Database History Is Unreachable</h4>
          <p className="text-xs text-red-700 mt-1 max-w-md">{error}</p>
          <button
            onClick={loadQuizzes}
            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg"
          >
            <RefreshCw size={12} />
            Force Re-fetch
          </button>
        </div>
      ) : quizzes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <BarChart2 size={40} className="text-slate-300 mx-auto mb-3" />
          <h3 className="text-slate-700 font-bold text-sm mb-1">No quizzes generated yet</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto mb-5">
            Upload study materials or paste lecture transcripts to populate your custom test history.
          </p>
          <button
            onClick={onGenerateNew}
            className="inline-flex items-center gap-1.5 px-4.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm transition"
          >
            Create New Quiz Now
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {quizzes.map((quiz) => {
            const isCompleted = quiz.score !== null;
            const scoreVal = quiz.score ?? 0;
            const formattedDate = formatDate(quiz.created_at);

            // Left mini block color scheme
            let logoColorClass = "bg-slate-100 text-slate-500";
            if (isCompleted) {
              if (scoreVal >= 80) logoColorClass = "bg-green-100 text-green-600";
              else if (scoreVal >= 50) logoColorClass = "bg-amber-100 text-amber-700";
              else logoColorClass = "bg-red-100 text-red-600";
            }

            return (
              <div
                key={quiz.id}
                onClick={() => onReviewQuiz(quiz)}
                className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 hover:border-blue-300 transition-all cursor-pointer text-left flex items-start justify-between gap-3 group relative"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Score badge in fixed geometric shape */}
                  <div className={`w-12 h-12 rounded-lg shrink-0 flex items-center justify-center font-bold text-xs ${logoColorClass}`}>
                    {isCompleted ? `${scoreVal}%` : "PEND"}
                  </div>
                  
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-700 leading-tight group-hover:text-blue-600 transition truncate pr-4">
                      {quiz.title}
                    </h3>
                    <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-slate-500 uppercase tracking-widest max-w-[120px] truncate">
                        {quiz.document_name}
                      </span>
                      <span>•</span>
                      <span>{quiz.num_questions} Qs</span>
                      <span>•</span>
                      <span className="italic">{formattedDate.split(",")[0]}</span>
                    </div>
                  </div>
                </div>

                {/* Delete action button, positioned elegantly */}
                <button
                  disabled={deletingId === quiz.id}
                  onClick={(e) => handleDelete(quiz.id, e)}
                  className="text-slate-300 hover:text-red-500 hover:bg-red-50 p-1 rounded-md transition duration-150 relative z-10 shrink-0 opacity-0 group-hover:opacity-100 focus:opacity-100 self-center"
                  title="Delete quiz"
                >
                  <Trash2 size={13} className={deletingId === quiz.id ? "animate-pulse" : ""} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
