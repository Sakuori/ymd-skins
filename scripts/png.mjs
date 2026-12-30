// A PNG as `ymd-karaoke` writes it: 8 bits, not animated, and with nothing but the picture. The files
// come from a job that touched what somebody sent, so they are looked at again before signing them.
import { crc32, inflateSync } from "node:zlib";

const SIGNATURE = Buffer.from("\x89PNG\r\n\x1a\n", "latin1");
/** Bytes of a pixel for each kind: gray, color, palette, and the first two with transparency. */
const KINDS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const ALLOWED = ["IHDR", "PLTE", "tRNS", "IDAT", "IEND"];

export const isPng = (bytes) => bytes.subarray(0, SIGNATURE.length).equals(SIGNATURE);

function chunksOf(bytes) {
  const chunks = [];
  let at = SIGNATURE.length;
  while (at < bytes.length) {
    if (at + 12 > bytes.length) throw new Error("A picture that is cut");
    const length = bytes.readUInt32BE(at);
    const end = at + 8 + length;
    if (end + 4 > bytes.length) throw new Error("A picture that is cut");
    const type = bytes.toString("latin1", at + 4, at + 8);
    if (!ALLOWED.includes(type)) throw new Error("A picture with more than the picture");
    if (crc32(bytes.subarray(at + 4, end)) !== bytes.readUInt32BE(end)) {
      throw new Error("A picture that is damaged");
    }
    chunks.push({ type, data: bytes.subarray(at + 8, end) });
    at = end + 4;
  }
  return chunks;
}

/** How big it is, if there is nothing strange in it. */
export function measure(bytes, most) {
  if (!isPng(bytes)) throw new Error("Not a PNG");
  const chunks = chunksOf(bytes);
  const order = chunks.map((chunk) => chunk.type).join(" ");
  if (!/^IHDR( PLTE)?( tRNS)?( IDAT)+ IEND$/.test(order)) throw new Error("A picture out of order");

  const head = chunks[0].data;
  if (head.length !== 13) throw new Error("A picture with a wrong header");
  const [w, h] = [head.readUInt32BE(0), head.readUInt32BE(4)];
  const pixel = KINDS[head[9]];
  if (head[8] !== 8 || !pixel || head[10] || head[11] || head[12]) {
    throw new Error("A kind of picture that is not used");
  }
  if (w < 1 || h < 1 || w > most || h > most) throw new Error("A picture of a wrong size");

  const size = (w * pixel + 1) * h;
  const packed = Buffer.concat(chunks.filter((c) => c.type === "IDAT").map((c) => c.data));
  if (inflateSync(packed, { maxOutputLength: size }).length !== size) {
    throw new Error("A picture that is cut");
  }
  return { w, h };
}
