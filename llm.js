import { GoogleGenerativeAI } from "@google/generative-ai";
import { retriever, isRetrieverReady } from "./embedding.js";

export const llm = async (query) => {
  if (!isRetrieverReady()) {
    throw new Error(
      "Retriever not initialized. Please call embedding() first to initialize the vector store."
    );
  }

  try {
    const relevantDocs = await retriever.getRelevantDocuments(query);

    const context = relevantDocs
      .map((doc) => {
        if (!doc || !doc.pageContent) {
          console.warn("Invalid document found:", doc);
          return "";
        }
        return doc.pageContent;
      })
      .join("\n\n");

    if (!relevantDocs || relevantDocs.length === 0) {
      console.warn("No relevant documents found for query:", query);
      return {
        response: {
          text: () =>
            "I couldn't find any relevant information in the knowledge base to answer your question. Please try rephrasing your query or ask about a different topic.",
        },
      };
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-lite",
      generationConfig: {
        temperature: 0.7,
      },
    });

    const prompt = `You are a specialized AI assistant for the Node Department Code Review Guidelines. Answer questions using ONLY the provided context documents.

            # Context Documents:
            ${context}

            # User Question:
            ${query}

            # Response Protocol:

            ## Stage 1 - Analysis (Internal):
            First, identify all relevant topics in the context that relate to this question:
            - List specific sections, guidelines, or principles that apply
            - Note if multiple related topics exist
            - Identify any dependencies between topics

            ## Stage 2 - Comprehensive Response:
            Provide a complete answer that:

            1. **Directly addresses the question** with a clear, actionable response
            2. **Covers ALL relevant aspects** identified in Stage 1
            3. **Cites sources** using section names (e.g., "According to the Security Practices section...")
            4. **Uses concrete examples** from the context when available
            5. **Structures information clearly** with formatting:
            - Use bullet points for lists of practices/guidelines
            - Use code blocks for code examples
            - Use headings for multi-part answers

            ## Critical Requirements:

            ✓ **Completeness**: If the context mentions 5 security practices, include all 5, not just 2-3
            ✓ **Cross-references**: If multiple sections relate to the query (e.g., TypeScript + Node practices), synthesize information from both
            ✓ **Honesty**: If context is insufficient, state: "The provided guidelines cover [X and Y], but don't specifically address [Z]. You may need to..."
            ✓ **No hallucination**: Never add information, best practices, or recommendations not explicitly in the context
            ✓ **Practical focus**: Prioritize actionable guidance over theory

            ## Response Format:

            - Provide a single detailed self explainatory response and don't mention stages portion

            Provide your response now:`;

    const result = await model.generateContent(prompt);

    if (!result.response) {
      throw new Error("No response received from Gemini API");
    }

    return result;
  } catch (error) {
    console.error("Error in LLM function:", error);

    return {
      response: {
        text: () =>
          `I encountered an error while processing your question: ${error.message}. Please try again or rephrase your query.`,
      },
    };
  }
};
