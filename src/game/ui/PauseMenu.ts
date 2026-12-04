import { gsap } from 'gsap';
import Phaser from 'phaser';
import type { GameConfig } from '../config';
import { getGameAudio } from '../utils/audio';
import { isTouchDevice } from '../utils/device';
import { IconButton } from './IconButton';
import { PrimaryButton } from './PrimaryButton';
import { addPanel } from './visuals';

export class PauseMenu extends Phaser.GameObjects.Container {
  private readonly titleText: Phaser.GameObjects.Text;
  private readonly hintText: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    gameConfig: GameConfig,
    onResume: () => void,
    onMenu: () => void,
  ) {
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

    const touch = isTouchDevice();
    const centerY = height / 2;

    this.titleText = scene.add
      .text(width / 2, touch ? centerY - 68 : centerY - 104, pauseScreen.title, {
        fontFamily,
        fontSize: pauseScreen.titleFontSize,
        color: pauseScreen.titleColor,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    this.hintText = scene.add
      .text(width / 2, centerY - 30, touch ? '' : pauseScreen.hint, {
        fontFamily,
        fontSize: pauseScreen.hintFontSize,
        color: pauseScreen.hintColor,
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5);

    const audio = getGameAudio(gameConfig.audio);

    // На телефоне нет клавиши ESC — возврат в игру отдельной кнопкой.
    const resumeButton = new PrimaryButton(scene, width / 2, touch ? centerY + 12 : centerY + 44, {
      label: 'Продолжить',
      fontFamily,
      fontSize: '18px',
      width: 200,
      height: 48,
      radius: 24,
      color: theme.accent,
      hoverColor: theme.accentHover,
      textColor: '#ffffff',
      icon: 'play_arrow',
      iconFontFamily,
      audio,
      onClick: onResume,
    });

    const menuButton = new PrimaryButton(scene, width / 2, touch ? centerY + 76 : centerY + 108, {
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

    // На телефоне нет клавиши M — переключатель звука вынесен в кнопку.
    const { touchControls } = gameConfig;
    let muteButton: IconButton;
    muteButton = new IconButton(
      scene,
      width / 2 + pauseScreen.panel.width / 2 - 36,
      height / 2 - pauseScreen.panel.height / 2 + 36,
      {
        icon: audio.isMuted ? 'volume_off' : 'volume_up',
        iconFontFamily,
        iconFontSize: '24px',
        iconColor: theme.accentText,
        size: 44,
        color: 0x1e293b,
        hoverColor: 0x334155,
        strokeColor: theme.panelStroke,
        strokeAlpha: touchControls.buttonStrokeAlpha,
        audio,
        onClick: () => muteButton.setIcon(audio.toggleMute() ? 'volume_off' : 'volume_up'),
      },
    );

    this.add([panel, this.titleText, this.hintText, resumeButton, menuButton, muteButton]);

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
