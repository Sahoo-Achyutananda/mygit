import * as fs from "fs";
import * as os from "os";
import * as path from "path";


// there are two config files - one is global config and another is a local to every repo
// the global thing holds the server url and the username of the user, also the JWT token is stored here (we should not but it's just a simple implementation)
const GLOBAL_CONFIG_PATH = path.join(os.homedir(), ".mygitconfig");

export interface GlobalConfig{
    username ?: string;
    token ?: string;
    server ?: string;
}

export function readGlobalConfig() : GlobalConfig{
    if(!fs.existsSync(GLOBAL_CONFIG_PATH)) return {};

    const config : GlobalConfig = {};
    for(const line of fs.readFileSync(GLOBAL_CONFIG_PATH, "utf8").split("\n")){
        const [key, ...rest] = line.trim().split("=");
        const value = rest.join("=").trim();
        if(key === "username") config.username = value;
        if(key === "token") config.token = value;
        if(key === "server") config.server = value;
    }
    return config;
}

export function writeGlobalConfig(updates : Partial<GlobalConfig>) : void{
    const current = readGlobalConfig();
    const merged  = { ...current, ...updates };

    const lines : string[] = [];
    if(merged.username) lines.push(`username=${merged.username}`);
    if(merged.token)    lines.push(`token=${merged.token}`);
    if(merged.server)   lines.push(`server=${merged.server}`);

    fs.writeFileSync(GLOBAL_CONFIG_PATH, lines.join("\n") + "\n");
}
