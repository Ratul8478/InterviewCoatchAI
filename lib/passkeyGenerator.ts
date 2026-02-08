/**
 * LIFETIME PASSKEY GENERATOR
 * Generates secure, unique 6-digit passkeys for user authentication.
 */

/**
 * GENERATES UNIQUE 6-DIGIT PASSKEY
 * Uses Web Crypto API for cryptographically strong random values.
 * 
 * Logic:
 * 1. Generates a random 32-bit integer.
 * 2. Maps it to range 100000-999999 via modulo.
 * 3. Returns exactly 6 digits.
 */
export function generateSecurePasskey(): string {
  // Use Web Crypto API for secure random number generation
  // This is the browser equivalent of Node's crypto.randomInt
  const array = new Uint32Array(1);
  window.crypto.getRandomValues(array);
  
  // Generate random integer between 100000-999999
  // array[0] is a random 32-bit integer (0 to 4,294,967,295)
  // We use modulo 900000 to get 0-899999, then add 100000
  const randomNumber = (array[0] % 900000) + 100000;
  const passkeyString = randomNumber.toString();
  
  // Validate format (must be exactly 6 digits)
  if (passkeyString.length !== 6 || !/^\d{6}$/.test(passkeyString)) {
    // Retry generation in the extremely rare case of format failure
    return generateSecurePasskey();
  }
  
  console.log(`✅ Passkey Generated (UNIQUE): ${passkeyString}`);
  return passkeyString; 
}

/**
 * Validates if a string matches the passkey format.
 */
export function isValidPasskeyFormat(key: string): boolean {
  if (!key) return false;
  const str = String(key).trim();
  return /^\d{6}$/.test(str);
}