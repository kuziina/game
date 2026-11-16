import { gsap } from 'gsap';
import Phaser from 'phaser';
import type { GameConfig } from '../config';
import { getGameAudio } from '../utils/audio';
import { PrimaryButton } from './PrimaryButton';
import { addPanel } from './visuals';

export class PauseMenu extends Phaser.GameObjects.Container {
  private readonly titleText: Phaser.GameObjects.Text;
  private readonly hintText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, gameConfig: GameConfig, onMenu: () => void) {
    super(scene, 0, 0);

    const { width, height } = scene.scale;
    const { fontFamily, overlay, pauseScreen, theme, iconFontFamily } = gameConfig;

    this.add(
      scene.add.rectangle(width / 2, height / 2, width, height, overlay.color, overlay.alpha),
    );

    const panel = addPanel(scene, width / 2, height / 2, pauseScreen.panel.width, pauseScreen.panel.height, {
      color: pauseScreen.panel.color,
      alpha: pauseScreen.panel.alpha,
      radius: pauseScreen.panel.radius,
      strokeColor: pauseScreen.panel.strokeColor,
      strokeAlpha: 0.5,
      strokeWidth: pauseScreen.panel.strokeWidth,
    });

    // Готовая иконка паузы из Material Icons.
    const icon = scene.add
      .text(width / 2, height / 2 - 120, 'pause', {
        fontFamily: iconFontFamily,
        fontSize: '48px',
        color: theme.accentText,
      })
      .setOrigin(0.5);

    this.titleText = scene.add
      .text(width / 2, height / 2 - 64, pauseScreen.title, {
        fontFamily,
        fontSize: pauseScreen.titleFontSize,
        color: pauseScreen.titleColor,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    this.hintText = scene.add
      .text(width / 2, height / 2 + 10, pauseScreen.hint, {
        fontFamily,
        fontSize: pauseScreen.hintFontSize,
        color: pauseScreen.hintColor,
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5);

    const audio = getGameAudio(gameConfig.audio);
    const menuButton = new PrimaryButton(scene, width / 2, height / 2 + 100, {
      label: 'В меню',
      fontFamily,
      fontSize: '18px',
      width: 200,
      height: 48,
      radius: 24,
      color: 0x1e293b,
      hoverColor: 0x334155,
      textColor: '#e2e8f0',
      icon: 'home',
      iconFontFamily,
      audio,
      onClick: onMenu,
    });

    this.add([panel, icon, this.titleText, this.hintText, menuButton]);

    this.setDepth(5);
    this.setVisible(false);
    scene.add.existing(this);
  }

  show(): void {
    this.setVisible(true);
    this.setAlpha(0);
    gsap.to(this, { alpha: 1, duration: 0.18, ease: 'power2.out' });
  }

  hide(): void {
    this.setVisible(false);
  }
}
