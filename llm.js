import { GoogleGenerativeAI } from "@google/generative-ai";
import { retriever, isRetrieverReady } from "./embedding.js";

export const llm = async (query) => {

    if (!isRetrieverReady()) {
        throw new Error("Retriever not initialized. Please call embedding() first to initialize the vector store.");
    }

    try {
        const relevantDocs = await retriever.getRelevantDocuments(query);

        if (!relevantDocs || relevantDocs.length === 0) {
            console.warn("No relevant documents found for query:", query);
            return {
                response: {
                    text: () => "I couldn't find any relevant information in the knowledge base to answer your question. Please try rephrasing your query or ask about a different topic."
                }
            };
        }

        const context = relevantDocs.map(doc => doc.pageContent).join('\n\n');

        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({
            model: "gemini-2.0-flash-lite", // Fixed model name
            generationConfig: {
                temperature: 0.7,
            }
        });

        const prompt = `You are an AI assistant that answers questions based on the provided context documents. Your goal is to provide accurate, helpful, and well-sourced responses.

            ## Instructions:
            1. **Use only the provided context** to answer the question
            2. **Cite your sources** by referencing the document titles or sections when making claims
            3. **Be honest about limitations** - if the context doesn't contain enough information, say so
            4. **Maintain accuracy** - don't make assumptions or add information not present in the context
            5. **Structure your response clearly** with proper formatting when helpful

            ## Context Documents:
            ${context}

            ## User Question:
            ${query}

            ## Response Guidelines:
            - Start with a direct answer if possible
            - Support your answer with specific information from the context
            - Use phrases like "According to the provided information..." or "Based on the context..."
            - If multiple documents conflict, acknowledge the discrepancy
            - If the context is insufficient, suggest what additional information might be needed
            - Keep responses concise but comprehensive

            Please provide your response:`;

        const result = await model.generateContent(prompt);

        // Check if we got a valid response
        if (!result.response) {
            throw new Error("No response received from Gemini API");
        }

        return result;

    } catch (error) {
        console.error("Error in LLM function:", error);

        // Return a user-friendly error response
        return {
            response: {
                text: () => `I encountered an error while processing your question: ${error.message}. Please try again or rephrase your query.`
            }
        };
    }
};