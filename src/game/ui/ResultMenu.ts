import { gsap } from 'gsap';
import Phaser from 'phaser';
import type { GameConfig } from '../config';
import { getGameAudio } from '../utils/audio';
import { PrimaryButton } from './PrimaryButton';
import { addPanel } from './visuals';

export class ResultMenu extends Phaser.GameObjects.Container {
  private readonly titleText: Phaser.GameObjects.Text;
  private readonly messageText: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    gameConfig: GameConfig,
    onRestart: () => void,
    onMenu: () => void,
  ) {
    super(scene, 0, 0);

    const { width, height } = scene.scale;
    const { fontFamily, overlay, resultScreen, theme, iconFontFamily } = gameConfig;

    this.add(
      scene.add.rectangle(width / 2, height / 2, width, height, overlay.color, overlay.alpha),
    );

    const panel = addPanel(
      scene,
      width / 2,
      height / 2,
      resultScreen.panelWidth,
      resultScreen.panelHeight,
      {
        color: theme.panel,
        alpha: 0.92,
        radius: theme.panelRadius,
        strokeColor: theme.panelStroke,
        strokeAlpha: 0.3,
      },
    );

    this.titleText = scene.add
      .text(width / 2, height / 2 + resultScreen.titleOffsetY, '', {
        fontFamily,
        fontSize: resultScreen.titleFontSize,
        color: resultScreen.winColor,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    this.messageText = scene.add
      .text(width / 2, height / 2 + resultScreen.messageOffsetY, '', {
        fontFamily,
        fontSize: resultScreen.messageFontSize,
        color: resultScreen.messageColor,
      })
      .setOrigin(0.5);

    const audio = getGameAudio(gameConfig.audio);

    const restartButton = new PrimaryButton(
      scene,
      width / 2,
      height / 2 + resultScreen.restartOffsetY,
      {
        label: 'Начать заново',
        fontFamily,
        fontSize: resultScreen.restartFontSize,
        width: resultScreen.restartWidth,
        height: resultScreen.restartHeight,
        radius: resultScreen.restartRadius,
        color: resultScreen.restartBackground,
        hoverColor: resultScreen.restartHoverBackground,
        textColor: resultScreen.restartColor,
        icon: 'restart_alt',
        iconFontFamily,
        audio,
        onClick: onRestart,
      },
    );

    const menuButton = new PrimaryButton(
      scene,
      width / 2,
      height / 2 + resultScreen.menuOffsetY,
      {
        label: 'В меню',
        fontFamily,
        fontSize: '20px',
        width: resultScreen.restartWidth,
        height: resultScreen.restartHeight - 4,
        radius: resultScreen.restartRadius,
        color: resultScreen.menuBackground,
        hoverColor: resultScreen.menuHoverBackground,
        textColor: resultScreen.messageColor,
        icon: 'home',
        iconFontFamily,
        audio,
        onClick: onMenu,
      },
    );

    this.add([panel, this.titleText, this.messageText, restartButton, menuButton]);

    this.setDepth(10);
    this.setVisible(false);
    scene.add.existing(this);
  }

  show(title: string, message: string, color: string): void {
    this.titleText.setText(title).setColor(color);
    this.messageText.setText(message);
    this.setVisible(true);
    this.setAlpha(0);
    gsap.to(this, { alpha: 1, duration: 0.22, ease: 'power2.out' });
  }

  hide(): void {
    this.setVisible(false);
  }
}
