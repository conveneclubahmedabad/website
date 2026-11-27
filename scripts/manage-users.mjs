import { randomBytes, scryptSync } from "node:crypto";
import { mkdir, readFile, writeFile, rename, rm } from "node:fs/promises";
import { stdin, stdout } from "node:process";
import { resolve } from "node:path";

const root = resolve(process.env.CONVENE_DATA_DIR || ".convene-data");
const file = resolve(root, "users.json");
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
  if (!/^[a-zA-Z0-9._-]{3,64}$/.test(username) || password.length < 12 || password.length > 256) {
    throw new Error("Use a 3–64 character username and a 12–256 character password.");
  }
  let data = { users: [] };
  try { data = JSON.parse(await readFile(file, "utf8")); } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const salt = randomBytes(16);
  const passwordHash = scryptSync(password, salt, 64).toString("base64url");
  const users = data.users.filter((user) => user.username.toLowerCase() !== username.toLowerCase());
  users.push({ username, salt: salt.toString("base64url"), passwordHash });
  await mkdir(root, { recursive: true, mode: 0o700 });
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, JSON.stringify({ users }, null, 2), { mode: 0o600 });
  try { await rename(temporary, file); } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
  console.log(`Manager ${username} saved in ${file}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
