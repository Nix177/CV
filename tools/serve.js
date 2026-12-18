import http from 'http';
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.PORT || 3000);
const routes = JSON.parse(fs.readFileSync('vercel.json','utf8'));

const MIME = {
    '.mjs': 'text/javascript', '.wasm':'application/wasm', '.mp3':'audio/mpeg', '.webp':'image/webp',
    '.txt':'text/plain; charset=utf-8','.xml':'application/xml', '.glb':'model/gltf-binary', '.ico':'image/x-icon',
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.mp4': 'video/mp4',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.pdf': 'application/pdf'
};

const handlers = {};
for (const file of fs.readdirSync('api').filter(f => f.endsWith('.js'))) {
    handlers['/api/' + file.slice(0,-3)] = (await import('../api/'+file)).default;
}
const rewrites = new Map(routes.rewrites.map(r => [r.source,r.destination]));

function handleApi(req, res, handler) {
    let body = [];
    req.on('data', chunk => body.push(chunk));
    req.on('end', async () => {
        // Mock Vercel props
        const rawBody = Buffer.concat(body).toString();
        try {
            req.body = rawBody ? JSON.parse(rawBody) : {};
        } catch {
            req.body = rawBody;
        }

        // Helpers
        res.status = (code) => { res.statusCode = code; return res; };
        res.json = (data) => {
            if (!res.headersSent) res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(data));
            return res;
        };
        res.send = (data) => { res.end(data); return res; };

        try {
            await handler(req, res);
        } catch (e) {
            console.error("API Error:", e);
            if (!res.headersSent) res.statusCode = 500;
            res.end(JSON.stringify({ error: e.message }));
        }
    });
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    req.query = Object.fromEntries(url.searchParams);
    for(const {key,value} of routes.headers[0].headers) res.setHeader(key,value);
    if(url.pathname==='/_vercel/insights/script.js'){res.writeHead(200,{'Content-Type':'application/javascript'});return res.end();}
    const redirect=routes.redirects.find(r=>r.source===url.pathname.replace(/\.html$/,''));
    if(redirect){res.writeHead(308,{Location:redirect.destination+url.search});return res.end();}


    if (handlers[url.pathname]) {
        return handleApi(req, res, handlers[url.pathname]);
    }

    // Static
    const publicPath = rewrites.get(url.pathname) || (url.pathname === '/' ? '/index.html' : url.pathname);
    const root = path.resolve("public");
    let file;
    try {
        file = path.resolve(root, "." + decodeURIComponent(publicPath));
        if (!file.startsWith(root + path.sep) || file.includes("\0")) throw Error();
    } catch { res.writeHead(400); return res.end(); }

    // Clean URL support (e.g. /chatbot -> /chatbot.html)
    if (!fs.existsSync(file) && !path.extname(file)) {
        if (fs.existsSync(file + '.html')) file += '.html';
    }

    if (fs.existsSync(file) && fs.statSync(file).isFile()) {
        const ext = path.extname(file);
        res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
        fs.createReadStream(file).pipe(res);
    } else {
        res.statusCode = 404;
        res.end('Not found: ' + url.pathname);
    }
});

server.listen(PORT, "127.0.0.1", () => {
    console.log(`Server started at http://localhost:${PORT}`);
});
