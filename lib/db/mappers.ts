/* Rows use snake_case, the app uses camelCase, and the columns otherwise match one to one. */

type Row = Record<string, unknown>;

const snake = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const camel = (key: string) => key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

export function toRow(entity: object, userId: string): Row {
  return { ...Object.fromEntries(Object.entries(entity).map(([k, v]) => [snake(k), v])), user_id: userId };
}

/** The result is untyped on purpose: callers pass it through the domain schema. */
export function fromRow(row: Row): Row {
  return Object.fromEntries(Object.entries(row).filter(([k]) => k !== "user_id").map(([k, v]) => [camel(k), v]));
}
