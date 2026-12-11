/**
 * 랜덤 도구 위젯 모음:
 * 1) 이름 뽑기 (picker)
 * 2) 모둠 랜덤 배정 (groups)
 * 3) 자리 랜덤 배치 (seating)
 * 공통 학급 명단(Storage.loadRoster)을 불러와 함께 사용합니다.
 */
(function (global) {
  const ClassroomApp = (global.ClassroomApp = global.ClassroomApp || {});

  // 배열을 무작위로 섞는 피셔-예이츠(Fisher-Yates) 셔플 함수
  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /* =========================================================
   * 1. 이름 뽑기 (picker)
   * ========================================================= */
  ClassroomApp.WidgetManager.register('picker', (container, inst, saveState) => {
    inst.state = Object.assign(
      {
        pickCount: 1,
        excludePicked: true,
        pickedHistory: [],
        lastPicked: [],
      },
      inst.state
    );

    container.className = 'widget-body flex flex-col justify-between gap-3';
    container.innerHTML = `
      <div class="flex items-center justify-between text-xs font-bold opacity-85">
        <span class="roster-status">남은 학생: 0명</span>
        <label class="flex items-center gap-1.5 cursor-pointer">
          <input type="checkbox" class="chk-exclude rounded" />
          <span>뽑힌 학생 제외</span>
        </label>
      </div>

      <!-- 당첨자 크게 표시 영역 -->
      <div class="flex-1 flex flex-col items-center justify-center rounded-2xl bg-black/20 p-4 text-center min-h-[120px]">
        <div class="picked-result text-4xl sm:text-5xl font-black tracking-tight text-amber-300 leading-snug break-keep">
          준비 완료!
        </div>
        <div class="picked-sub text-xs opacity-70 mt-2"></div>
      </div>

      <!-- 조작 버튼 -->
      <div class="flex items-center gap-2">
        <select class="select-count app-input text-sm font-bold">
          <option value="1">1명 뽑기</option>
          <option value="2">2명 뽑기</option>
          <option value="3">3명 뽑기</option>
          <option value="4">4명 뽑기</option>
          <option value="5">5명 뽑기</option>
        </select>
        <button class="btn-pick flex-1 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-base transition">
          🎲 뽑기!
        </button>
        <button class="btn-reset-pool px-3 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-sm font-bold transition" title="명단 초기화">
          ↺
        </button>
      </div>
    `;

    const statusEl = container.querySelector('.roster-status');
    const chkExclude = container.querySelector('.chk-exclude');
    const resultEl = container.querySelector('.picked-result');
    const subEl = container.querySelector('.picked-sub');
    const selectCount = container.querySelector('.select-count');
    const btnPick = container.querySelector('.btn-pick');
    const btnReset = container.querySelector('.btn-reset-pool');

    let animTimer = null;

    function getAvailableRoster() {
      const all = ClassroomApp.Storage.loadRoster();
      if (!inst.state.excludePicked) return all;
      const pickedSet = new Set(inst.state.pickedHistory);
      return all.filter((name) => !pickedSet.has(name));
    }

    function renderStatus() {
      const all = ClassroomApp.Storage.loadRoster();
      const avail = getAvailableRoster();
      statusEl.textContent = `남은 학생: ${avail.length} / ${all.length}명`;
      chkExclude.checked = inst.state.excludePicked;
      selectCount.value = String(inst.state.pickCount);

      if (inst.state.lastPicked.length > 0) {
        resultEl.textContent = inst.state.lastPicked.join(', ');
        subEl.textContent = `최근 뽑힌 학생 (${inst.state.pickedHistory.length}명 누적)`;
      } else {
        resultEl.textContent = '준비 완료!';
        subEl.textContent = '아래 버튼을 눌러 학생을 뽑아보세요';
      }
    }

    btnPick.addEventListener('click', () => {
      const avail = getAvailableRoster();
      if (avail.length === 0) {
        resultEl.textContent = '모두 뽑혔어요!';
        subEl.textContent = '↺ 버튼을 눌러 명단을 초기화해 주세요';
        return;
      }

      clearInterval(animTimer);
      const count = Math.min(inst.state.pickCount, avail.length);
      let ticks = 0;

      // 두근두근 룰렛 효과
      animTimer = setInterval(() => {
        const preview = shuffle(avail).slice(0, count);
        resultEl.textContent = preview.join(', ');
        ticks += 1;

        if (ticks >= 10) {
          clearInterval(animTimer);
          const winners = shuffle(avail).slice(0, count);
          inst.state.lastPicked = winners;
          if (inst.state.excludePicked) {
            inst.state.pickedHistory.push(...winners);
          }
          ClassroomApp.Sound.playPop();
          renderStatus();
          saveState();
        }
      }, 65);
    });

    btnReset.addEventListener('click', () => {
      inst.state.pickedHistory = [];
      inst.state.lastPicked = [];
      renderStatus();
      saveState();
    });

    chkExclude.addEventListener('change', () => {
      inst.state.excludePicked = chkExclude.checked;
      renderStatus();
      saveState();
    });

    selectCount.addEventListener('change', () => {
      inst.state.pickCount = Number(selectCount.value) || 1;
      saveState();
    });

    inst.onRosterChange = renderStatus;
    inst.onDestroy = () => clearInterval(animTimer);
    renderStatus();
  });

  /* =========================================================
   * 2. 모둠 랜덤 배정 (groups)
   * ========================================================= */
  ClassroomApp.WidgetManager.register('groups', (container, inst, saveState) => {
    inst.state = Object.assign(
      {
        mode: 'byCount', // byCount(모둠 수) | bySize(모둠당 인원)
        value: 4,
        groups: [],
      },
      inst.state
    );

    container.className = 'widget-body flex flex-col gap-3';
    container.innerHTML = `
      <div class="flex flex-wrap items-center gap-2 text-xs font-bold">
        <select class="select-group-mode app-input">
          <option value="byCount">모둠 개수 기준</option>
          <option value="bySize">모둠당 인원 기준</option>
        </select>
        <input type="number" min="1" max="20" class="input-group-val app-input w-16 text-center" />
        <button class="btn-make-groups flex-1 py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-extrabold transition">
          👥 랜덤 배정
        </button>
      </div>
      <div class="groups-grid flex-1 overflow-y-auto grid grid-cols-2 gap-2.5 content-start"></div>
    `;

    const modeSelect = container.querySelector('.select-group-mode');
    const valInput = container.querySelector('.input-group-val');
    const btnMake = container.querySelector('.btn-make-groups');
    const gridEl = container.querySelector('.groups-grid');

    function renderGroups() {
      modeSelect.value = inst.state.mode;
      valInput.value = inst.state.value;

      if (!inst.state.groups || inst.state.groups.length === 0) {
        gridEl.innerHTML = `<div class="col-span-2 text-center opacity-70 py-8 text-sm">위에서 기준을 정하고 '랜덤 배정'을 눌러주세요.</div>`;
        return;
      }

      gridEl.innerHTML = inst.state.groups
        .map(
          (members, idx) => `
          <div class="rounded-2xl bg-black/25 border border-white/10 p-3">
            <div class="text-sm font-black text-sky-300 mb-1.5">${idx + 1}모둠 (${members.length}명)</div>
            <div class="flex flex-wrap gap-1.5">
              ${members.map((m) => `<span class="px-2 py-0.5 rounded-lg bg-white/10 text-sm font-bold">${m}</span>`).join('')}
            </div>
          </div>
        `
        )
        .join('');
    }

    btnMake.addEventListener('click', () => {
      const roster = shuffle(ClassroomApp.Storage.loadRoster());
      if (roster.length === 0) return;

      const val = Math.max(1, Number(valInput.value) || 4);
      inst.state.mode = modeSelect.value;
      inst.state.value = val;

      const groupCount =
        inst.state.mode === 'byCount'
          ? Math.min(roster.length, val)
          : Math.max(1, Math.ceil(roster.length / val));

      const result = Array.from({ length: groupCount }, () => []);
      roster.forEach((student, i) => {
        result[i % groupCount].push(student);
      });

      inst.state.groups = result;
      ClassroomApp.Sound.playPop();
      renderGroups();
      saveState();
    });

    renderGroups();
  });

  /* =========================================================
   * 3. 자리 랜덤 배치 (seating)
   * ========================================================= */
  ClassroomApp.WidgetManager.register('seating', (container, inst, saveState) => {
    inst.state = Object.assign(
      {
        cols: 4,
        rows: 4,
        teacherView: false, // false: 칠판이 위쪽(학생 시점) / true: 칠판이 아래쪽(교사 시점)
        seats: [],
      },
      inst.state
    );

    container.className = 'widget-body flex flex-col gap-2.5';
    container.innerHTML = `
      <div class="flex flex-wrap items-center gap-2 text-xs font-bold">
        <label class="flex items-center gap-1">가로(열)
          <input type="number" min="1" max="10" class="input-cols app-input w-12 text-center" />
        </label>
        <label class="flex items-center gap-1">세로(행)
          <input type="number" min="1" max="10" class="input-rows app-input w-12 text-center" />
        </label>
        <button class="btn-flip px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition" title="칠판 방향 반전">
          🔄 시점 전환
        </button>
        <button class="btn-shuffle-seats flex-1 py-2 px-3 rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-extrabold transition">
          🪑 자리 배치
        </button>
      </div>

      <div class="board-label-top text-center text-xs font-extrabold py-1 rounded-lg bg-emerald-600/40 border border-emerald-400/30">
        🏫 앞 (칠판 / 교탁)
      </div>

      <div class="seats-grid flex-1 grid gap-2 overflow-auto content-start"></div>

      <div class="board-label-bottom hidden text-center text-xs font-extrabold py-1 rounded-lg bg-emerald-600/40 border border-emerald-400/30">
        🏫 앞 (칠판 / 교탁)
      </div>
    `;

    const colsInput = container.querySelector('.input-cols');
    const rowsInput = container.querySelector('.input-rows');
    const btnFlip = container.querySelector('.btn-flip');
    const btnShuffle = container.querySelector('.btn-shuffle-seats');
    const gridEl = container.querySelector('.seats-grid');
    const topLabel = container.querySelector('.board-label-top');
    const bottomLabel = container.querySelector('.board-label-bottom');

    function renderSeats() {
      colsInput.value = inst.state.cols;
      rowsInput.value = inst.state.rows;

      topLabel.classList.toggle('hidden', inst.state.teacherView);
      bottomLabel.classList.toggle('hidden', !inst.state.teacherView);

      gridEl.style.gridTemplateColumns = `repeat(${inst.state.cols}, minmax(0, 1fr))`;

      const total = inst.state.cols * inst.state.rows;
      let displaySeats = inst.state.seats.slice(0, total);
      while (displaySeats.length < total) displaySeats.push('');

      // 교사 시점일 때는 행 순서를 뒤집어서 표시
      if (inst.state.teacherView) {
        const flipped = [];
        for (let r = inst.state.rows - 1; r >= 0; r--) {
          const rowSlice = displaySeats.slice(r * inst.state.cols, (r + 1) * inst.state.cols).reverse();
          flipped.push(...rowSlice);
        }
        displaySeats = flipped;
      }

      gridEl.innerHTML = displaySeats
        .map(
          (name) => `
          <div class="rounded-xl border border-white/15 bg-black/25 flex items-center justify-center p-2 min-h-[44px] text-center font-extrabold text-sm sm:text-base ${
            name ? '' : 'opacity-35 text-xs'
          }">
            ${name || '빈 자리'}
          </div>
        `
        )
        .join('');
    }

    function generateSeats() {
      inst.state.cols = Math.min(10, Math.max(1, Number(colsInput.value) || 4));
      inst.state.rows = Math.min(10, Math.max(1, Number(rowsInput.value) || 4));
      const total = inst.state.cols * inst.state.rows;
      const roster = shuffle(ClassroomApp.Storage.loadRoster());
      const seats = Array.from({ length: total }, (_, idx) => roster[idx] || '');
      inst.state.seats = seats;
      ClassroomApp.Sound.playPop();
      renderSeats();
      saveState();
    }

    btnShuffle.addEventListener('click', generateSeats);
    btnFlip.addEventListener('click', () => {
      inst.state.teacherView = !inst.state.teacherView;
      renderSeats();
      saveState();
    });

    if (inst.state.seats.length === 0) {
      const roster = ClassroomApp.Storage.loadRoster();
      const total = inst.state.cols * inst.state.rows;
      inst.state.seats = Array.from({ length: total }, (_, idx) => roster[idx] || '');
    }
    renderSeats();
  });
})(window);
