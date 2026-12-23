export type Slot = 'hat' | 'eyes' | 'nose' | 'neck' | 'ears' | 'clip';
export const ACC: { id: string; slot: Slot }[] = [
  ...['crown', 'tiara', 'flower_crown', 'party_hat', 'wizard_hat', 'pirate_hat', 'cowboy_hat', 'bunny_ears', 'unicorn_horn', 'bear_hat', 'frog_hat', 'chef_hat', 'hat_viking', 'hat_santa', 'sun_hat', 'beanie_pom', 'cap_baseball', 'beret', 'hat_crown_flower', 'headphones'].map((id) => ({ id, slot: 'hat' as Slot })),
  ...['glasses_heart', 'glasses_rainbow', 'glasses_sun', 'glasses_cat', 'glasses_round', 'glasses_pixel', 'mask_domino'].map((id) => ({ id, slot: 'eyes' as Slot })),
  ...['mustache', 'cat_whiskers'].map((id) => ({ id, slot: 'nose' as Slot })),
  ...['bowtie', 'necklace', 'scarf'].map((id) => ({ id, slot: 'neck' as Slot })),
  ...['earring_star', 'earring_heart', 'earring_gem', 'earring_flower', 'earring_cherry', 'earring_butterfly', 'earring_moon', 'earring_hoop'].map((id) => ({ id, slot: 'ears' as Slot })),
  ...['bow', 'hairclip_heart', 'hairclip_star'].map((id) => ({ id, slot: 'clip' as Slot })),
];
export const accSrc = (id: string) => `/assets/items/accessories/${id}.webp`;

export type Worn = Partial<Record<Slot,string>>;
export type Accessory = typeof ACC[number];
