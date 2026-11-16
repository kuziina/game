import Phaser from 'phaser';
import { GameScene } from './GameScene';
import { MenuScene } from './MenuScene';
import type { AudioConfig } from './utils/audio';

export interface GameConfig {
  // Геймплей
  totalLevels: number;
  candidateCount: number;
  candidateRadius: number;
  baseSpeed: number;
  speedPerLevel: number;
  maxDelta: number;
  minDelta: number;
  playfield: { left: number; right: number; top: number; bottom: number };

  // Попытки
  maxWrongAttempts: number;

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

  // Фазы
  phase2Trigger: 'level' | 'time';
  phase2Level: number;
  phase2Time: number;
  phase2SpeedMultiplier: number;
  phase2RadiusMultiplier: number;
  phase2ExtraCandidates: number;

  // Интерфейс
  fontFamily: string;
  title: { text: string; y: number; fontSize: string; color: string };
  target: { y: number; radius: number; color: number };
  hint: { text: string; y: number; fontSize: string; color: string };
  levelText: { x: number; y: number; fontSize: string; color: string };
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
    rulesFontSize: string;
    rulesColor: string;
    buttonText: string;
    buttonY: number;
    buttonFontSize: string;
    buttonColor: string;
    buttonBackground: string;
    buttonHoverBackground: string;
    buttonPadding: { x: number; y: number };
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
    titleOffsetY: number;
    titleFontSize: string;
    messageOffsetY: number;
    messageFontSize: string;
    messageColor: string;
    restartOffsetY: number;
    restartFontSize: string;
    restartColor: string;
    restartBackground: string;
    restartPadding: { x: number; y: number };
    winColor: string;
    loseColor: string;
  };
}

export function createGame(parent: string): Phaser.Game {
  const gameConfig: GameConfig = {
    // Геймплей
    totalLevels: 10,
    candidateCount: 4,
    candidateRadius: 35,
    baseSpeed: 85,
    speedPerLevel: 15,
    maxDelta: 0.2,
    minDelta: 0.05,
    playfield: { left: 45, right: 915, top: 215, bottom: 545 },

    // Попытки
    maxWrongAttempts: 3,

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

    // Фазы
    // 'level' — фаза 2 начинается с уровня phase2Level, 'time' — через phase2Time секунд.
    phase2Trigger: 'level',
    phase2Level: 5,
    phase2Time: 30,
    phase2SpeedMultiplier: 1.2,
    phase2RadiusMultiplier: 0.8,
    phase2ExtraCandidates: 2,

    // Интерфейс
    fontFamily: 'system-ui, sans-serif',
    title: {
      text: 'НАЙДИ ОТТЕНОК',
      y: 34,
      fontSize: '30px',
      color: '#ffffff',
    },
    target: {
      y: 122,
      radius: 46,
      color: 0xffffff,
    },
    hint: {
      text: 'Кликни по кругу, который совпадает с эталоном',
      y: 182,
      fontSize: '18px',
      color: '#cbd5e1',
    },
    levelText: {
      x: 24,
      y: 20,
      fontSize: '22px',
      color: '#ffffff',
    },
    startScreen: {
      title: 'НАЙДИ ОТТЕНОК',
      titleY: 180,
      titleFontSize: '56px',
      titleColor: '#ffffff',
      subtitle: 'Мини-игра на внимательность к цвету',
      subtitleY: 240,
      subtitleFontSize: '22px',
      subtitleColor: '#cbd5e1',
      rules: 'Найди круг, совпадающий по цвету с эталоном.\n10 уровней: оттенки всё ближе, круги всё быстрее.\nОшибка отнимает попытку — их всего 3.',
      rulesY: 330,
      rulesFontSize: '19px',
      rulesColor: '#94a3b8',
      buttonText: 'ИГРАТЬ',
      buttonY: 455,
      buttonFontSize: '30px',
      buttonColor: '#ffffff',
      buttonBackground: '#2563eb',
      buttonHoverBackground: '#3b82f6',
      buttonPadding: { x: 28, y: 12 },
      hint: 'ESC — пауза во время игры · Enter — начать · M — звук вкл/выкл',
      hintY: 535,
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
        height: 240,
        color: 0x1e293b,
        alpha: 0.95,
        radius: 20,
        strokeColor: 0x334155,
        strokeWidth: 2,
      },
    },
    resultScreen: {
      titleOffsetY: -60,
      titleFontSize: '52px',
      messageOffsetY: 0,
      messageFontSize: '24px',
      messageColor: '#e2e8f0',
      restartOffsetY: 70,
      restartFontSize: '26px',
      restartColor: '#ffffff',
      restartBackground: '#2563eb',
      restartPadding: { x: 18, y: 10 },
      winColor: '#4ade80',
      loseColor: '#f87171',
    },
  };

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent,
    width: 960,
    height: 640,
    backgroundColor: '#0f172a',
    scene: [new MenuScene(gameConfig), new GameScene(gameConfig)],
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  };

  return new Phaser.Game(config);
}
