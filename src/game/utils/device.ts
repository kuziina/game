/**
 * Сенсорное устройство: основной способ ввода — палец.
 *
 * Нужно, чтобы вместо подсказок про клавиатуру (ESC, H, M) показать
 * экранные кнопки: на телефоне физических клавиш нет.
 */
export function isTouchDevice(): boolean {
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  return coarsePointer || navigator.maxTouchPoints > 0;
}

/**
 * Телефон или небольшой планшет: для них включаем вертикальную (портретную)
 * раскладку интерфейса. На настольных компьютерах остаётся горизонтальная.
 */
export function usePortraitLayout(): boolean {
  return window.matchMedia('(pointer: coarse) and (max-width: 1024px)').matches;
}
