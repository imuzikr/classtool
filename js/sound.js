/**
 * 웹 오디오(Web Audio API) 알림음 모듈
 * 별도의 mp3 파일 없이 브라우저 자체에서 맑은 차임벨/효과음을 생성합니다.
 */
(function (global) {
  const ClassroomApp = (global.ClassroomApp = global.ClassroomApp || {});

  let audioCtx = null;

  function getContext() {
    if (!audioCtx) {
      const AudioContext = global.AudioContext || global.webkitAudioContext;
      if (AudioContext) {
        audioCtx = new AudioContext();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function playTone(freq, startTime, duration, type = 'sine', volume = 0.25) {
    const ctx = getContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  ClassroomApp.Sound = {
    enabled: true,

    // 타이머 종료 시 맑은 3음 차임벨
    playTimerEnd() {
      if (!this.enabled) return;
      const ctx = getContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      playTone(523.25, now, 0.28, 'triangle', 0.3);       // 도
      playTone(659.25, now + 0.18, 0.28, 'triangle', 0.3); // 미
      playTone(783.99, now + 0.36, 0.55, 'triangle', 0.35); // 솔
    },

    // 루프 전환 시 짧은 알림음
    playStep() {
      if (!this.enabled) return;
      const ctx = getContext();
      if (!ctx) return;
      playTone(880, ctx.currentTime, 0.18, 'sine', 0.2);
    },

    // 뽑기 완료 시 경쾌한 효과음
    playPop() {
      if (!this.enabled) return;
      const ctx = getContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      playTone(587.33, now, 0.12, 'sine', 0.2);
      playTone(880, now + 0.1, 0.22, 'sine', 0.25);
    },
  };
})(window);
