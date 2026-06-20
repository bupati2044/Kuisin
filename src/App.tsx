import { useState } from "react";
import { GraduationCap, Sparkles, History, HelpCircle, BookOpen, ChevronLeft } from "lucide-react";
import MaterialUpload from "./components/MaterialUpload";
import QuizInterface from "./components/QuizInterface";
import QuizHistory from "./components/QuizHistory";
import DbStatusAlert from "./components/DbStatusAlert";
import { Quiz } from "./types";
import { useAuth } from "./lib/auth-context.tsx";

export default function App() {
  const { user, login, logout, loading } = useAuth();
  const [currentView, setCurrentView] = useState<"upload" | "quiz" | "history">("upload");
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);

  // Triggered when a new quiz is generated from the materials
  function handleQuizGenerated(generatedQuiz: Quiz) {
    setActiveQuiz(generatedQuiz);
    setCurrentView("quiz");
  }

  // Triggered when clicking a history card to review or retake
  function handleReviewQuiz(historicQuiz: Quiz) {
    setActiveQuiz(historicQuiz);
    setCurrentView("quiz");
  }

  // Handle exiting active quiz safety check
  function handleQuitQuiz() {
    if (activeQuiz && activeQuiz.score === null) {
      if (confirm("Are you sure you want to stop? Your current answers for this quiz will not be saved.")) {
        setActiveQuiz(null);
        setCurrentView("upload");
      }
    } else {
      setActiveQuiz(null);
      setCurrentView("upload");
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Verifying academic credentials...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-8 shadow-xs">
          {/* Logo Brand tag */}
          <div className="flex items-center justify-center gap-2 mb-6">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
              <div className="w-5 h-5 border-2 border-white rotate-45"></div>
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-800">
              Kuis<span className="text-blue-600">In</span>
            </span>
          </div>

          <h2 className="text-lg font-bold text-slate-850 tracking-tight mb-2">
            Unlock Personalized Study Guides
          </h2>
          <p className="text-xs text-slate-400 max-w-xs mx-auto mb-8 leading-relaxed">
            Access secure Cloud SQL storage, synchronize historical assessments, and generate custom learning materials with Google Authentication.
          </p>

          <button
            onClick={login}
            className="w-full flex items-center justify-center gap-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 px-4 rounded-xl shadow-xs transition cursor-pointer"
          >
            <svg className="w-4 h-4 text-white fill-current" viewBox="0 0 24 24">
              <path d="M12.24 10.285V13.4h6.887C18.2 15.614 15.645 18 12.24 18c-3.86 0-7-3.14-7-7s3.14-7 7-7c1.806 0 3.44.68 4.71 1.79l2.408-2.408C17.436 1.764 14.96 1 12.24 1 6.58 1 2 5.58 2 11.24s4.58 10.24 10.24 10.24c5.9 0 9.81-4.14 9.81-10 0-.673-.06-1.32-.173-1.954h-9.637z" />
            </svg>
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div id="kuisin-app-root" className="min-h-screen bg-slate-50 text-slate-800 font-sans flex flex-col">
      {/* 1. Header / Navigation Bar */}
      <nav id="kuisin-navbar" className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 md:px-8 shrink-0 shadow-xs sticky top-0 z-40">
        <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
          {/* Logo Brand in Geometric Balance rotated motif */}
          <div
            onClick={() => {
              if (currentView === "quiz") {
                handleQuitQuiz();
              } else {
                setCurrentView("upload");
              }
            }}
            className="flex items-center gap-2 cursor-pointer hover:opacity-90 select-none text-left"
          >
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <div className="w-4 h-4 border-2 border-white rotate-45"></div>
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-800">
              Kuis<span className="text-blue-600">In</span>
            </span>
          </div>

          {/* Nav Links + User info in Geometric Balance style */}
          <div className="flex items-center gap-4 md:gap-6 font-medium text-sm text-slate-600">
            <button
              onClick={() => {
                if (currentView === "quiz") {
                  handleQuitQuiz();
                } else {
                  setCurrentView("upload");
                }
              }}
              className={`flex items-center gap-1.5 transition-colors pb-0.5 ${
                currentView === "upload"
                  ? "text-blue-600 font-bold"
                  : "hover:text-blue-600"
              }`}
            >
              {currentView === "upload" && (
                <div className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-pulse"></div>
              )}
              <span>New Quiz</span>
            </button>
            
            <button
              onClick={() => {
                if (currentView === "quiz") {
                  handleQuitQuiz();
                } else {
                  setCurrentView("history");
                }
              }}
              className={`flex items-center gap-1.5 transition-colors pb-0.5 ${
                currentView === "history"
                  ? "text-blue-600 font-bold"
                  : "hover:text-blue-600"
              }`}
            >
              {currentView === "history" && (
                <div className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-pulse"></div>
              )}
              <span>History</span>
            </button>

            <div className="hidden sm:block h-6 w-[1px] bg-slate-200"></div>

            <div className="flex items-center gap-3 select-none">
              <div className="hidden sm:flex items-center gap-2 bg-slate-100 py-1 px-2.5 rounded-full border border-slate-200">
                {user.photoURL ? (
                  <img src={user.photoURL} alt={user.displayName || ""} className="w-5 h-5 rounded-full" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-5 h-5 bg-blue-600 text-white rounded-full flex items-center justify-center text-[10px] font-black uppercase">
                    {(user.displayName || user.email || "U")[0]}
                  </div>
                )}
                <span className="text-xs text-slate-700 font-semibold max-w-[130px] truncate" title={user.email || ""}>
                  {user.displayName || user.email?.split("@")[0] || "User"}
                </span>
              </div>
              <button 
                onClick={logout}
                className="text-xs font-semibold text-slate-400 hover:text-red-500 hover:bg-red-50/50 border border-transparent hover:border-slate-200 py-1 px-2.5 rounded-full transition cursor-pointer"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* 2. Top-level Alert banners (DB connection indicator) */}
      <DbStatusAlert />

      {/* 3. Main Stage Content View Area */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-6 md:py-10">
        {currentView === "quiz" && activeQuiz && (
          <div className="max-w-3xl mx-auto mb-4 flex">
            <button
              onClick={handleQuitQuiz}
              className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-200/50 px-3 py-1.5 rounded-lg transition"
            >
              <ChevronLeft size={16} />
              <span>Exit Study Session</span>
            </button>
          </div>
        )}

        {currentView === "upload" && (
          <div className="text-center max-w-xl mx-auto mt-2 mb-4">
            <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight font-sans">
              Learn faster. Study smarter.
            </h1>
            <p className="text-sm md:text-base text-slate-500 mt-2">
              Transform PDFs, lecture modules, reference articles, or raw notes into quizzes on-the-fly.
            </p>
          </div>
        )}

        {/* View Switcher Routing */}
        {currentView === "upload" && (
          <MaterialUpload onQuizGenerated={handleQuizGenerated} />
        )}

        {currentView === "quiz" && activeQuiz && (
          <QuizInterface
            quiz={activeQuiz}
            onFinishQuiz={() => {
              setActiveQuiz(null);
              setCurrentView("upload");
            }}
            onGoToHistory={() => {
              setActiveQuiz(null);
              setCurrentView("history");
            }}
          />
        )}

        {currentView === "history" && (
          <QuizHistory
            onReviewQuiz={handleReviewQuiz}
            onGenerateNew={() => setCurrentView("upload")}
          />
        )}
      </main>

      {/* 4. Footer */}
      <footer className="py-6 mt-12 bg-white border-t border-slate-100 text-center text-xs text-slate-400">
        <div className="max-w-6xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <p>© 2026 KuisIn. Powered by Gemini Generative AI. All study tools are locally persistent.</p>
          <div className="flex items-center gap-4">
            <span className="hover:text-slate-600 cursor-pointer">Terms of Service</span>
            <span className="hover:text-slate-600 cursor-pointer">Privacy Protocol</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
