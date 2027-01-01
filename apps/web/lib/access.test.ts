import { describe, expect, it } from "vitest";
import { hasSubmitEntitlement, isPayingUser } from "./access";

describe("hasSubmitEntitlement", () => {
  it("does not grant submit access to a regular verified player", () => {
    expect(hasSubmitEntitlement({ isMember: false, hasPlayPass: false })).toBe(false);
  });

  it("grants submit access to play-pass holders", () => {
    expect(hasSubmitEntitlement({ isMember: false, hasPlayPass: true })).toBe(true);
  });

  it("grants submit access to lifetime members", () => {
    expect(hasSubmitEntitlement({ isMember: true, hasPlayPass: false })).toBe(true);
  });
});

describe("isPayingUser (no ads)", () => {
  const free = { isMember: false, hasPlayPass: false, libraryPassUntil: null };
  const day = 86_400_000;

  it("is false for a visitor, a free account and a lapsed library pass", () => {
    expect(isPayingUser(null)).toBe(false);
    expect(isPayingUser(free)).toBe(false);
    expect(isPayingUser({ ...free, libraryPassUntil: new Date(Date.now() - day).toISOString() })).toBe(false);
  });

  it("is true for a member, a submit pass and a running library pass", () => {
    expect(isPayingUser({ ...free, isMember: true })).toBe(true);
    expect(isPayingUser({ ...free, hasPlayPass: true })).toBe(true);
    expect(isPayingUser({ ...free, libraryPassUntil: new Date(Date.now() + day).toISOString() })).toBe(true);
  });
});
