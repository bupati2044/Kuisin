import { useState } from "react";
import { CheckCircle2, AlertCircle, ArrowRight, Award, RotateCcw, Eye, BookOpen } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Quiz, Question } from "../types";
import { useAuth } from "../lib/auth-context.tsx";

interface QuizInterfaceProps {
  quiz: Quiz;
  onFinishQuiz: () => void;
  onGoToHistory: () => void;
}

export default function QuizInterface({ quiz, onFinishQuiz, onGoToHistory }: QuizInterfaceProps) {
  const { token } = useAuth();
  const [currentIndex, setCurrentIndex] = useState(0);
  // Store user answers: { [questionId]: optionIndexSelected }
  const [answers, setAnswers] = useState<{ [qId: string]: number }>({});
  const [savingScore, setSavingScore] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);

  const activeQuestion = quiz.questions[currentIndex];
  const isAnswered = answers[activeQuestion?.id] !== undefined;
  const selectedIndex = answers[activeQuestion?.id];

  // Calculated overall metrics
  const totalQuestions = quiz.questions.length;
  const answeredCount = Object.keys(answers).length;
  const correctCount = quiz.questions.reduce((count, question) => {
    const userAns = answers[question.id];
    return userAns === question.correct_index ? count + 1 : count;
  }, 0);

  // Handle choice selection
  function handleSelectOption(optionIdx: number) {
    if (isAnswered) return; // Prevent changing of answers (locked question)

    setAnswers((prev) => ({
      ...prev,
      [activeQuestion.id]: optionIdx,
    }));
  }

  // Handle advancing to next card
  async function handleNext() {
    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      // Last question completed, compute final score, and save to backend
      setSavingScore(true);
      try {
        const percentageScore = Math.round((correctCount / totalQuestions) * 100);
        await fetch("/api/quizzes/score", {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            "Authorization": token ? `Bearer ${token}` : ""
          },
          body: JSON.stringify({
            quizId: quiz.id,
            score: percentageScore,
          }),
        });
        setQuizFinished(true);
      } catch (err) {
        console.error("Failed to commit final score:", err);
        // Still proceed to finish view even if server save is transiently offline
        setQuizFinished(true);
      } finally {
        setSavingScore(false);
      }
    }
  }

  // Handle restarting quiz (clears current selections)
  function handleReset() {
    setAnswers({});
    setCurrentIndex(0);
    setQuizFinished(false);
  }

  if (quizFinished) {
    const scorePct = Math.round((correctCount / totalQuestions) * 100);
    
    // Performance assessment copy
    let feedbackHeading = "Excellent Job!";
    let feedbackText = "You've demonstrated a fantastic grasp of these lecture topics.";
    if (scorePct < 50) {
      feedbackHeading = "Good Attempt!";
      feedbackText = "A quick review of the study materials or notes will help secure your understanding.";
    } else if (scorePct < 85) {
      feedbackHeading = "Great Work!";
      feedbackText = "You have a solid foundation. Just a few areas to polish.";
    }

    return (
      <div id="quiz-results-view" className="max-w-4xl mx-auto my-6 px-4">
        {/* Results Hero Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-8 text-center mb-8">
          <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 border border-blue-100">
            <Award size={44} />
          </div>
          
          <h2 className="text-2xl font-bold text-slate-900 mb-1 font-sans">{feedbackHeading}</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">{feedbackText}</p>

          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-4 max-w-sm mx-auto mb-8">
            <div className="bg-slate-50 p-4 rounded-xl text-center">
              <span className="block text-2xl font-extrabold text-slate-800">{scorePct}%</span>
              <span className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Final Score</span>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl text-center">
              <span className="block text-2xl font-extrabold text-green-600">
                {correctCount}/{totalQuestions}
              </span>
              <span className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Correct</span>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl text-center">
              <span className="block text-2xl font-extrabold text-red-500">
                {totalQuestions - correctCount}
              </span>
              <span className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Wrong</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition"
            >
              <RotateCcw size={16} />
              Retake Quiz
            </button>
            <button
              onClick={onFinishQuiz}
              className="flex items-center gap-1 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm shadow-md shadow-blue-500/10 transition"
            >
              Generate New Quiz
            </button>
            <button
              onClick={onGoToHistory}
              className="flex items-center gap-1 px-5 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-sm transition"
            >
              View History
            </button>
          </div>
        </div>

        {/* Detailed Question Review List */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 md:p-8">
          <div className="flex items-center gap-2 mb-6 border-b border-slate-100 pb-4">
            <BookOpen size={20} className="text-slate-500" />
            <h3 className="font-bold text-slate-800 text-lg">Detailed Review Pack</h3>
          </div>

          <div className="space-y-8">
            {quiz.questions.map((question, qIdx) => {
              const selectedOpt = answers[question.id];
              const isUserCorrect = selectedOpt === question.correct_index;

              return (
                <div key={question.id} className="border-b border-slate-100 last:border-0 pb-6 last:pb-0 text-left">
                  <div className="flex items-start gap-2.5 mb-3">
                    <span className="text-xs font-bold text-slate-400 bg-slate-50 border rounded-md px-2 py-1 leading-none">
                      Q{qIdx + 1}
                    </span>
                    <h4 className="text-sm font-semibold text-slate-800 leading-relaxed">
                      {question.question_text}
                    </h4>
                  </div>

                  {/* MCQ option summaries */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-3 pl-8">
                    {question.options.map((opt, optIdx) => {
                      const isCorrectChoice = optIdx === question.correct_index;
                      const isUserChoice = optIdx === selectedOpt;
                      
                      let btnBorderClass = "border-slate-100 bg-slate-50/50 text-slate-700";
                      let indicatorDot = null;

                      if (isCorrectChoice) {
                        btnBorderClass = "border-green-300 bg-green-50 text-green-900 font-medium";
                        indicatorDot = <span className="w-2 h-2 rounded-full bg-green-600 block shrink-0" />;
                      } else if (isUserChoice && !isUserCorrect) {
                        btnBorderClass = "border-red-300 bg-red-50 text-red-900";
                        indicatorDot = <span className="w-2 h-2 rounded-full bg-red-500 block shrink-0" />;
                      }

                      return (
                        <div
                          key={optIdx}
                          className={`text-xs p-3 rounded-lg border flex items-center justify-between gap-3 ${btnBorderClass}`}
                        >
                          <span>{opt}</span>
                          {indicatorDot}
                        </div>
                      );
                    })}
                  </div>

                  {/* Expanded explanation */}
                  <div className="mt-4 bg-blue-50/30 border border-blue-50 rounded-xl p-4 ml-8">
                    <p className="text-[11px] font-bold text-blue-800 tracking-wide uppercase mb-1 flex items-center gap-1">
                      <BookOpen size={12} />
                      AI Review Insight
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed font-sans">
                      {question.explanation}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="quiz-question-card" className="w-full max-w-3xl mx-auto my-6 px-4">
      {/* Quiz Header Info */}
      <div className="flex justify-between items-end px-2 mb-4">
        <div className="flex flex-col gap-1 text-left">
          <span className="text-[10px] font-bold text-blue-600 uppercase tracking-[0.2em]">
            Topic: {quiz.document_name}
          </span>
          <h1 className="text-xl md:text-2xl font-bold text-slate-800">
            {quiz.title}
          </h1>
        </div>
        <div className="text-sm font-medium text-slate-500 text-right shrink-0">
          Question <span className="text-slate-800 font-bold">{currentIndex + 1}</span> of {totalQuestions}
        </div>
      </div>

      {/* Main Question presentation in Geometric Balance style */}
      <div className="bg-white rounded-3xl p-8 shadow-md border border-slate-200 flex flex-col relative text-left">
        {/* Top Progress bar */}
        <div className="absolute top-0 left-0 w-full h-1 bg-slate-100 overflow-hidden rounded-t-3xl">
          <div
            className="h-full bg-blue-600 transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / totalQuestions) * 100}%` }}
          ></div>
        </div>

        <div className="mt-4 flex flex-col gap-6 flex-1 justify-center">
          <div className="flex flex-col gap-4">
            {/* Number box indicator */}
            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center font-black text-xl">
              {currentIndex + 1}
            </div>
            <p className="text-lg md:text-xl font-semibold leading-relaxed text-slate-800">
              {activeQuestion?.question_text}
            </p>
          </div>

          {/* Multiple Choice Option Grid (Feature 2 & 3) */}
          <div className="grid grid-cols-1 gap-3">
            {activeQuestion?.options.map((option, idx) => {
              const isSelected = selectedIndex === idx;
              const isCorrectIndex = idx === activeQuestion.correct_index;

              // Compute theme classes based on responsive interactions
              let optionClass = "w-full text-left p-5 rounded-2xl border-2 border-slate-100 font-medium transition-all text-slate-700 hover:border-slate-300";
              let badgeElement = null;

              if (isAnswered) {
                if (isCorrectIndex) {
                  // emerald border & background for correct
                  optionClass = "w-full text-left p-5 rounded-2xl border-2 border-emerald-500 bg-emerald-50 flex justify-between items-center text-emerald-800 font-bold";
                  badgeElement = (
                    <div className="w-6 h-6 bg-emerald-500 rounded-full flex items-center justify-center shadow-md shadow-emerald-200">
                      <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path d="M5 13l4 4L19 7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  );
                } else if (isSelected) {
                  // red border & background for wrong selected
                  optionClass = "w-full text-left p-5 rounded-2xl border-2 border-red-500 bg-red-50 flex justify-between items-center text-red-700 font-bold";
                  badgeElement = (
                    <div className="w-6 h-6 bg-red-500 rounded-full flex items-center justify-center">
                      <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path d="M6 18L18 6M6 6l12 12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  );
                } else {
                  // other distractors are faded out
                  optionClass = "w-full text-left p-5 rounded-2xl border-2 border-slate-100 text-slate-400 font-medium cursor-not-allowed";
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectOption(idx)}
                  disabled={isAnswered}
                  className={optionClass}
                >
                  <span>{option}</span>
                  {badgeElement}
                </button>
              );
            })}
          </div>

          {/* Custom smooth animation of detailed explanation (Feature 3) */}
          <AnimatePresence>
            {isAnswered && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="overflow-hidden"
              >
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex gap-4 items-start">
                  <div className="mt-1 text-blue-600 shrink-0">
                    <svg className="w-5 h-5 animate-bounce" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" />
                    </svg>
                  </div>
                  <div className="flex flex-col gap-1 text-left">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                      AI Explanation
                    </span>
                    <p className="text-sm text-slate-600 leading-relaxed italic">
                      {activeQuestion.explanation}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer Navigation within Quiz card */}
        <div className="mt-6 flex justify-between items-center">
          {/* Beads indicators representing active path */}
          <div className="flex gap-2">
            {quiz.questions.map((q, idx) => {
              const uAns = answers[q.id];
              const isCurrent = idx === currentIndex;
              
              if (uAns !== undefined) {
                const isCorrect = uAns === q.correct_index;
                return (
                  <div
                    key={q.id}
                    className={`h-2 rounded-full transition-all duration-300 ${isCorrect ? "w-2 bg-emerald-500" : "w-2 bg-red-500"}`}
                    title={`Question ${idx + 1}: ${isCorrect ? "Correct" : "Incorrect"}`}
                  />
                );
              }

              return (
                <div
                  key={q.id}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    isCurrent ? "w-6 bg-blue-600" : "w-2 bg-slate-200"
                  }`}
                  title={`Question ${idx + 1}`}
                />
              );
            })}
          </div>

          {isAnswered && (
            <button
              onClick={handleNext}
              disabled={savingScore}
              className="bg-slate-900 text-white px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:bg-black transition-colors text-sm"
            >
              {savingScore ? (
                <span>Recording...</span>
              ) : currentIndex === totalQuestions - 1 ? (
                <>
                  <span>Finish & Summary</span>
                  <ArrowRight size={15} />
                </>
              ) : (
                <>
                  <span>Next Question</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
