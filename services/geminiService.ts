import { GoogleGenAI, Type, Schema, Modality } from "@google/genai";
import { VocabularyItem, Language, ChatMessage } from "../types";

// Initialize the client.
// NOTE: In a real production app, you might proxy this through a backend to protect the key.
// Here we use the environment variable as per instructions.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// -- Types for JSON Schema --

interface AIResponseStructure {
  definition: string;
  examples: Array<{ original: string; translated: string }>;
  usageNotes: string;
  imagePrompt: string;
}

const vocabSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    definition: { type: Type.STRING, description: "Natural explanation in user's source language" },
    examples: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          original: { type: Type.STRING },
          translated: { type: Type.STRING }
        }
      }
    },
    usageNotes: { type: Type.STRING, description: "Fun, casual, friend-like explanation of vibe, culture, and nuance." },
    imagePrompt: { type: Type.STRING, description: "A creative prompt to generate a vector-art style illustration for this concept." }
  },
  required: ["definition", "examples", "usageNotes", "imagePrompt"]
};

// -- Audio Context for TTS --
let audioCtx: AudioContext | null = null;
let currentSource: AudioBufferSourceNode | null = null;

const getAudioContext = () => {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  }
  return audioCtx;
};

// Helper to decode Base64
function decodeBase64(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Helper to decode PCM Data (16-bit little-endian)
async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const numChannels = 1;
  const sampleRate = 24000;
  const frameCount = dataInt16.length;
  
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  const channelData = buffer.getChannelData(0);
  
  for (let i = 0; i < frameCount; i++) {
    channelData[i] = dataInt16[i] / 32768.0;
  }
  
  return buffer;
}

/**
 * Generates and plays speech using Gemini TTS.
 * Uses 'Puck' for a fun, energetic tone similar to language learning apps.
 */
export const playGeminiTTS = async (text: string, langName: string) => {
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    
    // Stop currently playing audio if any
    if (currentSource) {
      try { currentSource.stop(); } catch (e) {}
    }

    // Hinting the language in the prompt helps with pronunciation for some models,
    // though Gemini is usually smart enough. 
    // We pass just the text for natural reading.
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: { parts: [{ text: text }] }, 
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            // 'Puck' is energetic and fun, 'Kore' is calm. 
            // We use Puck for that "Pop" vibe.
            prebuiltVoiceConfig: { voiceName: 'Puck' } 
          }
        }
      }
    });

    const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!audioData) {
      console.warn("No audio data returned");
      return;
    }

    const pcmBytes = decodeBase64(audioData);
    const audioBuffer = await decodeAudioData(pcmBytes, ctx);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);
    source.start();
    currentSource = source;

  } catch (error) {
    console.error("Gemini TTS Error:", error);
    // Fallback to browser TTS if API fails or quota exceeded
    console.log("Falling back to native TTS");
    const u = new SpeechSynthesisUtterance(text);
    // Try to map generic language name to code if possible, or let browser detect
    // Note: This is a fallback, so precise language mapping is less critical than crashing.
    window.speechSynthesis.speak(u);
  }
};

/**
 * Generates the dictionary content: Definition, Examples, Usage Notes.
 */
export const lookupTerm = async (
  term: string,
  sourceLang: Language,
  targetLang: Language
): Promise<AIResponseStructure> => {
  try {
    const prompt = `
      Act as a fun, energetic language tutor.
      User speaks: ${sourceLang.name}.
      User is learning: ${targetLang.name}.
      Term to explain: "${term}".

      1. Provide a natural definition in ${sourceLang.name}.
      2. Provide 2 example sentences in ${targetLang.name} with ${sourceLang.name} translations.
      3. Provide "Usage Notes": This MUST be casual, like a friend chatting. Mention the "vibe" of the word, cultural context, slang usage, or if it's formal/informal. Keep it brief and punchy. NO TEXTBOOK STYLE.
      4. Create a prompt for an AI image generator to visualize this concept in a clean, colorful, vector art style.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: vocabSchema,
      },
    });

    if (!response.text) throw new Error("No response from AI");
    return JSON.parse(response.text) as AIResponseStructure;

  } catch (error) {
    console.error("Lookup Error:", error);
    throw error;
  }
};

/**
 * Generates an image for the term.
 */
export const generateImageForTerm = async (imagePrompt: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: {
        parts: [{ text: imagePrompt + " style of flat vector art, bright colors, minimal background, duolingo style" }]
      },
    });

    // Check for inlineData in parts
    const parts = response.candidates?.[0]?.content?.parts;
    if (parts) {
      for (const part of parts) {
        if (part.inlineData && part.inlineData.data) {
           return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
        }
      }
    }
    
    // Fallback if no image found (shouldn't happen with correct model)
    return "";
  } catch (error) {
    console.error("Image Gen Error:", error);
    return "";
  }
};

/**
 * Chat with AI about the specific term.
 */
export const chatAboutTerm = async (
  history: ChatMessage[],
  newMessage: string,
  term: string,
  sourceLang: Language,
  targetLang: Language
): Promise<string> => {
  try {
    const systemInstruction = `You are a helpful, fun language learning assistant. 
    The user is asking about the term "${term}" (Target: ${targetLang.name}, Source: ${sourceLang.name}).
    Keep answers concise, helpful, and encouraging. Use emojis occasionally.`;

    const chat = ai.chats.create({
      model: "gemini-3-flash-preview",
      config: { systemInstruction },
      history: history.map(h => ({
        role: h.role,
        parts: [{ text: h.text }]
      }))
    });

    const result = await chat.sendMessage({ message: newMessage });
    return result.text || "I couldn't understand that, sorry!";
  } catch (error) {
    console.error("Chat Error:", error);
    return "Something went wrong with the chat.";
  }
};

/**
 * Generate a story from a list of words.
 */
export const generateStoryFromList = async (
  items: VocabularyItem[],
  sourceLang: Language
): Promise<string> => {
  if (items.length === 0) return "Add some words to your notebook first!";

  const terms = items.map(i => i.term).join(", ");
  const prompt = `
    Create a short, funny, and coherent story using these words: ${terms}.
    The story should be in the target language of the words (assuming mostly same target language, if mixed, use the majority target language or English).
    Then, provide a translation in ${sourceLang.name}.
    Format:
    [Story in Target Language]
    
    ---
    
    [Translation in ${sourceLang.name}]
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });
    return response.text || "Could not generate story.";
  } catch (error) {
    console.error("Story Gen Error:", error);
    return "Error generating story.";
  }
};