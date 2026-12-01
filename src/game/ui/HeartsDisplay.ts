import Phaser from 'phaser';

export interface HeartsOptions {
  max: number;
  size: number;
  spacing: number;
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

    const totalWidth = (options.max - 1) * options.spacing;
    for (let i = 0; i < options.max; i += 1) {
      const heart = scene.add
        .text(0, 0, 'favorite', {
          fontFamily: options.iconFontFamily,
          fontSize: `${options.size}px`,
          color: options.filledColor,
        })
        .setOrigin(0.5);
      heart.x = i * options.spacing - totalWidth / 2;
      this.hearts.push(heart);
      this.add(heart);
    }

    this.setLives(options.max);
    scene.add.existing(this);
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
