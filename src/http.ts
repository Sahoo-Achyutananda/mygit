import * as http from "http";

export function httpRequest(url : string, method : string, body ?: unknown) : Promise<string>{
    return new Promise((resolve, reject) => {
        const parsed = new URL(url);
        const data = body ? JSON.stringify(body) : undefined;

        const req = http.request({
            hostname: parsed.hostname,
            port: parsed.port,
            path: parsed.pathname + parsed.search,
            method,
            headers: data ? {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(data),
            } : {},
        }, res => {
            const chunks : Buffer[] = [];
            res.on("data", c => chunks.push(c));
            res.on("end", () => resolve(Buffer.concat(chunks).toString()));
        });

        req.on("error", reject);
        if(data) req.write(data);
        req.end();
    });
}