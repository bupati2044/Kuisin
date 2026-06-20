import { useState, useRef, DragEvent, ChangeEvent } from "react";
import { UploadCloud, FileText, Trash2, Sparkles, AlertCircle, BookOpen } from "lucide-react";
import { CreateQuizRequest } from "../types";
import { useAuth } from "../lib/auth-context.tsx";

interface MaterialUploadProps {
  onQuizGenerated: (quiz: any) => void;
}

export default function MaterialUpload({ onQuizGenerated }: MaterialUploadProps) {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState<"upload" | "paste">("upload");

  const [textContent, setTextContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileBase64, setFileBase64] = useState<string | null>(null);
  const [numQuestions, setNumQuestions] = useState<5 | 10 | 15>(10);
  
  // Loading & error states
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const loadingMessages = [
    "Uploading research materials...",
    "Gemini model scanning paper contents...",
    "Extracting key concepts & vocabulary...",
    "Formulating competitive question stems...",
    "Designing plausible options & distractors...",
    "Double-checking math & logic keys...",
    "Writing detailed explanations of correct answers...",
    "Assembling your custom quiz pack..."
  ];

  // Starts the rotating loading messages
  function startLoadingTicker() {
    setLoadingStep(0);
    loadingIntervalRef.current = setInterval(() => {
      setLoadingStep((prev) => (prev + 1) % loadingMessages.length);
    }, 3800);
  }

  function stopLoadingTicker() {
    if (loadingIntervalRef.current) {
      clearInterval(loadingIntervalRef.current);
      loadingIntervalRef.current = null;
    }
  }

  // Handle Drag Over
  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(true);
  }

  // Handle Drag Leave
  function handleDragLeave() {
    setIsDragging(false);
  }

  // Helper to read files safely
  function processFile(selectedFile: File) {
    setError(null);
    const validExtensions = [".pdf", ".txt", ".md"];
    const fileExtension = selectedFile.name.substring(selectedFile.name.lastIndexOf(".")).toLowerCase();
    
    if (!validExtensions.includes(fileExtension)) {
      setError("Unsupported file format. Please upload PDF, TXT or MD files.");
      return;
    }

    if (selectedFile.size > 22 * 1024 * 1024) { // 22MB size limit
      setError("File is too large. Please keep materials under 22MB.");
      return;
    }

    setFile(selectedFile);

    const reader = new FileReader();
    if (fileExtension === ".pdf") {
      // PDF files need to be processed as DataURL (base64)
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (result) {
          const rawBase64 = result.split(",")[1];
          setFileBase64(rawBase64);
        }
      };
      reader.readAsDataURL(selectedFile);
    } else {
      // txt or md are raw text
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (result) {
          setTextContent(result);
          setFileBase64(null);
        }
      };
      reader.readAsText(selectedFile);
    }
  }

  // Handle Drop
  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  }

  // Handle Input Change
  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  }

  // Remove File Selection
  function removeFile() {
    setFile(null);
    setFileBase64(null);
    setTextContent("");
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  // Generate Action
  async function handleGenerateQuiz() {
    setError(null);

    // Validate inputs
    if (activeTab === "paste") {
      if (textContent.trim().length < 50) {
        setError("Please enter a substantial amount of lecture notes (at least 50 characters) to analyze.");
        return;
      }
    } else {
      if (!file) {
        setError("Please select or drop a valid file (PDF, TXT, or MD) to generate.");
        return;
      }
    }

    setLoading(true);
    startLoadingTicker();

    try {
      const payload: CreateQuizRequest = {
        documentName: activeTab === "paste" ? "Pasted Material Notes" : file!.name,
        numQuestions,
      };

      if (activeTab === "upload" && file && file.name.endsWith(".pdf") && fileBase64) {
        payload.mimeType = "application/pdf";
        payload.base64Data = fileBase64;
      } else {
        payload.textContent = textContent;
      }

      const response = await fetch("/api/quizzes/generate", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": token ? `Bearer ${token}` : ""
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Generation query returned a bad status code.");
      }

      // Success callback
      onQuizGenerated(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred while generating the quiz. Please try again.");
    } finally {
      setLoading(false);
      stopLoadingTicker();
    }
  }

  return (
    <div id="material-upload-view" className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8 max-w-4xl mx-auto my-6">
      <div className="flex items-center gap-2.5 mb-4 text-left">
        <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
          <BookOpen size={20} />
        </div>
        <h2 className="text-lg font-bold text-slate-800 font-sans tracking-tight">Study Material Analysis</h2>
      </div>
      <p className="text-xs text-slate-500 mb-6 text-left leading-relaxed">
        Upload reference material documents or paste raw syllabus guides. KuisIn's cognitive parser processes structure to formulate competitive quizzes.
      </p>

      {/* Tabs styled under Geometric Balance concept */}
      <div className="flex border-b border-slate-200 mb-6">
        <button
          onClick={() => {
            setActiveTab("upload");
            removeFile();
          }}
          className={`pb-3.5 px-4 font-semibold text-sm border-b-2 transition-all duration-200 ${
            activeTab === "upload"
              ? "border-blue-600 text-blue-600 font-bold"
              : "border-transparent text-slate-400 hover:text-slate-700"
          }`}
        >
          Upload Document (.pdf, .txt, .md)
        </button>
        <button
          onClick={() => {
            setActiveTab("paste");
            removeFile();
          }}
          className={`pb-3.5 px-4 font-semibold text-sm border-b-2 transition-all duration-200 ${
            activeTab === "paste"
              ? "border-blue-600 text-blue-600 font-bold"
              : "border-transparent text-slate-400 hover:text-slate-700"
          }`}
        >
          Paste Lecture Notes
        </button>
      </div>

      {/* Main Content Area */}
      {activeTab === "upload" ? (
        <div className="mb-6">
          {!file ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-3 ${
                isDragging
                  ? "border-blue-500 bg-blue-50/50 scale-[0.99]"
                  : "border-slate-200 hover:border-slate-300 bg-slate-50/50 hover:bg-slate-50"
              }`}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".pdf,.txt,.md"
                className="hidden"
              />
              <div className="p-3 bg-white rounded-full shadow-xs border border-slate-100">
                <UploadCloud size={24} className="text-slate-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-blue-600 mb-1">
                  Click to upload or drag and drop
                </p>
                <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  PDF, TXT, or MD format
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between p-4 bg-slate-50/80 border border-slate-200 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-50 text-blue-600 rounded-lg">
                  <FileText size={20} />
                </div>
                <div className="text-left">
                  <p className="text-sm font-semibold text-slate-800 truncate max-w-md">
                    {file.name}
                  </p>
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB • {file.name.endsWith(".pdf") ? "PDF Document" : "Text document"}
                  </p>
                </div>
              </div>
              <button
                onClick={removeFile}
                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"
                title="Remove file"
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mb-6 text-left">
          <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2.5">
            Lecture Note Transcripts
          </label>
          <textarea
            value={textContent}
            onChange={(e) => {
              setTextContent(e.target.value);
              setError(null);
            }}
            placeholder="Paste your lecture notes, book summaries, articles, or revision guidelines here... (at least 50 characters required)"
            className="w-full h-44 px-4 py-3 border border-slate-200 focus:border-blue-500 focus:outline-none rounded-xl text-sm placeholder:text-slate-400 font-sans resize-y"
          ></textarea>
          <div className="flex justify-between items-center mt-1.5 text-[10px] font-bold text-slate-400 tracking-wider">
            <span>Minimum 50 chars</span>
            <span>{textContent.length} characters</span>
          </div>
        </div>
      )}

      {/* Options Config aligned to Geometric Balance theme */}
      <div className="mb-6 text-left">
        <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2.5">
          Question Count
        </label>
        <div className="grid grid-cols-3 gap-2 max-w-md">
          {([5, 10, 15] as const).map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => setNumQuestions(num)}
              className={`py-2.5 px-3 rounded-lg border text-sm font-medium transition-all ${
                numQuestions === num
                  ? "border-2 border-blue-600 bg-blue-50 text-blue-700 font-extrabold shadow-xs"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {num} Items
            </button>
          ))}
        </div>
      </div>

      {/* Error Displays */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-xl text-red-700 text-sm flex items-start gap-2.5 text-left">
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Submit Button & Progress states */}
      <div>
        {loading ? (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-center">
            <div className="h-1 w-full bg-slate-200 rounded-full overflow-hidden mb-3.5 relative">
              <div 
                className="h-full bg-blue-600 transition-all duration-[3800ms]"
                style={{ width: `${((loadingStep + 1) / loadingMessages.length) * 100}%` }}
              ></div>
            </div>
            <p className="text-xs font-bold text-blue-600 tracking-wider uppercase animate-pulse flex items-center justify-center gap-2">
              <Sparkles size={14} className="animate-spin text-blue-600" />
              {loadingMessages[loadingStep]}
            </p>
          </div>
        ) : (
          <button
            onClick={handleGenerateQuiz}
            className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-500/10 hover:shadow-blue-500/25 transition-all text-center"
          >
            <Sparkles size={16} />
            Generate Quiz
          </button>
        )}
      </div>
    </div>
  );
}
