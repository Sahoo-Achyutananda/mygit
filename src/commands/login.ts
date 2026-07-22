import * as readline from "readline";
import { readGlobalConfig, writeGlobalConfig } from "../config.js";
import { httpRequest } from "../http.js";

function prompt(question : string) : Promise<string>{
    return new Promise(resolve => {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
        rl.question(question, answer => { rl.close(); resolve(answer); });
    });
}

export async function cmdLogin() : Promise<void>{
    const cfg = readGlobalConfig();

    const username = cfg.username ?? await prompt("username: ");
    const password = await prompt("password: ");

    const server = cfg.server ?? "http://localhost:4000";

    const result = JSON.parse(
        await httpRequest(`${server}/api/auth/login`, "POST", { username, password })
    ) as { token ?: string; error ?: string };
+
    if(!result.token){
        console.log(`login failed: ${result.error}`);
        return;
    }

    writeGlobalConfig({ username, token: result.token });
    console.log(`logged in as ${username}`);
}
