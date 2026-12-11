/**
 * 타이머 위젯 (카운트다운 / 카운트업 / 루프 반복 타이머)
 * 교실 뒤에서도 잘 보이도록 아주 큰 숫자와 직관적인 시작/일시정지/초기화 버튼을 제공합니다.
 */
(function (global) {
  const ClassroomApp = (global.ClassroomApp = global.ClassroomApp || {});

  function formatSeconds(totalSec) {
    const sec = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }

  ClassroomApp.WidgetManager.register('timer', (container, inst, saveState) => {
    // 초기 상태 설정
    inst.state = Object.assign(
      {
        mode: 'countdown', // countdown | countup | loop
        durationSec: 300,  // 기본 5분
        loopFocusSec: 300, // 루프 집중 시간 (초)
        loopBreakSec: 60,  // 루프 휴식 시간 (초)
        loopRounds: 3,     // 반복 횟수
      },
      inst.state
    );

    let remaining = inst.state.mode === 'countup' ? 0 : inst.state.durationSec;
    let isRunning = false;
    let intervalId = null;
    let currentRound = 1;
    let isBreakPhase = false;

    container.className = 'widget-body flex flex-col justify-between gap-3';
    container.innerHTML = `
      <!-- 모드 전환 탭 -->
      <div class="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/20 text-xs font-bold">
        <button data-mode="countdown" class="mode-tab py-1.5 rounded-lg transition">카운트다운</button>
        <button data-mode="countup" class="mode-tab py-1.5 rounded-lg transition">카운트업</button>
        <button data-mode="loop" class="mode-tab py-1.5 rounded-lg transition">루프(반복)</button>
      </div>

      <!-- 루프 상태 배지 (루프 모드일 때만 표시) -->
      <div class="loop-badge hidden text-center text-sm font-bold px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 self-center"></div>

      <!-- 대형 숫자 표시부 -->
      <div class="flex-1 flex items-center justify-center my-1">
        <div class="timer-display text-6xl sm:text-7xl font-black tracking-tight tabular-nums leading-none text-center">
          05:00
        </div>
      </div>

      <!-- 카운트다운 프리셋 및 직접 입력 -->
      <div class="countdown-controls flex flex-wrap items-center justify-center gap-1.5 text-xs font-bold">
        <button data-preset="60" class="preset-btn px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition">+1분</button>
        <button data-preset="180" class="preset-btn px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition">3분</button>
        <button data-preset="300" class="preset-btn px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition">5분</button>
        <button data-preset="600" class="preset-btn px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition">10분</button>
        <div class="flex items-center gap-1 ml-1">
          <input type="number" min="0" max="180" class="input-min app-input w-14 text-center text-xs font-bold" placeholder="분" />
          <span>:</span>
          <input type="number" min="0" max="59" class="input-sec app-input w-14 text-center text-xs font-bold" placeholder="초" />
          <button class="btn-apply-time px-2 py-1.5 rounded-lg bg-sky-500/80 hover:bg-sky-500 text-white transition">설정</button>
        </div>
      </div>

      <!-- 루프 설정 입력 (루프 모드일 때만 표시) -->
      <div class="loop-controls hidden flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
        <label class="flex items-center gap-1">활동(분)
          <input type="number" min="1" max="120" class="input-loop-focus app-input w-12 text-center" />
        </label>
        <label class="flex items-center gap-1">휴식(분)
          <input type="number" min="1" max="60" class="input-loop-break app-input w-12 text-center" />
        </label>
        <label class="flex items-center gap-1">횟수
          <input type="number" min="1" max="20" class="input-loop-rounds app-input w-12 text-center" />
        </label>
        <button class="btn-apply-loop px-2.5 py-1.5 rounded-lg bg-sky-500/80 hover:bg-sky-500 text-white transition">적용</button>
      </div>

      <!-- 시작 / 일시정지 / 초기화 버튼 -->
      <div class="grid grid-cols-3 gap-2 pt-1">
        <button class="btn-start col-span-2 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-base transition">
          ▶ 시작
        </button>
        <button class="btn-reset py-2.5 rounded-xl bg-white/15 hover:bg-white/25 font-bold text-base transition">
          ↺ 초기화
        </button>
      </div>
    `;

    const displayEl = container.querySelector('.timer-display');
    const loopBadgeEl = container.querySelector('.loop-badge');
    const countdownCtrl = container.querySelector('.countdown-controls');
    const loopCtrl = container.querySelector('.loop-controls');
    const btnStart = container.querySelector('.btn-start');
    const btnReset = container.querySelector('.btn-reset');
    const modeTabs = container.querySelectorAll('.mode-tab');

    const inputMin = container.querySelector('.input-min');
    const inputSec = container.querySelector('.input-sec');
    const inputLoopFocus = container.querySelector('.input-loop-focus');
    const inputLoopBreak = container.querySelector('.input-loop-break');
    const inputLoopRounds = container.querySelector('.input-loop-rounds');

    function syncInputs() {
      inputMin.value = Math.floor(inst.state.durationSec / 60);
      inputSec.value = inst.state.durationSec % 60;
      inputLoopFocus.value = Math.max(1, Math.round(inst.state.loopFocusSec / 60));
      inputLoopBreak.value = Math.max(1, Math.round(inst.state.loopBreakSec / 60));
      inputLoopRounds.value = inst.state.loopRounds;
    }

    function updateDisplay() {
      displayEl.textContent = formatSeconds(remaining);

      // 종료 10초 이하일 때 빨간색 강조 (카운트다운/루프)
      const isUrgent = inst.state.mode !== 'countup' && remaining > 0 && remaining <= 10;
      displayEl.classList.toggle('text-rose-400', isUrgent);

      if (inst.state.mode === 'loop') {
        loopBadgeEl.classList.remove('hidden');
        const phaseText = isBreakPhase ? '☕ 휴식 시간' : '🔥 집중 활동';
        loopBadgeEl.textContent = `${currentRound} / ${inst.state.loopRounds} 라운드 · ${phaseText}`;
      } else {
        loopBadgeEl.classList.add('hidden');
      }

      btnStart.textContent = isRunning ? '⏸ 일시정지' : '▶ 시작';
      btnStart.classList.toggle('bg-amber-400', isRunning);
      btnStart.classList.toggle('hover:bg-amber-300', isRunning);
      btnStart.classList.toggle('bg-emerald-500', !isRunning);
      btnStart.classList.toggle('hover:bg-emerald-400', !isRunning);
    }

    function updateModeUI() {
      modeTabs.forEach((tab) => {
        const active = tab.dataset.mode === inst.state.mode;
        tab.classList.toggle('bg-sky-500', active);
        tab.classList.toggle('text-white', active);
        tab.classList.toggle('opacity-70', !active);
      });
      countdownCtrl.classList.toggle('hidden', inst.state.mode !== 'countdown');
      loopCtrl.classList.toggle('hidden', inst.state.mode !== 'loop');
    }

    function stopTimer() {
      isRunning = false;
      clearInterval(intervalId);
      intervalId = null;
      updateDisplay();
    }

    function resetTimer() {
      stopTimer();
      inst._card?.classList.remove('timer-finished');
      currentRound = 1;
      isBreakPhase = false;
      if (inst.state.mode === 'countup') {
        remaining = 0;
      } else if (inst.state.mode === 'loop') {
        remaining = inst.state.loopFocusSec;
      } else {
        remaining = inst.state.durationSec;
      }
      updateDisplay();
    }

    function tick() {
      if (inst.state.mode === 'countup') {
        remaining += 1;
        updateDisplay();
        return;
      }

      if (remaining > 0) {
        remaining -= 1;
        updateDisplay();
      }

      if (remaining === 0) {
        if (inst.state.mode === 'countdown') {
          stopTimer();
          inst._card?.classList.add('timer-finished');
          ClassroomApp.Sound.playTimerEnd();
        } else if (inst.state.mode === 'loop') {
          if (!isBreakPhase) {
            // 활동 종료 → 휴식으로 전환
            isBreakPhase = true;
            remaining = inst.state.loopBreakSec;
            ClassroomApp.Sound.playStep();
            updateDisplay();
          } else {
            // 휴식 종료 → 다음 라운드 또는 전체 종료
            if (currentRound < inst.state.loopRounds) {
              currentRound += 1;
              isBreakPhase = false;
              remaining = inst.state.loopFocusSec;
              ClassroomApp.Sound.playStep();
              updateDisplay();
            } else {
              stopTimer();
              inst._card?.classList.add('timer-finished');
              ClassroomApp.Sound.playTimerEnd();
            }
          }
        }
      }
    }

    // 이벤트 연결
    modeTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        inst.state.mode = tab.dataset.mode;
        updateModeUI();
        resetTimer();
        saveState();
      });
    });

    container.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sec = Number(btn.dataset.preset);
        if (btn.textContent.includes('+')) {
          inst.state.durationSec = remaining + sec;
        } else {
          inst.state.durationSec = sec;
        }
        syncInputs();
        resetTimer();
        saveState();
      });
    });

    container.querySelector('.btn-apply-time').addEventListener('click', () => {
      const m = Math.max(0, Number(inputMin.value) || 0);
      const s = Math.min(59, Math.max(0, Number(inputSec.value) || 0));
      inst.state.durationSec = Math.max(1, m * 60 + s);
      syncInputs();
      resetTimer();
      saveState();
    });

    container.querySelector('.btn-apply-loop').addEventListener('click', () => {
      inst.state.loopFocusSec = Math.max(1, Number(inputLoopFocus.value) || 5) * 60;
      inst.state.loopBreakSec = Math.max(1, Number(inputLoopBreak.value) || 1) * 60;
      inst.state.loopRounds = Math.min(20, Math.max(1, Number(inputLoopRounds.value) || 3));
      syncInputs();
      resetTimer();
      saveState();
    });

    btnStart.addEventListener('click', () => {
      inst._card?.classList.remove('timer-finished');
      if (isRunning) {
        stopTimer();
      } else {
        if (inst.state.mode !== 'countup' && remaining <= 0) {
          resetTimer();
        }
        isRunning = true;
        intervalId = setInterval(tick, 1000);
        updateDisplay();
      }
    });

    btnReset.addEventListener('click', resetTimer);

    // 위젯이 닫힐 때 인터벌 정리 (메모리 누수 방지)
    inst.onDestroy = () => clearInterval(intervalId);

    syncInputs();
    updateModeUI();
    updateDisplay();
  });
})(window);
