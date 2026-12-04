import { gsap } from 'gsap';
import Phaser from 'phaser';
import type { GameAudio } from '../utils/audio';

export interface IconButtonOptions {
  icon: string;
  iconFontFamily: string;
  iconFontSize: string;
  iconColor: string;
  // Диаметр кнопки: по нему строится круглая зона нажатия.
  size: number;
  color: number;
  hoverColor: number;
  strokeColor: number;
  strokeAlpha: number;
  audio?: GameAudio;
  onClick: () => void;
}

/** Круглая кнопка с иконкой Material Icons для экранного управления. */
export class IconButton extends Phaser.GameObjects.Container {
  private readonly background: Phaser.GameObjects.Graphics;
  private readonly iconText: Phaser.GameObjects.Text;
  private readonly hitZone: Phaser.GameObjects.Arc;
  private readonly options: IconButtonOptions;

  constructor(scene: Phaser.Scene, x: number, y: number, options: IconButtonOptions) {
    super(scene, x, y);
    this.options = options;
    scene.add.existing(this);

    this.background = scene.add.graphics();
    this.draw(options.color);

    this.iconText = scene.add
      .text(0, 0, options.icon, {
        fontFamily: options.iconFontFamily,
        fontSize: options.iconFontSize,
        color: options.iconColor,
      })
      .setOrigin(0.5, 0.5)
      // Без отступа Phaser обрезает верх глифа Material Icons по границам текста.
      .setPadding(6, 6, 6, 6);

    this.hitZone = scene.add
      .circle(0, 0, options.size / 2, 0x000000, 0)
      .setInteractive({ useHandCursor: true });

    this.hitZone.on('pointerover', () => this.setHovered(true));
    this.hitZone.on('pointerout', () => this.setHovered(false));
    this.hitZone.on('pointerdown', () => this.press());
    this.hitZone.on('pointerup', () => this.options.onClick());

    this.add([this.background, this.iconText, this.hitZone]);
    this.setSize(options.size, options.size);
  }

  /** Меняет иконку, например на переключателе звука. */
  setIcon(icon: string): void {
    this.iconText.setText(icon);
  }

  /** Включает или выключает реакцию на нажатие (например, на время паузы). */
  setInputEnabled(enabled: boolean): void {
    if (enabled) {
      this.hitZone.setInteractive({ useHandCursor: true });
    } else {
      this.hitZone.disableInteractive();
      this.setHovered(false);
    }
  }

  private setHovered(hovered: boolean): void {
    if (hovered) {
      this.options.audio?.play('hover');
    }
    this.draw(hovered ? this.options.hoverColor : this.options.color);
    gsap.to(this, {
      scale: hovered ? 1.06 : 1,
      duration: 0.16,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }

  private press(): void {
    this.options.audio?.play('click');
    gsap.to(this, {
      scale: 0.92,
      duration: 0.09,
      yoyo: true,
      repeat: 1,
      ease: 'power1.inOut',
    });
  }

  private draw(color: number): void {
    const radius = this.options.size / 2;
    this.background.clear();
    this.background.fillStyle(0x000000, 0.35);
    this.background.fillCircle(0, 3, radius);
    this.background.fillStyle(color, 1);
    this.background.fillCircle(0, 0, radius);
    this.background.lineStyle(1, this.options.strokeColor, this.options.strokeAlpha);
    this.background.strokeCircle(0, 0, radius);
  }
}
