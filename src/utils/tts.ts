let activeCancelToken = 0;

function pickVoice(voices: SpeechSynthesisVoice[], preference: 'us-female' | 'in-male'): SpeechSynthesisVoice | undefined {
  if (preference === 'us-female') {
    return (
      voices.find((v) => v.lang.startsWith('en-US') && /female|emma|jenny|aria|ava|samantha|zira/i.test(v.name)) ||
      voices.find((v) => v.lang.startsWith('en-US')) ||
      voices.find((v) => v.lang.startsWith('en-'))
    );
  }
  return (
    voices.find((v) => v.lang.startsWith('en-IN') && /male|prabhat|ravi|hemant/i.test(v.name)) ||
    voices.find((v) => v.lang.startsWith('en-IN')) ||
    voices.find((v) => v.lang.startsWith('en-') && /david|guy|daniel|george|mark|male/i.test(v.name)) ||
    voices.find((v) => v.lang.startsWith('en-'))
  );
}

export function stopSpeaking(): void {
  activeCancelToken++;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakEnglish(text: string, onEnd?: () => void): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  stopSpeaking();
  const token = activeCancelToken;
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'en-US';
  utter.rate = 0.98;
  const v = pickVoice(window.speechSynthesis.getVoices(), 'us-female');
  if (v) utter.voice = v;
  utter.onend = () => {
    if (token === activeCancelToken) onEnd?.();
  };
  window.speechSynthesis.speak(utter);
}

export function speakDualAccentTwice(text: string, onEnd?: () => void): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  stopSpeaking();
  const token = activeCancelToken;
  const voices = window.speechSynthesis.getVoices();

  const playPass = (pass: 1 | 2) => {
    if (token !== activeCancelToken) return;
    const utter = new SpeechSynthesisUtterance(text);
    const pref = pass === 1 ? 'us-female' : 'in-male';
    const v = pickVoice(voices, pref);
    utter.lang = pass === 1 ? 'en-US' : 'en-IN';
    utter.rate = 0.98;
    utter.pitch = pass === 1 ? 1.05 : 0.92;
    if (v) utter.voice = v;
    utter.onend = () => {
      if (token !== activeCancelToken) return;
      if (pass === 1) {
        setTimeout(() => playPass(2), 250);
      } else {
        onEnd?.();
      }
    };
    utter.onerror = () => {
      if (token === activeCancelToken) onEnd?.();
    };
    window.speechSynthesis.speak(utter);
  };

  playPass(1);
}
