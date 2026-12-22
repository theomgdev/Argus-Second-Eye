import { spawn,spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { mkdirSync,writeFileSync } from 'node:fs';
import { resolve,join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { testDirectories,cleanupTestProfile } from './lib/owned-test.mjs';

const exe = resolve(process.argv[2] || 'target/debug/argus.exe');
process.env.ARGUS_TEST_DATA_ROOT=resolve('target/second-eye-probe');
const server=createServer();
server.listen(0,'127.0.0.1');
await once(server,'listening');
try {
  for(const enabled of [false,true]) {
    const id='dev.argus.taskmanager.test.eye-'+process.pid+'-'+Number(enabled);
    const [dir]=testDirectories(id);
    mkdirSync(dir,{recursive:true});
    writeFileSync(join(dir,'settings.json'),JSON.stringify({aiAccess:true,aiNetwork:enabled,history:false,updateCheck:false,hotkeyEnabled:false,onboarding:1}));
    const options=['--hidden','--test','--identifier',id];
    const app=spawn(exe,[...options,'--stop-after','10'],{windowsHide:true,stdio:'ignore'});
    const stopped=once(app,'exit');
    try {
      const msg=(id,method,params)=>({jsonrpc:'2.0',id,method,params});
      const input=[msg(1,'initialize',{protocolVersion:'2025-03-26',clientInfo:{name:'loopback-test',version:'1'},capabilities:{}}),
        msg(undefined,'notifications/initialized',{}),msg(2,'tools/list',{}),
        msg(3,'tools/call',{name:'list_connections',arguments:{listenersOnly:true,pid:process.pid,port:server.address().port}}),
        msg(4,'tools/call',{name:'get_history_connections',arguments:{pid:process.pid}})]
        .map(x=>JSON.stringify(x)).join('\n')+'\n';
      let result;
      for(let retry=0;retry<12;retry++) {
        await wait(400);
        const bridge=spawnSync(exe,[...options,'--mcp'],{input,encoding:'utf8',windowsHide:true,timeout:5000});
        assert.equal(bridge.status,0);
        const replies=bridge.stdout.trim().split(/\r?\n/).map(line=>JSON.parse(line));
        assert.equal(replies[0].result.serverInfo.name,'argus-second-eye');
        assert(replies[1].result.tools.some(x=>x.name==='list_connections'));
        assert(replies[1].result.tools.some(x=>x.name==='get_history_connections'));
        result=replies[2].result;
        if(!result.isError || result.content[0].text.includes('Enable network endpoints')) {
          assert.equal(replies[3].result.isError,true);
          assert.match(replies[3].result.content[0].text,/Enable TCP connection history/);
          break;
        }
      }
      if(enabled) {
        assert.equal(result.isError,false, result.isError ? result.content[0].text : undefined);
        const answer=JSON.parse(result.content[0].text);
        assert.equal(answer.matched,1);
        const row=answer.connections[0];
        assert.equal(row.endpoint.localAddress,'127.0.0.1');
        assert.equal(row.endpoint.pid,process.pid);
        assert.equal(row.endpoint.localPort,server.address().port);
        assert.equal(row.wildcardListener,false);
      } else {
        assert(result.isError);
        assert.match(result.content[0].text,/Enable network endpoints/);
      }
      console.log(enabled?'PASS matched only the test loopback listener':'PASS explicit denial without endpoint permission');
    } finally {
      await stopped;
      cleanupTestProfile(id);
    }
  }
} finally { server.close(); }
