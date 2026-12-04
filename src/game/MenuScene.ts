import { gsap } from 'gsap';
import Phaser from 'phaser';
import type { GameConfig } from './config';
import { getGameAudio, type GameAudio } from './utils/audio';
import { getPlayerId, track } from './utils/analytics';
import { isTouchDevice } from './utils/device';
import { PrimaryButton } from './ui/PrimaryButton';
import { addBackdrop, addFloatingOrbs, addPanel } from './ui/visuals';

export class MenuScene extends Phaser.Scene {
  private readonly gameConfig: GameConfig;
  private starting = false;
  private audio!: GameAudio;

  constructor(gameConfig: GameConfig) {
    super('MenuScene');
    this.gameConfig = gameConfig;
  }

  create(): void {
    this.starting = false;
    this.audio = getGameAudio(this.gameConfig.audio);

    const { width, height } = this.scale;
    const { fontFamily, startScreen, theme, iconFontFamily } = this.gameConfig;
    const touch = isTouchDevice();

    addBackdrop(this, width, height, {
      top: theme.backgroundTop,
      bottom: theme.backgroundBottom,
      glow: theme.glow,
    });
    addFloatingOrbs(this, width, height, theme.accentGlow);

    const title = this.add
      .text(width / 2, startScreen.titleY, startScreen.title, {
        fontFamily,
        fontSize: startScreen.titleFontSize,
        color: startScreen.titleColor,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(2);
    title.setShadow(0, 8, '#312e81', 24, true, true);

    const subtitle = this.add
      .text(width / 2, startScreen.subtitleY, startScreen.subtitle, {
        fontFamily,
        fontSize: startScreen.subtitleFontSize,
        color: startScreen.subtitleColor,
      })
      .setOrigin(0.5)
      .setDepth(2);

    const rulesPanel = addPanel(
      this,
      width / 2,
      startScreen.rulesY,
      startScreen.rulesPanelWidth,
      startScreen.rulesPanelHeight,
      {
        color: theme.panel,
        alpha: theme.panelAlpha,
        radius: theme.panelRadius,
        strokeColor: theme.panelStroke,
        strokeAlpha: theme.panelStrokeAlpha,
      },
    ).setDepth(1);

    const rules = this.add
      .text(width / 2, startScreen.rulesY, startScreen.rules, {
        fontFamily,
        fontSize: startScreen.rulesFontSize,
        color: startScreen.rulesColor,
        align: 'center',
        lineSpacing: startScreen.rulesLineSpacing,
      })
      .setOrigin(0.5)
      .setDepth(2);

    const button = new PrimaryButton(this, width / 2, startScreen.buttonY, {
      label: startScreen.buttonText,
      fontFamily,
      fontSize: startScreen.buttonFontSize,
      width: startScreen.buttonWidth,
      height: startScreen.buttonHeight,
      radius: startScreen.buttonRadius,
      color: startScreen.buttonBackground,
      hoverColor: startScreen.buttonHoverBackground,
      textColor: startScreen.buttonColor,
      icon: 'play_arrow',
      iconFontFamily,
      audio: this.audio,
      onClick: () => this.startGame(),
    }).setDepth(3);

    if (!touch) {
      this.add
        .text(width / 2, startScreen.hintY, startScreen.hint, {
          fontFamily,
          fontSize: startScreen.hintFontSize,
          color: startScreen.hintColor,
        })
        .setOrigin(0.5)
        .setDepth(2);
    }

    // Появление экрана каскадом: так интерфейс «оживает» без лишнего кода.
    gsap.from([title, subtitle], {
      y: 18,
      alpha: 0,
      duration: 0.6,
      stagger: 0.08,
      ease: 'power2.out',
    });
    gsap.from([rulesPanel, rules], {
      alpha: 0,
      duration: 0.55,
      delay: 0.15,
      ease: 'power2.out',
    });
    gsap.from(button, {
      y: 18,
      alpha: 0,
      duration: 0.5,
      delay: 0.3,
      ease: 'power2.out',
    });

    this.input.keyboard?.on('keydown-ENTER', () => this.startGame());
    this.input.keyboard?.on('keydown-SPACE', () => this.startGame());
    this.input.keyboard?.on('keydown-M', () => this.audio.toggleMute());
    this.input.once('pointerdown', () => this.startAudio());
    this.input.keyboard?.once('keydown', () => this.startAudio());
  }

  private startAudio(): void {
    this.audio.unlock();
  }

  private startGame(): void {
    if (this.starting) return;
    this.starting = true;
    track('game_start', { player_id: getPlayerId() });
    this.audio.unlock();
    this.audio.play('start');
    this.scene.start('GameScene');
  }
}
