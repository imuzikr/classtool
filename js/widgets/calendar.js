/**
 * 캘린더 위젯 (calendar)
 * 월간 달력을 큰 글씨로 보여주고, 날짜를 클릭하면 간단한 학급 메모/일정을 저장할 수 있습니다.
 */
(function (global) {
  const ClassroomApp = (global.ClassroomApp = global.ClassroomApp || {});

  const DAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];

  function toKey(year, month, day) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  ClassroomApp.WidgetManager.register('calendar', (container, inst, saveState) => {
    const now = new Date();
    inst.state = Object.assign(
      {
        year: now.getFullYear(),
        month: now.getMonth(), // 0 ~ 11
        notes: {}, // { 'YYYY-MM-DD': '체험학습' }
      },
      inst.state
    );

    let selectedKey = toKey(now.getFullYear(), now.getMonth(), now.getDate());

    container.className = 'widget-body flex flex-col gap-2.5';
    container.innerHTML = `
      <div class="flex items-center justify-between">
        <button class="btn-prev px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 font-bold">◀</button>
        <div class="flex items-center gap-2">
          <span class="cal-title text-lg font-black"></span>
          <button class="btn-today text-xs font-bold px-2 py-1 rounded-lg bg-sky-500/80 hover:bg-sky-500 text-white">오늘</button>
        </div>
        <button class="btn-next px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 font-bold">▶</button>
      </div>

      <div class="grid grid-cols-7 gap-1 text-center text-xs font-extrabold opacity-80">
        ${DAYS_KO.map((d, idx) => `<div class="${idx === 0 ? 'text-rose-400' : idx === 6 ? 'text-sky-400' : ''}">${d}</div>`).join('')}
      </div>

      <div class="cal-grid flex-1 grid grid-cols-7 gap-1 text-center"></div>

      <!-- 선택한 날짜의 한 줄 메모 -->
      <div class="flex items-center gap-1.5 pt-1 border-t border-white/10">
        <span class="selected-date-label text-xs font-bold opacity-80 shrink-0"></span>
        <input type="text" class="input-date-note app-input flex-1 text-xs font-semibold" placeholder="선택한 날짜 일정/메모 입력..." />
      </div>
    `;

    const titleEl = container.querySelector('.cal-title');
    const gridEl = container.querySelector('.cal-grid');
    const dateLabelEl = container.querySelector('.selected-date-label');
    const noteInput = container.querySelector('.input-date-note');

    function render() {
      const y = inst.state.year;
      const m = inst.state.month;
      titleEl.textContent = `${y}년 ${m + 1}월`;

      const firstDay = new Date(y, m, 1).getDay();
      const lastDate = new Date(y, m + 1, 0).getDate();
      const todayKey = toKey(now.getFullYear(), now.getMonth(), now.getDate());

      gridEl.innerHTML = '';

      // 1일 이전 빈 칸 채우기
      for (let i = 0; i < firstDay; i++) {
        gridEl.appendChild(document.createElement('div'));
      }

      for (let d = 1; d <= lastDate; d++) {
        const key = toKey(y, m, d);
        const dayOfWeek = new Date(y, m, d).getDay();
        const isToday = key === todayKey;
        const isSelected = key === selectedKey;
        const hasNote = Boolean(inst.state.notes[key]);

        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = `relative rounded-xl flex flex-col items-center justify-center p-1 font-bold text-sm transition hover:bg-white/15 ${
          isToday ? 'bg-sky-500 text-white font-black shadow' : ''
        } ${isSelected && !isToday ? 'ring-2 ring-amber-400 bg-white/10' : ''} ${
          !isToday && dayOfWeek === 0 ? 'text-rose-400' : ''
        } ${!isToday && dayOfWeek === 6 ? 'text-sky-400' : ''}`;

        cell.innerHTML = `
          <span>${d}</span>
          ${hasNote ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-400 mt-0.5"></span>' : ''}
        `;

        cell.addEventListener('click', () => {
          selectedKey = key;
          render();
        });

        gridEl.appendChild(cell);
      }

      dateLabelEl.textContent = selectedKey.slice(5);
      noteInput.value = inst.state.notes[selectedKey] || '';
    }

    container.querySelector('.btn-prev').addEventListener('click', () => {
      inst.state.month -= 1;
      if (inst.state.month < 0) {
        inst.state.month = 11;
        inst.state.year -= 1;
      }
      render();
      saveState();
    });

    container.querySelector('.btn-next').addEventListener('click', () => {
      inst.state.month += 1;
      if (inst.state.month > 11) {
        inst.state.month = 0;
        inst.state.year += 1;
      }
      render();
      saveState();
    });

    container.querySelector('.btn-today').addEventListener('click', () => {
      const t = new Date();
      inst.state.year = t.getFullYear();
      inst.state.month = t.getMonth();
      selectedKey = toKey(t.getFullYear(), t.getMonth(), t.getDate());
      render();
      saveState();
    });

    noteInput.addEventListener('input', () => {
      const val = noteInput.value.trim();
      if (val) {
        inst.state.notes[selectedKey] = noteInput.value;
      } else {
        delete inst.state.notes[selectedKey];
      }
      saveState();
    });

    noteInput.addEventListener('blur', render);

    render();
  });
})(window);
