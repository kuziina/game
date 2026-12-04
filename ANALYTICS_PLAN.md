# План игровой аналитики

Документ описывает, **какие вопросы** должна закрывать аналитика, **как события связаны** в карту, **какие параметры** передаются, **в каком порядке** их ждать и **как проверить** сбор.

Счётчик Яндекс.Метрики: `114793171`. Отправка — через `reachGoal` из [`src/game/utils/analytics.ts`](src/game/utils/analytics.ts:44). Все цели — типа «JavaScript-событие», идентификатор совпадает с именем события.

---

## 1. Вопросы

Формат: вопрос → событие → параметры.

**01. Сколько игроков запустили игру (нажали «ИГРАТЬ»)?**  
`game_start`  
`player_id`

**02. Сколько игроков начали действовать (первый клик по кругу)?**  
`first_click`  
`player_id`, `level`

**03. Сколько попыток завершилось победой?**  
`attempt_finish`  
`result` (win / lose), `level`, `phase`

**04. На каком уровне чаще всего заканчивается попытка?**  
`attempt_finish`  
`level`, `phase`, `result`

**05. Сколько попыток дошло до 2-й ступени?**  
`phase_start`  
`attempt_id`, `phase` (= 2), `level`

**06. Сколько попыток дошло до 3-й ступени?**  
`phase_start`  
`attempt_id`, `phase` (= 3), `level`

**07. Где игроки чаще всего ошибаются?**  
`attempt_wrong`  
`level`, `phase`, `lives_left`

**08. Где не хватает времени раунда?**  
`round_timeout`  
`level`, `phase`, `lives_left`

**09. Возвращаются ли игроки после поражения?**  
`retry_after_loss`  
`player_id`, `previous_result` (= lose), `level`

**10. Какие награды выбирают чаще всего?**  
`reward_chosen`  
`reward` (extraLife / slowDown / hint), `level`, `phase`

---

## 2. Карта событий

Формат: событие / когда отправлять.

| Событие | Когда отправлять |
| --- | --- |
| `game_start` | клик «ИГРАТЬ» в стартовом меню |
| `first_click` | первый клик по кругу за прохождение (ровно один раз) |
| `phase_start` | вход в новую ступень сложности (в т. ч. в первую — при старте) |
| `attempt_win` | выбран верный круг (на 3-й ступени — на каждый из двух) |
| `attempt_wrong` | выбран неверный круг (−1 попытка) |
| `round_timeout` | истекло время раунда (−1 попытка, ступени 2–3) |
| `reward_chosen` | выбрана награда при переходе между ступенями |
| `attempt_finish` | завершение прохождения: победа или поражение |
| `retry_after_loss` | старт нового прохождения после поражения |

---

## 3. Параметры

К каждому событию автоматически добавляется `game_version` (сейчас `0.5.0`) в [`analytics.ts`](src/game/utils/analytics.ts:45).

| Параметр | Тип | Значения | Описание |
| --- | --- | --- | --- |
| `player_id` | string | UUID / короткий id | постоянный id игрока, хранится в `localStorage` (`gd_player_id`) |
| `attempt_id` | string | `<player_id>-<время>` | id одного прохождения, создаётся заново в `create()` |
| `game_version` | string | `0.5.0` | версия игры на момент события |
| `level` | number | `1…15` | номер уровня |
| `phase` | number | `1…3` | номер ступени сложности |
| `lives_left` | number | `0…N` | остаток попыток после действия |
| `hits` | number | `0…4` | закрытых раундов текущего уровня (до попадания) |
| `correct` | number | `1…2` | найдено верных кругов в раунде |
| `correct_total` | number | `1…2` | сколько верных нужно в раунде |
| `reward` | string | `extraLife` \| `slowDown` \| `hint` | выбранная награда |
| `result` | string | `win` \| `lose` | итог прохождения |
| `previous_result` | string | `lose` | результат прошлого прохождения |


## 4. Ожидаемый порядок

### Нормальное прохождение (пример до победы)

```text
game_start          { player_id }
phase_start         { attempt_id, phase: 1, level: 1 }
first_click         { player_id, level: 1 }
attempt_win         { level: 1, phase: 1, lives_left: 3, hits: 0, correct: 1, correct_total: 1 }
attempt_win         { level: 1, ... hits: 1 }
attempt_win         { level: 1, ... hits: 2 }      ← серия 3 закрыта, уровень 1 пройден
...                                                ← уровни 2–5 той же ступени
attempt_win         { level: 5, ... }              ← ступень 1 закрыта
reward_chosen       { reward: 'hint', level: 6, phase: 2 }
phase_start         { attempt_id, phase: 2, level: 6 }
...                                                ← ступени 2 и 3
attempt_finish      { result: 'win', level: 15, phase: 3 }
```

### Прохождение с поражением и повтором

```text
game_start          { player_id }
phase_start         { attempt_id, phase: 1, level: 1 }
first_click         { player_id, level: 1 }
attempt_wrong       { level: 3, phase: 1, lives_left: 2 }
attempt_wrong       { level: 3, phase: 1, lives_left: 1 }
round_timeout       { level: 6, phase: 2, lives_left: 0 }
attempt_finish      { result: 'lose', level: 6, phase: 2 }

--- игрок жмёт «Начать заново» ---
retry_after_loss    { player_id, previous_result: 'lose', level: 6 }
phase_start         { attempt_id (новый), phase: 1, level: 1 }
...
```

### Ограничения

- `attempt_finish` не разделяет победу и поражение по идентификатору цели — нужен фильтр по параметру `result` в отчётах.
- Данные зависят от загрузки скрипта Метрики (adblock, приватный режим).
- Ретеншн Метрика считает по своему cookie; `player_id` служит для сквозного анализа, а не для отчёта «Удержание».
