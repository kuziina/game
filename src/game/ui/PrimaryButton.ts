import { gsap } from 'gsap';
import Phaser from 'phaser';
import type { GameAudio } from '../utils/audio';

export interface PrimaryButtonOptions {
  label: string;
  fontFamily: string;
  fontSize: string;
  width: number;
  height: number;
  radius: number;
  color: number;
  hoverColor: number;
  textColor: string;
  icon?: string;
  iconFontFamily?: string;
  /** Звук интерфейса: наведение и нажатие озвучиваются автоматически. */
  audio?: GameAudio;
  onClick: () => void;
}

/** Кнопка с закруглением, тенью, иконкой и анимацией наведения через GSAP. */
export class PrimaryButton extends Phaser.GameObjects.Container {
  private readonly background: Phaser.GameObjects.Graphics;
  private readonly options: PrimaryButtonOptions;

  constructor(scene: Phaser.Scene, x: number, y: number, options: PrimaryButtonOptions) {
    super(scene, x, y);
    this.options = options;

    scene.add.existing(this);

    this.background = scene.add.graphics();
    this.draw(options.color);

    const label = scene.add
      .text(0, 0, options.label, {
        fontFamily: options.fontFamily,
        fontSize: options.fontSize,
        color: options.textColor,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const hitZone = scene.add
      .rectangle(0, 0, options.width, options.height, 0x000000, 0)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    hitZone.on('pointerover', () => this.setHovered(true));
    hitZone.on('pointerout', () => this.setHovered(false));
    hitZone.on('pointerdown', () => this.press());

    this.add([this.background, label, hitZone]);
    this.setSize(options.width, options.height);
  }

  private setHovered(hovered: boolean): void {
    if (hovered) {
      this.options.audio?.play('hover');
    }
    this.draw(hovered ? this.options.hoverColor : this.options.color);
    gsap.to(this, {
      scale: hovered ? 1.04 : 1,
      duration: 0.18,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }

  private press(): void {
    this.options.audio?.play('click');
    gsap.to(this, {
      scale: 0.97,
      duration: 0.09,
      yoyo: true,
      repeat: 1,
      ease: 'power1.inOut',
      onComplete: () => this.options.onClick(),
    });
  }

  private draw(color: number): void {
    const { width, height, radius } = this.options;
    const left = -width / 2;
    const top = -height / 2;

    this.background.clear();
    this.background.fillStyle(0x000000, 0.35);
    this.background.fillRoundedRect(left, top + 8, width, height, radius);
    this.background.fillStyle(color, 1);
    this.background.fillRoundedRect(left, top, width, height, radius);
    this.background.fillStyle(0xffffff, 0.1);
    this.background.fillRoundedRect(left + 2, top + 2, width - 4, height / 2 - 2, {
      tl: radius,
      tr: radius,
      bl: 0,
      br: 0,
    });
    this.background.lineStyle(1, 0xffffff, 0.22);
    this.background.strokeRoundedRect(left, top, width, height, radius);
  }
}
