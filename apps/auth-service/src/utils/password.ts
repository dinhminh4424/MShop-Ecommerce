import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: string,
  keyLength: number,
) => Promise<Buffer>;

const KEY_LENGTH = 64;
const SALT_BYTES = 16;

/**
 * Hash password bằng scrypt có sẵn trong Node, tránh thêm dependency
 * native (bcrypt) phải build lại theo từng platform khi deploy.
 * Định dạng lưu: `scrypt$<salt hex>$<hash hex>`
 */
export const hashPassword = async (password: string): Promise<string> => {
  const salt = randomBytes(SALT_BYTES).toString("hex");
  const derived = await scrypt(password, salt, KEY_LENGTH);

  return `scrypt$${salt}$${derived.toString("hex")}`;
};

export const verifyPassword = async (
  password: string,
  stored: string,
): Promise<boolean> => {
  const [algorithm, salt, hash] = stored.split("$");

  if (algorithm !== "scrypt" || !salt || !hash) {
    return false;
  }

  const derived = await scrypt(password, salt, KEY_LENGTH);
  const expected = Buffer.from(hash, "hex");

  if (expected.length !== derived.length) {
    return false;
  }

  return timingSafeEqual(expected, derived);
};
