// Sound notification utilities using Web Audio API

type SoundType = 'message' | 'notification';

// Audio context singleton
let audioContext: AudioContext | null = null;

// Check if sound is enabled in localStorage
export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  const stored = localStorage.getItem('nativo_sound_enabled');
  return stored !== 'false'; // Default to true
}

// Set sound preference
export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('nativo_sound_enabled', String(enabled));
}

// Get or create audio context
function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  if (!audioContext) {
    try {
      audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    } catch {
      console.debug('Web Audio API not supported');
      return null;
    }
  }

  // Resume if suspended (browser autoplay policy)
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }

  return audioContext;
}

// Generate a pleasant notification tone
function playTone(frequency: number, duration: number, type: OscillatorType = 'sine'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.frequency.value = frequency;
  oscillator.type = type;

  // Smooth attack and decay for pleasant sound
  const now = ctx.currentTime;
  gainNode.gain.setValueAtTime(0, now);
  gainNode.gain.linearRampToValueAtTime(0.3, now + 0.01); // Quick attack
  gainNode.gain.exponentialRampToValueAtTime(0.01, now + duration); // Smooth decay

  oscillator.start(now);
  oscillator.stop(now + duration);
}

// Play multi-tone notification (more pleasant)
function playChime(frequencies: number[], duration: number): void {
  frequencies.forEach((freq, i) => {
    setTimeout(() => playTone(freq, duration), i * 80);
  });
}

// Play a sound
export async function playSound(type: SoundType): Promise<void> {
  if (!isSoundEnabled()) return;

  try {
    switch (type) {
      case 'message':
        // Pleasant two-note chime for messages (D5, G5)
        playChime([587.33, 783.99], 0.15);
        break;
      case 'notification':
        // Three-note ascending chime for notifications (C5, E5, G5)
        playChime([523.25, 659.25, 783.99], 0.12);
        break;
    }
  } catch (error) {
    console.debug('Sound playback failed:', error);
  }
}

// Initialize audio context on first user interaction
export function initSoundOnInteraction(): void {
  if (typeof window === 'undefined') return;

  const initAudio = () => {
    getAudioContext();
    window.removeEventListener('click', initAudio);
    window.removeEventListener('touchstart', initAudio);
    window.removeEventListener('keydown', initAudio);
  };

  window.addEventListener('click', initAudio);
  window.addEventListener('touchstart', initAudio);
  window.addEventListener('keydown', initAudio);
}

// Play message notification sound
export function playMessageSound(): Promise<void> {
  return playSound('message');
}

// Play general notification sound
export function playNotificationSound(): Promise<void> {
  return playSound('notification');
}
