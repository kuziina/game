import Phaser from 'phaser';
import { GameScene } from './GameScene';
import { MenuScene } from './MenuScene';
import type { AudioConfig } from './utils/audio';
import { usePortraitLayout } from './utils/device';

export interface ThemeConfig {
  backgroundTop: number;
  backgroundBottom: number;
  glow: number;
  panel: number;
  panelAlpha: number;
  panelStroke: number;
  panelStrokeAlpha: number;
  panelRadius: number;
  accent: number;
  accentHover: number;
  accentGlow: number;
  accentText: string;
  heart: string;
  heartEmpty: string;
}

// Верхняя панель: сложность, уровень, серия и попытки.
export interface HudConfig {
  offsetY: number;
  pillHeight: number;
  levelPillWidth: number;
  livesPillWidth: number;
  panelAlpha: number;
  panelRadius: number;
  panelStrokeAlpha: number;
  levelTextOffsetX: number;
  // Верхняя строка — ступень сложности.
  difficultyFontSize: string;
  difficultyColor: string;
  difficultyLetterSpacing: number;
  difficultyOffsetY: number;
  // Нижняя строка — номер уровня в ступени и всего уровней в ней.
  levelFontSize: string;
  levelRowOffsetY: number;
  levelTotalFontSize: string;
  levelTotalColor: string;
  levelTotalGap: number;
  // Полоса таймера раунда по нижнему краю экрана (видна только на этапах с лимитом времени).
  timerBarMarginX: number;
  timerBarBottomOffsetY: number;
  timerBarHeight: number;
  // Скругление концов полосы.
  timerBarRadius: number;
  timerBarTrackColor: number;
  timerBarTrackAlpha: number;
  timerBarFillColor: number;
  timerBarDangerColor: number;
  // Доля оставшегося времени, ниже которой полоса краснеет.
  timerBarDangerThreshold: number;
  // Крупный обратный отсчёт последних трёх секунд.
  timerCountdownFontSize: string;
  timerCountdownColor: string;
  timerCountdownOffsetY: number;
  // Точки серии попаданий, выровненные по правому краю плашки.
  seriesPipRadius: number;
  seriesPipSpacing: number;
  seriesPipColor: number;
  seriesPipEmptyAlpha: number;
  seriesPipRightOffsetX: number;
  livesLabelText: string;
  livesLabelOffsetX: number;
  livesLabelFontSize: string;
  heartsOffsetX: number;
  heartsOffsetY: number;
  heartsSize: number;
  heartsSpacing: number;
  // Внутренний отступ иконки сердца: защищает верх глифа от обрезки.
  heartsPadding: number;
}

// Баннер смены ступени сложности.
export interface PhaseBannerConfig {
  fontSize: string;
  color: string;
  shadowOffsetY: number;
  shadowColor: string;
  shadowBlur: number;
  initialScale: number;
  scaleInDurationMs: number;
  fadeDelayMs: number;
  fadeDurationMs: number;
  fadeOffsetY: number;
}

// Экранные кнопки для сенсорных устройств: пауза и подсказка в нижних углах.
export interface TouchControlsConfig {
  buttonSize: number;
  buttonMargin: number;
  buttonColor: number;
  buttonHoverColor: number;
  buttonStrokeColor: number;
  buttonStrokeAlpha: number;
  iconColor: string;
  iconFontSize: string;
  pauseIcon: string;
  hintIcon: string;
}

// Награда, которую игрок выбирает при переходе на следующую ступень сложности.
export type RewardId = 'extraLife' | 'slowDown' | 'hint';

export interface RewardOptionConfig {
  id: RewardId;
  // Иконка Material Icons вместо длинного описания.
  icon: string;
  title: string;
  // Цвет карточки: награды визуально различаются.
  color: number;
  hoverColor: number;
}

// Экран выбора награды между ступенями сложности.
export interface RewardScreenConfig {
  title: string;
  subtitle: string;
  panelWidth: number;
  panelHeight: number;
  // Иконка-трофей над заголовком.
  headerIcon: string;
  headerIconFontSize: string;
  headerIconOffsetY: number;
  titleOffsetY: number;
  titleFontSize: string;
  subtitleOffsetY: number;
  subtitleFontSize: string;
  cardsOffsetY: number;
  cardWidth: number;
  cardHeight: number;
  cardGap: number;
  cardRadius: number;
  // Иконка награды на карточке.
  iconFontSize: string;
  iconOffsetY: number;
  // Поправка под метрики Material Icons: глиф смещён относительно центра текстового блока.
  iconTextOffsetY: number;
  // Внутренний отступ текста: не даёт обрезать верх глифа по границам канваса.
  iconTextPadding: number;
  cardTitleFontSize: string;
  cardTitleOffsetY: number;
  // Эффекты наград: сколько даёт каждая.
  extraLives: number;
  speedMultiplier: number;
  hintCharges: number;
  // Длительность подсветки верного круга и её цвет.
  hintDurationMs: number;
  hintColor: number;
  // Подпись в HUD, пока у игрока есть неиспользованная подсказка.
  hintPrompt: string;
  // Подпись для сенсорных устройств: подсказка выдаётся кнопкой, а не клавишей.
  touchHintPrompt: string;
  options: RewardOptionConfig[];
}

// Ступень сложности: отрезок уровней со своими правилами и давлением.
export interface PhaseConfig {
  // Название ступени: показывается в HUD и баннере смены этапа.
  name: string;
  startLevel: number;
  endLevel: number;
  // Границы арены этой ступени. Не заданы — используется общее поле игры.
  playfield?: { left: number; right: number; top: number; bottom: number };
  // Сколько попаданий подряд нужно, чтобы закрыть уровень (серия раундов).
  hitsPerLevel: number;
  candidateCount: number;
  radiusMultiplier: number;
  // Скорость кругов в начале и в конце фазы, px/с.
  speedFrom: number;
  speedTo: number;
  // Отличие оттенка в начале и в конце фазы: меньше — сложнее.
  deltaFrom: number;
  deltaTo: number;
  // Попытки восстанавливаются при входе в фазу.
  lives: number;
  // Лимит времени на один раунд, мс. Не задан — раунд без таймера (этап освоения).
  roundTimeLimitMs?: number;
  // Сколько верных кругов нужно найти в одном раунде. Не задано — один.
  correctCount?: number;
  // Текст подсказки под эталоном для этой ступени. Не задан — общий hint.text.
  hintText?: string;
}

// Длительности и амплитуды анимаций сцены.
export interface AnimationsConfig {
  glowPulseScale: number;
  glowPulseDurationMs: number;
  candidateFadeInDurationMs: number;
  candidateFadeInStaggerMs: number;
  heartsPulseScale: number;
  heartsPulseDurationMs: number;
}

export interface GameConfig {
  // Геймплей
  // Радиус круга-кандидата до применения множителя фазы.
  candidateRadius: number;
  playfield: { left: number; right: number; top: number; bottom: number };
  // Фазы идут по порядку: totalLevels — endLevel последней фазы.
  phases: PhaseConfig[];

  // Фидбек на действия игрока
  feedback: {
    hoverScale: number;
    hoverTweenMs: number;
    correctTweenMs: number;
    correctDelayMs: number;
    wrongLockMs: number;
    wrongFlashMs: number;
    wrongFlashColor: number;
    shakeMs: number;
    shakeIntensity: number;
  };

  // Звуковые эффекты
  audio: AudioConfig;

  // Интерфейс
  theme: ThemeConfig;
  fontFamily: string;
  iconFontFamily: string;
  title: {
    text: string;
    y: number;
    fontSize: string;
    color: string;
    shadowOffsetX: number;
    shadowOffsetY: number;
    shadowColor: string;
    shadowBlur: number;
  };
  target: {
    y: number;
    radius: number;
    color: number;
    panelWidth: number;
    panelHeight: number;
    panelOffsetY: number;
    strokeWidth: number;
    strokeColor: number;
    strokeAlpha: number;
  };
  hint: { text: string; y: number; fontSize: string; color: string };
  levelText: { x: number; y: number; fontSize: string; color: string };
  hud: HudConfig;
  phaseBanner: PhaseBannerConfig;
  touchControls: TouchControlsConfig;
  rewardScreen: RewardScreenConfig;
  animations: AnimationsConfig;
  startScreen: {
    title: string;
    titleY: number;
    titleFontSize: string;
    titleColor: string;
    subtitle: string;
    subtitleY: number;
    subtitleFontSize: string;
    subtitleColor: string;
    rules: string;
    rulesY: number;
    // Размеры панели под текст правил.
    rulesPanelWidth: number;
    rulesPanelHeight: number;
    rulesFontSize: string;
    rulesColor: string;
    // Межстрочный интервал текста правил.
    rulesLineSpacing: number;
    buttonText: string;
    buttonY: number;
    buttonFontSize: string;
    buttonColor: string;
    buttonWidth: number;
    buttonHeight: number;
    buttonRadius: number;
    buttonBackground: number;
    buttonHoverBackground: number;
    hint: string;
    hintY: number;
    hintFontSize: string;
    hintColor: string;
  };
  overlay: { color: number; alpha: number };
  pauseScreen: {
    title: string;
    titleFontSize: string;
    titleColor: string;
    hint: string;
    hintFontSize: string;
    hintColor: string;
    panel: {
      width: number;
      height: number;
      color: number;
      alpha: number;
      radius: number;
      strokeColor: number;
      strokeWidth: number;
    };
  };
  resultScreen: {
    panelWidth: number;
    panelHeight: number;
    titleOffsetY: number;
    titleFontSize: string;
    messageOffsetY: number;
    messageFontSize: string;
    messageColor: string;
    restartOffsetY: number;
    restartFontSize: string;
    restartColor: string;
    restartWidth: number;
    restartHeight: number;
    restartRadius: number;
    restartBackground: number;
    restartHoverBackground: number;
    menuOffsetY: number;
    menuBackground: number;
    menuHoverBackground: number;
    winColor: string;
    loseColor: string;
  };
}

// Размеры игрового окна: горизонтальное для настольных устройств и
// вертикальное для телефонов.
const LANDSCAPE_SIZE = { width: 960, height: 640 };
const PORTRAIT_SIZE = { width: 720, height: 1280 };

// Портретная раскладка: поле вытянуто вниз, шапка и эталон сверху,
// таймер и экранные кнопки — снизу. Значения рассчитаны под окно 720×1280.
function applyPortraitLayout(gameConfig: GameConfig): void {
  // Отступ сверху для плашек уровня и попыток: они не должны прилипать к краю.
  gameConfig.levelText.y = 30;

  // Заголовок — отдельной строкой под плашками, чтобы не наезжал на них.
  gameConfig.title.y = 120;

  // Крупный эталон с подсказкой под заголовком.
  gameConfig.target.y = 230;
  gameConfig.target.radius = 56;
  gameConfig.target.panelWidth = 600;
  gameConfig.hint.y = 302;

  // Круги крупнее: по ним проще попадать пальцем.
  gameConfig.candidateRadius = 48;

  // Игровое поле: от эталона до нижних экранных кнопок, с запасом снизу.
  gameConfig.playfield = { left: 40, right: 680, top: 348, bottom: 1190 };
  gameConfig.phases[1].playfield = { left: 70, right: 650, top: 358, bottom: 1170 };
  gameConfig.phases[2].playfield = { left: 110, right: 610, top: 372, bottom: 1150 };

  gameConfig.hud.timerCountdownOffsetY = 640;

  // Экранные кнопки у самого низа: освобождают место для кругов сверху от них.
  gameConfig.touchControls.buttonMargin = 24;

  gameConfig.rewardScreen.panelWidth = 660;

  gameConfig.startScreen.titleY = 300;
  gameConfig.startScreen.subtitleY = 360;
  gameConfig.startScreen.rules =
    'Найди круг того же цвета, что и эталон.\n' +
    '15 уровней, 3 ступени, 3–5 попаданий.\n' +
    'Со 2-й ступени включается таймер раунда.\n' +
    'На 3-й ступени в раунде два верных круга.\n' +
    'Промах или таймер отнимают попытку (их 3).';
  gameConfig.startScreen.rulesFontSize = '24px';
  gameConfig.startScreen.rulesLineSpacing = 18;
  gameConfig.startScreen.rulesPanelWidth = 580;
  gameConfig.startScreen.rulesPanelHeight = 300;
  gameConfig.startScreen.rulesY = 620;
  gameConfig.startScreen.buttonY = 890;
  gameConfig.startScreen.hintY = 990;
}

export function createGame(parent: string): Phaser.Game {
  const gameConfig: GameConfig = {
    // Геймплей
    candidateRadius: 35,
    // Границы поля — край круга: центры двигаются в пределах top/radius … bottom/radius.
    // top ниже панели эталона (её низ = target.y + 10 + panelHeight / 2), bottom — над полосой фазы.
    playfield: { left: 45, right: 915, top: 244, bottom: 622 },

    // Ступени сложности: 1 — освоение цикла, 2 — давление, 3 — комбинация знакомого.
    phases: [
      {
        name: 'РАЗОГРЕВ',
        startLevel: 1,
        endLevel: 5,
        hitsPerLevel: 3,
        candidateCount: 4,
        radiusMultiplier: 1,
        speedFrom: 85,
        speedTo: 105,
        deltaFrom: 0.3,
        deltaTo: 0.16,
        lives: 3,
      },
      {
        name: 'ДАВЛЕНИЕ',
        startLevel: 6,
        endLevel: 10,
        hitsPerLevel: 4,
        candidateCount: 6,
        // Арена сужается: кругам теснее, перепроверять оттенки дольше.
        playfield: { left: 70, right: 890, top: 250, bottom: 610 },
        // Круги остаются крупными: мельчают заметно слабее, чем в первой версии.
        radiusMultiplier: 0.95,
        speedFrom: 105,
        speedTo: 130,
        deltaFrom: 0.14,
        deltaTo: 0.09,
        lives: 3,
        // Новое давление: раунд нужно закрыть за 12 секунд.
        roundTimeLimitMs: 12000,
      },
      {
        name: 'ХАОС',
        startLevel: 11,
        endLevel: 15,
        hitsPerLevel: 5,
        candidateCount: 7,
        // Новое на ступени: в раунде два верных круга, найти нужно оба.
        correctCount: 2,
        hintText: 'Найди 2 круга, совпадающих с эталоном',
        // Поздняя ступень: самая узкая арена, кандидаты почти касаются друг друга.
        playfield: { left: 110, right: 850, top: 262, bottom: 596 },
        radiusMultiplier: 0.9,
        speedFrom: 135,
        speedTo: 160,
        deltaFrom: 0.08,
        deltaTo: 0.055,
        lives: 3,
        // Поздняя ступень: времени меньше, оттенки ближе.
        roundTimeLimitMs: 9000,
      },
    ],

    // Фидбек на действия игрока
    feedback: {
      hoverScale: 1.12,
      hoverTweenMs: 120,
      correctTweenMs: 260,
      // Пауза после анимации попадания — перед следующим уровнем.
      correctDelayMs: 350,
      // Блокировка ввода после промаха (защита от двойного клика).
      wrongLockMs: 300,
      wrongFlashMs: 300,
      wrongFlashColor: 0xef4444,
      shakeMs: 200,
      shakeIntensity: 0.008,
    },

    // Звуковые эффекты (фоновой музыки нет)
    audio: {
      masterVolume: 0.9,
      sfxVolume: 0.9,
      sfx: {
        // Наведение — тихий глухой сигнал: низкая синусоида без обертонов.
        hover: { waveType: 'sine', volume: 0.05, durationMs: 90, noteGapMs: 0, notes: [300] },
        // Клик по кнопке меню — короткий мягкий отклик.
        click: { waveType: 'triangle', volume: 0.14, durationMs: 70, noteGapMs: 0, notes: [660] },
        // Уход в паузу — две нисходящие ноты.
        pause: { waveType: 'sine', volume: 0.16, durationMs: 120, noteGapMs: 80, notes: [523, 392] },
        // Возврат из паузы — те же ноты в обратном порядке.
        resume: { waveType: 'sine', volume: 0.16, durationMs: 120, noteGapMs: 80, notes: [392, 523] },
        // Попадание — восходящее арпеджио.
        correct: {
          waveType: 'triangle',
          volume: 0.22,
          durationMs: 140,
          noteGapMs: 70,
          notes: [784, 988, 1319],
        },
        // Промах — короткий нисходящий сигнал.
        wrong: { waveType: 'sawtooth', volume: 0.18, durationMs: 220, noteGapMs: 90, notes: [220, 165] },
        // Начало фазы 2.
        phase: {
          waveType: 'triangle',
          volume: 0.2,
          durationMs: 180,
          noteGapMs: 110,
          notes: [523, 659, 784, 1047],
        },
        // Старт игры.
        start: { waveType: 'triangle', volume: 0.2, durationMs: 130, noteGapMs: 80, notes: [523, 659, 784] },
        // Победа.
        win: {
          waveType: 'triangle',
          volume: 0.24,
          durationMs: 200,
          noteGapMs: 120,
          notes: [523, 659, 784, 1047, 1319],
        },
        // Поражение.
        lose: {
          waveType: 'sawtooth',
          volume: 0.2,
          durationMs: 260,
          noteGapMs: 130,
          notes: [392, 330, 262, 196],
        },
      },
    },

    // Интерфейс
    theme: {
      backgroundTop: 0x1e1b4b,
      backgroundBottom: 0x050a18,
      glow: 0x6366f1,
      panel: 0x0f172a,
      panelAlpha: 0.62,
      panelStroke: 0x94a3b8,
      panelStrokeAlpha: 0.22,
      panelRadius: 28,
      accent: 0x4f46e5,
      accentHover: 0x6366f1,
      accentGlow: 0x818cf8,
      accentText: '#a5b4fc',
      heart: '#fb7185',
      heartEmpty: '#64748b',
    },
    fontFamily: '"Manrope Variable", system-ui, sans-serif',
    iconFontFamily: 'Material Icons',
    title: {
      text: 'НАЙДИ ОТТЕНОК',
      y: 34,
      fontSize: '30px',
      color: '#ffffff',
      shadowOffsetX: 0,
      shadowOffsetY: 6,
      shadowColor: '#312e81',
      shadowBlur: 18,
    },
    target: {
      y: 140,
      radius: 46,
      color: 0xffffff,
      // Размеры панели вокруг эталона: блок растёт от центра y + panelOffsetY.
      // Верх панели = y + panelOffsetY - panelHeight / 2, низ = y + panelOffsetY + panelHeight / 2.
      panelWidth: 570,
      panelHeight: 168,
      panelOffsetY: 10,
      strokeWidth: 3,
      strokeColor: 0xffffff,
      strokeAlpha: 0.35,
    },
    hint: {
      text: 'Кликни по кругу, который совпадает с эталоном',
      y: 210,
      fontSize: '18px',
      color: '#cbd5e1',
    },
    levelText: {
      x: 10,
      y: 20,
      fontSize: '20px',
      color: '#f1f5f9',
    },
    hud: {
      offsetY: 10,
      // Выше обычной плашки: две строки текста.
      pillHeight: 56,
      levelPillWidth: 230,
      livesPillWidth: 200,
      panelAlpha: 0.55,
      panelRadius: 22,
      panelStrokeAlpha: 0.2,
      levelTextOffsetX: 18,
      difficultyFontSize: '12px',
      difficultyColor: '#a5b4fc',
      difficultyLetterSpacing: 1.5,
      difficultyOffsetY: -11,
      levelFontSize: '18px',
      levelRowOffsetY: 9,
      levelTotalFontSize: '14px',
      levelTotalColor: '#94a3b8',
      levelTotalGap: 5,
      timerBarMarginX: 60,
      timerBarBottomOffsetY: 10,
      timerBarHeight: 8,
      timerBarRadius: 4,
      timerBarTrackColor: 0x94a3b8,
      timerBarTrackAlpha: 0.18,
      timerBarFillColor: 0x818cf8,
      timerBarDangerColor: 0xef4444,
      timerBarDangerThreshold: 0.3,
      timerCountdownFontSize: '96px',
      timerCountdownColor: '#ff0000',
      timerCountdownOffsetY: 320,
      seriesPipRadius: 4,
      seriesPipSpacing: 12,
      seriesPipColor: 0x818cf8,
      seriesPipEmptyAlpha: 0.32,
      seriesPipRightOffsetX: 16,
      livesLabelText: 'Попытки:',
      livesLabelOffsetX: 18,
      livesLabelFontSize: '18px',
      // Ряд сердец растёт вправо: место под бонусные попытки уже учтено.
      heartsOffsetX: 34,
      heartsOffsetY: 3,
      heartsSize: 20,
      heartsSpacing: 18,
      heartsPadding: 6,
    },
    phaseBanner: {
      fontSize: '48px',
      color: '#fbbf24',
      shadowOffsetY: 6,
      shadowColor: '#7c2d12',
      shadowBlur: 20,
      initialScale: 0.8,
      scaleInDurationMs: 320,
      fadeDelayMs: 900,
      fadeDurationMs: 1200,
      fadeOffsetY: 40,
    },
    touchControls: {
      buttonSize: 56,
      buttonMargin: 22,
      buttonColor: 0x1e293b,
      buttonHoverColor: 0x334155,
      buttonStrokeColor: 0x94a3b8,
      buttonStrokeAlpha: 0.3,
      iconColor: '#e2e8f0',
      iconFontSize: '28px',
      pauseIcon: 'pause',
      hintIcon: 'lightbulb',
    },
    rewardScreen: {
      title: 'СТУПЕНЬ ПРОЙДЕНА',
      subtitle: 'Выбери награду',
      panelWidth: 700,
      panelHeight: 330,
      headerIcon: 'emoji_events',
      headerIconFontSize: '34px',
      headerIconOffsetY: -138,
      titleOffsetY: -96,
      titleFontSize: '32px',
      subtitleOffsetY: -60,
      subtitleFontSize: '16px',
      cardsOffsetY: 48,
      cardWidth: 180,
      cardHeight: 168,
      cardGap: 26,
      cardRadius: 20,
      iconFontSize: '50px',
      iconOffsetY: -20,
      iconTextOffsetY: 0,
      iconTextPadding: 8,
      cardTitleFontSize: '18px',
      cardTitleOffsetY: 50,
      extraLives: 1,
      speedMultiplier: 0.9,
      hintCharges: 1,
      hintDurationMs: 2500,
      hintColor: 0xfbbf24,
      hintPrompt: 'H — подсказка',
      touchHintPrompt: 'Подсказка',
      options: [
        {
          id: 'extraLife',
          icon: 'favorite',
          title: '+1 попытка',
          color: 0xf43f5e,
          hoverColor: 0xfb7185,
        },
        {
          id: 'slowDown',
          icon: 'speed',
          title: '−10% скорость',
          color: 0x06b6d4,
          hoverColor: 0x22d3ee,
        },
        {
          id: 'hint',
          icon: 'lightbulb',
          title: 'Подсказка',
          color: 0xf59e0b,
          hoverColor: 0xfbbf24,
        },
      ],
    },
    animations: {
      glowPulseScale: 1.1,
      glowPulseDurationMs: 2400,
      candidateFadeInDurationMs: 220,
      candidateFadeInStaggerMs: 45,
      heartsPulseScale: 1.15,
      heartsPulseDurationMs: 250,
    },
    startScreen: {
      title: 'НАЙДИ ОТТЕНОК',
      titleY: 130,
      titleFontSize: '60px',
      titleColor: '#ffffff',
      subtitle: 'Мини-игра на внимательность',
      subtitleY: 190,
      subtitleFontSize: '22px',
      subtitleColor: '#cbd5e1',
      rules: 'Найди круг, совпадающий по цвету с эталоном.\n15 уровней и 3 ступени: от 3 до 5 попаданий подряд.\nСо 2-й ступени каждый раунд ограничен таймером.\nНа 3-й ступени в раунде нужно найти 2 верных круга.\nПромах или таймер отнимают попытку — их 3 на ступень.\nНаграда за ступень: +жизнь, замедление или подсказка (H).',
      // Панель отцентрована между подзаголовком и кнопкой: отступы сверху и снизу равны.
      rulesY: 330,
      rulesPanelWidth: 640,
      rulesPanelHeight: 230,
      rulesFontSize: '20px',
      rulesColor: '#a5b4fc',
      rulesLineSpacing: 10,
      buttonText: 'ИГРАТЬ',
      buttonY: 500,
      buttonFontSize: '26px',
      buttonColor: '#ffffff',
      buttonWidth: 240,
      buttonHeight: 64,
      buttonRadius: 32,
      buttonBackground: 0x4f46e5,
      buttonHoverBackground: 0x6366f1,
      hint: 'ESC — пауза во время игры · Enter — начать · M — звук вкл/выкл',
      hintY: 560,
      hintFontSize: '16px',
      hintColor: '#64748b',
    },
    overlay: {
      color: 0x0f172a,
      alpha: 0.85,
    },
    pauseScreen: {
      title: 'ПАУЗА',
      titleFontSize: '64px',
      titleColor: '#ffffff',
      hint: 'Нажмите ESC, чтобы продолжить\nM — включить/выключить звук',
      hintFontSize: '24px',
      hintColor: '#cbd5e1',
      panel: {
        width: 440,
        height: 400,
        color: 0x1e293b,
        alpha: 0.95,
        radius: 20,
        strokeColor: 0x334155,
        strokeWidth: 2,
      },
    },
    resultScreen: {
      panelWidth: 520,
      panelHeight: 380,
      titleOffsetY: -100,
      titleFontSize: '52px',
      messageOffsetY: -20,
      messageFontSize: '24px',
      messageColor: '#e2e8f0',
      restartOffsetY: 60,
      restartFontSize: '22px',
      restartColor: '#ffffff',
      restartWidth: 260,
      restartHeight: 60,
      restartRadius: 30,
      restartBackground: 0x4f46e5,
      restartHoverBackground: 0x6366f1,
      menuOffsetY: 140,
      menuBackground: 0x1e293b,
      menuHoverBackground: 0x334155,
      winColor: '#4ade80',
      loseColor: '#f87171',
    },
  };

  // На телефонах интерфейс вертикальный: включаем портретную раскладку.
  const portrait = usePortraitLayout();
  if (portrait) {
    applyPortraitLayout(gameConfig);
  }
  const { width, height } = portrait ? PORTRAIT_SIZE : LANDSCAPE_SIZE;

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent,
    width,
    height,
    backgroundColor: '#0f172a',
    scene: [new MenuScene(gameConfig), new GameScene(gameConfig)],
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  };

  return new Phaser.Game(config);
}
