import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Modality } from "@google/genai";
import { 
  Play, 
  Square, 
  Download, 
  Volume2, 
  Settings2, 
  Mic2, 
  Type, 
  Sparkles,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const GEMINI_VOICES = [
  { id: 'Kore', name: 'Kore (Féminin)', description: 'Chaleureux et naturel' },
  { id: 'Puck', name: 'Puck (Masculin)', description: 'Énergique et clair' },
  { id: 'Charon', name: 'Charon (Masculin)', description: 'Profond et narratif' },
  { id: 'Fenrir', name: 'Fenrir (Masculin)', description: 'Autoritaire et grave' },
  { id: 'Zephyr', name: 'Zephyr (Féminin)', description: 'Léger et harmonieux' },
];

const EMOTIONS = [
  { id: 'default', name: 'Neutre', prompt: '' },
  { id: 'cheerful', name: 'Joyeux', prompt: 'Say it cheerfully: ' },
  { id: 'professional', name: 'Professionnel', prompt: 'Say it professionally and clearly: ' },
  { id: 'dramatic', name: 'Dramatique', prompt: 'Say it with high drama: ' },
  { id: 'whisper', name: 'Chuchoté', prompt: 'Say it as a soft whisper: ' },
  { id: 'sad', name: 'Triste', prompt: 'Say it with a touch of sadness: ' },
];

export default function VoiceStudio() {
  const [text, setText] = useState('Bienvenue chez VoxGen. Transformez vos idées en voix.');
  const [selectedVoice, setSelectedVoice] = useState(GEMINI_VOICES[0].id);
  const [selectedEmotion, setSelectedEmotion] = useState(EMOTIONS[0].id);
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
    }
  };

  // Helper to add WAV header to raw PCM data
  const createWavBlob = (pcmData: Uint8Array, sampleRate = 24000) => {
    const buffer = new ArrayBuffer(44 + pcmData.length);
    const view = new DataView(buffer);

    // RIFF identifier
    view.setUint32(0, 0x52494646, false);
    // file length
    view.setUint32(4, 36 + pcmData.length, true);
    // RIFF type
    view.setUint32(8, 0x57415645, false);
    // format chunk identifier
    view.setUint32(12, 0x666d7420, false);
    // format chunk length
    view.setUint32(16, 16, true);
    // sample format (1 is PCM)
    view.setUint16(20, 1, true);
    // channel count
    view.setUint16(22, 1, true);
    // sample rate
    view.setUint32(24, sampleRate, true);
    // byte rate (sample rate * block align)
    view.setUint32(28, sampleRate * 2, true);
    // block align (channel count * bytes per sample)
    view.setUint16(32, 2, true);
    // bits per sample
    view.setUint16(34, 16, true);
    // data chunk identifier
    view.setUint32(36, 0x64617461, false);
    // data chunk length
    view.setUint32(40, pcmData.length, true);

    // copy pcm data
    const output = new Uint8Array(buffer);
    output.set(pcmData, 44);

    return new Blob([output], { type: 'audio/wav' });
  };

  const generateVoice = async () => {
    if (!text.trim()) return;
    
    setIsGenerating(true);
    setError(null);
    stopAudio();

    try {
      const emotion = EMOTIONS.find(e => e.id === selectedEmotion);
      const fullPrompt = `${emotion?.prompt}${text}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-tts-preview",
        contents: [{ parts: [{ text: fullPrompt }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      
      if (!base64Audio) {
        throw new Error("Aucune donnée audio reçue.");
      }

      const binaryString = atob(base64Audio);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Gemini 3.1-flash-tts-preview returns raw PCM 16-bit 24kHz
      const blob = createWavBlob(bytes, 24000);
      const url = URL.createObjectURL(blob);
      
      setAudioUrl(url);
      
      setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.src = url;
          audioRef.current.play().catch(e => console.error("Playback prevented", e));
          setIsPlaying(true);
        }
      }, 100);

    } catch (err: any) {
      console.error(err);
      setError("Erreur de génération. Vérifiez votre connexion ou clé API.");
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadAudio = () => {
    if (!audioUrl) return;
    const a = document.createElement('a');
    a.href = audioUrl;
    a.download = `voxgen-${selectedVoice}-${selectedEmotion}.mp3`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="min-h-screen bg-[#0F1115] text-[#E2E8F0] p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="p-2 bg-[#F27D26] rounded-lg">
                <Mic2 className="w-6 h-6 text-black" />
              </div>
              <h1 className="text-3xl font-bold tracking-tighter text-white uppercase italic">
                Vox<span className="text-[#F27D26]">Gen</span> <span className="text-xs opacity-50 font-mono align-top ml-2">v1.0 STUDIO</span>
              </h1>
            </div>
            <p className="text-sm text-[#8E9299] font-mono uppercase tracking-widest">Studio de Production Voix AI</p>
          </div>
          
          <div className="flex items-center gap-2 px-3 py-1 bg-[#1A1D23] border border-[#2D333D] rounded-full shadow-inner">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-[10px] font-mono text-[#8E9299]">AI CORE READY</span>
          </div>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Editor Area */}
          <section className="lg:col-span-8 flex flex-col gap-4">
            <div className="bg-[#151619] border border-[#2D333D] rounded-xl overflow-hidden shadow-2xl flex flex-col min-h-[400px]">
              <div className="flex items-center justify-between px-4 py-2 border-bottom border-[#2D333D] bg-[#1A1D23]">
                <div className="flex items-center gap-2">
                  <Type className="w-4 h-4 text-[#F27D26]" />
                  <span className="text-[11px] font-mono text-[#8E9299] uppercase tracking-wider">Script Input</span>
                </div>
                <span className="text-[10px] font-mono text-[#8E9299]">{text.length} characters</span>
              </div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Entrez votre texte ici..."
                className="flex-grow p-6 bg-transparent border-none outline-none resize-none text-lg leading-relaxed placeholder-[#2D333D] font-medium"
              />
              
              <div className="p-4 border-t border-[#2D333D] flex items-center justify-between bg-[#1A1D23]/50">
                <button
                  onClick={generateVoice}
                  disabled={isGenerating || !text.trim()}
                  className={`flex items-center gap-2 px-8 py-3 rounded-lg font-bold text-sm uppercase tracking-widest transition-all ${
                    isGenerating ? 'bg-[#2D333D] text-[#8E9299]' : 'bg-[#F27D26] text-black hover:scale-105 hover:shadow-[0_0_20px_rgba(242,125,38,0.4)] active:scale-95'
                  }`}
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Génération...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Générer l'Audio
                    </>
                  )}
                </button>

                <div className="flex items-center gap-4">
                   <AnimatePresence>
                    {audioUrl && !isGenerating && (
                      <motion.div 
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        className="flex items-center gap-2"
                      >
                        <button
                          onClick={() => {
                            if (isPlaying) stopAudio();
                            else audioRef.current?.play();
                          }}
                          className="p-3 bg-white/10 hover:bg-white/20 rounded-full transition-colors text-white"
                        >
                          {isPlaying ? <Square className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                        </button>
                        <button
                          onClick={downloadAudio}
                          className="flex items-center gap-2 px-4 py-2 hover:bg-white/10 rounded-lg transition-colors text-[11px] font-mono uppercase border border-white/10"
                        >
                          <Download className="w-4 h-4" />
                          Exporter
                        </button>
                      </motion.div>
                    )}
                   </AnimatePresence>
                </div>
              </div>
            </div>

            {error && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-red-900/20 border border-red-500/50 rounded-lg flex items-center gap-3 text-red-200 text-sm"
              >
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                {error}
              </motion.div>
            )}
          </section>

          {/* Controls Sidebar */}
          <aside className="lg:col-span-4 space-y-6">
            
            {/* Voices Grid */}
            <div className="bg-[#151619] border border-[#2D333D] rounded-xl p-6 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                <Settings2 className="w-24 h-24" />
              </div>
              
              <h3 className="text-xs font-mono text-[#8E9299] uppercase tracking-[0.2em] mb-6 flex items-center gap-2">
                <Volume2 className="w-3 h-3 text-[#F27D26]" /> 
                Configuration Voix
              </h3>

              <div className="grid grid-cols-1 gap-3">
                {GEMINI_VOICES.map((voice) => (
                  <button
                    key={voice.id}
                    onClick={() => setSelectedVoice(voice.id)}
                    className={`text-left p-4 rounded-lg border transition-all ${
                      selectedVoice === voice.id 
                      ? 'bg-[#F27D26]/10 border-[#F27D26] shadow-[inset_0_0_10px_rgba(242,125,38,0.1)]' 
                      : 'bg-[#1A1D23] border-[#2D333D] hover:border-[#F27D26]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`font-bold ${selectedVoice === voice.id ? 'text-[#F27D26]' : 'text-white'}`}>
                        {voice.name}
                      </span>
                      {selectedVoice === voice.id && <div className="w-2 h-2 rounded-full bg-[#F27D26] shadow-[0_0_8px_#F27D26]" />}
                    </div>
                    <p className="text-[10px] text-[#8E9299] font-mono leading-tight uppercase">{voice.description}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Emotions Grid */}
            <div className="bg-[#151619] border border-[#2D333D] rounded-xl p-6 shadow-xl">
               <h3 className="text-xs font-mono text-[#8E9299] uppercase tracking-[0.2em] mb-6 flex items-center gap-2">
                <Sparkles className="w-3 h-3 text-[#F27D26]" /> 
                Modulation Émotionnelle
              </h3>
              
              <div className="flex flex-wrap gap-2">
                {EMOTIONS.map((emotion) => (
                  <button
                    key={emotion.id}
                    onClick={() => setSelectedEmotion(emotion.id)}
                    className={`px-3 py-2 rounded-md border text-[11px] font-mono uppercase tracking-wider transition-all ${
                      selectedEmotion === emotion.id
                      ? 'bg-[#F27D26] text-black border-[#F27D26]'
                      : 'bg-[#1A1D23] border-[#2D333D] text-[#8E9299] hover:text-white'
                    }`}
                  >
                    {emotion.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Audio State Monitor */}
            <div className="p-4 bg-[#1A1D23] border border-dashed border-[#2D333D] rounded-lg">
              <span className="text-[9px] font-mono text-[#8E9299] uppercase tracking-widest block mb-2">Monitor Output</span>
              <div className="h-6 flex items-center gap-1">
                {(isGenerating || isPlaying) ? (
                  Array.from({ length: 24 }).map((_, i) => (
                    <motion.div
                      key={i}
                      animate={{ 
                        height: [4, Math.random() * 24 + 4, 4],
                        opacity: [0.3, 1, 0.3]
                      }}
                      transition={{ 
                        repeat: Infinity, 
                        duration: 0.5 + Math.random(),
                        ease: "easeInOut"
                      }}
                      className="w-1 bg-[#F27D26] rounded-full"
                    />
                  ))
                ) : (
                  <div className="w-full h-[1px] bg-[#2D333D]" />
                )}
              </div>
            </div>

          </aside>
        </main>
      </div>

      {/* Hidden Audio Player */}
      <audio 
        ref={audioRef} 
        onEnded={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
        className="hidden" 
      />

      {/* Footer Design Accents */}
      <div className="fixed bottom-0 left-0 w-full p-2 border-t border-[#1A1D23] bg-[#0F1115]/80 backdrop-blur-md flex items-center justify-between text-[9px] font-mono text-[#4A4A4A] px-8 uppercase tracking-widest">
        <span>© 2026 VoxGen Audio Engineering</span>
        <div className="flex gap-4">
          <span>Buffer: 256ms</span>
          <span>Sample Rate: 24kHz</span>
          <span>Engine: Gemini-3.1-Flash</span>
        </div>
      </div>
    </div>
  );
}
