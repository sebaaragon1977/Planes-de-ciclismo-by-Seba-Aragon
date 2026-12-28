// Offline browser regression for *every* route. Software WebGL is a smoke test,
// not a benchmark of real terrain/tile fidelity or headset frame rate.
const { chromium } = require('playwright');
const fs = require('node:fs');
const catalog = require('../rutas/index.json');
const shard = Number(process.env.RV_SHARD || 0), shards = Number(process.env.RV_SHARDS || 1);
const base = 'http://127.0.0.1:8765';
const out = 'visual-results';
fs.mkdirSync(out, { recursive: true });

(async () => {
  const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const results = [];
  try {
    for (const [index, r] of catalog.entries()) {
      if (index % shards !== shard) continue;
      const ctx = await b.newContext({ viewport: { width: 800, height: 450 }, serviceWorkers: 'block' });
      const errors = [];
      await ctx.route('**/*', route => {
        const req = route.request(), u = new URL(req.url());
        return u.origin === base && ['GET','HEAD'].includes(req.method()) ? route.continue() : route.abort();
      });
      await ctx.addInitScript(() => localStorage.setItem('rv_foto', '0'));
      const p = await ctx.newPage();
      p.on('pageerror', e => errors.push(e.message));
      p.on('console', m => {
        if (/THREE\.WebGLProgram|Shader Error|Error creating WebGL context|\[foto\].*no arrancó|\[foto\] Error|\[foto\] TypeError/i.test(m.text())) errors.push(m.text().slice(0, 1200));
      });
      let status = { route: r.id, standard: false, real: r.mundo ? 'not applicable (fictional world)' : false };
      try {
        await p.goto(base + '/?foto=2', { waitUntil: 'domcontentloaded' });
        await p.waitForFunction(() => !!window.__R?.renderer && !!window.rvFoto, null, { timeout: 60000 });
        await p.addStyleTag({ content: '#rv-login {display:none!important}' });
        await p.evaluate(async r => {
          document.getElementById('chkTiles').checked = false;
          const f = await fetch('/' + r.archivo);
          if (!f.ok) throw Error('GPX HTTP ' + f.status);
          window.__R.loadGpxFile(new File([await f.text()], r.id + '.gpx', { type:'application/gpx+xml' }));
        }, r);
        await p.waitForFunction(() => window.__S?.route && !window.__S.loading && window.__R.world() && !document.getElementById('btnStart').disabled, null, { timeout: 90000 });
        await p.evaluate(() => { window.__S.d = Math.min(80, window.__S.route.total/3); window.__R.snapCam(); });
        await p.waitForFunction(() => !window.rvFoto.activo, null, { timeout: 15000 });
        await p.screenshot({path: out + '/' + r.id + '-standard.png', timeout: 30000});
        status.standard = true;
        status.lengthKm = await p.evaluate(() => window.__S.route.total / 1000);
        if (Math.abs(status.lengthKm-r.km)/r.km > .05) throw Error('Runtime route length differs by more than 5%');
        if (r.vueltas && !await p.evaluate(() => !!window.__S.loop)) throw Error('Loop not enabled');
        if (!r.mundo) {
          await p.evaluate(() => document.querySelector('#rvFotoModo [role=radio]').click());
          await p.waitForFunction(() => window.rvFoto.activo && window.rvFoto.post.base, null, { timeout: 60000 });
          await p.screenshot({path: out + '/' + r.id + '-real.png', timeout: 30000});
          status.real = true;
          // Simulate only the scenic-mode flag; actual headset transport is not tested.
          await p.evaluate(() => window.__rvVRScenic = true);
          await p.waitForFunction(() => !window.rvFoto.activo && !window.__R.scene.getObjectByName('rv-foto-cielo').visible, null, { timeout: 15000 });
          await p.evaluate(() => { document.querySelectorAll('#rvFotoModo [role=radio]')[1].click(); window.__rvVRScenic = false; });
          await p.waitForFunction(() => !window.rvFoto.on && !window.rvFoto.activo, null, { timeout: 15000 });
          status.scenicFlagRestoresStandard = true;
        }
      } catch (e) { status.failure = e.message; }
      finally { status.errors = errors; results.push(status); console.log(JSON.stringify(status)); await ctx.close(); }
    }
  } finally {
    fs.writeFileSync(out + '/results-' + shard + '.json', JSON.stringify(results,null,2));
    await b.close();
  }
  if (results.some(r => r.failure || r.errors.length || !r.standard || r.real === false)) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
