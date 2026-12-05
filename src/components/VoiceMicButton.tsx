import React, { useState, useEffect } from 'react';
import { Mic, MicOff, Loader2 } from 'lucide-react';

interface VoiceMicButtonProps {
  onTranscript: (text: string) => void;
  className?: string;
  title?: string;
  append?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const VoiceMicButton: React.FC<VoiceMicButtonProps> = ({
  onTranscript,
  className = '',
  title = 'Click to dictate via Voice Speech-to-Text',
  append = true,
  size = 'md',
}) => {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [recognition, setRecognition] = useState<any>(null);

  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-IN'; // Default to Indian English / Hinglish speech recognition

    rec.onresult = (event: any) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }

      if (finalTranscript.trim()) {
        onTranscript(finalTranscript.trim());
      }
    };

    rec.onerror = (event: any) => {
      console.warn('Speech recognition error:', event.error);
      if (event.error !== 'no-speech') {
        setIsListening(false);
      }
    };

    rec.onend = () => {
      setIsListening(false);
    };

    setRecognition(rec);
  }, [onTranscript]);

  const toggleListening = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isSupported) {
      alert('Voice Speech-to-Text recognition is not supported in your current browser. Please try Google Chrome or MS Edge.');
      return;
    }

    if (!recognition) return;

    if (isListening) {
      recognition.stop();
      setIsListening(false);
    } else {
      try {
        recognition.start();
        setIsListening(true);
      } catch (err) {
        console.error('Error starting recognition:', err);
      }
    }
  };

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  };

  const paddingSizes = {
    sm: 'p-1.5 text-xs',
    md: 'p-2 text-xs',
    lg: 'p-2.5 text-sm',
  };

  return (
    <button
      type="button"
      onClick={toggleListening}
      title={isListening ? 'Listening... Click to stop voice dictation' : title}
      className={`inline-flex items-center gap-1.5 rounded-xl transition-all cursor-pointer font-bold ${
        isListening
          ? 'bg-rose-600 hover:bg-rose-700 text-white animate-pulse shadow-md ring-2 ring-rose-400/50'
          : 'bg-slate-800 hover:bg-slate-700 text-indigo-300 hover:text-white border border-slate-700'
      } ${paddingSizes[size]} ${className}`}
    >
      {isListening ? (
        <>
          <Mic className={`${iconSizes[size]} animate-bounce text-white`} />
          <span className="text-[11px] font-extrabold uppercase tracking-wider">Listening...</span>
        </>
      ) : (
        <>
          <Mic className={iconSizes[size]} />
          <span className="hidden sm:inline text-[11px]">Voice</span>
        </>
      )}
    </button>
  );
};
