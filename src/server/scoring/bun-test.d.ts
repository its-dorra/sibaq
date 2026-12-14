declare module 'bun:test' {
  export const mock: {
    module(specifier: string, factory: () => unknown): void
  }
  export function describe(name: string, fn: () => void): void
  export function beforeEach(fn: () => void | Promise<void>): void
  export function test(name: string, fn: () => void | Promise<void>): void
  export function expect<T>(value: T): {
    toBe(expected: T): void
    toEqual(expected: unknown): void
    toMatchObject(expected: Record<string, unknown>): void
    toBeNull(): void
    toBeTruthy(): void
    toBeFalsy(): void
    toHaveLength(len: number): void
    toBeGreaterThan(n: number): void
    toThrow(msg?: string | RegExp): void
    rejects: {
      toThrow(msg?: string | RegExp): Promise<void>
    }
  }
}

declare module 'bun:sqlite' {
  export class Database {
    constructor(filename?: string)
    exec(sql: string): void
    close(): void
  }
}
