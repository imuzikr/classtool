/**
 * 로컬 스토리지(브라우저 저장소) 관리 모듈
 * 현재 화면 구성, 프리셋 목록, 공통 학급 명단, 테마/배경 설정을 저장하고 불러옵니다.
 */
(function (global) {
  const ClassroomApp = (global.ClassroomApp = global.ClassroomApp || {});

  // 저장소에서 사용할 키(이름표) 모음
  const KEYS = {
    WORKSPACE: 'classroom_display_workspace_v1',
    PRESETS: 'classroom_display_presets_v1',
    ROSTER: 'classroom_display_roster_v1',
    SETTINGS: 'classroom_display_settings_v2',
  };

  // 기본 학생 명단 (처음 켰을 때 바로 테스트해 볼 수 있는 예시)
  const DEFAULT_ROSTER = [
    '김민준', '이서연', '박도윤', '최지우', '정하준',
    '강서윤', '조은우', '윤하은', '장시우', '임수아',
    '한예준', '오지아', '서주원', '신유나', '권민서', '황지호'
  ];

  // 기본 화면 테마 및 배경 설정 (연한 오렌지색 + 밝은 교실 테마)
  const DEFAULT_SETTINGS = {
    theme: 'theme-light', // theme-dark | theme-light | theme-chalkboard
    bgType: 'gradient',   // gradient | color | image
    bgValue: 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 50%, #fed7aa 100%)',
    overlayOpacity: 0,
    soundEnabled: true,
  };

  function safeParse(json, fallback) {
    try {
      return json ? JSON.parse(json) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function safeSetItem(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      // 이미지 용량이 너무 커서 브라우저 저장 한도를 넘었을 때 안내
      if (e && e.name === 'QuotaExceededError') {
        alert('브라우저 저장 공간이 부족합니다. 더 작은 배경 이미지를 사용하거나 오래된 프리셋을 정리해 주세요.');
      }
      return false;
    }
  }

  ClassroomApp.Storage = {
    // 현재 화면(위젯 목록) 저장/불러오기
    saveWorkspace(widgetsData) {
      return safeSetItem(KEYS.WORKSPACE, widgetsData);
    },
    loadWorkspace() {
      return safeParse(localStorage.getItem(KEYS.WORKSPACE), null);
    },

    // 프리셋(상황별 저장 화면) 관리
    loadPresets() {
      return safeParse(localStorage.getItem(KEYS.PRESETS), []);
    },
    savePreset(name, widgetsData, settings) {
      const presets = this.loadPresets();
      const newPreset = {
        id: 'preset_' + Date.now(),
        name: name.trim(),
        savedAt: new Date().toLocaleString('ko-KR'),
        widgets: widgetsData,
        settings: settings,
      };
      presets.unshift(newPreset);
      safeSetItem(KEYS.PRESETS, presets);
      return presets;
    },
    deletePreset(presetId) {
      const presets = this.loadPresets().filter((p) => p.id !== presetId);
      safeSetItem(KEYS.PRESETS, presets);
      return presets;
    },

    // 공통 학급 명단 저장/불러오기
    loadRoster() {
      return safeParse(localStorage.getItem(KEYS.ROSTER), DEFAULT_ROSTER);
    },
    saveRoster(names) {
      return safeSetItem(KEYS.ROSTER, names);
    },

    // 배경/테마/알림음 설정 저장/불러오기
    loadSettings() {
      const saved = safeParse(localStorage.getItem(KEYS.SETTINGS), {});
      return Object.assign({}, DEFAULT_SETTINGS, saved);
    },
    saveSettings(settings) {
      return safeSetItem(KEYS.SETTINGS, settings);
    },
    getDefaultSettings() {
      return Object.assign({}, DEFAULT_SETTINGS);
    },
  };
})(window);
