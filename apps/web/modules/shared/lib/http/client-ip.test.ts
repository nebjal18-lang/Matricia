import { describe, expect, it } from "vitest";
import { trustedClientIp } from "./client-ip";

describe("trustedClientIp", () => {
  it("ignores a caller-supplied cf-connecting-ip and reads the address Vercel observed", () => {
    expect(trustedClientIp(new Headers({ "cf-connecting-ip": "1.1.1.1", "x-real-ip": "203.0.113.7" }))).toBe("203.0.113.7");
  });
  it("falls back to the first x-forwarded-for hop", () => {
    expect(trustedClientIp(new Headers({ "x-forwarded-for": "198.51.100.4, 10.0.0.1" }))).toBe("198.51.100.4");
  });
  it("returns null when only untrusted or malformed headers are present", () => {
    expect(trustedClientIp(new Headers({ "cf-connecting-ip": "1.1.1.1" }))).toBeNull();
    expect(trustedClientIp(new Headers({ "x-real-ip": "not-an-ip<script>" }))).toBeNull();
  });
});
