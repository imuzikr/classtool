/**
 * 위젯 매니저(Widget Manager) 모듈
 * 화면 위의 위젯 생성, 삭제, 드래그 이동, 모서리 크기 조절, 맨 앞으로 가져오기(z-index), 자동 저장을 담당합니다.
 */
(function (global) {
  const ClassroomApp = (global.ClassroomApp = global.ClassroomApp || {});

  const workspace = document.getElementById('workspace');
  const emptyHint = document.getElementById('empty-hint');
  const minimizedTray = document.getElementById('minimized-tray');

  // 위젯 타입별 기본 제목과 초기 크기
  const WIDGET_DEFAULTS = {
    timer:    { title: '⏱️ 타이머',        width: 380, height: 300 },
    picker:   { title: '🎲 이름 뽑기',     width: 360, height: 340 },
    groups:   { title: '👥 모둠 배정',     width: 440, height: 380 },
    seating:  { title: '🪑 자리 배치',     width: 520, height: 420 },
    poll:     { title: '📊 객관식 투표',   width: 400, height: 370 },
    calendar: { title: '📅 캘린더',        width: 380, height: 390 },
    board:    { title: '✏️ 칠판 / 메모',   width: 440, height: 380 },
    schedule: { title: '🗓️ 시간표 / 일정', width: 380, height: 400 },
  };

  // 각 위젯 종류별 렌더러(그리기 함수)를 등록하는 저장소
  const registry = {};
  // 현재 화면에 떠 있는 위젯 인스턴스 목록
  const instances = new Map();
  let topZ = 20;
  let saveTimer = null;

  function updateEmptyHint() {
    if (!emptyHint) return;
    const hasVisibleWidget = Array.from(instances.values()).some((inst) => !inst.minimized);
    emptyHint.classList.toggle('hidden', hasVisibleWidget);
  }

  // 축소(최소화)된 위젯들을 상단 좌측 트레이에 작은 칩으로 표시
  function renderMinimizedTray() {
    if (!minimizedTray) return;
    minimizedTray.innerHTML = '';

    for (const inst of instances.values()) {
      if (!inst.minimized) continue;
      const defaults = WIDGET_DEFAULTS[inst.type] || { title: '위젯' };

      const chip = document.createElement('div');
      chip.className = 'minimized-chip';
      chip.title = '클릭하면 원래 크기로 다시 열립니다';
      chip.innerHTML = `
        <span>${defaults.title}</span>
        <span class="text-xs opacity-60">↗</span>
        <button type="button" class="btn-chip-close ml-1 w-5 h-5 rounded-full hover:bg-rose-500/80 flex items-center justify-center text-xs" title="닫기">✕</button>
      `;

      // 칩 클릭 시 원래 위치·크기로 복원
      chip.addEventListener('click', (e) => {
        if (e.target.closest('.btn-chip-close')) return;
        inst.minimized = false;
        inst._card.classList.remove('hidden');
        bringToFront(inst._card);
        if (typeof inst.onResize === 'function') {
          inst.onResize(inst.width, inst.height);
        }
        renderMinimizedTray();
        updateEmptyHint();
        scheduleSave();
      });

      // 칩의 닫기 버튼 클릭 시 위젯 완전 제거
      chip.querySelector('.btn-chip-close').addEventListener('click', (e) => {
        e.stopPropagation();
        WidgetManager.remove(inst.id);
      });

      minimizedTray.appendChild(chip);
    }
  }

  // 작업이 잦을 때 과도한 저장을 막기 위해 0.3초 뒤에 묶어서 저장(디바운스)
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      ClassroomApp.Storage.saveWorkspace(WidgetManager.serializeAll());
    }, 300);
  }

  // 클릭한 위젯을 가장 앞쪽(z-index 최상위)으로 올립니다
  function bringToFront(card) {
    topZ += 1;
    card.style.zIndex = topZ;
  }

  // 포인터(마우스/터치) 기반 드래그 이동 연결
  function attachDrag(headerEl, card, inst) {
    let startX = 0, startY = 0, origX = 0, origY = 0;

    headerEl.addEventListener('pointerdown', (e) => {
      // 닫기/접기 버튼을 눌렀을 때는 드래그하지 않음
      if (e.target.closest('button')) return;
      bringToFront(card);
      startX = e.clientX;
      startY = e.clientY;
      origX = parseFloat(card.style.left) || 0;
      origY = parseFloat(card.style.top) || 0;
      card.classList.add('is-dragging');
      headerEl.setPointerCapture(e.pointerId);
    });

    headerEl.addEventListener('pointermove', (e) => {
      if (!headerEl.hasPointerCapture(e.pointerId)) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      // 화면 밖으로 완전히 사라지지 않도록 여백 제한
      const maxLeft = Math.max(0, global.innerWidth - 100);
      const maxTop = Math.max(52, global.innerHeight - 80);
      const nextLeft = Math.min(maxLeft, Math.max(0, origX + dx));
      const nextTop = Math.min(maxTop, Math.max(52, origY + dy));

      card.style.left = `${nextLeft}px`;
      card.style.top = `${nextTop}px`;
      inst.x = nextLeft;
      inst.y = nextTop;
    });

    const endDrag = (e) => {
      if (headerEl.hasPointerCapture(e.pointerId)) {
        headerEl.releasePointerCapture(e.pointerId);
      }
      card.classList.remove('is-dragging');
      scheduleSave();
    };
    headerEl.addEventListener('pointerup', endDrag);
    headerEl.addEventListener('pointercancel', endDrag);
  }

  // 우측 하단 모서리 크기 조절 연결
  function attachResize(handleEl, card, inst) {
    let startX = 0, startY = 0, origW = 0, origH = 0;

    handleEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      bringToFront(card);
      startX = e.clientX;
      startY = e.clientY;
      origW = card.offsetWidth;
      origH = card.offsetHeight;
      handleEl.setPointerCapture(e.pointerId);
    });

    handleEl.addEventListener('pointermove', (e) => {
      if (!handleEl.hasPointerCapture(e.pointerId)) return;
      const nextW = Math.max(260, origW + (e.clientX - startX));
      const nextH = Math.max(180, origH + (e.clientY - startY));
      card.style.width = `${nextW}px`;
      card.style.height = `${nextH}px`;
      inst.width = nextW;
      inst.height = nextH;

      // 크기 변경 시 내부 캔버스 등을 다시 그려야 하는 위젯에 알림
      if (typeof inst.onResize === 'function') {
        inst.onResize(nextW, nextH);
      }
    });

    const endResize = (e) => {
      if (handleEl.hasPointerCapture(e.pointerId)) {
        handleEl.releasePointerCapture(e.pointerId);
      }
      scheduleSave();
    };
    handleEl.addEventListener('pointerup', endResize);
    handleEl.addEventListener('pointercancel', endResize);
  }

  const WidgetManager = {
    // 각 위젯 파일이 자신의 생성 함수를 등록할 때 사용
    register(type, factoryFn) {
      registry[type] = factoryFn;
    },

    // 새 위젯 또는 저장된 위젯을 화면에 생성
    create(type, savedData) {
      const factory = registry[type];
      if (!factory) {
        console.warn('등록되지 않은 위젯 타입:', type);
        return null;
      }

      const defaults = WIDGET_DEFAULTS[type] || { title: '위젯', width: 360, height: 300 };
      const id = (savedData && savedData.id) || `w_${type}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

      // 새로 추가할 때는 기존 위젯들과 완전히 겹치지 않도록 계단식으로 배치
      const offset = (instances.size % 6) * 28;
      const defaultX = Math.max(24, Math.min(global.innerWidth - defaults.width - 24, 60 + offset));
      const defaultY = Math.max(68, Math.min(global.innerHeight - defaults.height - 90, 76 + offset));

      const inst = {
        id,
        type,
        x: savedData?.x ?? defaultX,
        y: savedData?.y ?? defaultY,
        width: savedData?.width ?? defaults.width,
        height: savedData?.height ?? defaults.height,
        minimized: Boolean(savedData?.minimized ?? savedData?.collapsed),
        state: savedData?.state ? JSON.parse(JSON.stringify(savedData.state)) : {},
        onResize: null,
        onDestroy: null,
        onRosterChange: null,
      };

      const card = document.createElement('section');
      card.className = 'widget-card';
      card.dataset.widgetId = id;
      card.style.left = `${inst.x}px`;
      card.style.top = `${inst.y}px`;
      card.style.width = `${inst.width}px`;
      card.style.height = `${inst.height}px`;
      bringToFront(card);

      // 위젯 헤더(제목바 + 접기/닫기 버튼)
      const header = document.createElement('div');
      header.className = 'widget-header';
      header.innerHTML = `
        <div class="flex items-center gap-2 font-extrabold text-base truncate">
          <span>${defaults.title}</span>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" class="btn-minimize w-7 h-7 rounded-lg hover:bg-white/15 flex items-center justify-center text-sm font-bold" title="작게 축소(최소화)">
            ➖
          </button>
          <button type="button" class="btn-close w-7 h-7 rounded-lg hover:bg-rose-500/80 flex items-center justify-center text-sm font-bold" title="위젯 닫기">
            ✕
          </button>
        </div>
      `;

      const body = document.createElement('div');
      body.className = 'widget-body';

      const resizeHandle = document.createElement('div');
      resizeHandle.className = 'widget-resize-handle';
      resizeHandle.title = '크기 조절';

      if (inst.minimized) {
        card.classList.add('hidden');
      }

      card.appendChild(header);
      card.appendChild(body);
      card.appendChild(resizeHandle);
      workspace.appendChild(card);

      // 카드 내부 아무 곳이나 클릭해도 맨 앞으로 가져오기
      card.addEventListener('pointerdown', () => bringToFront(card));

      // 작게 축소(최소화) 버튼: 화면을 가리지 않도록 상단 트레이로 이동
      header.querySelector('.btn-minimize').addEventListener('click', () => {
        inst.minimized = true;
        card.classList.add('hidden');
        renderMinimizedTray();
        updateEmptyHint();
        scheduleSave();
      });

      // 닫기 버튼
      header.querySelector('.btn-close').addEventListener('click', () => {
        this.remove(id);
      });

      attachDrag(header, card, inst);
      attachResize(resizeHandle, card, inst);

      // 개별 위젯 UI 렌더링 및 상태 변경 시 자동 저장 콜백 전달
      const saveState = () => scheduleSave();
      factory(body, inst, saveState);

      instances.set(id, inst);
      inst._card = card;
      renderMinimizedTray();
      updateEmptyHint();
      scheduleSave();
      return inst;
    },

    remove(id) {
      const inst = instances.get(id);
      if (!inst) return;
      if (typeof inst.onDestroy === 'function') {
        inst.onDestroy();
      }
      inst._card.remove();
      instances.delete(id);
      renderMinimizedTray();
      updateEmptyHint();
      scheduleSave();
    },

    clearAll() {
      for (const id of Array.from(instances.keys())) {
        const inst = instances.get(id);
        if (inst && typeof inst.onDestroy === 'function') {
          inst.onDestroy();
        }
        if (inst && inst._card) {
          inst._card.remove();
        }
      }
      instances.clear();
      renderMinimizedTray();
      updateEmptyHint();
    },

    // 학급 명단이 수정되었을 때 관련 위젯들에게 즉시 알림
    notifyRosterUpdated() {
      for (const inst of instances.values()) {
        if (typeof inst.onRosterChange === 'function') {
          inst.onRosterChange();
        }
      }
    },

    serializeAll() {
      const list = [];
      for (const inst of instances.values()) {
        list.push({
          id: inst.id,
          type: inst.type,
          x: inst.x,
          y: inst.y,
          width: inst.width,
          height: inst.height,
          minimized: inst.minimized,
          state: inst.state,
        });
      }
      return list;
    },

    restoreAll(list) {
      this.clearAll();
      if (!Array.isArray(list)) return;
      list.forEach((item) => this.create(item.type, item));
    },
  };

  ClassroomApp.WidgetManager = WidgetManager;
})(window);
