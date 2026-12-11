/**
 * 칠판 / 메모 위젯 (board)
 * 텍스트 메모장 모드와 자유 펜 드로잉(HTML5 Canvas) 모드를 전환해 사용할 수 있습니다.
 */
(function (global) {
  const ClassroomApp = (global.ClassroomApp = global.ClassroomApp || {});

  const PEN_COLORS = ['#ffffff', '#facc15', '#38bdf8', '#4ade80', '#fb7185', '#0f172a'];

  ClassroomApp.WidgetManager.register('board', (container, inst, saveState) => {
    inst.state = Object.assign(
      {
        mode: 'memo', // memo | draw
        memoText: '',
        fontSize: 'text-xl', // text-base | text-xl | text-3xl
        drawingDataUrl: null,
      },
      inst.state
    );

    let penColor = '#ffffff';
    let penSize = 4;
    let isEraser = false;
    let isDrawing = false;

    container.className = 'widget-body flex flex-col gap-2';
    container.innerHTML = `
      <!-- 상단 모드 및 도구 바 -->
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1 p-1 rounded-xl bg-black/25 text-xs font-bold">
          <button data-bmode="memo" class="bmode-tab px-3 py-1 rounded-lg transition">📝 메모</button>
          <button data-bmode="draw" class="bmode-tab px-3 py-1 rounded-lg transition">🎨 그리기</button>
        </div>

        <!-- 메모 도구 -->
        <div class="memo-tools flex items-center gap-1 text-xs font-bold">
          <button data-fsize="text-base" class="fsize-btn px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20">작게</button>
          <button data-fsize="text-xl" class="fsize-btn px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20">보통</button>
          <button data-fsize="text-3xl" class="fsize-btn px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20">크게</button>
        </div>

        <!-- 드로잉 도구 -->
        <div class="draw-tools hidden flex items-center gap-1.5">
          ${PEN_COLORS.map(
            (c) =>
              `<button data-color="${c}" class="color-dot w-5 h-5 rounded-full border-2 border-white/40 transition hover:scale-110" style="background:${c}"></button>`
          ).join('')}
          <button class="btn-eraser px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold">지우개</button>
          <button class="btn-clear-canvas px-2 py-1 rounded-lg bg-rose-500/30 hover:bg-rose-500/50 text-xs font-bold">전체지움</button>
        </div>
      </div>

      <!-- 메모 입력창 -->
      <textarea class="memo-area flex-1 w-full rounded-2xl bg-black/25 border border-white/10 p-3.5 outline-none resize-none font-bold leading-relaxed"
        placeholder="수업 안내, 준비물, 공지사항 등을 크게 적어보세요..."></textarea>

      <!-- 드로잉 캔버스 -->
      <div class="draw-wrap hidden flex-1 relative rounded-2xl bg-emerald-950/90 border border-white/15 overflow-hidden">
        <canvas class="draw-canvas w-full h-full block touch-none cursor-crosshair"></canvas>
      </div>
    `;

    const modeTabs = container.querySelectorAll('.bmode-tab');
    const memoTools = container.querySelector('.memo-tools');
    const drawTools = container.querySelector('.draw-tools');
    const memoArea = container.querySelector('.memo-area');
    const drawWrap = container.querySelector('.draw-wrap');
    const canvas = container.querySelector('.draw-canvas');
    const ctx = canvas.getContext('2d');
    const btnEraser = container.querySelector('.btn-eraser');

    function resizeCanvasPreserve() {
      const rect = drawWrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const tempImg = inst.state.drawingDataUrl;
      canvas.width = rect.width;
      canvas.height = rect.height;

      if (tempImg) {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0);
        };
        img.src = tempImg;
      }
    }

    function updateModeUI() {
      const isMemo = inst.state.mode === 'memo';
      modeTabs.forEach((tab) => {
        const active = tab.dataset.bmode === inst.state.mode;
        tab.classList.toggle('bg-sky-500', active);
        tab.classList.toggle('text-white', active);
        tab.classList.toggle('opacity-70', !active);
      });

      memoTools.classList.toggle('hidden', !isMemo);
      memoArea.classList.toggle('hidden', !isMemo);
      drawTools.classList.toggle('hidden', isMemo);
      drawWrap.classList.toggle('hidden', isMemo);

      if (!isMemo) {
        requestAnimationFrame(resizeCanvasPreserve);
      }
    }

    function updateFontUI() {
      memoArea.classList.remove('text-base', 'text-xl', 'text-3xl');
      memoArea.classList.add(inst.state.fontSize);
      container.querySelectorAll('.fsize-btn').forEach((btn) => {
        btn.classList.toggle('bg-sky-500', btn.dataset.fsize === inst.state.fontSize);
      });
    }

    function getCanvasPos(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    }

    // 캔버스 포인터(마우스/터치펜) 그리기 이벤트
    canvas.addEventListener('pointerdown', (e) => {
      isDrawing = true;
      canvas.setPointerCapture(e.pointerId);
      const pos = getCanvasPos(e);
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = isEraser ? 22 : penSize;
      ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
      ctx.strokeStyle = penColor;
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!isDrawing) return;
      const pos = getCanvasPos(e);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    });

    const endStroke = () => {
      if (!isDrawing) return;
      isDrawing = false;
      ctx.closePath();
      inst.state.drawingDataUrl = canvas.toDataURL('image/png');
      saveState();
    };

    canvas.addEventListener('pointerup', endStroke);
    canvas.addEventListener('pointercancel', endStroke);

    // 탭 및 도구 이벤트
    modeTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        inst.state.mode = tab.dataset.bmode;
        updateModeUI();
        saveState();
      });
    });

    container.querySelectorAll('.fsize-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        inst.state.fontSize = btn.dataset.fsize;
        updateFontUI();
        saveState();
      });
    });

    memoArea.value = inst.state.memoText;
    memoArea.addEventListener('input', () => {
      inst.state.memoText = memoArea.value;
      saveState();
    });

    container.querySelectorAll('.color-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        isEraser = false;
        penColor = dot.dataset.color;
        btnEraser.classList.remove('bg-sky-500');
      });
    });

    btnEraser.addEventListener('click', () => {
      isEraser = !isEraser;
      btnEraser.classList.toggle('bg-sky-500', isEraser);
    });

    container.querySelector('.btn-clear-canvas').addEventListener('click', () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      inst.state.drawingDataUrl = null;
      saveState();
    });

    inst.onResize = () => {
      if (inst.state.mode === 'draw') {
        resizeCanvasPreserve();
      }
    };

    updateFontUI();
    updateModeUI();
  });
})(window);
