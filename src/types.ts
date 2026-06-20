export interface Question {
  id: string;
  question_text: string;
  options: string[]; // exactly 4 options
  correct_index: number; // 0 to 3
  explanation: string; // Detail explanation of correct answer
}

export interface Quiz {
  id: string;
  title: string;
  created_at: string;
  num_questions: number;
  score: number | null; // null if not yet fully scored or in progress
  document_name: string;
  questions: Question[];
}

export interface CreateQuizRequest {
  documentName: string;
  mimeType?: string;
  base64Data?: string; // used for PDF or markdown/txt loaded as base64
  textContent?: string; // used for pasted notes/txt
  numQuestions: 5 | 10 | 15;
}

export interface SaveQuizResultRequest {
  quizId: string;
  score: number;
}
