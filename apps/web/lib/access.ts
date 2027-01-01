import { hasLibraryPass } from "./library-pass";

export type SubmitAccessUser = {
  isMember: boolean;
  hasPlayPass: boolean;
};

export function hasSubmitEntitlement(user: SubmitAccessUser | null | undefined): boolean {
  return !!user && (user.isMember || user.hasPlayPass);
}

/**
 * Has this user bought something that is still theirs: lifetime membership, the
 * submit pass, or a running photo library pass? Paying users see no ads;
 * visitors and free accounts do.
 */
export function isPayingUser(
  user: (SubmitAccessUser & { libraryPassUntil: string | null }) | null | undefined,
): boolean {
  return !!user && (hasSubmitEntitlement(user) || hasLibraryPass(user.libraryPassUntil));
}
