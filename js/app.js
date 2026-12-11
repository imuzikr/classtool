/**
 * 메인 애플리케이션(App) 초기화 및 공통 UI(시계, 모달, 배경/테마, 명단, 프리셋) 제어 모듈
 */
(function (global) {
  const { Storage, Sound, WidgetManager } = global.ClassroomApp;

  const modalBackdrop = document.getElementById('modal-backdrop');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const bgOverlay = document.getElementById('bg-overlay');

  let currentSettings = Storage.loadSettings();

  /* =========================================================
   * 1. 상단 시계 및 상태바
   * ========================================================= */
  function updateClock() {
    const now = new Date();
    const dateStr = now.toLocaleDateString('ko-KR', {
      month: 'long',
      day: 'numeric',
      weekday: 'short',
    });
    const timeStr = now.toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    document.getElementById('clock-date').textContent = dateStr;
    document.getElementById('clock-time').textContent = timeStr;
  }

  /* =========================================================
   * 2. 배경 및 테마 적용
   * ========================================================= */
  function applySettings(settings) {
    currentSettings = Object.assign({}, settings);
    document.body.classList.remove('theme-dark', 'theme-light', 'theme-chalkboard');
    document.body.classList.add(currentSettings.theme || 'theme-dark');

    if (currentSettings.bgType === 'image' && currentSettings.bgValue) {
      document.body.style.backgroundImage = `url("${currentSettings.bgValue}")`;
      document.body.style.backgroundColor = '';
    } else if (currentSettings.bgType === 'gradient' && currentSettings.bgValue) {
      document.body.style.backgroundImage = currentSettings.bgValue;
      document.body.style.backgroundColor = '';
    } else {
      document.body.style.backgroundImage = 'none';
      document.body.style.backgroundColor = currentSettings.bgValue || '#0f172a';
    }

    const opacity = currentSettings.overlayOpacity ?? 0.25;
    bgOverlay.style.backgroundColor = `rgba(0, 0, 0, ${opacity})`;

    Sound.enabled = currentSettings.soundEnabled !== false;
    document.getElementById('sound-icon').textContent = Sound.enabled ? '🔔' : '🔕';

    Storage.saveSettings(currentSettings);
  }

  /* =========================================================
   * 3. 공용 모달 열기/닫기
   * ========================================================= */
  function openModal(title, renderFn) {
    modalTitle.textContent = title;
    modalBody.innerHTML = '';
    renderFn(modalBody);
    modalBackdrop.classList.remove('hidden');
  }

  function closeModal() {
    modalBackdrop.classList.add('hidden');
  }

  document.getElementById('modal-close').addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  /* =========================================================
   * 4. 학급 명단 관리 모달
   * ========================================================= */
  document.getElementById('btn-open-roster').addEventListener('click', () => {
    openModal('👨‍🎓 우리 반 학급 명단 설정', (body) => {
      const roster = Storage.loadRoster();
      body.innerHTML = `
        <p class="text-sm opacity-80 mb-3">
          여기에 입력한 명단은 <strong>이름 뽑기, 모둠 배정, 자리 배치</strong> 위젯에서 모두 함께 사용합니다.
          (한 줄에 한 명씩 또는 쉼표로 구분해서 입력하세요)
        </p>
        <textarea id="roster-textarea" rows="8"
          class="w-full rounded-2xl bg-black/30 border border-white/15 p-3 text-base font-bold outline-none focus:border-sky-400"
          placeholder="김민준&#10;이서연&#10;박도윤">${roster.join('\n')}</textarea>
        <div class="flex items-center justify-between mt-4 gap-2">
          <span id="roster-count" class="text-sm font-bold text-sky-300">총 ${roster.length}명</span>
          <div class="flex gap-2">
            <button id="btn-save-roster" class="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black transition">
              저장하기
            </button>
          </div>
        </div>
      `;

      const textarea = body.querySelector('#roster-textarea');
      const countEl = body.querySelector('#roster-count');

      const parseNames = () =>
        textarea.value
          .split(/[\n,]+/)
          .map((s) => s.trim())
          .filter(Boolean);

      textarea.addEventListener('input', () => {
        countEl.textContent = `총 ${parseNames().length}명`;
      });

      body.querySelector('#btn-save-roster').addEventListener('click', () => {
        const names = parseNames();
        Storage.saveRoster(names);
        WidgetManager.notifyRosterUpdated();
        closeModal();
      });
    });
  });

  /* =========================================================
   * 5. 배경 및 테마 설정 모달
   * ========================================================= */
  const PRESET_GRADIENTS = [
    { name: '연한 오렌지',  val: 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 50%, #fed7aa 100%)', theme: 'theme-light' },
    { name: '깊은 밤 교실', val: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)', theme: 'theme-dark' },
    { name: '초록 칠판',    val: 'linear-gradient(135deg, #13382c 0%, #1b4d3e 100%)', theme: 'theme-chalkboard' },
    { name: '맑은 하늘',    val: 'linear-gradient(135deg, #bae6fd 0%, #e0f2fe 100%)', theme: 'theme-light' },
  ];

  document.getElementById('btn-open-theme').addEventListener('click', () => {
    openModal('🎨 배경 및 테마 설정', (body) => {
      body.innerHTML = `
        <div class="space-y-5">
          <div>
            <h3 class="text-sm font-extrabold mb-2 opacity-90">1. 위젯 색상 테마</h3>
            <div class="grid grid-cols-3 gap-2">
              <button data-theme="theme-dark" class="theme-opt py-2.5 rounded-xl border border-white/15 bg-slate-800 font-bold text-sm">🌙 어두운 고대비</button>
              <button data-theme="theme-chalkboard" class="theme-opt py-2.5 rounded-xl border border-white/15 bg-emerald-950 font-bold text-sm">🟩 초록 칠판</button>
              <button data-theme="theme-light" class="theme-opt py-2.5 rounded-xl border border-white/15 bg-slate-100 text-slate-900 font-bold text-sm">☀️ 밝은 교실</button>
            </div>
          </div>

          <div>
            <h3 class="text-sm font-extrabold mb-2 opacity-90">2. 추천 배경</h3>
            <div class="grid grid-cols-2 gap-2">
              ${PRESET_GRADIENTS.map(
                (g, i) => `
                <button data-gidx="${i}" class="grad-opt p-3 rounded-xl border border-white/15 font-bold text-sm text-left shadow"
                  style="background: ${g.val}; color: ${g.theme === 'theme-light' ? '#0f172a' : '#ffffff'}">
                  ${g.name}
                </button>`
              ).join('')}
            </div>
          </div>

          <div>
            <h3 class="text-sm font-extrabold mb-2 opacity-90">3. 내 컴퓨터에서 배경 이미지 올리기</h3>
            <label class="block w-full text-center py-3 px-4 rounded-xl border-2 border-dashed border-white/25 hover:border-sky-400 cursor-pointer text-sm font-bold transition">
              🖼️ 이미지 파일 선택 (JPG, PNG 등)
              <input id="bg-file-input" type="file" accept="image/*" class="hidden" />
            </label>
            <div class="mt-2 flex gap-2">
              <input id="bg-url-input" type="text" class="flex-1 rounded-xl bg-black/30 border border-white/15 px-3 py-2 text-sm outline-none"
                placeholder="또는 이미지 주소(URL) 붙여넣기..." />
              <button id="btn-apply-bg-url" class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-sm font-bold">적용</button>
            </div>
          </div>

          <div>
            <div class="flex justify-between text-sm font-extrabold mb-1">
              <span>배경 어둡기 (글자 가독성 조절)</span>
              <span id="overlay-val">${Math.round((currentSettings.overlayOpacity ?? 0.25) * 100)}%</span>
            </div>
            <input id="overlay-range" type="range" min="0" max="75" value="${Math.round((currentSettings.overlayOpacity ?? 0.25) * 100)}"
              class="w-full accent-sky-400" />
          </div>
        </div>
      `;

      body.querySelectorAll('.theme-opt').forEach((btn) => {
        btn.addEventListener('click', () => {
          currentSettings.theme = btn.dataset.theme;
          applySettings(currentSettings);
        });
      });

      body.querySelectorAll('.grad-opt').forEach((btn) => {
        btn.addEventListener('click', () => {
          const g = PRESET_GRADIENTS[Number(btn.dataset.gidx)];
          currentSettings.bgType = 'gradient';
          currentSettings.bgValue = g.val;
          currentSettings.theme = g.theme;
          applySettings(currentSettings);
        });
      });

      body.querySelector('#bg-file-input').addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          currentSettings.bgType = 'image';
          currentSettings.bgValue = reader.result;
          applySettings(currentSettings);
        };
        reader.readAsDataURL(file);
      });

      body.querySelector('#btn-apply-bg-url').addEventListener('click', () => {
        const url = body.querySelector('#bg-url-input').value.trim();
        if (!url) return;
        currentSettings.bgType = 'image';
        currentSettings.bgValue = url;
        applySettings(currentSettings);
      });

      const range = body.querySelector('#overlay-range');
      const valLabel = body.querySelector('#overlay-val');
      range.addEventListener('input', () => {
        valLabel.textContent = `${range.value}%`;
        currentSettings.overlayOpacity = Number(range.value) / 100;
        applySettings(currentSettings);
      });
    });
  });

  /* =========================================================
   * 6. 화면 프리셋 저장 및 불러오기 모달
   * ========================================================= */
  document.getElementById('btn-open-presets').addEventListener('click', () => {
    openModal('💾 화면 구성 저장 / 불러오기', (body) => {
      function renderPresets() {
        const presets = Storage.loadPresets();
        body.innerHTML = `
          <div class="flex gap-2 mb-5">
            <input id="preset-name-input" type="text"
              class="flex-1 rounded-xl bg-black/30 border border-white/15 px-3 py-2.5 text-sm font-bold outline-none focus:border-sky-400"
              placeholder="새 프리셋 이름 (예: 아침 조회, 3교시 모둠활동)" />
            <button id="btn-save-preset" class="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm shrink-0">
              현재 화면 저장
            </button>
          </div>

          <h3 class="text-sm font-extrabold mb-2 opacity-85">저장된 화면 목록</h3>
          <div class="space-y-2 max-h-64 overflow-y-auto mb-4">
            ${
              presets.length === 0
                ? '<div class="text-center py-6 opacity-60 text-sm">아직 저장된 프리셋이 없습니다. 현재 화면을 저장해 보세요!</div>'
                : presets
                    .map(
                      (p) => `
                  <div class="flex items-center justify-between gap-2 p-3 rounded-xl bg-black/25 border border-white/10">
                    <div>
                      <div class="font-extrabold text-base">${p.name}</div>
                      <div class="text-xs opacity-60">${p.savedAt} · 위젯 ${p.widgets.length}개</div>
                    </div>
                    <div class="flex gap-1.5">
                      <button data-load="${p.id}" class="btn-load-preset px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold">불러오기</button>
                      <button data-del="${p.id}" class="btn-del-preset px-2.5 py-1.5 rounded-lg bg-rose-500/30 hover:bg-rose-500/50 text-rose-200 text-xs font-bold">삭제</button>
                    </div>
                  </div>
                `
                    )
                    .join('')
            }
          </div>

          <div class="pt-3 border-t border-white/10 flex justify-between items-center">
            <span class="text-xs opacity-65">현재 화면은 작업할 때마다 자동 저장됩니다.</span>
            <button id="btn-reset-default" class="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold">기본 화면으로 초기화</button>
          </div>
        `;

        body.querySelector('#btn-save-preset').addEventListener('click', () => {
          const name = body.querySelector('#preset-name-input').value.trim();
          if (!name) {
            alert('프리셋 이름을 입력해 주세요.');
            return;
          }
          Storage.savePreset(name, WidgetManager.serializeAll(), currentSettings);
          renderPresets();
        });

        body.querySelectorAll('.btn-load-preset').forEach((btn) => {
          btn.addEventListener('click', () => {
            const target = Storage.loadPresets().find((p) => p.id === btn.dataset.load);
            if (!target) return;
            if (target.settings) applySettings(target.settings);
            WidgetManager.restoreAll(target.widgets);
            closeModal();
          });
        });

        body.querySelectorAll('.btn-del-preset').forEach((btn) => {
          btn.addEventListener('click', () => {
            Storage.deletePreset(btn.dataset.del);
            renderPresets();
          });
        });

        body.querySelector('#btn-reset-default').addEventListener('click', () => {
          if (!confirm('현재 화면의 위젯을 초기 기본 구성으로 되돌릴까요?')) return;
          applySettings(Storage.getDefaultSettings());
          loadDefaultLayout();
          closeModal();
        });
      }

      renderPresets();
    });
  });

  /* =========================================================
   * 7. 하단 도구 막대(Dock) 및 상단 제어 버튼 연결
   * ========================================================= */
  document.querySelectorAll('[data-add-widget]').forEach((btn) => {
    btn.addEventListener('click', () => {
      WidgetManager.create(btn.dataset.addWidget);
    });
  });

  document.getElementById('btn-toggle-sound').addEventListener('click', () => {
    currentSettings.soundEnabled = !Sound.enabled;
    applySettings(currentSettings);
  });

  const bottomDock = document.getElementById('bottom-dock');
  const btnShowDock = document.getElementById('btn-show-dock');

  document.getElementById('btn-toggle-dock').addEventListener('click', () => {
    bottomDock.classList.add('translate-y-28', 'opacity-0', 'pointer-events-none');
    btnShowDock.classList.remove('hidden');
  });

  btnShowDock.addEventListener('click', () => {
    bottomDock.classList.remove('translate-y-28', 'opacity-0', 'pointer-events-none');
    btnShowDock.classList.add('hidden');
  });

  document.getElementById('btn-fullscreen').addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  });

  /* =========================================================
   * 8. 초기 화면 복원 (저장된 화면이 없으면 기본 위젯 3종 띄우기)
   * ========================================================= */
  function loadDefaultLayout() {
    WidgetManager.clearAll();
    WidgetManager.create('timer', { x: 40, y: 76, width: 380, height: 310 });
    WidgetManager.create('schedule', { x: 440, y: 76, width: 380, height: 380 });
    WidgetManager.create('board', { x: 840, y: 76, width: 420, height: 380 });
  }

  function init() {
    updateClock();
    setInterval(updateClock, 1000);
    applySettings(currentSettings);

    const saved = Storage.loadWorkspace();
    if (Array.isArray(saved) && saved.length > 0) {
      WidgetManager.restoreAll(saved);
    } else {
      loadDefaultLayout();
    }
  }

  init();
})(window);
