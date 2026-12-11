/**
 * 시간표 / 일정 표시 위젯 (schedule)
 * 교시별 시작~종료 시간과 활동(과목)명을 입력하면, 현재 시각에 해당하는 교시를 자동으로 강조해 줍니다.
 */
(function (global) {
  const ClassroomApp = (global.ClassroomApp = global.ClassroomApp || {});

  const DEFAULT_ROWS = [
    { time: '09:00~09:40', title: '1교시 · 국어' },
    { time: '09:50~10:30', title: '2교시 · 수학' },
    { time: '10:40~11:20', title: '3교시 · 사회' },
    { time: '11:30~12:10', title: '4교시 · 과학' },
    { time: '12:10~13:10', title: '🍱 점심시간' },
    { time: '13:10~13:50', title: '5교시 · 미술' },
  ];

  // '09:00~09:40' 같은 문자열이 현재 시각(HH:MM)을 포함하는지 확인
  function isCurrentSlot(timeStr) {
    const match = timeStr.match(/(\d{1,2}):(\d{2})\s*[~\-]\s*(\d{1,2}):(\d{2})/);
    if (!match) return false;

    const now = new Date();
    const curMin = now.getHours() * 60 + now.getMinutes();
    const startMin = Number(match[1]) * 60 + Number(match[2]);
    const endMin = Number(match[3]) * 60 + Number(match[4]);

    return curMin >= startMin && curMin <= endMin;
  }

  ClassroomApp.WidgetManager.register('schedule', (container, inst, saveState) => {
    if (!Array.isArray(inst.state.rows) || inst.state.rows.length === 0) {
      inst.state.rows = JSON.parse(JSON.stringify(DEFAULT_ROWS));
    }

    container.className = 'widget-body flex flex-col gap-2.5';
    container.innerHTML = `
      <div class="schedule-list flex-1 overflow-y-auto flex flex-col gap-1.5"></div>
      <button class="btn-add-row w-full py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-extrabold transition">
        + 일정 / 교시 추가
      </button>
    `;

    const listEl = container.querySelector('.schedule-list');

    function render() {
      listEl.innerHTML = '';
      inst.state.rows.forEach((row, idx) => {
        const active = isCurrentSlot(row.time);
        const item = document.createElement('div');
        item.className = `flex items-center gap-2 p-2 rounded-xl border transition ${
          active
            ? 'bg-emerald-500/25 border-emerald-400 shadow-sm'
            : 'bg-black/20 border-white/10'
        }`;

        item.innerHTML = `
          <span class="w-2 h-2 rounded-full shrink-0 ${active ? 'bg-emerald-400 animate-pulse' : 'bg-white/25'}"></span>
          <input type="text" value="${row.time.replace(/"/g, '&quot;')}"
            class="inp-time bg-transparent w-28 text-xs sm:text-sm font-extrabold tabular-nums outline-none border-b border-transparent focus:border-white/40"
            placeholder="09:00~09:40" />
          <input type="text" value="${row.title.replace(/"/g, '&quot;')}"
            class="inp-title bg-transparent flex-1 text-sm sm:text-base font-bold outline-none border-b border-transparent focus:border-white/40"
            placeholder="수업 또는 활동명" />
          <button type="button" class="btn-del-row w-6 h-6 rounded-lg hover:bg-rose-500/60 text-xs opacity-60 hover:opacity-100 shrink-0">✕</button>
        `;

        item.querySelector('.inp-time').addEventListener('input', (e) => {
          row.time = e.target.value;
          saveState();
        });
        item.querySelector('.inp-time').addEventListener('blur', render);

        item.querySelector('.inp-title').addEventListener('input', (e) => {
          row.title = e.target.value;
          saveState();
        });

        item.querySelector('.btn-del-row').addEventListener('click', () => {
          inst.state.rows.splice(idx, 1);
          render();
          saveState();
        });

        listEl.appendChild(item);
      });
    }

    container.querySelector('.btn-add-row').addEventListener('click', () => {
      inst.state.rows.push({ time: '14:00~14:40', title: '새 일정' });
      render();
      saveState();
    });

    // 30초마다 현재 진행 중인 교시 강조를 자동 갱신
    const timerId = setInterval(render, 30000);
    inst.onDestroy = () => clearInterval(timerId);

    render();
  });
})(window);
