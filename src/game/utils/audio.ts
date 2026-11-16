/**
 * Простой синтезатор на Web Audio API.
 *
 * Звуковые эффекты генерируются программно: проекту не нужны внешние
 * аудиофайлы и дополнительные зависимости. Фоновой музыки нет.
 */

export type SfxName =
  | 'hover'
  | 'click'
  | 'pause'
  | 'resume'
  | 'correct'
  | 'wrong'
  | 'phase'
  | 'start'
  | 'win'
  | 'lose';

export interface SfxConfig {
  /** Форма волны: 'sine' — мягко, 'triangle' — звонко, 'sawtooth' — резко. */
  waveType: OscillatorType;
  /** Громкость одного звука (0..1). */
  volume: number;
  /** Длительность одной ноты в миллисекундах. */
  durationMs: number;
  /** Пауза между нотами последовательности в миллисекундах. */
  noteGapMs: number;
  /** Частоты нот в герцах: звук проигрывается как короткая последовательность. */
  notes: number[];
}

export interface AudioConfig {
  masterVolume: number;
  sfxVolume: number;
  sfx: Record<SfxName, SfxConfig>;
}

export class GameAudio {
  private readonly config: AudioConfig;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;

  constructor(config: AudioConfig) {
    this.config = config;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  /**
   * Создаёт AudioContext и возобновляет его.
   * Браузеры разрешают звук только после действия пользователя,
   * поэтому метод вызывается из обработчиков клика/клавиши.
   */
  unlock(): void {
    if (!this.ctx) {
      this.createContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  /** Включение/выключение всего звука. Возвращает новое состояние. */
  toggleMute(): boolean {
    this.muted = !this.muted;
    this.applyMasterVolume();
    return this.muted;
  }

  /** Короткий звуковой отклик на действие игрока. */
  play(name: SfxName): void {
    const output = this.sfxGain;
    if (!this.ctx || !output) return;

    const sfx = this.config.sfx[name];
    const start = this.ctx.currentTime;

    sfx.notes.forEach((freq, index) => {
      const offsetSec = (index * sfx.noteGapMs) / 1000;
      this.playTone(freq, start + offsetSec, sfx.durationMs / 1000, sfx.volume, sfx.waveType, output);
    });
  }

  private createContext(): void {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    const sfx = ctx.createGain();

    master.gain.value = this.muted ? 0 : this.config.masterVolume;
    sfx.gain.value = this.config.sfxVolume;

    sfx.connect(master);
    master.connect(ctx.destination);

    this.ctx = ctx;
    this.master = master;
    this.sfxGain = sfx;
  }

  private applyMasterVolume(): void {
    if (!this.ctx || !this.master) return;
    const value = this.muted ? 0 : this.config.masterVolume;
    this.master.gain.setTargetAtTime(value, this.ctx.currentTime, 0.02);
  }

  /** Одна нота с мягкой атакой и затуханием. */
  private playTone(
    freq: number,
    startTime: number,
    durationSec: number,
    volume: number,
    waveType: OscillatorType,
    destination: AudioNode,
  ): void {
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = waveType;
    osc.frequency.setValueAtTime(freq, startTime);

    const attack = Math.min(0.02, durationSec / 4);
    const release = Math.min(0.12, durationSec / 2);
    const sustainEnd = startTime + Math.max(attack, durationSec - release);

    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + attack);
    gain.gain.setValueAtTime(volume, sustainEnd);
    gain.gain.linearRampToValueAtTime(0, startTime + durationSec);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }
}

let instance: GameAudio | null = null;

/** Один экземпляр на всю игру: звук переживает перезапуск сцены. */
export function getGameAudio(config: AudioConfig): GameAudio {
  if (!instance) {
    instance = new GameAudio(config);
  }
  return instance;
}
