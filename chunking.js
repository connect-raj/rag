import {
  RecursiveCharacterTextSplitter,
  TokenTextSplitter,
} from "@langchain/textsplitters";
import cosineSimilarity from "cosine-similarity";

class SemanticChunker {
  constructor(options = {}) {
    this.semanticSplitter = new RecursiveCharacterTextSplitter({
      chunkSize: options.chunkSize || 1000,
      chunkOverlap: options.chunkOverlap || 200,
      separators: [
        "\n## ",
        "\n# ",
        "\n\n",
        "\n\r\n\r",
        ". ",
        "! ",
        "? ",
        " ",
        "",
      ],
      keepSeparator: true,
    });

    this.tokenSplitter = new TokenTextSplitter({
      encodingName: "cl100k_base",
      chunkSize: options.tokenLimit || 500,
      chunkOverlap: Math.floor((options.tokenLimit || 500) * 0.1),
    });
  }

  async chunkDocument(docs) {
    try {
      const processedChunks = [];

      for (const doc of docs.flat()) {
        const semanticChunks = await this.semanticSplitter.splitDocuments([
          doc,
        ]);

        for (const chunk of semanticChunks) {
          const tokenSafeChunks = await this.tokenSplitter.splitDocuments([
            chunk,
          ]);
          processedChunks.push(...tokenSafeChunks);
        }

        processedChunks.forEach((chunk, index) => {
          chunk.metadata = {
            ...chunk.metadata,
            chunkIndex: index,
            totalChunks: processedChunks.length,
            prevChunkSummary:
              index > 0
                ? this.getSummary(processedChunks[index - 1].pageContent)
                : null,
            semanticContext: this.extractKeyPhrases(chunk.pageContent),
          };
        });
      }

      return processedChunks;
    } catch (error) {
      throw new Error(`Error in semantic chunking: ${error.message}`);
    }
  }

  getSummary(text) {
    const sentences = text.split(/[.!?]+/).filter((s) => s.trim());
    if (sentences.length <= 2) return text.trim();
    return `${sentences[0].trim()}... ${sentences[
      sentences.length - 1
    ].trim()}`;
  }

  extractKeyPhrases(text) {
    const phrases = [];
    const headerMatch = text.match(/^#+\s+(.+)$/m);
    if (headerMatch) phrases.push(headerMatch[1]);
    const keyTerms = text.match(/[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*/g);
    if (keyTerms) phrases.push(...keyTerms.slice(0, 3));
    return phrases;
  }

  vectorize(text) {
    const words = text.toLowerCase().split(/\W+/);
    const freq = {};
    for (const word of words) {
      if (word) freq[word] = (freq[word] || 0) + 1;
    }
    return Object.values(freq);
  }

  calculateChunkQuality(chunks) {
    const metrics = {
      avgChunkLength:
        chunks.reduce((sum, chunk) => sum + chunk.pageContent.length, 0) /
        chunks.length,
      semanticCohesion: 0,
      contextRetention: 0,
      chunkCount: chunks.length,
    };

    let totalCohesion = 0;
    let totalContextRetention = 0;

    for (let i = 0; i < chunks.length - 1; i++) {
      const current = chunks[i];
      const next = chunks[i + 1];
      const cohesionScore = cosineSimilarity(
        this.vectorize(current.pageContent),
        this.vectorize(next.pageContent)
      );
      const contextScore = this.calculateContextRetention(current, next);
      totalCohesion += cohesionScore;
      totalContextRetention += contextScore;
    }

    metrics.semanticCohesion = totalCohesion / (chunks.length - 1);
    metrics.contextRetention = totalContextRetention / (chunks.length - 1);

    return metrics;
  }

  calculateContextRetention(chunk1, chunk2) {
    let score = 0;
    const phrases1 = new Set(chunk1.metadata.semanticContext);
    const phrases2 = new Set(chunk2.metadata.semanticContext);
    const common = [...phrases1].filter((p) => phrases2.has(p));
    score += common.length * 0.2;
    if (chunk1.pageContent.trim().match(/[.!?]$/)) score += 0.3;
    if (chunk1.metadata.section === chunk2.metadata.section) score += 0.3;
    return Math.min(score, 1);
  }
}

export const chunker = async (docs, options = {}) => {
  const chunker = new SemanticChunker(options);
  const chunks = await chunker.chunkDocument(docs);
  const metrics = chunker.calculateChunkQuality(chunks);

  return {
    chunks,
    metrics,
    analysis: {
      topContextualPhrases: Array.from(
        new Set(chunks.flatMap((chunk) => chunk.metadata.semanticContext))
      ).slice(0, 10),
      sectionBreakdown: chunks.reduce((acc, chunk) => {
        const section = chunk.metadata.section || "default";
        acc[section] = (acc[section] || 0) + 1;
        return acc;
      }, {}),
    },
  };
};
