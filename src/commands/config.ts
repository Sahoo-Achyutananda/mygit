import { readGlobalConfig, writeGlobalConfig } from "../config.js";

export function cmdConfig(args : string[]){
    const [key, value] = args;

    // mygit config -> print current config - this sprints teh global config 
    if(!key){
        const cfg = readGlobalConfig();
        console.log(`username = ${cfg.username ?? "(not set)"}`);
        console.log(`server   = ${cfg.server   ?? "(not set)"}`);
        console.log(`token    = ${cfg.token     ? "(saved)" : "(not set)"}`); // we are not revealing the token - the token is saved only when we login
        return;
    }

    if(!value){ console.log("usage: mygit config <key> <value>"); return; }

    if(key !== "username" && key !== "server"){
        console.log("settable keys: username, server");
        return;
    }

    writeGlobalConfig({ [key]: value });
    console.log(`set ${key} = ${value}`);
}
