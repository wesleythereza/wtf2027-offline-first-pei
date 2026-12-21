// Interfaces que isolam o núcleo do armazenamento e do transporte.
// A bancada usa node:sqlite e http; o app usa expo-sqlite e fetch. O protocolo é o mesmo código.

/** Banco SQL síncrono mínimo (atendido por node:sqlite DatabaseSync e por expo-sqlite openDatabaseSync). */
export interface SqlDb {
  exec(sql: string): void;
  run(sql: string, params?: unknown[]): void;
  all<T>(sql: string, params?: unknown[]): T[];
  get<T>(sql: string, params?: unknown[]): T | undefined;
  /** Executa fn numa transação; desfaz tudo se fn lançar exceção. */
  tx<T>(fn: () => T): T;
}

/** Transporte HTTP mínimo. Rejeita em erro de rede, tempo esgotado ou status != 200. */
export interface Transport {
  post<T>(path: string, body: unknown, timeoutMs: number): Promise<T>;
  get<T>(path: string, timeoutMs: number): Promise<T>;
}

export type Clock = () => number;
export type Sleep = (ms: number) => Promise<void>;
export type Rand = () => number;

/** Evento de atividade imutável (mesmo formato de bench/client.js). */
export interface ActivityEvent {
  id: string;
  seq: number;
  type: string;
  ts: number;
  payload: Record<string, unknown>;
}

/** Operação de edição do PEI (mesmo formato de bench/pei_server.js). */
export interface PeiOp {
  opId: string;
  field: string;
  value: string;
  baseVersion: number;
  prevOpId: string | null;
}

export interface PeiResult {
  opId: string;
  result: 'applied' | 'conflict';
  version?: number;
  conflictId?: number;
  replay?: boolean;
}

export type Granularity = 'field' | 'meta';
export const metaOf = (field: string): string => field.slice(0, 2);
export const unitOf = (field: string, g: Granularity): string => (g === 'meta' ? metaOf(field) : field);
