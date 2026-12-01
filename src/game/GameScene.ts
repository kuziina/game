import Phaser from 'phaser';
import type { GameConfig } from './config';
import { randomHsl, hslToColor, shiftHsl } from './utils/color';
import { Candidate } from './objects/Candidate';
import { createAttemptId, getPlayerId, track } from './utils/analytics';
import { PauseMenu } from './ui/PauseMenu';
import { ResultMenu } from './ui/ResultMenu';

type GameState = 'playing' | 'paused' | 'won' | 'lost';

export class GameScene extends Phaser.Scene {
  private readonly gameConfig: GameConfig;
  private candidates: Candidate[] = [];
  private target!: Phaser.GameObjects.Arc;
  private levelText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private resultMenu!: ResultMenu;
  private state: GameState = 'playing';
  private level = 1;
  private phase = 1;
  private lives = 3;
  private firstClickSent = false;
  private lastResult: 'win' | 'lose' | null = null;
  private lastLevel = 1;
  private playerId = '';
  private attemptId = '';
  // private phase2Timer = 0; // таймер по времени (заменён переходом по уровню)
  private phaseBarBg!: Phaser.GameObjects.Rectangle;
  private phaseBarFill!: Phaser.GameObjects.Rectangle;
  private phaseTimerText!: Phaser.GameObjects.Text;
  private pauseMenu!: PauseMenu;

  constructor(gameConfig: GameConfig) {
    super('GameScene');
    this.gameConfig = gameConfig;
  }

  create(): void {
    this.level = 1;
    this.phase = 1;
    this.lives = this.gameConfig.maxWrongAttempts;
    this.state = 'playing';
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

    this.phase = 1;
    // this.phase2Timer = this.gameConfig.phase2Time * 1000; // таймер по времени (заменён переходом по уровню)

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

    this.generateLevel(this.level);
  }

  update(_time: number, delta: number): void {
    if (this.state !== 'playing') return;

    // Переход по времени (заменён переходом по уровню):
    // if (this.phase === 1) {
    //   this.phase2Timer -= delta;
    //   if (this.phase2Timer <= 0) {
    //     this.phase2Timer = 0;
    //     this.startPhase2();
    //   }
    //   this.updatePhaseBar();
    // }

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
      );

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

    const { phase2Level } = this.gameConfig;
    const ratio = Math.min(1, (this.level - 1) / (phase2Level - 1));
    this.phaseBarFill.setDisplaySize(this.phaseBarBg.width * ratio, this.phaseBarBg.height);
    this.phaseTimerText.setText(`До фазы 2: ${phase2Level - this.level} ур.`);

    // Старый вариант (по времени):
    // const total = this.gameConfig.phase2Time * 1000;
    // const ratio = Math.max(0, this.phase2Timer / total);
    // this.phaseBarFill.setDisplaySize(this.phaseBarBg.width * ratio, this.phaseBarBg.height);
    // this.phaseTimerText.setText(`До фазы 2: ${Math.ceil(this.phase2Timer / 1000)}с`);
  }

  private startPhase2(): void {
    this.phase = 2;
    this.updatePhaseBar();

    track('reach_phase_2', { attempt_id: this.attemptId, level: this.level });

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

  private handleCandidate(candidate: Candidate): void {
    if (this.state !== 'playing') return;

    if (!this.firstClickSent) {
      this.firstClickSent = true;
      track('first_click', { player_id: this.playerId, level: this.level });
    }

    const { totalLevels, resultScreen } = this.gameConfig;

    if (candidate.correct) {
      track('attempt_win', { level: this.level, phase: this.phase, lives_left: this.lives });

      if (this.level >= totalLevels) {
        this.finish('Победа!', `Все ${totalLevels} уровней пройдены!`, resultScreen.winColor);
      } else {
        this.level += 1;
        if (this.phase === 1 && this.level >= this.gameConfig.phase2Level) {
          this.startPhase2();
        } else {
          this.generateLevel(this.level);
        }
      }
    } else {
      this.lives -= 1;

      this.updateLivesText();

      if (this.lives <= 0) {
        this.finish('Поражение', `Неверный оттенок на уровне ${this.level}.`, resultScreen.loseColor);
        return;
      }

      this.updateLivesText();
      this.tweens.add({
        targets: this.livesText,
        scale: { from: 1.4, to: 1 },
        duration: 250,
        ease: 'Sine.easeOut',
      });
    }
  }

  private togglePause(): void {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.pauseMenu.show();
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.pauseMenu.hide();
    }
  }

  private updateLivesText(): void {
    this.livesText.setText(`Попытки: ${'❤'.repeat(Math.max(0, this.lives))}`);
  }

  private finish(title: string, message: string, color: string): void {
    this.state = title === 'Победа!' ? 'won' : 'lost';
    this.lastResult = this.state === 'won' ? 'win' : 'lose';
    this.lastLevel = this.level;

    track('attempt_finish', {
      result: this.lastResult,
      level: this.level,
      phase: this.phase,
    });

    this.resultMenu.show(title, message, color);
  }
}
