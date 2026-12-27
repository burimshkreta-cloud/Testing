let audio = null;
let wakeLock = null;

export const alarmOn = () => audio !== null;

async function keepScreenOn() {
  try {
    wakeLock = await navigator.wakeLock?.request('screen');
  } catch {
    wakeLock = null; // Not supported or battery saver: the sound still works.
  }
}

/** Browsers only allow sound after a tap, so this runs from a button. */
export function startAlarm() {
  audio = new AudioContext();
  keepScreenOn();
  ring();
}

export function ring() {
  if (!audio) return;
  audio.resume();
  [880, 1175, 880].forEach((frequency, i) => {
    const start = audio.currentTime + i * 0.22;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.5, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.2);
  });
}

document.addEventListener('visibilitychange', () => {
  if (audio && !document.hidden && (!wakeLock || wakeLock.released)) keepScreenOn();
});
