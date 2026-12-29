/** The few globals that exist in both browsers and React Native. Seen only by this package's tsconfig. */
declare const console: Record<'log' | 'warn' | 'error', (...args: unknown[]) => void>;
declare function setTimeout(fn: () => void, ms?: number): number;
declare function clearTimeout(id: number | undefined): void;
declare function setInterval(fn: () => void, ms?: number): number;
declare function clearInterval(id: number | undefined): void;
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
interface Blob {}
declare class FormData {
  append(name: string, value: string | Blob, fileName?: string): void;
}
declare class URLSearchParams {
  constructor(init?: Record<string, string>);
  set(name: string, value: string): void;
  toString(): string;
}
