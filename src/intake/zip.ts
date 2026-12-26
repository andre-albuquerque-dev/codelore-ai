/** Just enough of the ZIP format to open Office files, which are XML inside a ZIP. */
import { inflateRawSync } from 'node:zlib';
import { UserError } from '../user-error.ts';

/** A small file can expand to fill the memory. No real document gets near these limits. */
const MAX_FILES = 10_000;
const MAX_PART = 40_000_000;

const damaged = () => new UserError('o arquivo está danificado ou incompleto. Baixe ou salve de novo');

export type Parts = (name: string) => string | undefined;

/** Opens one part at a time, by name, as text. */
export function unzip(file: Buffer): Parts {
  // The index of the ZIP is at the end, before a comment of at most 64 KB.
  const end = file.lastIndexOf('PK\x05\x06', undefined, 'latin1');
  if (end < 0 || end + 22 > file.length) throw damaged();
  const total = file.readUInt16LE(end + 10);
  if (total > MAX_FILES) throw new UserError('o arquivo tem partes demais para um documento');
  const parts = new Map<string, { at: number; size: number; method: number; locked: boolean }>();
  let at = file.readUInt32LE(end + 16);
  for (let i = 0; i < total; i++) {
    if (at + 46 > file.length || file.readUInt32LE(at) !== 0x02014b50) throw damaged();
    const length = file.readUInt16LE(at + 28);
    const name = file.toString('utf8', at + 46, at + 46 + length).replaceAll('\\', '/');
    parts.set(name.toLowerCase(), {
      at: file.readUInt32LE(at + 42),
      size: file.readUInt32LE(at + 20),
      method: file.readUInt16LE(at + 10),
      locked: Boolean(file.readUInt16LE(at + 8) & 1),
    });
    at += 46 + length + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32);
  }
  return (name) => {
    const part = parts.get(name.toLowerCase());
    if (!part) return undefined;
    if (part.locked) throw new UserError('o arquivo está protegido por senha. Salve uma cópia sem senha');
    if (part.at + 30 > file.length || file.readUInt32LE(part.at) !== 0x04034b50) throw damaged();
    const start = part.at + 30 + file.readUInt16LE(part.at + 26) + file.readUInt16LE(part.at + 28);
    const packed = file.subarray(start, start + part.size);
    if (part.method === 0) return packed.toString('utf8');
    if (part.method !== 8) throw damaged();
    try {
      return inflateRawSync(packed, { maxOutputLength: MAX_PART }).toString('utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ERR_BUFFER_TOO_LARGE')
        throw new UserError('o arquivo é grande demais depois de aberto. Separe em arquivos menores');
      throw damaged();
    }
  };
}
