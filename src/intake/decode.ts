/** Bytes of a text file as text, whatever program wrote them. */

export function decode(bytes: Buffer): string {
  const [first, second] = bytes;
  const mark =
    first === 0xff && second === 0xfe ? 'utf-16le' : first === 0xfe && second === 0xff && 'utf-16be';
  if (mark) return new TextDecoder(mark).decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // What older Windows programs write for Western European languages.
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** The page inside an e-mail file (MHTML), or undefined when there is none. */
export function pageInside(mail: Buffer): Buffer | undefined {
  // One character for each byte, so the text can be cut and still become the same bytes.
  const source = mail.toString('latin1');
  const boundary = /boundary="?([^"\r\n;]{1,100})/i.exec(source.slice(0, 5_000))?.[1];
  for (const part of boundary ? source.split(`--${boundary}`) : []) {
    const start = /\r?\n\r?\n/.exec(part.trimStart());
    const headers = part.trimStart().slice(0, start?.index);
    if (!start || !/^content-type:\s*text\/html/im.test(headers)) continue;
    const content = part.trimStart().slice(start.index + start[0].length);
    if (/^content-transfer-encoding:\s*base64/im.test(headers)) return Buffer.from(content, 'base64');
    if (!/^content-transfer-encoding:\s*quoted-printable/im.test(headers))
      return Buffer.from(content, 'latin1');
    const plain = content
      .replace(/=[ \t]*\r?\n/g, '')
      .replace(/=([\da-f]{2})/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16)));
    return Buffer.from(plain, 'latin1');
  }
  return undefined;
}
