import Phaser from 'phaser';

export interface HeartsOptions {
  max: number;
  size: number;
  spacing: number;
  // Внутренний отступ текста: не даёт обрезать верх глифа Material Icons.
  padding: number;
  filledColor: string;
  emptyColor: string;
  iconFontFamily: string;
}

/** Ряд сердечек-попыток на готовых иконках Material Icons. */
export class HeartsDisplay extends Phaser.GameObjects.Container {
  private readonly hearts: Phaser.GameObjects.Text[] = [];
  private readonly options: HeartsOptions;

  constructor(scene: Phaser.Scene, x: number, y: number, options: HeartsOptions) {
    super(scene, x, y);
    this.options = options;

    this.setMax(options.max);
    this.setLives(options.max);
    scene.add.existing(this);
  }

  /** Добавляет или убирает сердца, когда наградой выдаётся бонусная попытка. */
  setMax(max: number): void {
    while (this.hearts.length < max) {
      const padding = this.options.padding;
      const heart = this.scene.add
        .text(0, 0, 'favorite', {
          fontFamily: this.options.iconFontFamily,
          fontSize: `${this.options.size}px`,
          color: this.options.filledColor,
        })
        .setOrigin(0.5, 0.5)
        .setPadding(padding, padding, padding, padding);
      this.hearts.push(heart);
      this.add(heart);
    }

    while (this.hearts.length > max) {
      this.hearts.pop()?.destroy();
    }

    this.options.max = max;
    this.layout();
  }

  private layout(): void {
    const totalWidth = (this.hearts.length - 1) * this.options.spacing;
    this.hearts.forEach((heart, index) => {
      heart.x = index * this.options.spacing - totalWidth / 2;
    });
  }

  /** animateLoss подсвечивает именно потерянное сердце. */
  setLives(lives: number, animateLoss = false): void {
    this.hearts.forEach((heart, index) => {
      const filled = index < lives;
      heart.setText(filled ? 'favorite' : 'favorite_border');
      heart.setColor(filled ? this.options.filledColor : this.options.emptyColor);

      if (animateLoss && index === lives) {
        heart.setScale(1);
        heart.setAlpha(1);
        this.scene.tweens.add({
          targets: heart,
          scale: 1.4,
          alpha: 0.4,
          duration: 160,
          yoyo: true,
          ease: 'Sine.easeOut',
          onComplete: () => heart.setAlpha(1),
        });
      }
    });
  }
}
