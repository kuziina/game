import Phaser from 'phaser';
import type { GameConfig, PhaseConfig, RewardId } from './config';
import { randomHsl, hslToColor, shiftHsl } from './utils/color';
import { getGameAudio, type GameAudio } from './utils/audio';
import { Candidate } from './objects/Candidate';
import { createAttemptId, getPlayerId, track } from './utils/analytics';
import { isTouchDevice } from './utils/device';
import { PauseMenu } from './ui/PauseMenu';
import { ResultMenu } from './ui/ResultMenu';
import { RewardMenu } from './ui/RewardMenu';
import { addBackdrop, addGlow, addPanel } from './ui/visuals';
import { HeartsDisplay } from './ui/HeartsDisplay';
import { IconButton } from './ui/IconButton';

type GameState = 'menu' | 'playing' | 'paused' | 'reward' | 'won' | 'lost';

export class GameScene extends Phaser.Scene {
  private readonly gameConfig: GameConfig;
  private candidates: Candidate[] = [];
  private target!: Phaser.GameObjects.Arc;
  private levelText!: Phaser.GameObjects.Text;
  private levelTotalText!: Phaser.GameObjects.Text;
  private difficultyText!: Phaser.GameObjects.Text;
  private seriesPips: Phaser.GameObjects.Arc[] = [];
  // Скруглённая полоса таймера раунда: показывается только на этапах с лимитом времени.
  private timerBar!: Phaser.GameObjects.Graphics;
  private timerBarX = 0;
  private timerBarY = 0;
  private timerBarWidth = 0;
  private timerBarHeight = 0;
  private timerBarRadius = 0;
  // Крупный отсчёт последних секунд.
  private timerCountdown!: Phaser.GameObjects.Text;
  private lastCountdownSeconds = -1;
  private roundTimeLimitMs = 0;
  private roundTimeLeftMs = 0;
  private hearts!: HeartsDisplay;
  private resultMenu!: ResultMenu;
  private state: GameState = 'menu';
  private inputLocked = false;
  private level = 1;
  // Сколько раундов текущего уровня уже закрыто попаданиями.
  private hitsInLevel = 0;
  // Инициализируется в resetState из первой фазы.
  private lives = 0;
  private firstClickSent = false;
  private lastResult: 'win' | 'lose' | null = null;
  private lastLevel = 1;
  private playerId = '';
  private attemptId = '';
  private pauseMenu!: PauseMenu;
  private rewardMenu!: RewardMenu;
  private hintPrompt!: Phaser.GameObjects.Text;
  // Подсказка под эталоном: на ступени «2 из N» показывает, сколько кругов найдено.
  private hintText!: Phaser.GameObjects.Text;
  // Сколько верных кругов уже найдено в текущем раунде.
  private correctFound = 0;
  private audio!: GameAudio;
  // Сенсорное устройство: на нём показываем экранные кнопки паузы и подсказки.
  private touch = false;
  private pauseButton?: IconButton;
  private hintButton?: IconButton;

  // Накопленные награды, выбранные между ступенями сложности.
  private bonusLives = 0;
  private speedMultiplier = 1;
  private hintCharges = 0;
  // Подсказка подсвечивает верный круг, пока он не сменится новым раундом.
  private hintTarget: Candidate | null = null;
  private hintRing: Phaser.GameObjects.Arc | null = null;
  // Фаза, в которую игрок перейдёт после выбора награды.
  private pendingPhase = 1;

  constructor(gameConfig: GameConfig) {
    super('GameScene');
    this.gameConfig = gameConfig;
  }

  create(): void {
    this.audio = getGameAudio(this.gameConfig.audio);
    this.touch = isTouchDevice();
    this.resetState();
    this.firstClickSent = false;
    this.playerId = getPlayerId();
    this.attemptId = createAttemptId();

    if (this.lastResult === 'lose') {
      track('retry_after_loss', {
        player_id: this.playerId,
        previous_result: 'lose',
        level: this.lastLevel,
      });
    }
    this.lastResult = null;

    const { width, height } = this.scale;
    const { fontFamily, title, target, hint, levelText, theme, hud, animations } = this.gameConfig;

    addBackdrop(this, width, height, {
      top: theme.backgroundTop,
      bottom: theme.backgroundBottom,
      glow: theme.glow,
    });

    this.add
      .text(width / 2, title.y, title.text, {
        fontFamily,
        fontSize: title.fontSize,
        color: title.color,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(2)
      .setShadow(title.shadowOffsetX, title.shadowOffsetY, title.shadowColor, title.shadowBlur, true, true);

    // Панель эталона привязана к target.y, чтобы блок двигался целиком.
    addPanel(this, width / 2, target.y + target.panelOffsetY, target.panelWidth, target.panelHeight, {
      color: theme.panel,
      alpha: theme.panelAlpha,
      radius: theme.panelRadius,
      strokeColor: theme.panelStroke,
      strokeAlpha: theme.panelStrokeAlpha,
    }).setDepth(1);

    const glow = addGlow(this, width / 2, target.y, target.radius, theme.accentGlow);
    for (const circle of glow) {
      circle.setDepth(1);
    }
    this.tweens.add({
      targets: glow,
      scale: animations.glowPulseScale,
      duration: animations.glowPulseDurationMs,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.target = this.add
      .circle(width / 2, target.y, target.radius, target.color)
      .setDepth(2)
      .setStrokeStyle(target.strokeWidth, target.strokeColor, target.strokeAlpha);

    this.hintText = this.add
      .text(width / 2, hint.y, hint.text, {
        fontFamily,
        fontSize: hint.fontSize,
        color: hint.color,
      })
      .setOrigin(0.5)
      .setDepth(2);

    const hudY = levelText.y + hud.offsetY;
    // Плашка шире: в ней теперь и уровень, и счётчик серии.
    const levelPillWidth = hud.levelPillWidth;
    const livesPillWidth = hud.livesPillWidth;
    const levelPillLeft = levelText.x;
    const hudPanel = {
      color: theme.panel,
      alpha: hud.panelAlpha,
      radius: hud.panelRadius,
      strokeColor: theme.panelStroke,
      strokeAlpha: hud.panelStrokeAlpha,
    };

    addPanel(
      this,
      levelPillLeft + levelPillWidth / 2,
      hudY,
      levelPillWidth,
      hud.pillHeight,
      hudPanel,
    ).setDepth(1);

    this.difficultyText = this.add
      .text(levelPillLeft + hud.levelTextOffsetX, hudY + hud.difficultyOffsetY, '', {
        fontFamily,
        fontSize: hud.difficultyFontSize,
        color: hud.difficultyColor,
      })
      .setOrigin(0, 0.5)
      .setDepth(2)
      .setLetterSpacing(hud.difficultyLetterSpacing);

    this.levelText = this.add
      .text(levelPillLeft + hud.levelTextOffsetX, hudY + hud.levelRowOffsetY, '', {
        fontFamily,
        fontSize: hud.levelFontSize,
        color: levelText.color,
        fontStyle: 'bold',
      })
      .setOrigin(0, 0.5)
      .setDepth(2);

    this.levelTotalText = this.add
      .text(0, hudY + hud.levelRowOffsetY, '', {
        fontFamily,
        fontSize: hud.levelTotalFontSize,
        color: hud.levelTotalColor,
      })
      .setOrigin(0, 0.5)
      .setDepth(2);

    // Точки серии: заполненные — уже найдено, полупрозрачные — ещё искать.
    const maxHits = Math.max(...this.gameConfig.phases.map((phase) => phase.hitsPerLevel));
    for (let i = 0; i < maxHits; i += 1) {
      this.seriesPips.push(
        this.add.circle(0, hudY, hud.seriesPipRadius, hud.seriesPipColor).setDepth(2).setVisible(false),
      );
    }

    // Полоса таймера раунда по нижнему краю экрана: скруглённая, перерисовывается по прогрессу.
    this.timerBarX = hud.timerBarMarginX;
    this.timerBarY = height - hud.timerBarBottomOffsetY;
    this.timerBarWidth = width - hud.timerBarMarginX * 2;
    this.timerBarHeight = hud.timerBarHeight;
    this.timerBarRadius = hud.timerBarRadius;
    this.timerBar = this.add.graphics().setDepth(3).setVisible(false);

    // Последние три секунды — крупный отсчёт по центру экрана.
    this.timerCountdown = this.add
      .text(width / 2, hud.timerCountdownOffsetY, '', {
        fontFamily,
        fontSize: hud.timerCountdownFontSize,
        color: hud.timerCountdownColor,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(5)
      .setAlpha(0.9)
      .setVisible(false);

    // Подпись о доступной подсказке: видна, пока у игрока есть заряд.
    this.hintPrompt = this.add
      .text(width / 2, height - hud.timerBarBottomOffsetY - 24, '', {
        fontFamily,
        fontSize: '14px',
        color: theme.accentText,
      })
      .setOrigin(0.5)
      .setDepth(3)
      .setVisible(false);

    const livesCenterX = width - levelText.x - livesPillWidth / 2;
    addPanel(this, livesCenterX, hudY, livesPillWidth, hud.pillHeight, hudPanel).setDepth(1);

    this.add
      .text(livesCenterX - livesPillWidth / 2 + hud.livesLabelOffsetX, hudY, hud.livesLabelText, {
        fontFamily,
        fontSize: hud.livesLabelFontSize,
        color: levelText.color,
      })
      .setOrigin(0, 0.5)
      .setDepth(2);

    this.hearts = new HeartsDisplay(this, livesCenterX + hud.heartsOffsetX, hudY + hud.heartsOffsetY, {
      max: this.getMaxLives(),
      size: hud.heartsSize,
      spacing: hud.heartsSpacing,
      padding: hud.heartsPadding,
      filledColor: theme.heart,
      emptyColor: theme.heartEmpty,
      iconFontFamily: this.gameConfig.iconFontFamily,
    }).setDepth(2);

    this.resultMenu = new ResultMenu(
      this,
      this.gameConfig,
      () => this.scene.restart(),
      () => this.scene.start('MenuScene'),
    );

    this.rewardMenu = new RewardMenu(this, this.gameConfig, (reward) => this.applyReward(reward));

    this.pauseMenu = new PauseMenu(
      this,
      this.gameConfig,
      () => this.togglePause(),
      () => this.scene.start('MenuScene'),
    );

    this.input.keyboard?.on('keydown-ESC', () => this.togglePause());
    this.input.keyboard?.on('keydown-M', () => this.audio.toggleMute());
    this.input.keyboard?.on('keydown-H', () => this.useHint());

    // Звук в браузере доступен только после действия пользователя:
    // разблокируем синтезатор на первом клике или нажатии клавиши.
    this.input.once('pointerdown', () => this.startAudio());
    this.input.keyboard?.once('keydown', () => this.startAudio());

    if (this.touch) {
      this.createTouchControls();
    }

    this.startRound();
    // В начале попытки игрок тоже видит номер и название первого этапа.
    this.showPhaseBanner(1);
    track('phase_start', {
      attempt_id: this.attemptId,
      phase: 1,
      level: this.level,
    });
  }

  /** Экранные кнопки паузы и подсказки для сенсорных устройств. */
  private createTouchControls(): void {
    const { width, height } = this.scale;
    const { touchControls, iconFontFamily } = this.gameConfig;
    const centerY = height - touchControls.buttonMargin - touchControls.buttonSize / 2;
    const buttonStyle = {
      iconFontFamily,
      iconFontSize: touchControls.iconFontSize,
      iconColor: touchControls.iconColor,
      size: touchControls.buttonSize,
      color: touchControls.buttonColor,
      hoverColor: touchControls.buttonHoverColor,
      strokeColor: touchControls.buttonStrokeColor,
      strokeAlpha: touchControls.buttonStrokeAlpha,
      audio: this.audio,
    };

    this.pauseButton = new IconButton(
      this,
      width - touchControls.buttonMargin - touchControls.buttonSize / 2,
      centerY,
      { ...buttonStyle, icon: touchControls.pauseIcon, onClick: () => this.togglePause() },
    ).setDepth(4);

    this.hintButton = new IconButton(
      this,
      touchControls.buttonMargin + touchControls.buttonSize / 2,
      centerY,
      { ...buttonStyle, icon: touchControls.hintIcon, onClick: () => this.useHint() },
    ).setDepth(4);

    this.updateTouchControls();
  }

  /** Показывает экранные кнопки только во время активного раунда. */
  private updateTouchControls(): void {
    const playing = this.state === 'playing';
    if (this.pauseButton) {
      this.pauseButton.setVisible(playing);
      this.pauseButton.setInputEnabled(playing);
    }
    if (this.hintButton) {
      const showHint = playing && this.hintCharges > 0;
      this.hintButton.setVisible(showHint);
      this.hintButton.setInputEnabled(showHint);
    }
  }

  private resetState(): void {
    for (const candidate of this.candidates) {
      candidate.destroy();
    }
    this.candidates = [];
    // Сцена переиспользуется при restart: старые точки уже уничтожены вместе со сценой.
    this.seriesPips = [];

    this.level = 1;
    this.hitsInLevel = 0;
    this.correctFound = 0;
    this.lives = this.getPhase().lives;
    // Награды действуют в рамках одной попытки и сбрасываются при рестарте.
    this.bonusLives = 0;
    this.speedMultiplier = 1;
    this.hintCharges = 0;
    this.hintTarget = null;
    this.hintRing = null;
    this.pendingPhase = 1;
    this.roundTimeLimitMs = 0;
    this.roundTimeLeftMs = 0;
    this.inputLocked = false;
    this.state = 'playing';
    // Таймеры сцены не сбрасываются при shutdown, поэтому снимаем паузу явно.
    this.time.paused = false;
  }

  update(_time: number, delta: number): void {
    if (this.state !== 'playing') return;

    // Таймер раунда: истёк — это промах, раунд перезапускается.
    if (this.roundTimeLimitMs > 0) {
      this.roundTimeLeftMs -= delta;
      if (this.roundTimeLeftMs <= 0) {
        this.roundTimeLeftMs = 0;
        this.updateTimerBar();
        this.handleTimeout();
        return;
      }
      this.updateTimerBar();
    }

    const phase = this.getPhase();
    const progress = this.getPhaseProgress();
    // Награда «−10% скорость» замедляет круги до конца попытки.
    const speed = Phaser.Math.Linear(phase.speedFrom, phase.speedTo, progress) * this.speedMultiplier;
    const playfield = this.getPlayfield();
    const { candidateRadius } = this.gameConfig;
    const radius = candidateRadius * phase.radiusMultiplier;

    for (const candidate of this.candidates) {
      candidate.update(delta, speed, playfield, radius);
    }

    // Кольцо подсказки следует за верным кругом, пока тот существует.
    if (this.hintRing && this.hintTarget) {
      if (!this.hintTarget.shape.active) {
        this.clearHint();
      } else {
        this.hintRing.setPosition(this.hintTarget.shape.x, this.hintTarget.shape.y);
      }
    }
  }

  // Раунд: тот же уровень, но новый набор цветов и позиций.
  private startRound(): void {
    this.state = 'playing';
    this.clearHint();
    this.correctFound = 0;

    for (const candidate of this.candidates) {
      candidate.destroy();
    }
    this.candidates = [];

    const phase = this.getPhase();
    const { candidateRadius } = this.gameConfig;
    const playfield = this.getPlayfield();
    const radius = candidateRadius * phase.radiusMultiplier;
    const count = phase.candidateCount;
    const correctCount = this.getCorrectCount();
    this.hintText.setText(phase.hintText ?? this.gameConfig.hint.text);
    this.updateHud();
    this.updateLivesText();
    this.updateHintPrompt();
    this.startRoundTimer(phase);

    const base = randomHsl();
    this.target.setFillStyle(hslToColor(base));

    const progress = this.getPhaseProgress();
    const delta = Phaser.Math.Linear(phase.deltaFrom, phase.deltaTo, progress);

    const { feedback } = this.gameConfig;
    const hover = { scale: feedback.hoverScale, durationMs: feedback.hoverTweenMs };

    for (let i = 0; i < count; i += 1) {
      const correct = i < correctCount;
      const color = correct ? base : shiftHsl(base, delta);

      const candidate = new Candidate(
        this,
        Phaser.Math.Between(playfield.left + radius, playfield.right - radius),
        Phaser.Math.Between(playfield.top + radius, playfield.bottom - radius),
        radius,
        hslToColor(color),
        correct,
        (item) => this.handleCandidate(item),
        hover,
      );

      // Тихий глухой отклик на наведение курсора.
      candidate.shape.on('pointerover', () => this.audio.play('hover'));

      // Круги проявляются по очереди — уровень не «включается» рывком.
      candidate.shape.setAlpha(0);
      this.tweens.add({
        targets: candidate.shape,
        alpha: 1,
        duration: this.gameConfig.animations.candidateFadeInDurationMs,
        delay: i * this.gameConfig.animations.candidateFadeInStaggerMs,
        ease: 'Sine.easeOut',
      });

      this.candidates.push(candidate);
    }
  }

  // Панель HUD: ступень сложности, уровень внутри ступени и точки серии.
  private updateHud(): void {
    const phase = this.getPhase();
    const { hud, levelText } = this.gameConfig;
    const hudY = levelText.y + hud.offsetY;
    const levelInPhase = this.level - phase.startLevel + 1;
    const levelsInPhase = phase.endLevel - phase.startLevel + 1;

    this.difficultyText.setText(`СТУПЕНЬ ${this.getPhaseNumber()} · ${phase.name}`);
    this.levelText.setText(`Уровень ${levelInPhase}`);
    this.levelTotalText.setText(`/ ${levelsInPhase}`);
    this.levelTotalText.setX(this.levelText.x + this.levelText.width + hud.levelTotalGap);

    const count = phase.hitsPerLevel;
    const right = levelText.x + hud.levelPillWidth - hud.seriesPipRightOffsetX;
    const left = this.levelTotalText.x + this.levelTotalText.width + hud.levelTotalGap * 2;
    const available = Math.max(0, right - left);
    // В третьей ступени точек 10: они сжимаются, чтобы не налезать на текст уровня.
    const spacing = count > 1 ? Math.min(hud.seriesPipSpacing, available / (count - 1)) : 0;
    const radius = Math.max(2, Math.min(hud.seriesPipRadius, spacing / 2 - 0.5));

    this.seriesPips.forEach((pip, index) => {
      const visible = index < count;
      pip.setVisible(visible);
      if (!visible) return;

      const offset = count - 1 - index;
      pip.setRadius(radius);
      pip.setPosition(right - offset * spacing, hudY);
      pip.setFillStyle(hud.seriesPipColor, index < this.hitsInLevel ? 1 : hud.seriesPipEmptyAlpha);
    });
  }

  // Вход в новую ступень сложности: попытки восстанавливаются, баннер объявляет смену правил.
  private enterPhase(phaseNumber: number): void {
    // Бонусные попытки из наград добавляются к штатному запасу ступени.
    this.lives = this.gameConfig.phases[phaseNumber - 1].lives + this.bonusLives;
    this.hearts.setMax(this.getMaxLives() + this.bonusLives);
    this.updateHeartsPosition();
    this.audio.play('phase');

    track('phase_start', {
      attempt_id: this.attemptId,
      phase: phaseNumber,
      level: this.level,
    });

    this.startRound();
    this.showPhaseBanner(phaseNumber);
  }

  private showPhaseBanner(phaseNumber: number): void {
    const bannerConfig = this.gameConfig.phaseBanner;
    const phase = this.gameConfig.phases[phaseNumber - 1];
    const banner = this.add
      .text(this.scale.width / 2, this.scale.height / 2, `СТУПЕНЬ ${phaseNumber} · ${phase.name}`, {
        fontFamily: this.gameConfig.fontFamily,
        fontSize: bannerConfig.fontSize,
        color: bannerConfig.color,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(10)
      .setShadow(0, bannerConfig.shadowOffsetY, bannerConfig.shadowColor, bannerConfig.shadowBlur, true, true);
    banner.setScale(bannerConfig.initialScale);

    this.tweens.add({
      targets: banner,
      scale: 1,
      duration: bannerConfig.scaleInDurationMs,
      ease: 'Back.easeOut',
    });

    this.tweens.add({
      targets: banner,
      alpha: 0,
      y: this.scale.height / 2 - bannerConfig.fadeOffsetY,
      delay: bannerConfig.fadeDelayMs,
      duration: bannerConfig.fadeDurationMs,
      ease: 'Sine.easeInOut',
      onComplete: () => banner.destroy(),
    });
  }

  private lockInput(durationMs: number): void {
    this.inputLocked = true;
    this.time.delayedCall(durationMs, () => {
      this.inputLocked = false;
    });
  }

  // Индекс текущей фазы (с 0) определяется по уровню — отдельного счётчика нет.
  private getPhaseIndex(): number {
    const { phases } = this.gameConfig;
    const index = phases.findIndex((phase) => this.level <= phase.endLevel);
    return index === -1 ? phases.length - 1 : index;
  }

  private getPhase(): PhaseConfig {
    return this.gameConfig.phases[this.getPhaseIndex()];
  }

  // Арена ступени: границы поля могут сужаться от этапа к этапу.
  private getPlayfield(): { left: number; right: number; top: number; bottom: number } {
    return this.getPhase().playfield ?? this.gameConfig.playfield;
  }

  // Сколько верных кругов нужно найти в раунде текущей ступени.
  private getCorrectCount(): number {
    return this.getPhase().correctCount ?? 1;
  }

  // На ступени «2 из N»: сколько верных кругов уже найдено в текущем раунде.
  private updateRoundHint(correctCount: number): void {
    this.hintText.setText(`Найден ${this.correctFound} из ${correctCount}`);
  }

  private getPhaseNumber(): number {
    return this.getPhaseIndex() + 1;
  }

  private getTotalLevels(): number {
    const { phases } = this.gameConfig;
    return phases[phases.length - 1].endLevel;
  }

  // Прогресс внутри фазы: 0 — первый уровень фазы, 1 — последний.
  private getPhaseProgress(): number {
    const phase = this.getPhase();
    const span = Math.max(1, phase.endLevel - phase.startLevel);
    return Phaser.Math.Clamp((this.level - phase.startLevel) / span, 0, 1);
  }

  private getMaxLives(): number {
    return Math.max(...this.gameConfig.phases.map((phase) => phase.lives));
  }

  private handleCandidate(candidate: Candidate): void {
    if (this.state !== 'playing' || this.inputLocked) return;

    // Первый клик в попытке — считаем один раз на прохождение.
    if (!this.firstClickSent) {
      this.firstClickSent = true;
      track('first_click', { player_id: this.playerId, level: this.level });
    }

    if (candidate.correct) {
      this.handleCorrect(candidate);
      return;
    }

    this.handleWrong(candidate);
  }

  /** Попадание: анимация круга, пауза и только потом следующий уровень. */
  private handleCorrect(candidate: Candidate): void {
    const { feedback } = this.gameConfig;

    // Верный круг найден — подсветка подсказки больше не нужна.
    this.clearHint();
    this.correctFound += 1;
    const correctCount = this.getCorrectCount();
    // На ступени «2 из N» раунд закрыт только после последнего верного круга.
    const roundComplete = this.correctFound >= correctCount;

    track('attempt_win', {
      level: this.level,
      phase: this.getPhaseNumber(),
      lives_left: this.lives,
      hits: this.hitsInLevel,
      correct: this.correctFound,
      correct_total: correctCount,
    });

    this.audio.play('correct');
    candidate.playCorrect(feedback.correctTweenMs);

    if (!roundComplete) {
      // Раунд продолжается: таймер идёт, игрок ищет оставшиеся верные круги.
      this.updateRoundHint(correctCount);
      return;
    }

    this.inputLocked = true;
    // Раунд закрыт — таймер больше не должен отнимать попытку.
    this.stopRoundTimer();

    this.time.delayedCall(feedback.correctTweenMs + feedback.correctDelayMs, () => {
      this.inputLocked = false;
      this.hitsInLevel += 1;

      // Серия не набрана — тот же уровень, новый набор цветов.
      if (this.hitsInLevel < this.getPhase().hitsPerLevel) {
        this.startRound();
        return;
      }

      this.advanceLevel();
    });
  }

  /** Серия попаданий закрыта: следующий уровень или победа. */
  private advanceLevel(): void {
    const { resultScreen } = this.gameConfig;
    const totalLevels = this.getTotalLevels();

    if (this.level >= totalLevels) {
      this.finish('won', 'Победа!', `Все ${totalLevels} уровней пройдены!`, resultScreen.winColor);
      return;
    }

    const previousPhase = this.getPhaseNumber();
    this.level += 1;
    this.hitsInLevel = 0;

    // Переход мог сменить фазу — тогда сначала предлагаем награду,
    // а объявление новой ступени происходит после выбора.
    if (this.getPhaseNumber() > previousPhase) {
      this.showRewardScreen(this.getPhaseNumber());
    } else {
      this.startRound();
    }
  }

  /** Между ступенями: игра замирает, игрок выбирает одну награду. */
  private showRewardScreen(nextPhase: number): void {
    this.state = 'reward';
    this.pendingPhase = nextPhase;
    this.stopRoundTimer();
    this.setCandidatesInputEnabled(false);
    this.hintPrompt.setVisible(false);
    this.rewardMenu.show();
    this.updateTouchControls();
  }

  /** Применение выбранной награды и переход в следующую ступень. */
  private applyReward(reward: RewardId): void {
    const { rewardScreen } = this.gameConfig;

    if (reward === 'extraLife') {
      this.bonusLives += rewardScreen.extraLives;
    } else if (reward === 'slowDown') {
      this.speedMultiplier *= rewardScreen.speedMultiplier;
    } else {
      this.hintCharges += rewardScreen.hintCharges;
    }

    track('reward_chosen', {
      reward,
      level: this.level,
      phase: this.pendingPhase,
    });

    this.rewardMenu.hide();
    this.state = 'playing';
    this.enterPhase(this.pendingPhase);
  }

  /** Разовая подсказка: подсвечивает верный круг на пару секунд. */
  private useHint(): void {
    if (this.state !== 'playing' || this.inputLocked || this.hintCharges <= 0) return;

    // На ступени «2 из N» подсказываем только ещё не найденный круг.
    const correct = this.candidates.find(
      (candidate) => candidate.correct && candidate.shape.input?.enabled,
    );
    if (!correct) return;

    this.hintCharges -= 1;
    this.updateHintPrompt();
    this.clearHint();

    const { hintColor, hintDurationMs } = this.gameConfig.rewardScreen;
    const ring = this.add
      .circle(correct.shape.x, correct.shape.y, correct.shape.radius + 12)
      .setStrokeStyle(4, hintColor, 1)
      .setDepth(4);

    this.hintTarget = correct;
    this.hintRing = ring;

    this.tweens.add({
      targets: ring,
      scale: 1.12,
      alpha: 0.5,
      duration: 480,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.time.delayedCall(hintDurationMs, () => {
      if (this.hintRing === ring) this.clearHint();
    });
  }

  private clearHint(): void {
    if (this.hintRing) {
      this.tweens.killTweensOf(this.hintRing);
      this.hintRing.destroy();
      this.hintRing = null;
    }
    this.hintTarget = null;
  }

  private updateHintPrompt(): void {
    const hasHint = this.hintCharges > 0;
    const prompt = this.touch
      ? this.gameConfig.rewardScreen.touchHintPrompt
      : this.gameConfig.rewardScreen.hintPrompt;
    this.hintPrompt
      .setText(`${prompt} (${this.hintCharges})`)
      .setVisible(hasHint && this.state === 'playing');
    this.updateTouchControls();
  }

  /** Промах: красная вспышка, тряска камеры, минус жизнь и блокировка ввода. */
  private handleWrong(candidate: Candidate): void {
    const { feedback, resultScreen } = this.gameConfig;

    this.audio.play('wrong');
    candidate.playWrongFlash(feedback.wrongFlashColor, feedback.wrongFlashMs);
    this.cameras.main.shake(feedback.shakeMs, feedback.shakeIntensity);

    this.lives -= 1;
    track('attempt_wrong', { level: this.level, phase: this.getPhaseNumber(), lives_left: this.lives });
    this.updateLivesText(true);

    if (this.lives <= 0) {
      this.finish('lost', 'Поражение', `Неверный оттенок на уровне ${this.level}.`, resultScreen.loseColor);
      return;
    }

    // Не даём случайному двойному клику отнять сразу две попытки.
    this.lockInput(feedback.wrongLockMs);

    this.tweens.add({
      targets: this.hearts,
      scale: { from: this.gameConfig.animations.heartsPulseScale, to: 1 },
      duration: this.gameConfig.animations.heartsPulseDurationMs,
      ease: 'Sine.easeOut',
    });
  }

  /** Запуск таймера раунда: на этапах без лимита полоса скрыта. */
  private startRoundTimer(phase: PhaseConfig): void {
    this.roundTimeLimitMs = phase.roundTimeLimitMs ?? 0;
    this.roundTimeLeftMs = this.roundTimeLimitMs;
    this.lastCountdownSeconds = -1;

    const visible = this.roundTimeLimitMs > 0;
    this.timerBar.setVisible(visible);
    this.timerCountdown.setVisible(false);
    if (visible) this.updateTimerBar();
  }

  private stopRoundTimer(): void {
    this.roundTimeLimitMs = 0;
    this.roundTimeLeftMs = 0;
    this.lastCountdownSeconds = -1;
    this.timerBar.setVisible(false);
    this.timerCountdown.setVisible(false);
  }

  private updateTimerBar(): void {
    const { hud } = this.gameConfig;
    const ratio =
      this.roundTimeLimitMs > 0 ? Phaser.Math.Clamp(this.roundTimeLeftMs / this.roundTimeLimitMs, 0, 1) : 0;
    const color = ratio <= hud.timerBarDangerThreshold ? hud.timerBarDangerColor : hud.timerBarFillColor;
    const top = this.timerBarY - this.timerBarHeight / 2;

    this.timerBar.clear();
    // Дорожка на всю ширину.
    this.timerBar.fillStyle(hud.timerBarTrackColor, hud.timerBarTrackAlpha);
    this.timerBar.fillRoundedRect(
      this.timerBarX,
      top,
      this.timerBarWidth,
      this.timerBarHeight,
      this.timerBarRadius,
    );
    // Заполнение: радиус уменьшается, чтобы короткий остаток не выглядел обрубком.
    const fillWidth = this.timerBarWidth * ratio;
    if (fillWidth > 0) {
      this.timerBar.fillStyle(color, 1);
      this.timerBar.fillRoundedRect(
        this.timerBarX,
        top,
        fillWidth,
        this.timerBarHeight,
        Math.min(this.timerBarRadius, fillWidth / 2),
      );
    }

    this.updateCountdown();
  }

  /** Последние три секунды показываются крупной цифрой с коротким «ударом» на каждой смене. */
  private updateCountdown(): void {
    const seconds = this.roundTimeLimitMs > 0 ? Math.ceil(this.roundTimeLeftMs / 1000) : 0;
    const visible = seconds > 0 && seconds <= 3;

    if (!visible) {
      if (this.lastCountdownSeconds !== -1) {
        this.lastCountdownSeconds = -1;
        this.timerCountdown.setVisible(false);
      }
      return;
    }

    if (seconds === this.lastCountdownSeconds) return;

    this.lastCountdownSeconds = seconds;
    this.timerCountdown.setText(`${seconds}`).setVisible(true);

    this.tweens.killTweensOf(this.timerCountdown);
    this.timerCountdown.setScale(1.4).setAlpha(0.95);
    this.tweens.add({
      targets: this.timerCountdown,
      scale: 1,
      duration: 260,
      ease: 'Back.easeOut',
    });
  }

  /** Время раунда вышло: минус попытка и новый набор кругов. */
  private handleTimeout(): void {
    const { feedback, resultScreen } = this.gameConfig;

    this.stopRoundTimer();
    this.audio.play('wrong');
    this.cameras.main.shake(feedback.shakeMs, feedback.shakeIntensity);

    this.lives -= 1;
    track('round_timeout', {
      level: this.level,
      phase: this.getPhaseNumber(),
      lives_left: this.lives,
    });
    this.updateLivesText(true);

    if (this.lives <= 0) {
      this.finish('lost', 'Поражение', `Время вышло на уровне ${this.level}.`, resultScreen.loseColor);
      return;
    }

    this.lockInput(feedback.wrongLockMs);
    this.time.delayedCall(feedback.wrongLockMs, () => this.startRound());
  }

  private togglePause(): void {
    if (this.state === 'playing') {
      this.audio.play('pause');
      this.state = 'paused';
      // Останавливаем отложенные вызовы сцены: пауза между уровнями
      // не должна досчитываться под оверлеем и менять уровень «за паузой».
      this.time.paused = true;
      // Круги не должны реагировать на курсор под оверлеем паузы.
      this.setCandidatesInputEnabled(false);
      this.pauseMenu.show();
      this.updateTouchControls();
    } else if (this.state === 'paused') {
      this.audio.play('resume');
      this.state = 'playing';
      this.time.paused = false;
      this.setCandidatesInputEnabled(true);
      this.pauseMenu.hide();
      this.updateTouchControls();
    }
  }

  private setCandidatesInputEnabled(enabled: boolean): void {
    for (const candidate of this.candidates) {
      candidate.setInputEnabled(enabled);
    }
  }

  private startAudio(): void {
    this.audio.unlock();
  }

  private updateLivesText(animateLoss = false): void {
    this.hearts.setLives(Math.max(0, this.lives), animateLoss);
  }

  // Ряд сердец растёт вправо, чтобы бонусные попытки не наезжали на подпись «Попытки:».
  private updateHeartsPosition(): void {
    const { hud, levelText } = this.gameConfig;
    const livesCenterX = this.scale.width - levelText.x - hud.livesPillWidth / 2;
    this.hearts.x = livesCenterX + hud.heartsOffsetX + (this.bonusLives * hud.heartsSpacing) / 2;
  }

  private finish(outcome: 'won' | 'lost', title: string, message: string, color: string): void {
    this.stopRoundTimer();
    this.clearHint();
    this.hintPrompt.setVisible(false);
    this.state = outcome;
    this.updateTouchControls();
    this.lastResult = outcome === 'won' ? 'win' : 'lose';
    this.lastLevel = this.level;
    this.audio.play(outcome === 'won' ? 'win' : 'lose');

    track('attempt_finish', {
      result: this.lastResult,
      level: this.level,
      phase: this.getPhaseNumber(),
    });

    this.resultMenu.show(title, message, color);
  }
}
