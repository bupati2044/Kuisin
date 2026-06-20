import { pgTable, text, timestamp, integer, jsonb } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// users table
export const users = pgTable("users", {
  uid: text("uid").primaryKey(), // Firebase Auth UID
  email: text("email").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// quizzes table
export const quizzes = pgTable("quizzes", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => users.uid, { onDelete: "cascade" }),
  title: text("title").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  numQuestions: integer("num_questions").notNull(),
  score: integer("score"),
  documentName: text("document_name").notNull(),
  questions: jsonb("questions").notNull(),
});

// relations
export const usersRelations = relations(users, ({ many }) => ({
  quizzes: many(quizzes),
}));

export const quizzesRelations = relations(quizzes, ({ one }) => ({
  user: one(users, {
    fields: [quizzes.userId],
    references: [users.uid],
  }),
}));
