export const CORE_EXERCISE_ORDER = [
  '8da837f5-f13c-41d2-bc25-8e86e80b1b67', // 1. Deska
  'fd73fa04-a1d2-44ae-92e1-c40ef7382331', // 2. Martwy robak
  '1532ad59-c998-431e-9ab0-50a4ab4b89ac', // 3. Deska bokiem
  '6ed0f09a-6e62-4c87-86f3-f5c5645b29e4', // 4. Łódka z ugiętymi nogami
  '2b9bc06d-bbe7-4f3e-910f-3715794ff891', // 5. Uginanie nóg w zwisie na drążku
  '1ed560a3-a93b-45ee-a218-dfb58134ebec', // 6. Unoszenie tułowia do pozycji odwróconej łódki
  '950c5739-0fcd-497d-ad63-3e616ace2766', // 7. Przyciąganie kolan do klatki w leżeniu
  '46108649-a403-406d-b3ff-20b6ebf6cc56', // 8. Odwrócona łódka
  'ae3e289e-0298-45e4-820c-0f7c78da52b5', // 9. Łódka
];

const CORE_ORDER_INDEX = new Map(CORE_EXERCISE_ORDER.map((id, index) => [id, index]));

export function sortCoreExercises(items = []) {
  return [...items].sort((a, b) =>
    (CORE_ORDER_INDEX.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
    (CORE_ORDER_INDEX.get(b.id) ?? Number.MAX_SAFE_INTEGER)
  );
}

export function getCoreExerciseNumber(id) {
  const index = CORE_ORDER_INDEX.get(id);
  return index === undefined ? null : index + 1;
}
