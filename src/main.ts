#!/usr/bin/env node

import { cmdInit }     from "./commands/init.js";
import { cmdAdd }      from "./commands/add.js";
import { cmdCommit }   from "./commands/commit.js";
import { cmdLog }      from "./commands/log.js";
import { cmdStatus }   from "./commands/status.js";
import { cmdBranch }   from "./commands/branch.js";
import { cmdCheckout } from "./commands/checkout.js";
import { cmdPush }     from "./commands/push.js";
import { cmdPull }     from "./commands/pull.js";
import { cmdClone }    from "./commands/clone.js";
import { cmdConfig }   from "./commands/config.js";
import { cmdLogin }    from "./commands/login.js";
import { cmdDiff }     from "./commands/diff.js";
import { cmdMerge }    from "./commands/merge.js";
import { cmdReset }      from "./commands/reset.js";
import { cmdCherryPick } from "./commands/cherrypick.js";

const [,, command, ...args] = process.argv;

async function main(){
    switch(command){
        case "init":     cmdInit(args);        break;
        case "add":      cmdAdd(args);         break;
        case "commit":   cmdCommit(args);      break;
        case "log":      cmdLog();             break;
        case "status":   cmdStatus();          break;
        case "branch":   cmdBranch(args);      break;
        case "checkout": cmdCheckout(args);    break;
        case "push":     await cmdPush(args);  break;
        case "pull":     await cmdPull(args);  break;
        case "clone":    await cmdClone(args); break;
        case "config":   cmdConfig(args);      break;
        case "login":    await cmdLogin();     break;
        case "diff":     cmdDiff(args);        break;
        case "merge":    cmdMerge(args);       break;
        case "reset":        cmdReset(args);           break;
        case "cherry-pick":  cmdCherryPick(args);     break;
        default: console.log(`unknown command: ${command}`);
    }
}

main().catch(console.error);
