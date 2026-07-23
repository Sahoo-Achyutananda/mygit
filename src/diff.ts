type Change = {
    op    : "same" | "add" | "del";
    line  : string;
    aLine : number;   // 1-based position in old file at time of this change
    bLine : number;   // 1-based position in new file at time of this change
}

// this returns the V[k] map computed for every D
function myersForward(a : string[], b: string[]) : Map<number, number>[]{
    const N = a.length;
    const M = b.length;

    const V : Map<number, number> = new Map<number, number>();
    V.set(1,0);
    const trail : Map<number, number>[] = [];

    for(let d = 0; d <= N + M; d++){
        for(let k = -d; k <= d; k+=2){
            let x : number;
            if(k === -d){
                x = V.get(k + 1) ?? 0;
            }else if(k === d){
                x = (V.get(k - 1) ?? 0) + 1;
            }else if((V.get(k - 1) ?? 0) < (V.get(k + 1) ?? 0)){
                x = V.get(k + 1) ?? 0;
            }else{
                x = (V.get(k - 1) ?? 0) + 1;
            }

            let y = x - k;

            while(x < N && y < M && a[x] === b[y]){
                x++;
                y++;
            }

            V.set(k, x);

            if(x >= N && y >= M){
                trail.push(new Map(V));
                return trail;
            }
        }

        trail.push(new Map(V));
    }

    return trail;
}

function buildChange(a : string[], b : string[], trail : Map<number, number>[]) : Change[]{
    const changes : Change[] = [];
    let x = a.length;
    let y = b.length;
    let d = trail.length - 1;

    while(d >= 0){
        const V = trail[d]!;
        const k = x - y;

        let prevK : number;
        let prevX : number;

        if(k === -d){
            prevK = k + 1;
            prevX = V.get(prevK) ?? 0;
        }else if(k === d){
            prevK = k - 1;
            prevX = V.get(prevK) ?? 0;
        }else if((V.get(k - 1) ?? 0) < (V.get(k + 1) ?? 0)){
            prevK = k + 1;
            prevX = V.get(prevK) ?? 0;
        }else{
            prevK = k - 1;
            prevX = V.get(prevK) ?? 0;
        }

        const prevY = prevX - prevK;

        while(x > prevX && y > prevY){
            changes.push({ op: "same", line: a[x - 1]!, aLine: x, bLine: y });
            x--;
            y--;
        }

        if(d > 0){
            if(x > prevX){
                // bLine: y could be 0 if all of b was consumed — clamp to 1
                changes.push({ op: "del", line: a[x - 1]!, aLine: x, bLine: Math.max(y, 1) });
                x--;
            }else if(y > prevY){
                // aLine: x could be 0 if all of a was consumed — clamp to 1
                changes.push({ op: "add", line: b[y - 1]!, aLine: Math.max(x, 1), bLine: y });
                y--;
            }
        }

        d--;
    }

    return changes.reverse();
}

export function unifiedDiff(oldText : string, newText : string, fileA : string, fileB : string) : string{
    if(oldText === newText) return "";

    // split into lines, strip trailing empty line from newline at end of file
    const a = oldText ? oldText.split("\n") : [];
    const b = newText ? newText.split("\n") : [];
    if(a.at(-1) === "") a.pop();
    if(b.at(-1) === "") b.pop();
    if(a.length === 0 && b.length === 0) return "";

    // get the list of changes from myers
    const trail   = myersForward(a, b);
    const changes = buildChange(a, b, trail);

    // find which changes are actual edits (not same)
    const changedIdx : number[] = [];
    for(let i = 0; i < changes.length; i++){
        if(changes[i]!.op !== "same") changedIdx.push(i);
    }
    if(changedIdx.length === 0) return "";


    // following is claude generated - 

    // group nearby changes into hunks
    // if two changed lines are within 6 lines of each other, merge into one hunk
    const CONTEXT = 3;
    type Range = { from : number; to : number };
    const ranges : Range[] = [];
    let cur : Range = { from: changedIdx[0]!, to: changedIdx[0]! };
    for(let i = 1; i < changedIdx.length; i++){
        if(changedIdx[i]! - cur.to <= CONTEXT * 2){
            cur.to = changedIdx[i]!;   // close enough — extend current hunk
        }else{
            ranges.push(cur);          // too far apart — start a new hunk
            cur = { from: changedIdx[i]!, to: changedIdx[i]! };
        }
    }
    ranges.push(cur);

    // build the output
    const lines : string[] = [];
    lines.push(`--- a/${fileA}`);
    lines.push(`+++ b/${fileB}`);

    for(const range of ranges){
        // add 3 lines of context before and after the changed region
        const from = Math.max(0, range.from - CONTEXT);
        const to = Math.min(changes.length - 1, range.to + CONTEXT);
        const slice = changes.slice(from, to + 1);

        // aLine and bLine on the first entry tell us where this hunk starts in each file
        const aStart = slice[0]!.aLine;
        const bStart = slice[0]!.bLine;

        // count lines this hunk spans in each file
        let aCount = 0;
        let bCount = 0;
        for(const c of slice){
            if(c.op !== "add") aCount++;
            if(c.op !== "del") bCount++;
        }

        lines.push(`@@ -${aStart},${aCount} +${bStart},${bCount} @@`);

        for(const c of slice){
            if(c.op === "same") lines.push(` ${c.line}`);
            if(c.op === "del")  lines.push(`-${c.line}`);
            if(c.op === "add")  lines.push(`+${c.line}`);
        }
    }

    return lines.join("\n");
}
