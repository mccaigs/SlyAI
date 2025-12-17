import { createOpenAI } from "@ai-sdk/openai";

if (!process.env.OPENAI_API_KEY) {
  console.warn("OPENAI_API_KEY is not set. Streaming responses will fail until it is configured.");
}

export const openai = createOpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});
