import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowRight, Book, MessageCircle, Mic, Play, Save, Settings, 
  Sparkles, Volume2, X, RefreshCw, Layers, Home, Loader2
} from 'lucide-react';
import { Button } from './components/Button';
import { Loader } from './components/Loader';
import { SUPPORTED_LANGUAGES, MOCK_IMAGE_PLACEHOLDER, SUGGESTION_POOL } from './constants';
import { VocabularyItem, Language, AppMode, ChatMessage } from './types';
import * as GeminiService from './services/geminiService';

// -- Sub-Components --

const LanguageSelector = ({ 
  label, 
  selected, 
  onSelect 
}: { 
  label: string, 
  selected: Language, 
  onSelect: (l: Language) => void 
}) => (
  <div className="flex flex-col space-y-1 w-full">
    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">{label}</label>
    <div className="relative">
      <select 
        className="w-full appearance-none bg-white border-2 border-gray-200 text-gray-700 py-3 px-4 pr-8 rounded-2xl leading-tight focus:outline-none focus:bg-white focus:border-pop-blue font-bold font-sans"
        value={selected.code}
        onChange={(e) => {
          const lang = SUPPORTED_LANGUAGES.find(l => l.code === e.target.value);
          if (lang) onSelect(lang);
        }}
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.flag} {lang.name}
          </option>
        ))}
      </select>
      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700">
        <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
      </div>
    </div>
  </div>
);

// -- Main App Component --

export default function App() {
  // State: Preferences
  const [sourceLang, setSourceLang] = useState<Language>(() => {
    const saved = localStorage.getItem('lingopop-source-lang');
    const defaultLang = SUPPORTED_LANGUAGES.find(l => l.code === 'zh') || SUPPORTED_LANGUAGES[0];
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return SUPPORTED_LANGUAGES.find(l => l.code === parsed.code) || defaultLang;
      } catch { return defaultLang; }
    }
    return defaultLang;
  });

  const [targetLang, setTargetLang] = useState<Language>(() => {
    const saved = localStorage.getItem('lingopop-target-lang');
    const defaultLang = SUPPORTED_LANGUAGES.find(l => l.code === 'en') || SUPPORTED_LANGUAGES[0];
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return SUPPORTED_LANGUAGES.find(l => l.code === parsed.code) || defaultLang;
      } catch { return defaultLang; }
    }
    return defaultLang;
  });
  
  // State: Navigation & Content
  const [mode, setMode] = useState<AppMode>(AppMode.HOME);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  // State: Suggestions
  const [suggestions, setSuggestions] = useState<string[]>([]);

  // State: Data
  const [currentItem, setCurrentItem] = useState<VocabularyItem | null>(null);
  const [notebook, setNotebook] = useState<VocabularyItem[]>(() => {
    const saved = localStorage.getItem('lingopop-notebook');
    return saved ? JSON.parse(saved) : [];
  });
  
  // State: Chat
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // State: Story
  const [generatedStory, setGeneratedStory] = useState<string>("");
  const [isStoryLoading, setIsStoryLoading] = useState(false);

  // State: Flashcards
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // State: TTS Loading
  const [playingTTS, setPlayingTTS] = useState<string | null>(null);

  // Update suggestions when entering Home mode
  useEffect(() => {
    if (mode === AppMode.HOME) {
      // Shuffle pool and pick 3
      const shuffled = [...SUGGESTION_POOL].sort(() => 0.5 - Math.random());
      setSuggestions(shuffled.slice(0, 3));
    }
  }, [mode]);

  // Persist Settings
  useEffect(() => {
    localStorage.setItem('lingopop-source-lang', JSON.stringify(sourceLang));
  }, [sourceLang]);

  useEffect(() => {
    localStorage.setItem('lingopop-target-lang', JSON.stringify(targetLang));
  }, [targetLang]);

  // Persist Notebook
  useEffect(() => {
    localStorage.setItem('lingopop-notebook', JSON.stringify(notebook));
  }, [notebook]);

  // Scroll Chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, isChatOpen]);

  // -- Handlers --

  const handleLookup = async () => {
    if (!inputValue.trim()) return;
    setIsLoading(true);
    setMode(AppMode.RESULT);
    setChatHistory([]); // Reset chat for new word

    try {
      // Parallel execution for speed
      const textPromise = GeminiService.lookupTerm(inputValue, sourceLang, targetLang);
      
      const data = await textPromise;
      
      // Now generate image
      const imageBase64 = await GeminiService.generateImageForTerm(data.imagePrompt || inputValue);

      const newItem: VocabularyItem = {
        id: Date.now().toString(),
        term: inputValue,
        sourceLang,
        targetLang,
        definition: data.definition,
        examples: data.examples,
        usageNotes: data.usageNotes,
        imagePrompt: data.imagePrompt,
        imageBase64: imageBase64, // If empty, we handle UI later
        createdAt: Date.now(),
      };

      setCurrentItem(newItem);
    } catch (error) {
      alert("Oops! AI took a nap. Try again.");
      setMode(AppMode.HOME);
    } finally {
      setIsLoading(false);
    }
  };

  const playTTS = async (text: string, langName: string) => {
    // Prevent double clicking same text
    if (playingTTS === text) return;
    
    setPlayingTTS(text);
    try {
      await GeminiService.playGeminiTTS(text, langName);
    } finally {
      setPlayingTTS(null);
    }
  };

  const saveToNotebook = () => {
    if (currentItem && !notebook.find(i => i.id === currentItem.id)) {
      setNotebook([currentItem, ...notebook]);
    }
  };

  const handleChatSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!chatInput.trim() || !currentItem) return;

    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: chatInput };
    setChatHistory(prev => [...prev, userMsg]);
    setChatInput("");
    setIsChatLoading(true);

    try {
      const response = await GeminiService.chatAboutTerm(
        [...chatHistory, userMsg], 
        userMsg.text, 
        currentItem.term, 
        sourceLang, 
        targetLang
      );
      setChatHistory(prev => [...prev, { id: Date.now().toString(), role: 'model', text: response }]);
    } catch (err) {
      console.error(err);
    } finally {
      setIsChatLoading(false);
    }
  };

  const startVoiceInput = () => {
    // Basic Web Speech API implementation
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert("Browser does not support voice input.");
      return;
    }
    // @ts-ignore
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new Recognition();
    recognition.lang = sourceLang.voiceCode;
    recognition.start();
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      if (isChatOpen) {
        setChatInput(transcript);
        // Optional: auto-submit? Let's let user confirm.
      } else {
        setInputValue(transcript);
      }
    };
  };

  const generateStory = async () => {
    setIsStoryLoading(true);
    setGeneratedStory("");
    try {
      const story = await GeminiService.generateStoryFromList(notebook, sourceLang);
      setGeneratedStory(story);
    } finally {
      setIsStoryLoading(false);
    }
  };

  // -- Views --

  const renderHome = () => (
    <div className="flex flex-col h-full items-center justify-center p-6 space-y-8 max-w-md mx-auto">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-extrabold text-pop-green tracking-tight">Fluento</h1>
        <p className="text-gray-500 font-medium">Your AI language buddy.</p>
      </div>

      <div className="w-full space-y-4 bg-white p-6 rounded-3xl shadow-xl border-2 border-gray-100">
        <div className="flex space-x-4">
          <LanguageSelector label="I Speak" selected={sourceLang} onSelect={setSourceLang} />
          <LanguageSelector label="I'm Learning" selected={targetLang} onSelect={setTargetLang} />
        </div>
        
        <div className="relative">
          <textarea
            className="w-full bg-gray-100 border-2 border-transparent focus:border-pop-blue rounded-2xl p-4 text-lg font-bold resize-none min-h-[120px] outline-none transition-colors font-sans"
            placeholder="Type a word, phrase, or sentence..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
          />
          <button 
            onClick={startVoiceInput}
            className="absolute bottom-4 right-4 p-2 bg-white rounded-xl shadow-sm text-gray-400 hover:text-pop-blue transition-colors"
          >
            <Mic size={20} />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-start gap-2 px-1">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Try:</span>
          {suggestions.map((text) => (
            <button 
              key={text}
              onClick={() => setInputValue(text)}
              className="text-xs font-bold text-pop-blue bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-xl transition-colors active:scale-95"
            >
              {text}
            </button>
          ))}
        </div>

        <Button fullWidth size="lg" onClick={handleLookup} disabled={!inputValue.trim()}>
          Let's Go
        </Button>
      </div>

      <div className="flex space-x-4">
         <Button variant="secondary" onClick={() => setMode(AppMode.NOTEBOOK)}>
            <Book className="mr-2 h-5 w-5" /> My Notebook
         </Button>
      </div>
    </div>
  );

  const renderResult = () => {
    if (isLoading) return <div className="h-full flex flex-col justify-center items-center"><Loader /><p className="text-gray-400 font-bold mt-4 animate-pulse">Brewing knowledge...</p></div>;
    if (!currentItem) return null;

    const isSaved = notebook.some(i => i.id === currentItem.id);

    return (
      <div className="flex flex-col h-full relative overflow-y-auto no-scrollbar pb-24 max-w-lg mx-auto bg-white min-h-screen">
        {/* Header Image */}
        <div className="w-full h-64 bg-gray-100 relative shrink-0">
          {currentItem.imageBase64 ? (
             <img src={currentItem.imageBase64} alt={currentItem.term} className="w-full h-full object-cover" />
          ) : (
             <div className="w-full h-full flex items-center justify-center text-gray-300 font-bold">No Image Generated</div>
          )}
          <button 
            onClick={() => setMode(AppMode.HOME)}
            className="absolute top-4 left-4 bg-white/90 p-2 rounded-xl shadow-sm hover:bg-white"
          >
            <ArrowRight className="rotate-180 h-6 w-6 text-gray-600" />
          </button>
        </div>

        <div className="px-6 -mt-8 relative z-10">
          <div className="bg-white rounded-3xl shadow-lg border-2 border-gray-100 p-6 space-y-6">
            
            {/* Title & Audio */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl font-extrabold text-gray-800">{currentItem.term}</h2>
                <p className="text-gray-400 text-sm font-bold uppercase tracking-wide mt-1">{targetLang.name}</p>
              </div>
              <button 
                onClick={() => playTTS(currentItem.term, targetLang.name)}
                className="bg-pop-blue p-3 rounded-2xl text-white shadow-md active:scale-95 transition-transform"
                disabled={playingTTS === currentItem.term}
              >
                {playingTTS === currentItem.term ? <Loader2 className="animate-spin" size={24} /> : <Volume2 size={24} />}
              </button>
            </div>

            {/* Definition */}
            <div>
              <p className="text-lg font-medium text-gray-700 leading-relaxed">
                {currentItem.definition}
              </p>
            </div>

            {/* Usage Notes (The Chatty Part) */}
            <div className="bg-yellow-50 p-4 rounded-2xl border-2 border-pop-yellow">
              <div className="flex items-center mb-2 text-pop-yellowDark font-extrabold uppercase text-xs tracking-wider">
                <Sparkles size={14} className="mr-1" /> Quick Vibe Check
              </div>
              <p className="text-gray-700 italic text-sm">
                "{currentItem.usageNotes}"
              </p>
            </div>

            {/* Examples */}
            <div className="space-y-4">
              <h3 className="font-extrabold text-gray-400 uppercase text-xs tracking-wider">Examples</h3>
              {currentItem.examples.map((ex, i) => (
                <div key={i} className="group cursor-pointer" onClick={() => playTTS(ex.original, targetLang.name)}>
                   <div className="flex items-start gap-2">
                     <div className="flex-1">
                       <p className="text-lg font-bold text-pop-blue group-hover:underline decoration-2 underline-offset-2">
                         {ex.original}
                       </p>
                       <p className="text-gray-500 text-sm mt-1">{ex.translated}</p>
                     </div>
                     {playingTTS === ex.original && <Loader2 className="animate-spin text-pop-blue mt-1" size={16} />}
                   </div>
                </div>
              ))}
            </div>

          </div>
        </div>

        {/* Floating Actions */}
        <div className="fixed bottom-6 right-6 flex flex-col space-y-4 z-50">
           {/* Chat Button - Updated for better visibility */}
           <button 
             onClick={() => setIsChatOpen(true)}
             className="h-14 w-14 bg-pop-blue border-b-4 border-pop-blueDark rounded-2xl flex items-center justify-center text-white shadow-lg active:scale-95 active:border-b-0 active:translate-y-1 transition-all"
             aria-label="Chat with AI"
           >
             <MessageCircle size={28} strokeWidth={2.5} />
           </button>
           
           {/* Save Button */}
           <button 
             onClick={saveToNotebook}
             disabled={isSaved}
             className={`h-14 w-14 rounded-2xl flex items-center justify-center shadow-lg active:scale-95 transition-all border-b-4 ${isSaved ? 'bg-gray-200 border-gray-300 text-gray-400' : 'bg-pop-green border-pop-greenDark text-white active:border-b-0 active:translate-y-1'}`}
             aria-label="Save to Notebook"
           >
             <Save size={26} strokeWidth={2.5} />
           </button>
        </div>

        {/* Chat Overlay */}
        {isChatOpen && (
          <div className="fixed inset-0 bg-black/50 z-[60] flex items-end sm:items-center justify-center p-4">
            <div className="bg-white w-full max-w-md h-[80vh] rounded-3xl flex flex-col overflow-hidden shadow-2xl">
              <div className="p-4 border-b flex justify-between items-center bg-gray-50">
                <h3 className="font-bold text-gray-700">Chat about "{currentItem.term}"</h3>
                <button onClick={() => setIsChatOpen(false)} className="p-2 hover:bg-gray-200 rounded-full"><X size={20} /></button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
                 {chatHistory.map((msg) => (
                   <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                     <div className={`max-w-[80%] p-3 rounded-2xl text-sm font-medium ${msg.role === 'user' ? 'bg-pop-blue text-white rounded-tr-none' : 'bg-white border-2 border-gray-200 text-gray-700 rounded-tl-none'}`}>
                       {msg.text}
                     </div>
                   </div>
                 ))}
                 {isChatLoading && (
                   <div className="flex justify-start"><div className="bg-white border-2 border-gray-200 p-3 rounded-2xl rounded-tl-none"><Loader /></div></div>
                 )}
                 <div ref={chatEndRef} />
              </div>

              <form onSubmit={handleChatSubmit} className="p-3 border-t bg-white flex space-x-2">
                 <input 
                   className="flex-1 bg-gray-100 rounded-xl px-4 focus:outline-none focus:ring-2 focus:ring-pop-blue font-sans" 
                   placeholder="Ask a question..." 
                   value={chatInput}
                   onChange={(e) => setChatInput(e.target.value)}
                 />
                 <button type="button" onClick={startVoiceInput} className="p-3 text-gray-400 hover:text-pop-blue"><Mic size={20} /></button>
                 <button type="submit" disabled={!chatInput.trim() || isChatLoading} className="p-3 bg-pop-green text-white rounded-xl font-bold"><ArrowRight size={20} /></button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderNotebook = () => {
    return (
      <div className="h-full flex flex-col max-w-md mx-auto bg-gray-50">
        <div className="p-6 bg-white shadow-sm z-10 flex justify-between items-center">
           <div className="flex items-center space-x-4">
             <button onClick={() => setMode(AppMode.HOME)} className="p-2 hover:bg-gray-100 rounded-xl"><ArrowRight className="rotate-180" /></button>
             <h2 className="text-xl font-extrabold text-gray-800">Notebook</h2>
           </div>
           <div className="text-sm font-bold text-gray-400">{notebook.length} items</div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
           {notebook.length === 0 ? (
             <div className="text-center py-20 text-gray-400 font-bold">Your notebook is empty. Go explore!</div>
           ) : (
             notebook.map(item => (
               <div key={item.id} onClick={() => { setCurrentItem(item); setMode(AppMode.RESULT); }} className="bg-white p-4 rounded-2xl border-2 border-gray-200 active:border-b-2 border-b-4 flex items-center justify-between cursor-pointer hover:bg-gray-50 transition-colors">
                  <div className="flex items-center space-x-4">
                    {item.imageBase64 && <img src={item.imageBase64} alt="" className="w-12 h-12 rounded-lg object-cover bg-gray-100" />}
                    <div>
                      <h3 className="font-extrabold text-gray-800">{item.term}</h3>
                      <p className="text-xs text-gray-400 font-bold uppercase">{item.targetLang.name}</p>
                    </div>
                  </div>
                  <Volume2 size={16} className="text-gray-300" />
               </div>
             ))
           )}
        </div>

        <div className="p-6 bg-white border-t border-gray-100 grid grid-cols-2 gap-4">
           <Button variant="secondary" fullWidth onClick={() => setMode(AppMode.STORY)} disabled={notebook.length < 3}>
             <Sparkles size={18} className="mr-2" /> Story
           </Button>
           <Button variant="primary" fullWidth onClick={() => { setCurrentCardIndex(0); setMode(AppMode.FLASHCARDS); }} disabled={notebook.length === 0}>
             <RefreshCw size={18} className="mr-2" /> Study
           </Button>
        </div>
      </div>
    );
  };

  const renderStoryMode = () => (
    <div className="h-full flex flex-col max-w-md mx-auto bg-white">
      <div className="p-6 border-b flex items-center space-x-4">
        <button onClick={() => setMode(AppMode.NOTEBOOK)} className="p-2 hover:bg-gray-100 rounded-xl"><ArrowRight className="rotate-180" /></button>
        <h2 className="text-xl font-extrabold text-gray-800">Story Time</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-6">
        {isStoryLoading ? (
          <div className="flex flex-col items-center justify-center h-full">
            <Loader />
            <p className="mt-4 font-bold text-gray-400">Weaving magic...</p>
          </div>
        ) : !generatedStory ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-6">
             <div className="w-32 h-32 bg-pop-yellow/20 rounded-full flex items-center justify-center text-6xl">📜</div>
             <p className="font-bold text-gray-600 px-8">Let AI combine your notebook words into a unique, funny story to help you remember them.</p>
             <Button onClick={generateStory}>Create Story</Button>
          </div>
        ) : (
          <div className="prose prose-lg prose-indigo">
             <div className="whitespace-pre-wrap font-medium text-gray-800 leading-8">
               {generatedStory}
             </div>
             <Button variant="outline" className="mt-8" fullWidth onClick={generateStory}>Generate Another</Button>
          </div>
        )}
      </div>
    </div>
  );

  const renderFlashcards = () => {
    const card = notebook[currentCardIndex];

    const nextCard = () => {
      setIsFlipped(false);
      setTimeout(() => {
        setCurrentCardIndex((prev) => (prev + 1) % notebook.length);
      }, 300); // Wait for unflip
    };

    return (
      <div className="h-full flex flex-col max-w-md mx-auto bg-gray-50 overflow-hidden">
        <div className="p-6 flex justify-between items-center">
           <button onClick={() => setMode(AppMode.NOTEBOOK)} className="p-2 hover:bg-gray-200 rounded-xl"><X /></button>
           <div className="h-4 flex-1 mx-4 bg-gray-200 rounded-full overflow-hidden">
             <div 
                className="h-full bg-pop-green transition-all duration-300" 
                style={{ width: `${((currentCardIndex + 1) / notebook.length) * 100}%`}} 
             />
           </div>
           <span className="font-bold text-gray-400">{currentCardIndex + 1}/{notebook.length}</span>
        </div>

        <div className="flex-1 flex items-center justify-center p-6 perspective-1000">
           {/* Card Container */}
           <div 
             className={`relative w-full aspect-[3/4] transition-transform duration-500 transform-style-3d cursor-pointer ${isFlipped ? 'rotate-y-180' : ''}`}
             onClick={() => setIsFlipped(!isFlipped)}
           >
             {/* Front */}
             <div className="absolute inset-0 backface-hidden bg-white rounded-3xl shadow-xl border-b-8 border-gray-200 flex flex-col items-center justify-center p-8 space-y-6">
                {card.imageBase64 && (
                  <img src={card.imageBase64} className="w-40 h-40 rounded-2xl object-cover shadow-sm bg-gray-100" />
                )}
                <h2 className="text-4xl font-extrabold text-gray-800 text-center">{card.term}</h2>
                <p className="text-gray-400 font-bold uppercase tracking-wider text-sm">Tap to reveal</p>
             </div>

             {/* Back */}
             <div className="absolute inset-0 backface-hidden rotate-y-180 bg-white rounded-3xl shadow-xl border-b-8 border-pop-blueDark flex flex-col items-center justify-between p-8 border-2 border-pop-blue">
                <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 w-full">
                  <h3 className="text-xl font-bold text-pop-blue">{card.definition}</h3>
                  <div className="w-full bg-gray-50 p-4 rounded-xl">
                    <p className="text-gray-600 font-medium italic">"{card.examples[0].original}"</p>
                    <p className="text-gray-400 text-sm mt-2">{card.examples[0].translated}</p>
                  </div>
                </div>
                <div className="w-full flex space-x-2">
                   <Button 
                      variant="ghost" 
                      className="flex-1"
                      onClick={(e) => { e.stopPropagation(); playTTS(card.term, card.targetLang.name); }}
                    >
                     {playingTTS === card.term ? <Loader2 className="animate-spin" /> : <Volume2 />}
                   </Button>
                </div>
             </div>
           </div>
        </div>

        <div className="p-6">
          <Button fullWidth size="lg" variant={isFlipped ? "primary" : "ghost"} onClick={nextCard} disabled={!isFlipped}>
             {isFlipped ? "Got it" : "Next"}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-gray-50 h-screen w-screen font-sans text-gray-900 overflow-hidden">
      {mode === AppMode.HOME && renderHome()}
      {mode === AppMode.RESULT && renderResult()}
      {mode === AppMode.NOTEBOOK && renderNotebook()}
      {mode === AppMode.STORY && renderStoryMode()}
      {mode === AppMode.FLASHCARDS && renderFlashcards()}
    </div>
  );
}