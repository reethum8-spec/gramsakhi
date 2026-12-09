import assert from "node:assert/strict";
import { readPhotoExif, parseJpegExif } from "../frontend/vendor/photo-exif.mjs";
import { assetQrMatrix,assetQrSvg } from "../frontend/vendor/asset-qr.mjs";
const url = "https://gramsakhi-ps76.graciouspixie32.chatgpt.site/?asset=way%2F36993171#kannamangala";
const qr = assetQrMatrix(url);
assert(qr.length > 20 && qr.length % 4 === 1);
assert.match(assetQrSvg(url),/<svg /);
assert.throws(() => assetQrMatrix("data:image/svg+xml,x"));
assert.throws(() => assetQrMatrix("https://example.org/" + "x".repeat(1001)));
function bytes(little, orientation, withOffset = true) {
  const b=Buffer.alloc(340);
  const u16 = little ? b.writeUInt16LE.bind(b) : b.writeUInt16BE.bind(b);
  const u32 = little ? b.writeUInt32LE.bind(b) : b.writeUInt32BE.bind(b);
  b.write(little ? "II" : "MM");
  u16(42,2);u32(8,4);
  function entry(n,tag,type,count,value) {
    u16(tag,n);u16(type,n+2);u32(count,n+4);
    if (typeof value === "string") b.write(value,n+8,value.length,"ascii");
    else if (type === 3) u16(value,n+8);
    else u32(value,n+8);
  }
  u16(3,8);entry(10,0x112,3,1,orientation);entry(22,0x8769,4,1,64);entry(34,0x8825,4,1,108);
  u16(withOffset ? 2 : 1,64);
  entry(66,0x9003,2,20,226);b.write("2024:02:29 12:34:56",226);
  if(withOffset){entry(78,0x9011,2,7,248);b.write("+05:30",248);}
  u16(5,108);entry(110,1,2,2,"S\0");entry(122,2,5,3,256);
  entry(134,3,2,2,"W\0");entry(146,4,5,3,280);entry(158,0x1f,5,1,304);
  function rat(n,val,den=1){u32(val,n);u32(den,n+4)}
  rat(256,13);rat(264,12);rat(272,36);rat(280,77);rat(288,36);rat(296,0);rat(304,63,10);
  const seg=Buffer.concat([Buffer.from([255,216,255,225,1,92]),Buffer.from("Exif\0\0"),b,Buffer.from([255,217])]);
  return seg;
}
for(const little of [false,true]) for(const orientation of [1,3,6,8]) {
  const jpg = bytes(little,orientation);
  const result=await readPhotoExif(new Blob([jpg],{type:"image/jpeg"}));
  assert(Math.abs(result.latitude + 13.21) < 1e-8);assert(Math.abs(result.longitude + 77.6) < 1e-8);
  assert.equal(result.dateTimeOriginal,"2024-02-29T12:34:56");assert.equal(result.accuracy,6.3);
  assert.equal(result.capturedAt,"2024-02-29T07:04:56.000Z");
  assert.equal(result.offsetTimeOriginal,"+05:30");
  const localOnly = parseJpegExif(bytes(little,orientation,false));
  assert.equal(localOnly.capturedAt,undefined);assert.equal(localOnly.dateTimeOriginal,result.dateTimeOriginal);
  const buf=Buffer.from(jpg);buf.write("2024:02:31",12+226);assert.equal(parseJpegExif(buf).dateTimeOriginal,undefined);
  const invalidGps=Buffer.from(jpg);invalidGps.fill(0,12+256+4,12+256+8);
  assert.equal(parseJpegExif(invalidGps).longitude,undefined);
  assert.deepEqual(parseJpegExif(jpg.subarray(0,82)),{});
}
assert.deepEqual(parseJpegExif(new Uint8Array(100)),{});
assert.deepEqual(parseJpegExif(Uint8Array.from([255,216,255,225,0,16,69,120,105,102,0,0,73,73,0,0,255,255,255,255])),{});
console.log("Independent GPS hemisphere, endian, UTC, local timestamp, offset, invalid date, malformed pointer, orientation and QR matrix checks passed");
