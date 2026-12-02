import Phaser from 'phaser';
import type { GameConfig } from './config';
import { randomHsl, hslToColor, shiftHsl } from './utils/color';
import { getGameAudio, type GameAudio } from './utils/audio';
import { Candidate } from './objects/Candidate';
import { createAttemptId, getPlayerId, track } from './utils/analytics';
import { PauseMenu } from './ui/PauseMenu';
import { ResultMenu } from './ui/ResultMenu';
import { addBackdrop, addGlow, addPanel } from './ui/visuals';
import { HeartsDisplay } from './ui/HeartsDisplay';

type GameState = 'menu' | 'playing' | 'paused' | 'won' | 'lost';

export class GameScene extends Phaser.Scene {
  private readonly gameConfig: GameConfig;
  private candidates: Candidate[] = [];
  private target!: Phaser.GameObjects.Arc;
  private levelText!: Phaser.GameObjects.Text;
  private hearts!: HeartsDisplay;
  private resultMenu!: ResultMenu;
  private state: GameState = 'menu';
  private inputLocked = false;
  private level = 1;
  // Сколько раундов текущего уровня уже закрыто попаданиями.
  private hitsInLevel = 0;
  private phase = 1;
  // Инициализируется в resetState из maxWrongAttempts.
  private lives = 0;
  private firstClickSent = false;
  private lastResult: 'win' | 'lose' | null = null;
  private lastLevel = 1;
  private playerId = '';
  private attemptId = '';
  private phase2Timer = 0;
  private phaseBar = { x: 0, y: 0, width: 0, height: 0 };
  private phaseBarBg!: Phaser.GameObjects.Graphics;
  private phaseBarFill!: Phaser.GameObjects.Graphics;
  private phaseTimerText!: Phaser.GameObjects.Text;
  private pauseMenu!: PauseMenu;
  private audio!: GameAudio;

  constructor(gameConfig: GameConfig) {
    super('GameScene');
    this.gameConfig = gameConfig;
  }

  create(): void {
    this.audio = getGameAudio(this.gameConfig.audio);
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
    const { fontFamily, title, target, hint, levelText, theme, hud, phaseBar, animations } =
      this.gameConfig;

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

    this.add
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

    this.levelText = this.add
      .text(levelPillLeft + hud.levelTextOffsetX, hudY, '', {
        fontFamily,
        fontSize: hud.levelFontSize,
        color: levelText.color,
      })
      .setOrigin(0, 0.5)
      .setDepth(2);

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
      max: this.gameConfig.maxWrongAttempts,
      size: hud.heartsSize,
      spacing: hud.heartsSpacing,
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

    this.pauseMenu = new PauseMenu(this, this.gameConfig, () => this.scene.start('MenuScene'));

    const barY = height - phaseBar.bottomMargin;
    const barHeight = phaseBar.height;
    const barWidth = width - phaseBar.sideMargin * 2;
    const barX = (width - barWidth) / 2;
    this.phaseBar = { x: barX, y: barY, width: barWidth, height: barHeight };

    this.phaseBarBg = this.add.graphics().setDepth(2);
    this.phaseBarBg.fillStyle(phaseBar.backgroundColor, phaseBar.backgroundAlpha);
    this.phaseBarBg.fillRoundedRect(barX, barY - barHeight / 2, barWidth, barHeight, barHeight / 2);
    this.phaseBarBg.lineStyle(phaseBar.strokeWidth, theme.panelStroke, phaseBar.strokeAlpha);
    this.phaseBarBg.strokeRoundedRect(
      barX,
      barY - barHeight / 2,
      barWidth,
      barHeight,
      barHeight / 2,
    );

    this.phaseBarFill = this.add.graphics().setDepth(3);

    this.phaseTimerText = this.add
      .text(width / 2, barY - phaseBar.labelOffsetY, '', {
        fontFamily,
        fontSize: phaseBar.labelFontSize,
        color: phaseBar.labelColor,
      })
      .setOrigin(0.5)
      .setDepth(2);


    this.input.keyboard?.on('keydown-ESC', () => this.togglePause());
    this.input.keyboard?.on('keydown-M', () => this.audio.toggleMute());

    // Звук в браузере доступен только после действия пользователя:
    // разблокируем синтезатор на первом клике или нажатии клавиши.
    this.input.once('pointerdown', () => this.startAudio());
    this.input.keyboard?.once('keydown', () => this.startAudio());

    this.startRound();
  }

  private resetState(): void {
    for (const candidate of this.candidates) {
      candidate.destroy();
    }
    this.candidates = [];

    this.level = 1;
    this.hitsInLevel = 0;
    this.phase = 1;
    this.lives = this.gameConfig.maxWrongAttempts;
    this.phase2Timer = this.gameConfig.phase2Time * this.gameConfig.msPerSecond;
    this.inputLocked = false;
    this.state = 'playing';
    // Таймеры сцены не сбрасываются при shutdown, поэтому снимаем паузу явно.
    this.time.paused = false;
  }

  update(_time: number, delta: number): void {
    if (this.state !== 'playing') return;

    // Фаза 2 по времени: работает, если в конфиге выбран режим 'time'.
    if (this.phase === 1 && this.gameConfig.phase2Trigger === 'time') {
      this.phase2Timer -= delta;
      if (this.phase2Timer <= 0) {
        this.phase2Timer = 0;
        this.startPhase2();
      }
      this.updatePhaseBar();
    }

    const speed =
      (this.gameConfig.baseSpeed + (this.level - 1) * this.gameConfig.speedPerLevel) *
      (this.phase === 2 ? this.gameConfig.phase2SpeedMultiplier : 1);
    const { playfield, candidateRadius } = this.gameConfig;
    const radius = candidateRadius * (this.phase === 2 ? this.gameConfig.phase2RadiusMultiplier : 1);

    for (const candidate of this.candidates) {
      candidate.update(delta, speed, playfield, radius);
    }
  }

  // Раунд: тот же уровень, но новый набор цветов и позиций.
  private startRound(): void {
    this.state = 'playing';

    for (const candidate of this.candidates) {
      candidate.destroy();
    }
    this.candidates = [];

    const { totalLevels, hitsPerLevel, candidateCount, candidateRadius, playfield, maxDelta, minDelta } =
      this.gameConfig;
    const radius = candidateRadius * (this.phase === 2 ? this.gameConfig.phase2RadiusMultiplier : 1);
    const count = candidateCount + (this.phase === 2 ? this.gameConfig.phase2ExtraCandidates : 0);

    this.levelText.setText(
      `Уровень ${this.level} / ${totalLevels} · серия ${this.hitsInLevel + 1}/${hitsPerLevel}`,
    );
    this.updateLivesText();

    const base = randomHsl();
    this.target.setFillStyle(hslToColor(base));

    const progress = (this.level - 1) / (totalLevels - 1);
    const delta = maxDelta - (maxDelta - minDelta) * progress;

    const { feedback } = this.gameConfig;
    const hover = { scale: feedback.hoverScale, durationMs: feedback.hoverTweenMs };

    for (let i = 0; i < count; i += 1) {
      const correct = i === 0;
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

    this.updatePhaseBar();
  }

  private updatePhaseBar(): void {
    if (this.phase === 2) {
      this.phaseBarBg.setVisible(false);
      this.phaseBarFill.setVisible(false);
      this.phaseTimerText.setVisible(false);
      return;
    }

    const { phase2Trigger, phase2Level, phase2Time } = this.gameConfig;
    let ratio: number;
    let label: string;

    if (phase2Trigger === 'time') {
      const total = phase2Time * this.gameConfig.msPerSecond;
      ratio = total > 0 ? Math.max(0, this.phase2Timer / total) : 0;
      label = `До фазы 2: ${Math.ceil(this.phase2Timer / this.gameConfig.msPerSecond)}с`;
    } else {
      ratio = Math.min(1, (this.level - 1) / (phase2Level - 1));
      label = `До фазы 2: ${phase2Level - this.level} ур.`;
    }

    const { x, y, width, height } = this.phaseBar;
    this.phaseBarFill.clear();
    if (ratio > 0) {
      this.phaseBarFill.fillStyle(this.gameConfig.theme.accent, 1);
      this.phaseBarFill.fillRoundedRect(
        x,
        y - height / 2,
        Math.max(height, width * ratio),
        height,
        height / 2,
      );
    }
    this.phaseTimerText.setText(label);
  }

  private startPhase2(): void {
    this.phase = 2;
    this.audio.play('phase');
    this.updatePhaseBar();

    track('reach_phase_2', { attempt_id: this.attemptId, level: this.level });

    this.startRound();

    const bannerConfig = this.gameConfig.phase2Banner;
    const banner = this.add
      .text(this.scale.width / 2, this.scale.height / 2, bannerConfig.text, {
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

  // Фаза 2 стартует по уровню, если в конфиге выбран режим 'level'.
  private shouldStartPhase2(): boolean {
    if (this.phase === 2) return false;
    if (this.gameConfig.phase2Trigger !== 'level') return false;
    return this.level >= this.gameConfig.phase2Level;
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

    this.hitsInLevel += 1;

    track('attempt_win', {
      level: this.level,
      phase: this.phase,
      lives_left: this.lives,
      hits: this.hitsInLevel,
    });

    this.inputLocked = true;
    this.audio.play('correct');
    candidate.playCorrect(feedback.correctTweenMs);

    this.time.delayedCall(feedback.correctTweenMs + feedback.correctDelayMs, () => {
      this.inputLocked = false;

      // Серия не набрана — тот же уровень, новый набор цветов.
      if (this.hitsInLevel < this.gameConfig.hitsPerLevel) {
        this.startRound();
        return;
      }

      this.advanceLevel();
    });
  }

  /** Серия попаданий закрыта: следующий уровень или победа. */
  private advanceLevel(): void {
    const { totalLevels, resultScreen } = this.gameConfig;

    if (this.level >= totalLevels) {
      this.finish('won', 'Победа!', `Все ${totalLevels} уровней пройдены!`, resultScreen.winColor);
      return;
    }

    this.level += 1;
    this.hitsInLevel = 0;

    if (this.shouldStartPhase2()) {
      this.startPhase2();
    } else {
      this.startRound();
    }
  }

  /** Промах: красная вспышка, тряска камеры, минус жизнь и блокировка ввода. */
  private handleWrong(candidate: Candidate): void {
    const { feedback, resultScreen } = this.gameConfig;

    this.audio.play('wrong');
    candidate.playWrongFlash(feedback.wrongFlashColor, feedback.wrongFlashMs);
    this.cameras.main.shake(feedback.shakeMs, feedback.shakeIntensity);

    this.lives -= 1;
    track('attempt_wrong', { level: this.level, phase: this.phase, lives_left: this.lives });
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
    } else if (this.state === 'paused') {
      this.audio.play('resume');
      this.state = 'playing';
      this.time.paused = false;
      this.setCandidatesInputEnabled(true);
      this.pauseMenu.hide();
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

  private finish(outcome: 'won' | 'lost', title: string, message: string, color: string): void {
    this.state = outcome;
    this.lastResult = outcome === 'won' ? 'win' : 'lose';
    this.lastLevel = this.level;
    this.audio.play(outcome === 'won' ? 'win' : 'lose');

    track('attempt_finish', {
      result: this.lastResult,
      level: this.level,
      phase: this.phase,
    });

    this.resultMenu.show(title, message, color);
  }
}
