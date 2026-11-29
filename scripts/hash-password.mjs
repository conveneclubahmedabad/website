// Prints CONVENE_ADMIN_USERNAME / CONVENE_ADMIN_PASSWORD_HASH lines for Vercel environment variables.
// Usage: npm run manager:hash   (prompts for the username and a hidden password)
import { randomBytes, scryptSync } from "node:crypto";
import { stdin, stdout } from "node:process";

async function ask(label, hidden = false) {
  stdout.write(label);
  if (!stdin.isTTY || !stdin.setRawMode) throw new Error("Run this command in an interactive terminal.");
  stdin.setRawMode(true);
  stdin.resume();
  return new Promise((resolve, reject) => {
    let value = "";
    const finish = (error) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
      stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk) => {
      for (const character of chunk.toString()) {
        if (character === "\u0003") return finish(new Error("Cancelled."));
        if (character === "\r" || character === "\n") return finish();
        if (character === "\u0008" || character === "\u007f") value = value.slice(0, -1);
        else if (character >= " ") {
          value += character;
          if (!hidden) stdout.write(character);
        }
      }
    };
    stdin.on("data", onData);
  });
}

try {
  const username = (await ask("Manager username: ")).trim();
  const password = await ask("Manager password (hidden): ", true);
  const again = await ask("Repeat password (hidden): ", true);
  if (!/^[a-zA-Z0-9._-]{3,64}$/.test(username)) throw new Error("Use a 3–64 character username (letters, numbers, . _ -).");
  if (password.length < 12 || password.length > 256) throw new Error("Use a 12–256 character password.");
  if (password !== again) throw new Error("Passwords didn’t match.");
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64).toString("base64url");
  console.log("\nAdd these to Vercel → Project → Settings → Environment Variables (Production):\n");
  console.log(`CONVENE_ADMIN_USERNAME=${username}`);
  console.log(`CONVENE_ADMIN_PASSWORD_HASH=scrypt:${salt.toString("base64url")}:${hash}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
