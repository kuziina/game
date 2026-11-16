import Phaser from 'phaser';

export interface BackdropOptions {
  top: number;
  bottom: number;
  glow: number;
}

export interface PanelOptions {
  color: number;
  alpha: number;
  radius: number;
  strokeColor?: number;
  strokeAlpha?: number;
  strokeWidth?: number;
  shadow?: boolean;
}

/**
 * Вертикальный градиент собирается из полос: так он одинаково выглядит
 * и в WebGL, и в Canvas-рендерере, где fillGradientStyle не поддерживается.
 */
export function addBackdrop(
  scene: Phaser.Scene,
  width: number,
  height: number,
  options: BackdropOptions,
): void {
  const graphics = scene.add.graphics().setDepth(-100);
  const steps = 48;
  const top = Phaser.Display.Color.ValueToColor(options.top);
  const bottom = Phaser.Display.Color.ValueToColor(options.bottom);
  const bandHeight = Math.ceil(height / steps) + 1;

  for (let i = 0; i < steps; i += 1) {
    const color = Phaser.Display.Color.Interpolate.ColorWithColor(top, bottom, steps - 1, i);
    graphics.fillStyle(Phaser.Display.Color.GetColor(color.r, color.g, color.b), 1);
    graphics.fillRect(0, Math.floor((height / steps) * i), width, bandHeight);
  }

  // Мягкие световые пятна добавляют глубину без растровых картинок.
  const orbs: Array<{ x: number; y: number; radius: number; alpha: number }> = [
    { x: width * 0.16, y: height * 0.1, radius: 210, alpha: 0.12 },
    { x: width * 0.88, y: height * 0.86, radius: 250, alpha: 0.1 },
  ];

  for (const orb of orbs) {
    scene.add
      .circle(orb.x, orb.y, orb.radius, options.glow, orb.alpha)
      .setDepth(-99)
      .setBlendMode(Phaser.BlendModes.ADD);
  }
}

/** Медленно пульсирующие цветные пятна для стартового экрана. */
export function addFloatingOrbs(scene: Phaser.Scene, width: number, height: number, color: number): void {
  const orbs: Array<{ x: number; y: number; radius: number; alpha: number }> = [
    { x: width * 0.1, y: height * 0.22, radius: 110, alpha: 0.14 },
    { x: width * 0.9, y: height * 0.76, radius: 150, alpha: 0.1 },
    { x: width * 0.8, y: height * 0.14, radius: 64, alpha: 0.16 },
  ];

  for (const orb of orbs) {
    const circle = scene.add
      .circle(orb.x, orb.y, orb.radius, color, orb.alpha)
      .setDepth(-90)
      .setBlendMode(Phaser.BlendModes.ADD);

    scene.tweens.add({
      targets: circle,
      scale: 1.12,
      alpha: orb.alpha * 0.55,
      duration: Phaser.Math.Between(2800, 4200),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}

/** Панель со скруглением, обводкой и мягкой тенью. */
export function addPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  options: PanelOptions,
): Phaser.GameObjects.Graphics {
  const graphics = scene.add.graphics();
  const left = x - width / 2;
  const top = y - height / 2;

  if (options.shadow !== false) {
    graphics.fillStyle(0x000000, 0.35);
    graphics.fillRoundedRect(left, top + 10, width, height, options.radius);
  }

  graphics.fillStyle(options.color, options.alpha);
  graphics.fillRoundedRect(left, top, width, height, options.radius);

  const strokeWidth = options.strokeWidth ?? 1;
  if (strokeWidth > 0) {
    graphics.lineStyle(strokeWidth, options.strokeColor ?? 0xffffff, options.strokeAlpha ?? 0.2);
    graphics.strokeRoundedRect(left, top, width, height, options.radius);
  }

  return graphics;
}

/** Два мягких ореола вокруг объекта (например, вокруг эталонного круга). */
export function addGlow(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
  color: number,
): Phaser.GameObjects.Arc[] {
  return [
    scene.add.circle(x, y, radius * 1.55, color, 0.08).setBlendMode(Phaser.BlendModes.ADD),
    scene.add.circle(x, y, radius * 1.22, color, 0.14).setBlendMode(Phaser.BlendModes.ADD),
  ];
}
