export interface Language {
  code: string;
  name: string;
  flag: string;
  voiceCode: string; // approximate generic code for TTS
}

export interface VocabularyItem {
  id: string;
  term: string;
  sourceLang: Language;
  targetLang: Language;
  definition: string;
  examples: Array<{
    original: string;
    translated: string;
  }>;
  usageNotes: string; // The "chatty" explanation
  imagePrompt?: string;
  imageBase64?: string;
  createdAt: number;
}

export enum AppMode {
  HOME = 'HOME',
  RESULT = 'RESULT',
  NOTEBOOK = 'NOTEBOOK',
  STORY = 'STORY',
  FLASHCARDS = 'FLASHCARDS',
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

export interface FlashCardProps {
  item: VocabularyItem;
  onNext: () => void;
}
