import { describe, expect, it } from "vitest";
import {
  EVIDENCE_MAX_BYTES,
  buildStoragePath,
  isSafeExternalUrl,
  sniffMime,
  validateAvatarFile,
  validateEvidenceFile,
} from "@/lib/evidence";

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
const EXE = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03]);
const HTML = new TextEncoder().encode("<html><script>alert(1)</script></html>");
const ZIP = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14]);

describe("evidence file validation", () => {
  it("detects real file types from bytes", () => {
    expect(sniffMime(PDF)).toBe("application/pdf");
    expect(sniffMime(PNG)).toBe("image/png");
    expect(sniffMime(JPG)).toBe("image/jpeg");
    expect(sniffMime(WEBP)).toBe("image/webp");
    expect(sniffMime(EXE)).toBeNull();
    expect(sniffMime(HTML)).toBeNull();
    expect(sniffMime(ZIP)).toBeNull();
  });

  it("accepts valid PDF, JPG, PNG and WebP", () => {
    expect(validateEvidenceFile({ bytes: PDF, fileName: "cert.pdf", declaredMime: "application/pdf" }).ok).toBe(true);
    expect(validateEvidenceFile({ bytes: PNG, fileName: "photo.png", declaredMime: "image/png" }).ok).toBe(true);
    expect(validateEvidenceFile({ bytes: JPG, fileName: "race.jpg", declaredMime: "image/jpeg" }).ok).toBe(true);
    expect(validateEvidenceFile({ bytes: WEBP, fileName: "shot.webp", declaredMime: "image/webp" }).ok).toBe(true);
  });

  it("rejects scripts, executables, archives and HTML disguised with image extensions", () => {
    expect(validateEvidenceFile({ bytes: EXE, fileName: "evidence.pdf" }).ok).toBe(false);
    expect(validateEvidenceFile({ bytes: HTML, fileName: "certificate.png" }).ok).toBe(false);
    expect(validateEvidenceFile({ bytes: ZIP, fileName: "bundle.zip" }).ok).toBe(false);
    // Even with valid PDF bytes, a dangerous extension is refused.
    expect(validateEvidenceFile({ bytes: PDF, fileName: "run.exe" }).ok).toBe(false);
    expect(validateEvidenceFile({ bytes: PDF, fileName: "page.html" }).ok).toBe(false);
    expect(validateEvidenceFile({ bytes: PDF, fileName: "script.js" }).ok).toBe(false);
    expect(validateEvidenceFile({ bytes: PDF, fileName: "image.svg" }).ok).toBe(false);
  });

  it("rejects a declared MIME type that does not match the content", () => {
    const res = validateEvidenceFile({ bytes: PNG, fileName: "cert.pdf", declaredMime: "application/pdf" });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/does not match/i);
  });

  it("rejects empty files and files over the size limit", () => {
    expect(validateEvidenceFile({ bytes: new Uint8Array([]), fileName: "empty.pdf" }).ok).toBe(false);
    expect(validateEvidenceFile({ bytes: PDF, fileName: "big.pdf", sizeBytes: EVIDENCE_MAX_BYTES + 1 }).ok).toBe(false);
    expect(validateEvidenceFile({ bytes: PDF, fileName: "ok.pdf", sizeBytes: EVIDENCE_MAX_BYTES }).ok).toBe(true);
  });
});

describe("avatar validation", () => {
  it("accepts images and rejects PDFs or executables", () => {
    expect(validateAvatarFile({ bytes: PNG, declaredMime: "image/png" }).ok).toBe(true);
    expect(validateAvatarFile({ bytes: PDF, declaredMime: "application/pdf" }).ok).toBe(false);
    expect(validateAvatarFile({ bytes: EXE, declaredMime: "image/png" }).ok).toBe(false);
    expect(validateAvatarFile({ bytes: PNG, declaredMime: "image/png", sizeBytes: 3 * 1024 * 1024 }).ok).toBe(false);
  });
});

describe("storage paths and links", () => {
  it("builds random storage paths that never use the original file name", () => {
    const p1 = buildStoragePath("user-1", "ach-1", "pdf");
    const p2 = buildStoragePath("user-1", "ach-1", "pdf");
    expect(p1).toMatch(/^user-1\/ach-1\/[0-9a-f-]{36}\.pdf$/);
    expect(p1).not.toBe(p2);
  });

  it("accepts only http(s) links", () => {
    expect(isSafeExternalUrl("https://example.com/proof")).toBe(true);
    expect(isSafeExternalUrl("http://example.com")).toBe(true);
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl("data:text/html,<script>")).toBe(false);
    expect(isSafeExternalUrl("file:///etc/passwd")).toBe(false);
    expect(isSafeExternalUrl("not a url")).toBe(false);
  });
});
