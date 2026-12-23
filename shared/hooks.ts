/** M-077: put something on the page for the test scripts (dev builds only: the caller asks). The result takes it off again,
 *  unless a newer round has put its own there: a hook that stays keeps its whole finished round in memory. */
export function hook(name: string, value: unknown) {
  const page = globalThis as Record<string, unknown>;
  page[name] = value;
  return () => { if (page[name] === value) delete page[name]; };
}
