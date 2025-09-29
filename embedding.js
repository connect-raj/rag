import "dotenv/config";
import { MistralAIEmbeddings } from "@langchain/mistralai";
import { MemoryVectorStore } from "langchain/vectorstores/memory";

let vectorstore;
let embedder;
let retriever;

export const embedding = async (chunks) => {
  if (!chunks || chunks.length === 0) {
    console.error("No chunks provided to embedding function");
    return null;
  }
  console.log(`Processing ${chunks.length} chunks`);

  const BATCH_SIZE = 10;
  const CHUNK_SIZE = 1000;

  const splitChunk = (chunk, size) => {
    const result = [];
    for (let i = 0; i < chunk.length; i += size) {
      result.push(chunk.slice(i, i + size));
    }
    return result;
  };

  // Process chunks and create proper Document objects
  const processedChunks = chunks.flatMap((chunk) => {
    if (!chunk || !chunk.pageContent) {
      console.error("Invalid chunk found:", chunk);
      return [];
    }
    
    // Split large chunks and create Document objects
    const splitChunks = splitChunk(chunk.pageContent, CHUNK_SIZE);
    return splitChunks.map((content, index) => ({
      pageContent: content,
      metadata: {
        ...chunk.metadata,
        chunkIndex: index,
        originalLength: chunk.pageContent.length
      }
    }));
  });

  console.log(`Created ${processedChunks.length} processed chunks`);

  // Initialize embedder if not already done
  if (!embedder) {
    embedder = new MistralAIEmbeddings({
      model: "mistral-embed",
      apiKey: process.env.MISTRAL_API_KEY,
    });
  }

  try {
    vectorstore = await MemoryVectorStore.fromDocuments(processedChunks, embedder);
    
    retriever = vectorstore.asRetriever({ k: 10 });
    
    return vectorstore;
  } catch (error) {
    console.error("Error generating embeddings:", error);
    throw error;
  }
};

export const getRetriever = (k = 4) => {
  if (!vectorstore) {
    throw new Error("Vector store not initialized. Run embedding() first.");
  }
  return vectorstore.asRetriever({ k });
};

export { retriever };

export const isRetrieverReady = () => {
  return retriever !== undefined && retriever !== null;
};