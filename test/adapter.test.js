'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const adapter = require('../adapter.js');

function startServer(handler) {
    return new Promise((resolve) => {
        const server = http.createServer(handler);
        server.listen(0, '127.0.0.1', () => {
            resolve({ server, port: server.address().port });
        });
    });
}

test('loopback host and model name validation', () => {
    assert.equal(adapter.isLoopback('127.0.0.1'), true);
    assert.equal(adapter.isLoopback('localhost'), true);
    assert.equal(adapter.isLoopback('::1'), true);
    assert.equal(adapter.isLoopback('192.168.1.10'), false);
    assert.equal(adapter.normalizeModelName(''), adapter.DEFAULT_MODEL);
    assert.throws(() => adapter.normalizeModelName('http://example.com/model'));
    assert.throws(() => adapter.normalizeModelName('../etc/passwd'));
});

test('/api/tags preflight fails closed without calling /api/generate', async () => {
    let generateCalls = 0;
    const { server, port } = await startServer((req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.url === '/api/tags') {
            res.end(JSON.stringify({ models: [{ name: 'other-model' }] }));
            return;
        }
        if (req.url === '/api/generate') { generateCalls += 1; }
        res.end('{}');
    });
    try {
        await assert.rejects(
            adapter.sendChat({ host: '127.0.0.1', port, model: 'missing-model' }, 'hi', 'general'),
            /no download was attempted/
        );
        assert.equal(generateCalls, 0);
    } finally {
        server.closeAllConnections();
        server.close();
    }
});

test('getModelStatus reports installed and resident state from /api/tags + /api/ps', async () => {
    const { server, port } = await startServer((req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.url === '/api/tags') {
            res.end(JSON.stringify({ models: [{ name: 'local-model' }] }));
        } else if (req.url === '/api/ps') {
            res.end(JSON.stringify({
                models: [{ name: 'local-model', expires_at: '2026-12-24T00:00:00Z', size: 12345 }]
            }));
        } else {
            res.end('{}');
        }
    });
    try {
        const status = await adapter.getModelStatus({ host: '127.0.0.1', port, model: 'local-model' });
        assert.equal(status.reachable, true);
        assert.equal(status.installed, true);
        assert.equal(status.resident, true);
        assert.equal(status.sizeBytes, 12345);
        assert.equal(status.error, null);
    } finally {
        server.closeAllConnections();
        server.close();
    }
});

test('cancel token aborts an in-flight generate request', async () => {
    const { server, port } = await startServer((req, res) => {
        if (req.url === '/api/tags') {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ models: [{ name: 'local-model' }] }));
            return;
        }
        // Hold POST open until the client destroys the socket.
    });
    try {
        const token = adapter.createCancelToken();
        const pending = adapter.sendChat(
            { host: '127.0.0.1', port, model: 'local-model' }, 'hi', 'general', token
        );
        setTimeout(() => token.cancel(), 50);
        await assert.rejects(pending, /local model request cancelled/);
    } finally {
        server.closeAllConnections();
        server.close();
    }
});

test('describeFailure gives short actionable reasons', () => {
    const timeout = adapter.describeFailure(
        new Error('local model timeout during answer generation (cold load or slow CPU generation)')
    );
    assert.match(timeout, /900s/);
    assert.match(timeout, /0\.5B/);
    assert.match(adapter.describeFailure(new Error('local model returned HTTP 499')), /HTTP 499/);
    assert.equal(adapter.describeFailure(new Error('local model request cancelled')), 'cancelled by user');
});
