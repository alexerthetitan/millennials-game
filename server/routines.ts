const anime = { activity: 'anime', x: 3.8, z: 10, yaw: Math.PI / 2, seconds: 24 };
const cooking = { activity: 'cooking', x: 8.4, z: 2.9, yaw: -Math.PI / 2, seconds: 28 };
const clothes = { activity: 'clothes', x: 3.2, z: 7.8, yaw: 0, seconds: 22 };
const mirror = { activity: 'mirror', x: 6.7, z: 5.7, yaw: Math.PI / 2, seconds: 20 };

export const routines = [
  [anime, cooking, clothes, mirror],
  [anime, mirror, cooking, clothes],
] as const;
