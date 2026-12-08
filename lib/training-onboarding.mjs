export const ONBOARDING_PATHS = {
  pullup: [
    { id: 'dc635b2c-3def-4728-bdc4-42061d5c6544', name: 'Zwis na drążku' },
    { id: '8df7f261-d5ad-44f8-ab70-39bb4675b59d', name: 'Aktywacja łopatek w zwisie' },
    { id: 'da80ce1a-c212-4e85-ace5-5b5c85cb1d75', name: 'Podciąganie australijskie' },
    { id: 'cbd9a559-dc87-4acc-aec0-fb04b8839043', name: 'Negatywne podciąganie podchwytem' },
    { id: 'f561c802-aaa7-40e4-b2db-4099b23a8298', name: 'Negatywne podciąganie nachwytem' },
    { id: '3405570e-2471-417b-8889-10b3b57ed22b', name: 'Podciąganie z gumą oporową' },
    { id: '9437fa1f-11b0-4253-893e-adbe6024b032', name: 'Klasyczne podciąganie' },
  ],
  pushup: [
    { id: '4dea66a6-70dc-4119-8ccc-e2a191149010', name: 'Pompki przy ścianie' },
    { id: 'f904c3e8-33d2-4604-ba9f-b1b5d71db9f0', name: 'Podpór w pozycji do pompki' },
    { id: '12f63cfa-e18b-40fe-b35e-d5e98de219dc', name: 'Aktywacja łopatek w podporze' },
    { id: '5d68787b-b6a9-48c2-843a-c4212cc14713', name: 'Pompki z rękami na podwyższeniu' },
    { id: '69d2ad9d-5e24-40ba-907b-7f62111c4241', name: 'Pompki na kolanach' },
    { id: 'ad732a92-eec2-4bc5-8694-0d3f64a46597', name: 'Pompki negatywne' },
    { id: '770e593c-5f6b-4877-83ab-4193e9ece9bc', name: 'Pompki klasyczne z ograniczonym zakresem ruchu' },
    { id: 'ce00e7c3-f849-4edc-a408-a8ba61cb99af', name: 'Pompki klasyczne' },
  ],
};

export function recommendStartingVariants(pullupReps, pushupReps) {
  const pullups = Number(pullupReps);
  const pushups = Number(pushupReps);
  return {
    progression_pullup_id: ONBOARDING_PATHS.pullup[pullups > 0 ? 6 : 5].id,
    progression_pushup_id: ONBOARDING_PATHS.pushup[pushups >= 8 ? 7 : 4].id,
  };
}

export function validateBaseline(pullupReps, pushupReps) {
  const values = [pullupReps, pushupReps];
  return values.every(value => value !== null && value !== undefined && String(value).trim() !== '' && Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 100);
}
