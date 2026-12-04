import Phaser from 'phaser';

export interface Playfield {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface HoverConfig {
  scale: number;
  durationMs: number;
}

export class Candidate {
  readonly shape: Phaser.GameObjects.Arc;
  readonly correct: boolean;

  private readonly scene: Phaser.Scene;
  private readonly baseColor: number;
  private readonly hover: HoverConfig;
  private vx: number;
  private vy: number;
  private hovered = false;
  private resolved = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    radius: number,
    color: number,
    correct: boolean,
    onClick: (candidate: Candidate) => void,
    hover: HoverConfig,
  ) {
    this.scene = scene;
    this.correct = correct;
    this.baseColor = color;
    this.hover = hover;

    this.shape = scene.add.circle(x, y, radius, color);
    // Тонкая светлая обводка отделяет круги от фона.
    this.shape.setStrokeStyle(2, 0xffffff, 0.16);
    this.shape.setInteractive({ useHandCursor: true });
    this.shape.on('pointerdown', () => onClick(this));
    this.shape.on('pointerover', () => this.setHovered(true));
    this.shape.on('pointerout', () => this.setHovered(false));

    let vx = Phaser.Math.FloatBetween(-1, 1);
    let vy = Phaser.Math.FloatBetween(-1, 1);
    const length = Math.hypot(vx, vy) || 1;
    this.vx = vx / length;
    this.vy = vy / length;
  }

  /** Попадание: круг растёт и растворяется. */
  playCorrect(durationMs: number): void {
    this.resolved = true;
    this.scene.tweens.killTweensOf(this.shape);
    this.shape.disableInteractive();

    this.scene.tweens.add({
      targets: this.shape,
      scale: 1.6,
      alpha: 0,
      duration: durationMs,
      ease: 'Sine.easeOut',
    });
  }

  /** Промах: короткая красная вспышка выбранного круга. */
  playWrongFlash(color: number, durationMs: number): void {
    this.resolved = true;
    this.scene.tweens.killTweensOf(this.shape);
    this.shape.setScale(1);
    this.shape.setAlpha(1);
    this.shape.setFillStyle(color);
    this.shape.setStrokeStyle(2, 0xffffff, 0.16);

    this.scene.time.delayedCall(durationMs, () => {
      if (this.shape.active) {
        this.shape.setFillStyle(this.baseColor);
      }
    });
  }

  /** Включает или выключает реакцию на курсор (например, на время паузы). */
  setInputEnabled(enabled: boolean): void {
    if (enabled) {
      if (this.resolved) return;
      this.shape.setInteractive({ useHandCursor: true });
      return;
    }

    this.shape.disableInteractive();
    // pointerout не придёт после отключения интерактивности, поэтому
    // сбрасываем подсветку вручную.
    this.setHovered(false);
  }

  /** Лёгкое увеличение круга под курсором. */
  private setHovered(hovered: boolean): void {
    if (this.resolved || this.hovered === hovered) return;
    this.hovered = hovered;
    this.shape.setStrokeStyle(2, 0xffffff, hovered ? 0.45 : 0.16);

    this.scene.tweens.add({
      targets: this.shape,
      scale: hovered ? this.hover.scale : 1,
      duration: this.hover.durationMs,
      ease: 'Sine.easeOut',
    });
  }

  update(deltaMs: number, speed: number, playfield: Playfield, radius: number): void {
    const seconds = deltaMs / 1000;

    this.shape.x += this.vx * speed * seconds;
    this.shape.y += this.vy * speed * seconds;

    if (this.shape.x < playfield.left + radius) {
      this.shape.x = playfield.left + radius;
      this.vx = Math.abs(this.vx);
    } else if (this.shape.x > playfield.right - radius) {
      this.shape.x = playfield.right - radius;
      this.vx = -Math.abs(this.vx);
    }

    if (this.shape.y < playfield.top + radius) {
      this.shape.y = playfield.top + radius;
      this.vy = Math.abs(this.vy);
    } else if (this.shape.y > playfield.bottom - radius) {
      this.shape.y = playfield.bottom - radius;
      this.vy = -Math.abs(this.vy);
    }
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.shape);
    this.shape.destroy();
  }
}