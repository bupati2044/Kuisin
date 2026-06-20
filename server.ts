import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { db, pool } from "./src/db/index.ts";
import { users, quizzes } from "./src/db/schema.ts";
import { getOrCreateUser } from "./src/db/users.ts";
import { requireAuth, AuthRequest } from "./src/middleware/auth.ts";
import { eq, desc, and } from "drizzle-orm";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

// Increase body limit to support document base64 payloads
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Ensure Gemini secret key exists
const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

// --- API ROUTES ---

// 1. DB Diagnostics status endpoint
app.get("/api/db-status", async (req, res) => {
  try {
    const client = await pool.connect();
    client.release();
    res.json({
      connected: true,
      error: null,
      mode: "postgres",
      urlConfigured: true,
    });
  } catch (err: any) {
    console.error("Database status diagnostics failed:", err.message);
    res.json({
      connected: false,
      error: err.message,
      mode: "postgres",
      urlConfigured: true,
    });
  }
});

// 2. Fetch or Sync User Profile with Database (Firebase authentication callback)
app.post("/api/auth/sync", requireAuth, async (req: AuthRequest, res) => {
  try {
    const firebaseUser = req.user;
    if (!firebaseUser || !firebaseUser.uid) {
      return res.status(400).json({ error: "Missing validated user details" });
    }

    const { uid, email } = firebaseUser;
    const syncedUser = await getOrCreateUser(uid, email || "anonymous@kuisin.ai");
    res.json({ success: true, user: syncedUser });
  } catch (error: any) {
    console.error("User sync failed:", error);
    res.status(500).json({ error: error.message || "Could not sync session." });
  }
});

// 3. Generate a Multiple Choice Quiz (Protected)
app.post("/api/quizzes/generate", requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user || !req.user.uid) {
      return res.status(401).json({ error: "Unauthorized access" });
    }

    if (!ai) {
      return res.status(500).json({
        error: "Gemini API key is not configured. Please locate 'Settings > Secrets' and add GEMINI_API_KEY.",
      });
    }

    const { documentName, mimeType, base64Data, textContent, numQuestions } = req.body;

    if (!numQuestions || ![5, 10, 15].includes(Number(numQuestions))) {
      return res.status(400).json({ error: "Please choose 5, 10, or 15 questions." });
    }

    let contentsParts: any[] = [];
    let materialDescription = "";

    // Parse incoming content format (PDF Base64 vs Direct Raw Text / Markdown)
    if (base64Data && mimeType === "application/pdf") {
      materialDescription = `the uploaded PDF document '${documentName}'`;
      contentsParts.push({
        inlineData: {
          mimeType: "application/pdf",
          data: base64Data,
        },
      });
    } else if (textContent) {
      if (textContent.trim().length < 50) {
        return res.status(400).json({
          error: "The pasted study material or file content is too short. Please provide at least 50 characters of material to generate quality questions.",
        });
      }
      materialDescription = `the provided notes/text: \n\n${textContent}`;
    } else {
      return res.status(400).json({ error: "No study materials or documents uploaded." });
    }

    // Add prompt instructions
    const promptInstructions = `Analyze the study material provided and generate an interactive multiple-choice quiz of exactly ${numQuestions} questions.
For each question, formulate exactly 4 plausible choices/options.
Identify the correct option with its 0-based index (0, 1, 2, or 3).
Crucially, provide a high-quality explanation describing why that choice is correct, citing facts/concepts from the materials.

Material to guide quiz: ${materialDescription}

Ensure the questions cover distinct and important concepts in the material.
Ensure the correct_index strictly matches the correct string in the options list.`;

    contentsParts.push({ text: promptInstructions });

    // We use gemini-3.5-flash as default model supporting JSON response schema and multimodal documents.
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contentsParts,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: "A professional summary title of the quiz based on the material topic.",
            },
            questions: {
              type: Type.ARRAY,
              description: `Exactly ${numQuestions} distinct questions reflecting the material.`,
              items: {
                type: Type.OBJECT,
                properties: {
                  question_text: {
                    type: Type.STRING,
                    description: "The question statement clearly presented.",
                  },
                  options: {
                    type: Type.ARRAY,
                    description: "Exactly 4 options.",
                    items: {
                      type: Type.STRING,
                    },
                  },
                  correct_index: {
                    type: Type.INTEGER,
                    description: "The 0-based index of the correct answer (0, 1, 2, or 3).",
                  },
                  explanation: {
                    type: Type.STRING,
                    description: "A descriptive explanation of why the correct option is indeed correct.",
                  },
                },
                required: ["question_text", "options", "correct_index", "explanation"],
              },
            },
          },
          required: ["title", "questions"],
        },
      },
    });

    const outputText = response.text;
    if (!outputText) {
      throw new Error("Received empty generated content from the AI model.");
    }

    const quizData = JSON.parse(outputText);

    // Validate structure of questions returned
    if (!quizData.questions || !Array.isArray(quizData.questions) || quizData.questions.length === 0) {
      throw new Error("AI failed to output standard structured questions list.");
    }

    // Assign safe unique structural IDs for interactive operations in UI
    const questionsWithIds = quizData.questions.map((q: any, idx: number) => ({
      id: `question_${idx}_${Date.now()}`,
      question_text: q.question_text || `Question ${idx + 1}`,
      options: Array.isArray(q.options) && q.options.length === 4 ? q.options : ["Option A", "Option B", "Option C", "Option D"],
      correct_index: typeof q.correct_index === "number" && q.correct_index >= 0 && q.correct_index < 4 ? q.correct_index : 0,
      explanation: q.explanation || "No explanation provided.",
    }));

    // Construct final quiz Object
    const quizResponse = {
      id: `quiz_${Date.now()}`,
      userId: req.user.uid,
      title: quizData.title || `Quiz on ${documentName}`,
      created_at: new Date().toISOString(),
      num_questions: questionsWithIds.length,
      score: null, // Scored initially empty
      document_name: documentName,
      questions: questionsWithIds,
    };

    // Save initial placeholder quiz to Database (using Drizzle API)
    try {
      await db.insert(quizzes).values({
        id: quizResponse.id,
        userId: quizResponse.userId,
        title: quizResponse.title,
        createdAt: new Date(quizResponse.created_at),
        numQuestions: quizResponse.num_questions,
        score: null,
        documentName: quizResponse.document_name,
        questions: quizResponse.questions,
      });
    } catch (saveError: any) {
      console.error("Failed to save quiz in Drizzle schema:", saveError);
      throw new Error("Failed to persist newly formed quiz to database.", { cause: saveError });
    }

    res.json(quizResponse);
  } catch (error: any) {
    console.error("Quiz generation failed:", error);
    res.status(500).json({ error: error.message || "An unexpected error occurred during quiz generation." });
  }
});

// 4. Get Quiz History list (Protected)
app.get("/api/quizzes", requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user || !req.user.uid) {
      return res.status(401).json({ error: "Unauthorized access" });
    }

    // Retrieve quizzes linked to the active user
    const results = await db
      .select()
      .from(quizzes)
      .where(eq(quizzes.userId, req.user.uid))
      .orderBy(desc(quizzes.createdAt));

    const mapped = results.map((row) => ({
      id: row.id,
      title: row.title,
      created_at: row.createdAt?.toISOString() || new Date().toISOString(),
      num_questions: row.numQuestions,
      score: row.score,
      document_name: row.documentName,
      questions: row.questions,
    }));

    res.json(mapped);
  } catch (error: any) {
    console.error("Failed to retrieve quiz history:", error);
    res.status(500).json({ error: "Failed to load quiz registry info from database." });
  }
});

// 5. Update score of quiz (Protected)
app.post("/api/quizzes/score", requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user || !req.user.uid) {
      return res.status(401).json({ error: "Unauthorized access" });
    }

    const { quizId, score } = req.body;
    if (!quizId || score === undefined) {
      return res.status(400).json({ error: "Missing required parameters quizId or score" });
    }

    // Securely update only if it belongs to this user
    await db
      .update(quizzes)
      .set({ score })
      .where(and(eq(quizzes.id, quizId), eq(quizzes.userId, req.user.uid)));

    res.json({ success: true });
  } catch (error: any) {
    console.error("Failed to update quiz score:", error);
    res.status(500).json({ error: "Failed to save score update in database." });
  }
});

// 6. Delete a quiz from history (Protected)
app.delete("/api/quizzes/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user || !req.user.uid) {
      return res.status(401).json({ error: "Unauthorized access" });
    }

    const { id } = req.params;

    // Securely delete only if it belongs to this user
    await db
      .delete(quizzes)
      .where(and(eq(quizzes.id, id), eq(quizzes.userId, req.user.uid)));

    res.json({ success: true });
  } catch (err: any) {
    console.error("Failed to delete quiz:", err);
    res.status(500).json({ error: "Could not remove quiz from historical record database." });
  }
});

// Serve frontend assets via Vite middleware in dev or static files in production
async function setupFrontend() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // In Express v4, wildcard is app.get('*', ...
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[KuisIn Server] Running at http://localhost:${PORT}`);
  });
}

setupFrontend();
