import { spawn } from 'child_process';
import http from 'http';

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const edgeProcess = spawn(edgePath, [
  '--headless=new',
  '--remote-debugging-port=9222',
  '--disable-gpu',
  '--no-sandbox',
  'http://localhost:5173/'
]);

async function wait(ms) {
  return new Promise(res => setTimeout(res, ms));
}

async function getWsUrl() {
  for (let i = 0; i < 20; i++) {
    try {
      const res = await fetch('http://127.0.0.1:9222/json');
      const data = await res.json();
      const pageTab = data.find(t => t.type === 'page' && t.url.includes('5173'));
      if (pageTab && pageTab.webSocketDebuggerUrl) {
        return pageTab.webSocketDebuggerUrl;
      }
    } catch (e) {}
    await wait(300);
  }
  return null;
}

async function run() {
  const wsUrl = await getWsUrl();
  console.log('WS URL:', wsUrl);
  if (!wsUrl) {
    edgeProcess.kill();
    process.exit(1);
  }

  const ws = new globalThis.WebSocket(wsUrl);

  let id = 1;
  const callbacks = new Map();

  function send(method, params = {}) {
    return new Promise((resolve) => {
      const msgId = id++;
      callbacks.set(msgId, resolve);
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  ws.addEventListener('message', (eventData) => {
    const event = JSON.parse(eventData.data);
    if (event.id && callbacks.has(event.id)) {
      callbacks.get(event.id)(event.result);
      callbacks.delete(event.id);
    }
    if (event.method === 'Runtime.consoleAPICalled') {
      console.log('[BROWSER CONSOLE]', event.params.type, event.params.args.map(a => a.value || a.description));
    }
    if (event.method === 'Runtime.exceptionThrown') {
      console.error('[BROWSER EXCEPTION]', event.params.exceptionDetails);
    }
  });

  ws.addEventListener('open', async () => {
    console.log('Connected to CDP');
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Page.navigate', { url: 'http://localhost:5173/' });

    await wait(2000);

    // Test casting C
    console.log('--- Triggering Key C ---');
    const res = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const char = window.__character;
          const dummy = window.__dummy;
          const before = {
            charCdC: char ? char.cdC : null,
            dummyHp: dummy ? dummy.hp : null,
            dist: char && dummy ? char.position.distanceTo(dummy.position) : null
          };
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC' }));
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC' }));
          const after = {
            charCdC: char ? char.cdC : null,
            dummyHp: dummy ? dummy.hp : null,
            dummyVelY: dummy ? dummy.velocity.y : null,
            dummyStunned: dummy ? dummy.isStunned : null
          };
          return JSON.stringify({ before, after });
        })()
      `
    });
    console.log('Eval result C:', res.result ? res.result.value : res);

    await wait(500);

    // Test casting X
    console.log('--- Triggering Key X ---');
    const resX = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const char = window.__character;
          const dummy = window.__dummy;
          // Position char 2.5m in front of dummy like in screenshot
          char.position.set(-7, 0, -8.5);
          window.__input.mouseGroundPoint.set(-7, 0, -11);

          const before = {
            dummyPos: { ...dummy.position },
            dummyHp: dummy.hp
          };

          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX' }));
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyX' }));

          const after = {
            dummyPos: { ...dummy.position },
            dummyHp: dummy.hp,
            dummyBeingPulled: dummy.isBeingPulled,
            dummyPullTarget: dummy.pullTargetPos ? { ...dummy.pullTargetPos } : null
          };
          return JSON.stringify({ before, after });
        })()
      `
    });
    console.log('Eval result X:', resX.result ? resX.result.value : resX);

    await wait(500);

    edgeProcess.kill();
    process.exit(0);
  });
}

run().catch(err => {
  console.error(err);
  edgeProcess.kill();
  process.exit(1);
});
