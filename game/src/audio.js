export function createAudio() {
  let context, master, crowd, noise, muted = false;

  function noiseLoop(filterType, frequency, gain, q) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const volume = context.createGain();
    volume.gain.value = gain;
    source.connect(filter).connect(volume).connect(master);
    source.start();
    return volume.gain;
  }

  function unlock() {
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      crowd = [noiseLoop('lowpass', 310, 0, 0.78), noiseLoop('bandpass', 890, 0, 0.8)];
    }
    if (context.state === 'suspended') void context.resume().catch(() => {});
  }

  function tone(from, to, duration, volume, type = 'sine', delay = 0) {
    const now = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + duration);
    envelope.gain.setValueAtTime(0.001, now);
    envelope.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.025, duration * 0.25));
    envelope.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(envelope).connect(master);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function ambience(level, active, time) {
    if (!context) return;
    const murmur = active ? 0.065 + 0.014 * Math.sin(time * 3) : 0;
    const roar = active ? level : 0;
    crowd[0].setTargetAtTime(murmur + roar * 0.24, context.currentTime, 0.09);
    crowd[1].setTargetAtTime(murmur * 0.7 + roar * 0.28, context.currentTime, 0.1);
  }

  function event(kind) {
    if (!context || muted) return;
    switch (kind) {
      case 'pass': tone(430, 135, 0.086, 0.16, 'triangle'); break;
      case 'shot': tone(149, 53, 0.18, 0.36); tone(389, 123, 0.1, 0.13, 'triangle'); break;
      case 'save': case 'tackle': tone(180, 63, 0.13, 0.21, 'triangle'); break;
      case 'whistle':
        tone(2050, 2360, 0.13, 0.13, 'triangle');
        tone(2330, 2050, 0.27, 0.14, 'triangle', 0.16);
        break;
      case 'goal':
        tone(283, 384, 0.41, 0.08, 'triangle');
        tone(360, 492, 0.59, 0.065, 'triangle', 0.16);
        tone(620, 450, 0.72, 0.035, 'sawtooth', 0.23);
        break;
    }
  }

  return {
    unlock, event, ambience,
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.5, context.currentTime, 0.035);
      return muted;
    }
  };
}
