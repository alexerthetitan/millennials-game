// M-173: what each way to die leaves on whoever comes to the party. Apart from bandages.ts: the server knows it too.
export type Injury = 'head' | 'leg' | 'arm' | 'eye';
export const INJURY = {
  bookcase: 'head', balcony: 'leg', stairs: 'arm', roachman: 'eye', // 6–9
  rail: 'leg', fridge: 'arm', ankle: 'leg', // 10–12
  bath2: 'head', hammer: 'arm', struggle: 'eye',
} as const satisfies Record<string, Injury>;
export type Death = keyof typeof INJURY;
