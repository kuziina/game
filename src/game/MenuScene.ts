import Phaser from 'phaser';
import type { GameConfig } from './config';

export class MenuScene extends Phaser.Scene {
  private readonly gameConfig: GameConfig;
  private starting = false;

  constructor(gameConfig: GameConfig) {
    super('MenuScene');
    this.gameConfig = gameConfig;
  }

  create(): void {
    this.starting = false;

    const { width } = this.scale;
    const { fontFamily, startScreen } = this.gameConfig;

    this.add
      .text(width / 2, startScreen.titleY, startScreen.title, {
        fontFamily,
        fontSize: startScreen.titleFontSize,
        color: startScreen.titleColor,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, startScreen.subtitleY, startScreen.subtitle, {
        fontFamily,
        fontSize: startScreen.subtitleFontSize,
        color: startScreen.subtitleColor,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, startScreen.rulesY, startScreen.rules, {
        fontFamily,
        fontSize: startScreen.rulesFontSize,
        color: startScreen.rulesColor,
        align: 'center',
        lineSpacing: 10,
      })
      .setOrigin(0.5);

    const button = this.add
      .text(width / 2, startScreen.buttonY, startScreen.buttonText, {
        fontFamily,
        fontSize: startScreen.buttonFontSize,
        color: startScreen.buttonColor,
        backgroundColor: startScreen.buttonBackground,
        padding: startScreen.buttonPadding,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    button.on('pointerover', () => button.setBackgroundColor(startScreen.buttonHoverBackground));
    button.on('pointerout', () => button.setBackgroundColor(startScreen.buttonBackground));
    button.on('pointerdown', () => this.startGame());

    this.input.keyboard?.on('keydown-ENTER', () => this.startGame());
    this.input.keyboard?.on('keydown-SPACE', () => this.startGame());

    this.add
      .text(width / 2, startScreen.hintY, startScreen.hint, {
        fontFamily,
        fontSize: startScreen.hintFontSize,
        color: startScreen.hintColor,
      })
      .setOrigin(0.5);
  }

  private startGame(): void {
    if (this.starting) return;
    this.starting = true;
    this.scene.start('GameScene');
  }
}
