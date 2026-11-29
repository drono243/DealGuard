// src/server/geminiClient.ts
import { GoogleGenAI } from "@google/genai";
function getGeminiApiKey() {
  return (process.env.GEMINI_API_KEY || process.env.API_KEY || "").trim();
}
function isGeminiConfigured() {
  const key = getGeminiApiKey();
  return Boolean(key && key.length > 10 && !key.includes("MY_GEMINI_API_KEY"));
}
function getGeminiClient() {
  const apiKey = getGeminiApiKey();
  if (!apiKey || apiKey.includes("MY_GEMINI_API_KEY")) {
    const error = new Error(
      "Gemini API key is not configured on the server. Please set GEMINI_API_KEY in the server environment."
    );
    error.code = "CONFIG_MISSING";
    error.status = 500;
    throw error;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
var ai = new Proxy({}, {
  get(_target, prop) {
    const client = getGeminiClient();
    const val = client[prop];
    return typeof val === "function" ? val.bind(client) : val;
  }
});

export {
  isGeminiConfigured,
  ai
};
