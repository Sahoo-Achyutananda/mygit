import * as http from "http";
import * as https from "https";

export function httpRequest(url : string, method : string, body ?: unknown, token ?: string) : Promise<string>{
    return new Promise((resolve, reject) => {
        const parsed = new URL(url);
        const data = body ? JSON.stringify(body) : undefined;
        const isHttps = parsed.protocol === "https:";

        const headers : Record<string, string | number> = {};
        if(data){
            headers["Content-Type"]   = "application/json";
            headers["Content-Length"] = Buffer.byteLength(data);
        }
        if(token) headers["Authorization"] = `Bearer ${token}`;

        const options = {
            hostname: parsed.hostname,
            port:     parsed.port,
            path:     parsed.pathname + parsed.search,
            method,
            headers,
        };

        const req = (isHttps ? https : http).request(options, res => {
            const chunks : Buffer[] = [];
            res.on("data", c => chunks.push(c));
            res.on("end", () => resolve(Buffer.concat(chunks).toString()));
        });

        req.on("error", reject);
        if(data) req.write(data);
        req.end();
    });
}
