/**
 * 객관식 투표 위젯 (poll)
 * 교사가 질문과 선택지를 입력하고, 학생들의 거수/응답을 클릭으로 바로 집계해 막대그래프로 보여줍니다.
 */
(function (global) {
  const ClassroomApp = (global.ClassroomApp = global.ClassroomApp || {});

  const BAR_COLORS = [
    'bg-sky-500',
    'bg-emerald-500',
    'bg-amber-500',
    'bg-rose-500',
    'bg-violet-500',
    'bg-cyan-500',
  ];

  ClassroomApp.WidgetManager.register('poll', (container, inst, saveState) => {
    inst.state = Object.assign(
      {
        question: '오늘 급식 중 가장 기대되는 메뉴는?',
        hideResults: false,
        options: [
          { label: '1번 선택지', votes: 0 },
          { label: '2번 선택지', votes: 0 },
          { label: '3번 선택지', votes: 0 },
        ],
      },
      inst.state
    );

    container.className = 'widget-body flex flex-col gap-3';
    container.innerHTML = `
      <input type="text" class="input-question app-input w-full text-base sm:text-lg font-extrabold" placeholder="투표 질문을 입력하세요" />

      <div class="poll-options flex-1 overflow-y-auto flex flex-col gap-2"></div>

      <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs font-bold">
        <div class="flex items-center gap-1.5">
          <button class="btn-add-opt px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition">+ 선택지</button>
          <button class="btn-toggle-hide px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition">👁️ 결과 숨기기</button>
        </div>
        <div class="flex items-center gap-2">
          <span class="total-votes opacity-80">총 0표</span>
          <button class="btn-reset-votes px-2.5 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 text-rose-200 transition">초기화</button>
        </div>
      </div>
    `;

    const questionInput = container.querySelector('.input-question');
    const optionsEl = container.querySelector('.poll-options');
    const totalEl = container.querySelector('.total-votes');
    const btnHide = container.querySelector('.btn-toggle-hide');

    function render() {
      questionInput.value = inst.state.question;
      const total = inst.state.options.reduce((sum, opt) => sum + opt.votes, 0);
      totalEl.textContent = `총 ${total}표`;
      btnHide.textContent = inst.state.hideResults ? '👁️ 결과 공개' : '🙈 결과 숨기기';

      optionsEl.innerHTML = '';
      inst.state.options.forEach((opt, idx) => {
        const pct = total > 0 ? Math.round((opt.votes / total) * 100) : 0;
        const barColor = BAR_COLORS[idx % BAR_COLORS.length];

        const row = document.createElement('div');
        row.className = 'relative rounded-xl border border-white/15 bg-black/20 overflow-hidden p-2.5 flex items-center justify-between gap-2';

        row.innerHTML = `
          <!-- 득표율 막대 배경 -->
          <div class="absolute inset-y-0 left-0 ${barColor} opacity-30 transition-all duration-300 pointer-events-none"
               style="width: ${inst.state.hideResults ? 0 : pct}%"></div>

          <input type="text" value="${opt.label.replace(/"/g, '&quot;')}"
            class="opt-label relative z-10 bg-transparent font-bold text-sm sm:text-base flex-1 outline-none border-b border-transparent focus:border-white/40" />

          <div class="relative z-10 flex items-center gap-1.5 shrink-0">
            <span class="text-sm font-black tabular-nums mr-1">
              ${inst.state.hideResults ? '🔒' : `${opt.votes}표 (${pct}%)`}
            </span>
            <button type="button" class="btn-minus w-7 h-7 rounded-lg bg-white/10 hover:bg-white/25 font-black text-sm">-</button>
            <button type="button" class="btn-plus w-8 h-7 rounded-lg bg-sky-500 hover:bg-sky-400 text-white font-black text-sm">+1</button>
            ${
              inst.state.options.length > 2
                ? '<button type="button" class="btn-del w-6 h-7 rounded-lg hover:bg-rose-500/60 text-xs opacity-70">✕</button>'
                : ''
            }
          </div>
        `;

        row.querySelector('.opt-label').addEventListener('input', (e) => {
          opt.label = e.target.value;
          saveState();
        });
        row.querySelector('.btn-plus').addEventListener('click', () => {
          opt.votes += 1;
          render();
          saveState();
        });
        row.querySelector('.btn-minus').addEventListener('click', () => {
          opt.votes = Math.max(0, opt.votes - 1);
          render();
          saveState();
        });
        const delBtn = row.querySelector('.btn-del');
        if (delBtn) {
          delBtn.addEventListener('click', () => {
            inst.state.options.splice(idx, 1);
            render();
            saveState();
          });
        }

        optionsEl.appendChild(row);
      });
    }

    questionInput.addEventListener('input', () => {
      inst.state.question = questionInput.value;
      saveState();
    });

    container.querySelector('.btn-add-opt').addEventListener('click', () => {
      if (inst.state.options.length >= 6) return;
      inst.state.options.push({ label: `${inst.state.options.length + 1}번 선택지`, votes: 0 });
      render();
      saveState();
    });

    btnHide.addEventListener('click', () => {
      inst.state.hideResults = !inst.state.hideResults;
      render();
      saveState();
    });

    container.querySelector('.btn-reset-votes').addEventListener('click', () => {
      inst.state.options.forEach((o) => (o.votes = 0));
      render();
      saveState();
    });

    render();
  });
})(window);
