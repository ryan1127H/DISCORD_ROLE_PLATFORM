import argon2 from "argon2";
import readline from "node:readline/promises";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const password = await rl.question("관리자 비밀번호: ");

const hash = await argon2.hash(password, {
  type: argon2.argon2id,
});

console.log("\n생성된 해시값:\n");
console.log(hash);

rl.close();