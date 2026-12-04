import { gsap } from 'gsap';
import Phaser from 'phaser';
import type { GameConfig, RewardId, RewardOptionConfig } from '../config';
import { getGameAudio } from '../utils/audio';
import { addPanel } from './visuals';

/**
 * Экран выбора награды между ступенями сложности.
 * Показывается один раз за переход и закрывается после выбора карточки.
 */
export class RewardMenu extends Phaser.GameObjects.Container {
  // Защита от двойного клика: награда выдаётся один раз.
  private resolved = false;

  constructor(scene: Phaser.Scene, gameConfig: GameConfig, onSelect: (reward: RewardId) => void) {
    super(scene, 0, 0);

    const { width, height } = scene.scale;
    const { fontFamily, iconFontFamily, overlay, theme, rewardScreen } = gameConfig;

    this.add(
      scene.add.rectangle(width / 2, height / 2, width, height, overlay.color, overlay.alpha),
    );

    const panel = addPanel(
      scene,
      width / 2,
      height / 2,
      rewardScreen.panelWidth,
      rewardScreen.panelHeight,
      {
        color: theme.panel,
        alpha: 0.95,
        radius: theme.panelRadius,
        strokeColor: theme.panelStroke,
        strokeAlpha: 0.3,
      },
    );

    const title = scene.add
      .text(width / 2, height / 2 + rewardScreen.titleOffsetY, rewardScreen.title, {
        fontFamily,
        fontSize: rewardScreen.titleFontSize,
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const subtitle = scene.add
      .text(width / 2, height / 2 + rewardScreen.subtitleOffsetY, rewardScreen.subtitle, {
        fontFamily,
        fontSize: rewardScreen.subtitleFontSize,
        color: theme.accentText,
      })
      .setOrigin(0.5);

    this.add([panel, title, subtitle]);

    const count = rewardScreen.options.length;
    const totalWidth =
      count * rewardScreen.cardWidth + (count - 1) * rewardScreen.cardGap;
    const startX = width / 2 - totalWidth / 2 + rewardScreen.cardWidth / 2;
    const cardY = height / 2 + rewardScreen.cardsOffsetY;

    rewardScreen.options.forEach((option, index) => {
      const x = startX + index * (rewardScreen.cardWidth + rewardScreen.cardGap);
      this.add(
        this.createCard(scene, gameConfig, option, x, cardY, () => {
          if (this.resolved) return;
          this.resolved = true;
          onSelect(option.id);
        }),
      );
    });

    this.setDepth(8);
    this.setVisible(false);
    scene.add.existing(this);
  }

  private createCard(
    scene: Phaser.Scene,
    gameConfig: GameConfig,
    option: RewardOptionConfig,
    x: number,
    y: number,
    onSelect: () => void,
  ): Phaser.GameObjects.Container {
    const { fontFamily, rewardScreen } = gameConfig;
    const audio = getGameAudio(gameConfig.audio);
    const card = scene.add.container(x, y);

    // Полная непрозрачность сохраняет чистый яркий оттенок карточки на тёмном фоне.
    const background = addPanel(scene, 0, 0, rewardScreen.cardWidth, rewardScreen.cardHeight, {
      color: option.color,
      alpha: 1,
      radius: rewardScreen.cardRadius,
      strokeColor: 0xffffff,
      strokeAlpha: 0.28,
    });

    const icon = scene.add
      .text(0, rewardScreen.iconOffsetY + rewardScreen.iconTextOffsetY, option.icon, {
        fontFamily: gameConfig.iconFontFamily,
        fontSize: rewardScreen.iconFontSize,
        color: '#ffffff',
      })
      .setOrigin(0.5, 0.5)
      // Без отступа Phaser обрезает верх глифа Material Icons по границам текста.
      .setPadding(
        rewardScreen.iconTextPadding,
        rewardScreen.iconTextPadding,
        rewardScreen.iconTextPadding,
        rewardScreen.iconTextPadding,
      );

    const title = scene.add
      .text(0, rewardScreen.cardTitleOffsetY, option.title, {
        fontFamily,
        fontSize: rewardScreen.cardTitleFontSize,
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const hitZone = scene.add
      .rectangle(0, 0, rewardScreen.cardWidth, rewardScreen.cardHeight, 0x000000, 0)
      .setInteractive({ useHandCursor: true });

    hitZone.on('pointerover', () => {
      if (this.resolved) return;
      audio.play('hover');
      gsap.to(card, { scale: 1.04, duration: 0.16, ease: 'power2.out', overwrite: true });
    });

    hitZone.on('pointerout', () => {
      gsap.to(card, { scale: 1, duration: 0.16, ease: 'power2.out', overwrite: true });
    });

    hitZone.on('pointerdown', () => {
      if (this.resolved) return;
      audio.play('click');
      gsap.to(card, {
        scale: 0.97,
        duration: 0.09,
        yoyo: true,
        repeat: 1,
        ease: 'power1.inOut',
        overwrite: true,
      });
    });

    hitZone.on('pointerup', () => {
      if (this.resolved) return;
      onSelect();
    });

    card.add([background, icon, title, hitZone]);
    card.setSize(rewardScreen.cardWidth, rewardScreen.cardHeight);
    return card;
  }

  show(): void {
    this.resolved = false;
    this.setVisible(true);
    this.setAlpha(0);
    gsap.to(this, { alpha: 1, duration: 0.22, ease: 'power2.out' });
  }

  hide(): void {
    this.setVisible(false);
  }
}
