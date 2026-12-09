// SPDX-License-Identifier: MIT
// Reads only selected EXIF metadata from a JPEG. No network requests or image decoding.
const HEADER_LIMIT = 2 * 1024 * 1024;

function readTiff(segment) {
  const byteOrder = segment.getUint16(0);
  if (byteOrder !== 0x4949 && byteOrder !== 0x4d4d) return {};
  const little = byteOrder === 0x4949;
  const short = offset => segment.getUint16(offset, little);
  const long = offset => segment.getUint32(offset, little);
  if (short(2) !== 42) return {};
  function directory(offset) {
    const entries = new Map();
    if (!Number.isInteger(offset) || offset < 8 || offset + 2 > segment.byteLength) return entries;
    const count = short(offset);
    if (offset + 2 + count * 12 > segment.byteLength) return entries;
    for (let i = 0; i < count; i++) {
      const entry = offset + 2 + i * 12;
      const type = short(entry + 2);
      const unit = ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8 })[type];
      const length = long(entry + 4);
      if (!unit || !length) continue;
      const bytes = length * unit;
      const start = bytes <= 4 ? entry + 8 : long(entry + 8);
      if (start + bytes <= segment.byteLength) entries.set(short(entry), { type, length, start });
    }
    return entries;
  }
  function pointer(entry) {
    return entry?.type === 4 && entry.length === 1 ? long(entry.start) : undefined;
  }
  function ascii(entry) {
    if (entry?.type !== 2 || entry.length > 64) return "";
    let result = "";
    for (let i = 0; i < entry.length; i++) {
      const byte = segment.getUint8(entry.start + i);
      if (byte === 0) break;
      if (byte < 32 || byte > 126) return "";
      result += String.fromCharCode(byte);
    }
    return result.trim();
  }
  function rationals(entry, count) {
    if (entry?.type !== 5 || entry.length !== count) return;
    const result = [];
    for (let i = 0; i < count; i++) {
      const denominator = long(entry.start + i * 8 + 4);
      if (!denominator) return;
      result.push(long(entry.start + i * 8) / denominator);
    }
    return result;
  }
  const first = directory(long(4));
  const gps = directory(pointer(first.get(0x8825)));
  const exif = directory(pointer(first.get(0x8769)));
  function coordinate(tag, direction, positive, negative, max) {
    if (direction !== positive && direction !== negative) return;
    const dms = rationals(gps.get(tag), 3);
    if (!dms || dms[1] >= 60 || dms[2] >= 60) return;
    const degrees = dms[0] + dms[1] / 60 + dms[2] / 3600;
    if (degrees <= max) return degrees * (direction === negative ? -1 : 1);
  }
  const latitude = coordinate(2, ascii(gps.get(1)), "N", "S", 90);
  const longitude = coordinate(4, ascii(gps.get(3)), "E", "W", 180);
  const result = {};
  if (latitude !== undefined && longitude !== undefined) {
    result.latitude = latitude;
    result.longitude = longitude;
    const error = rationals(gps.get(0x001f), 1);
    if (error) result.accuracy = error[0];
  }
  const original = ascii(exif.get(0x9003));
  const match = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(original);
  if (match) {
    const local = match[1] + "-" + match[2] + "-" + match[3] + "T" + match[4];
    const check = new Date(local + "Z");
    if (Number.isFinite(check.valueOf()) && check.toISOString().slice(0, 19) === local) {
      result.dateTimeOriginal = local;
      const offset = ascii(exif.get(0x9011));
      if (/^[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00)$/.test(offset)) {
        result.offsetTimeOriginal = offset;
        result.capturedAt = new Date(local + offset).toISOString();
      }
    }
  }
  return result;
}

export function parseJpegExif(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return {};
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let pos = 2; pos + 3 < bytes.length;) {
    if (bytes[pos++] !== 0xff) break;
    while (pos < bytes.length && bytes[pos] === 0xff) pos++;
    const marker = bytes[pos++];
    if (marker === 0xda || marker === 0xd9) break;
    if (marker === 1 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (pos + 2 > bytes.length) break;
    const length = view.getUint16(pos);
    if (length < 2 || pos + length > bytes.length) break;
    if (marker === 0xe1 && length >= 16 && view.getUint32(pos + 2) === 0x45786966 && view.getUint16(pos + 6) === 0) {
      const tiff = new DataView(bytes.buffer, bytes.byteOffset + pos + 8, length - 8);
      const result = readTiff(tiff);
      if (Object.keys(result).length) return result;
    }
    pos += length;
  }
  return {};
}

export async function readPhotoExif(file) {
  return parseJpegExif(await file.slice(0, HEADER_LIMIT).arrayBuffer());
}
