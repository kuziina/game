import Phaser from 'phaser';
import type { GameConfig } from './config';
import { randomHsl, hslToColor, shiftHsl } from './utils/color';
import { getGameAudio, type GameAudio } from './utils/audio';
import { Candidate } from './objects/Candidate';
import { PauseMenu } from './ui/PauseMenu';
import { ResultMenu } from './ui/ResultMenu';

type GameState = 'menu' | 'playing' | 'paused' | 'won' | 'lost';

export class GameScene extends Phaser.Scene {
  private readonly gameConfig: GameConfig;
  private candidates: Candidate[] = [];
  private target!: Phaser.GameObjects.Arc;
  private levelText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private resultMenu!: ResultMenu;
  private state: GameState = 'menu';
  private inputLocked = false;
  private level = 1;
  private phase = 1;
  private lives = 3;
  private phase2Timer = 0;
  private phaseBarBg!: Phaser.GameObjects.Rectangle;
  private phaseBarFill!: Phaser.GameObjects.Rectangle;
  private phaseTimerText!: Phaser.GameObjects.Text;
  private pauseMenu!: PauseMenu;
  private audio!: GameAudio;

  constructor(gameConfig: GameConfig) {
    super('GameScene');
    this.gameConfig = gameConfig;
  }

  create(): void {
    this.resetState();

    this.audio = getGameAudio(this.gameConfig.audio);

    const { width, height } = this.scale;
    const { fontFamily, title, target, hint, levelText } = this.gameConfig;

    this.add
      .text(width / 2, title.y, title.text, {
        fontFamily,
        fontSize: title.fontSize,
        color: title.color,
      })
      .setOrigin(0.5);

    this.target = this.add.circle(width / 2, target.y, target.radius, target.color);

    this.add
      .text(width / 2, hint.y, hint.text, {
        fontFamily,
        fontSize: hint.fontSize,
        color: hint.color,
      })
      .setOrigin(0.5);

    this.levelText = this.add.text(levelText.x, levelText.y, '', {
      fontFamily,
      fontSize: levelText.fontSize,
      color: levelText.color,
    });

    this.livesText = this.add
      .text(width - levelText.x, levelText.y, '', {
        fontFamily,
        fontSize: levelText.fontSize,
        color: levelText.color,
      })
      .setOrigin(1, 0);

    this.resultMenu = new ResultMenu(this, this.gameConfig, () => this.scene.restart());

    this.pauseMenu = new PauseMenu(this, this.gameConfig);

    const barY = height - 24;
    const barHeight = 8;
    const barWidth = width - 40;

    this.phaseBarBg = this.add
      .rectangle(width / 2, barY, barWidth, barHeight, 0x1e293b)
      .setOrigin(0.5)
      .setDepth(2);

    this.phaseBarFill = this.add
      .rectangle(20, barY, barWidth, barHeight, 0x3b82f6)
      .setOrigin(0, 0.5)
      .setDepth(3);

    this.phaseTimerText = this.add
      .text(width / 2, barY - 18, '', {
        fontFamily,
        fontSize: '16px',
        color: '#93c5fd',
      })
      .setOrigin(0.5)
      .setDepth(2);


    this.input.keyboard?.on('keydown-ESC', () => this.togglePause());
    this.input.keyboard?.on('keydown-M', () => this.audio.toggleMute());

    // Звук в браузере доступен только после действия пользователя:
    // разблокируем синтезатор на первом клике или нажатии клавиши.
    this.input.once('pointerdown', () => this.startAudio());
    this.input.keyboard?.once('keydown', () => this.startAudio());

    this.generateLevel(this.level);
  }

  private resetState(): void {
    for (const candidate of this.candidates) {
      candidate.destroy();
    }
    this.candidates = [];

    this.level = 1;
    this.phase = 1;
    this.lives = this.gameConfig.maxWrongAttempts;
    this.phase2Timer = this.gameConfig.phase2Time * 1000;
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

  private generateLevel(level: number): void {
    this.state = 'playing';

    for (const candidate of this.candidates) {
      candidate.destroy();
    }
    this.candidates = [];

    const { totalLevels, candidateCount, candidateRadius, playfield, maxDelta, minDelta } = this.gameConfig;
    const radius = candidateRadius * (this.phase === 2 ? this.gameConfig.phase2RadiusMultiplier : 1);
    const count = candidateCount + (this.phase === 2 ? this.gameConfig.phase2ExtraCandidates : 0);

    this.levelText.setText(`Уровень ${level} / ${totalLevels}`);
    this.updateLivesText();

    const base = randomHsl();
    this.target.setFillStyle(hslToColor(base));

    const progress = (level - 1) / (totalLevels - 1);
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
      const total = phase2Time * 1000;
      ratio = total > 0 ? Math.max(0, this.phase2Timer / total) : 0;
      label = `До фазы 2: ${Math.ceil(this.phase2Timer / 1000)}с`;
    } else {
      ratio = Math.min(1, (this.level - 1) / (phase2Level - 1));
      label = `До фазы 2: ${phase2Level - this.level} ур.`;
    }

    this.phaseBarFill.setDisplaySize(this.phaseBarBg.width * ratio, this.phaseBarBg.height);
    this.phaseTimerText.setText(label);
  }

  private startPhase2(): void {
    this.phase = 2;
    this.audio.play('phase');
    this.updatePhaseBar();

    this.generateLevel(this.level);

    const banner = this.add
      .text(this.scale.width / 2, this.scale.height / 2, 'ФАЗА 2 НАЧАЛАСЬ!', {
        fontFamily: this.gameConfig.fontFamily,
        fontSize: '48px',
        color: '#f59e0b',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(10);

    this.tweens.add({
      targets: banner,
      alpha: 0,
      y: this.scale.height / 2 - 40,
      duration: 2000,
      ease: 'Sine.easeOut',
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

    if (candidate.correct) {
      this.handleCorrect(candidate);
      return;
    }

    this.handleWrong(candidate);
  }

  /** Попадание: анимация круга, пауза и только потом следующий уровень. */
  private handleCorrect(candidate: Candidate): void {
    const { feedback, totalLevels, resultScreen } = this.gameConfig;

    this.inputLocked = true;
    this.audio.play('correct');
    candidate.playCorrect(feedback.correctTweenMs);

    this.time.delayedCall(feedback.correctTweenMs + feedback.correctDelayMs, () => {
      this.inputLocked = false;

      if (this.level >= totalLevels) {
        this.finish('won', 'Победа!', `Все ${totalLevels} уровней пройдены!`, resultScreen.winColor);
        return;
      }

      this.level += 1;
      if (this.shouldStartPhase2()) {
        this.startPhase2();
      } else {
        this.generateLevel(this.level);
      }
    });
  }

  /** Промах: красная вспышка, тряска камеры, минус жизнь и блокировка ввода. */
  private handleWrong(candidate: Candidate): void {
    const { feedback, resultScreen } = this.gameConfig;

    this.audio.play('wrong');
    candidate.playWrongFlash(feedback.wrongFlashColor, feedback.wrongFlashMs);
    this.cameras.main.shake(feedback.shakeMs, feedback.shakeIntensity);

    this.lives -= 1;
    this.updateLivesText();

    if (this.lives <= 0) {
      this.finish('lost', 'Поражение', `Неверный оттенок на уровне ${this.level}.`, resultScreen.loseColor);
      return;
    }

    // Не даём случайному двойному клику отнять сразу две попытки.
    this.lockInput(feedback.wrongLockMs);

    this.tweens.add({
      targets: this.livesText,
      scale: { from: 1.4, to: 1 },
      duration: 250,
      ease: 'Sine.easeOut',
    });
  }

  private togglePause(): void {
    if (this.state === 'playing') {
      this.state = 'paused';
      // Останавливаем отложенные вызовы сцены: пауза между уровнями
      // не должна досчитываться под оверлеем и менять уровень «за паузой».
      this.time.paused = true;
      this.pauseMenu.show();
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.time.paused = false;
      this.pauseMenu.hide();
    }
  }

  private startAudio(): void {
    this.audio.unlock();
  }

  private updateLivesText(): void {
    this.livesText.setText(`Попытки: ${'❤'.repeat(Math.max(0, this.lives))}`);
  }

  private finish(outcome: 'won' | 'lost', title: string, message: string, color: string): void {
    this.state = outcome;
    this.audio.play(outcome === 'won' ? 'win' : 'lose');
    this.resultMenu.show(title, message, color);
  }
}
