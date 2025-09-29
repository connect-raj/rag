import { loader } from "./dataIngestion.js";
import { chunker } from "./chunking.js";
import { embedding } from "./embedding.js";
import { llm } from "./llm.js";
import fs from "fs";
import path from "path";

export const ragChain = async (query) => {
  const files = await loadFiles(process.env.FILE_DIR);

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

const loadFiles = (dirname) => {
  return fs
    .readdirSync(dirname)
    .filter((file) => {
      const extName = path.extname(file).toLowerCase();
      return extName === ".docx" || extName === ".pdf";
    })
    .map((file) => dirname + file);
};
