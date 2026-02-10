import { Language } from './types';

export const SUPPORTED_LANGUAGES: Language[] = [
  { code: 'en', name: 'English', flag: '🇺🇸', voiceCode: 'en-US' },
  { code: 'es', name: 'Spanish', flag: '🇪🇸', voiceCode: 'es-ES' },
  { code: 'fr', name: 'French', flag: '🇫🇷', voiceCode: 'fr-FR' },
  { code: 'de', name: 'German', flag: '🇩🇪', voiceCode: 'de-DE' },
  { code: 'zh', name: 'Chinese', flag: '🇨🇳', voiceCode: 'zh-CN' },
  { code: 'ja', name: 'Japanese', flag: '🇯🇵', voiceCode: 'ja-JP' },
  { code: 'ko', name: 'Korean', flag: '🇰🇷', voiceCode: 'ko-KR' },
  { code: 'it', name: 'Italian', flag: '🇮🇹', voiceCode: 'it-IT' },
  { code: 'pt', name: 'Portuguese', flag: '🇧🇷', voiceCode: 'pt-BR' },
  { code: 'ru', name: 'Russian', flag: '🇷🇺', voiceCode: 'ru-RU' },
];

export const MOCK_IMAGE_PLACEHOLDER = "https://picsum.photos/400/400";

export const SUGGESTION_POOL = [
  "Break a leg", "Spill the beans", "Once in a blue moon",
  "Piece of cake", "Cold turkey", "Bite the bullet",
  "Under the weather", "Cost an arm and a leg", "Let the cat out of the bag",
  "Hit the sack", "Cut corners", "Hang in there",
  "Serendipity", "Petrichor", "Ephemeral", "Wanderlust",
  "Schadenfreude", "Deja vu", "Carpe diem", "Mellifluous",
  "Ineffable", "Hygge", "Ubuntu", "Wabi-sabi",
  "A blessing in disguise", "Beat around the bush",
  "Better late than never", "Call it a day",
  "The best of both worlds", "Time flies",
  "To make matters worse", "Weather the storm",
  "Wrap your head around something"
];