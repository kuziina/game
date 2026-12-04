import '@fontsource-variable/manrope';
import '@fontsource/material-icons';
import './style.css';
import { createGame } from './game/config';
import { usePortraitLayout } from './game/utils/device';

async function bootstrap(): Promise<void> {
  // Портретное окно: для телефонов включаем вертикальную раскладку.
  if (usePortraitLayout()) {
    document.documentElement.classList.add('touch-portrait');
  }

  // Phaser рисует текст на canvas, поэтому ждём загрузку шрифтов:
  // иначе первый экран отрисуется системным шрифтом, а иконки — текстом.
  try {
    await Promise.all([
      document.fonts.load('500 16px "Manrope Variable"'),
      document.fonts.load('700 16px "Manrope Variable"'),
      document.fonts.load('800 16px "Manrope Variable"'),
      document.fonts.load('24px "Material Icons"'),
    ]);
  } finally {
    createGame('game');
  }
}

void bootstrap();
