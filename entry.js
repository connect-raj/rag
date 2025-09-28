import { loader } from "./dataIngestion.js";
import { chunker } from "./chunking.js";
import { embedding } from "./embedding.js";
import { llm } from "./llm.js";

export const ragChain = async (query) => {
  const files = [
    "data/Code Review Guideline.docx",
    "data/GitHub Copilot Audit Checklist.docx",
    "https://nodejs.org/docs/latest/api/async_context.html"
  ];

  // Load files
  const rawDocs = await Promise.all(files.map((file) => loader(file)));

  // Normalize safely
  const docs = rawDocs.flat().filter((doc) => doc && doc.pageContent);

  if (!docs.length) {
    console.error("No valid documents found!");
    process.exit(1);
  }

  const { chunks } = await chunker(docs);
  const embeddings = await embedding(chunks);

  const response = await llm(query);

  return response.response.text();
};
