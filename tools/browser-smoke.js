const { chromium } = require('playwright-core');
const { pathToFileURL } = require('node:url');
const url = pathToFileURL(process.cwd() + '/index.html').href;
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text());
    });
    const click = (s) => page.locator(s).first().click({ timeout: 3000 });
    const size = (width, height) => page.setViewportSize({ width, height });
    await page.context().setOffline(true);
    await page.goto(url);
    const a = require('node:assert/strict');
    const text = (s) => page.locator(s).first().innerText({ timeout: 2000 });
    const svgText = async (s) => (await page.locator(s).first().textContent({ timeout: 2000 })) || '';
    const key = (k) => page.keyboard.press(k);
    const delay = (n) => page.waitForTimeout(n);
    const act = (k) => click('[data-action="' + k + '"]');
    const count = () => page.evaluate(() => NetViz.engine.index);
    const jump = (i) => click('#timeline [data-jump="' + i + '"]');
    const enterModule = async (id) => {
      const home = await page.evaluate(() => document.body.classList.contains('view-home'));
      if (!home) await click('header [data-action=home]');
      await click('#home [data-module=' + id + ']');
    };
    const chooseLesson = async (id) => {
      const mod = await page.evaluate((id) => NetViz.scenarios[id].meta.module, id);
      const state = await page.evaluate((mod) => ({ home: document.body.classList.contains('view-home'), module: NetViz.module }), mod);
      if (state.home || state.module !== mod) {
        if (!state.home) await click('header [data-action=home]');
        await click('#home [data-module=' + mod + ']');
      }
      await click('.lesson[data-course=' + id + ']');
    };
    const submit = () => click('form .primary');
    const wait = async (f, timeout = 6000) => page.waitForFunction(f, null, { timeout });
    const fits = async (label) => {
      const { bad, small } = await page.evaluate(() => {
        const bad = [];
        if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('页面横向溢出');
        if (document.documentElement.scrollHeight > innerHeight + 1) bad.push('页面纵向溢出');
        for (const el of document.querySelectorAll('header, nav, main, aside, footer, #viewport, #scene, .transport'))
          if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
            bad.push((el.id || String(el.className)) + ' 溢出');
        const small = [...document.querySelectorAll('#scene text')]
          .map((n) => {
            const m = n.getScreenCTM();
            return m ? [n.getAttribute('class') || '', +(parseFloat(getComputedStyle(n).fontSize) * m.a).toFixed(1)] : null;
          })
          .filter((row) => row && row[1] > 0 && row[1] < 14);
        return { bad, small };
      });
      a.deepEqual(bad, [], label + ' 布局溢出');
      a.deepEqual(small, [], label + ' SVG 文字小于 14px');
    };

    a.equal(await page.locator('#home').isVisible(), true);
    a.equal(await page.locator('.workspace').isVisible(), false);
    a.equal(await page.locator('#modules .module-card').count(), 3);
    a.match(await text('#modules'), /计算机网络基础/);
    a.match(await text('#modules'), /移动通信原理/);
    a.match(await text('#modules'), /13 课时 · 已完整开放/);
    a.match(await text('#modules'), /HCIA-Datacom/);
    a.equal(await page.locator('.module-card .module-level').count(), 3, '三张卡片都应显示难度徽标');
    a.equal(await page.locator('.module-card .module-advice').count(), 3, '三张卡片都应显示建议行');
    a.match(await text('#modules'), /难度 · 基础/);
    a.match(await text('#modules'), /难度 · 进阶/);
    a.equal(await page.locator('header #resetProgress').isVisible(), true, '重置进度按钮应位于顶栏');
    a.equal(await page.locator('#version').isVisible(), true);
    a.equal(await text('#version'), 'v2.5.5 Debug');
    const cardMetrics = await page.evaluate(() =>
      [...document.querySelectorAll('.module-card')].map((c) => {
        const d = c.querySelector('.module-desc'),
          adv = c.querySelector('.module-advice');
        return [
          c.scrollWidth,
          c.clientWidth,
          d.scrollWidth,
          d.clientWidth,
          Math.round(d.getBoundingClientRect().height),
          Math.round(adv.getBoundingClientRect().height),
        ];
      })
    );
    for (const [sw, cw, dsw, dcw] of cardMetrics) {
      a.equal(sw, cw, '模块卡片不应横向溢出');
      a.equal(dsw, dcw, '模块简介应完整折行');
    }
    a.ok(
      cardMetrics.every((m) => m[4] === cardMetrics[0][4]),
      '三张卡片的简介高度应一致'
    );
    a.ok(
      cardMetrics.every((m) => m[5] === cardMetrics[0][5]),
      '三张卡片的建议行高度应一致'
    );
    await click('#records');
    a.match(await text('#dialog'), /第一模块 · 计算机网络基础/);
    a.match(await text('#dialog'), /第二模块 · 移动通信原理/);
    a.doesNotMatch(await text('#dialog'), /打印本课练习卷/);
    a.doesNotMatch(await text('#dialog'), /重置进度/);
    await key('Escape');
    await click('#home [data-module=net]');
    a.equal(await page.locator('#home').isVisible(), false);
    a.match(await text('#moduleInfo'), /第一模块[\s\S]*计算机网络基础/);
    a.match(await text('#moduleInfo'), /难度 基础/);
    a.equal(await page.locator('#version').isVisible(), true);
    a.equal(await page.locator('.lesson').count(), 11);
    a.equal(await page.locator('.lesson .lv').count(), 11);
    a.equal(await page.locator('.chapter').count(), 4);
    a.match(await text('#title'), /分层与封装/);
    a.equal(await page.locator('#reader').isVisible(), true);
    a.equal(await page.locator('#scene').isVisible(), false);
    await chooseLesson('arp');
    await click('#stages [data-stage=animate]');
    a.equal(await count(), 0);
    await fits('1366×768');
    await click('[data-node=pc1]');
    a.match(await text('#dialog'), /192.168.1.10/);
    await key('Escape');
    await click('#panel .term');
    a.match(await text('#dialog'), /映射/);
    await key('Escape');
    await key('ArrowRight');
    a.equal(await count(), 1);
    await delay(440);
    await key('Space');
    const pos = () => page.locator('.flying').first().getAttribute('transform');
    const frozen = await pos();
    await delay(350);
    a.equal(frozen, await pos());
    await click('.flying');
    a.equal(await page.locator('#tabs [data-tab=explain]').getAttribute('aria-pressed'), 'true');
    a.doesNotMatch(await text('#panel'), /左侧亮条/);
    await click('#tabs [data-tab=packet]');
    a.match(await text('#panel'), /FF:FF/);
    await click('#tabs [data-tab=explain]');
    await page.selectOption('#speed', '2');
    await click('#play');
    await wait(() => !document.querySelector('#overlay').hidden);
    a.equal(await count(), 2);
    await key('ArrowRight');
    a.equal(await count(), 2);
    await click('#dialog .option:nth-child(2)');
    await submit();
    a.match(await text('#dialog'), /实际结果/);
    await act('continue');
    await wait(
      () =>
        document.querySelectorAll('.flying')[1] &&
        document.querySelectorAll('.flying')[1].getAttribute('visibility') === 'visible'
    );
    await wait(() => NetViz.engine.index === 4 && !NetViz.engine.running);
    await click('#tabs [data-tab=explain]');
    a.match(await text('#panel'), /BA:BB:BB/);
    await act('review');
    await click('[data-repredict]');
    await click('#dialog .option');
    await submit();
    await act('continue');
    a.equal(await text('#wrongCount'), '');
    await jump(0);
    await jump(3);
    a.equal(await count(), 3);
    await jump(0);
    a.equal(await page.locator('.flying').count(), 0);
    await click('#stages [data-stage=practice]');
    await click('[data-option=link][data-value=off]');
    a.match(await text('#panel'), /参数已变更/);
    a.equal(await page.locator('.wire.off').count(), 1);
    await click('[data-preset="0"]');
    await click('#stages [data-stage=animate]');
    await jump(1);
    await click('#tabs [data-tab=packet]');
    a.match(await text('#panel'), /192.168.1.1\b/);
    await click('#stages [data-stage=practice]');
    await act('default');
    await click('#stages [data-stage=concept]');
    await click('.option');
    await submit();
    a.equal(await text('#wrongCount'), '1');
    await act('review');
    await click('[data-recard]');
    await click('.option:nth-child(2)');
    await submit();
    a.equal(await text('#wrongCount'), '');
    await click('.tail [data-card="1"]');
    for (let n of [1, 2, 4]) await click('.option:nth-child(' + n + ')');
    await submit();
    a.match(await text('#panel'), /回答正确/);
    await click('.tail [data-card="2"]');
    await click('.order:nth-child(2) [data-move="-1"]');
    a.match(await text('.order'), /未命中/);
    await click('#stages [data-stage=practice]');
    await click('#tabs [data-tab=quiz]');
    await page.fill('form input[name=answer]', 'ba-BB BB:00 00-02');
    await submit();
    a.match(await text('#panel'), /回答正确/);
    await click('#stages [data-stage=animate]');
    await jump(4);
    await page.reload();
    a.equal(await page.locator('#home').isVisible(), true);
    await enterModule('net');
    a.match(await text('#title'), /分层与封装/);
    a.equal(await page.locator('#reader').isVisible(), true);
    await chooseLesson('arp');
    await click('#stages [data-stage=animate]');
    a.equal(await count(), 4);
    a.match(await text('#panel'), /写入/);
    await act('teacher');
    a.equal(await page.locator('#menu').isVisible(), true);
    await jump(2);
    await act('next');
    a.equal(await count(), 3);
    a.equal(await page.locator('#overlay').isVisible(), false);
    await act('teacher');
    await key('T');
    await key('F');
    await delay(150);
    a.equal(await page.evaluate(() => !!document.fullscreenElement), true);
    await key('F');
    await act('records');
    const pending = page.waitForEvent('download', { timeout: 3000 });
    await act('export');
    const file = await (await pending).path();
    await key('Escape');
    await act('clear');
    await act('confirmClear');
    a.equal(await page.locator('#home').isVisible(), true);
    await enterModule('net');
    a.match(await text('#title'), /分层与封装/);
    a.equal(await count(), 0);
    await act('records');
    await act('import');
    await page.setInputFiles('#file', file);
    await act('confirmImport');
    a.equal(await page.locator('#home').isVisible(), true);
    await enterModule('net');
    a.match(await text('#title'), /分层与封装/);
    a.equal(await page.locator('#reader').isVisible(), true);
    await chooseLesson('arp');
    await click('#stages [data-stage=animate]');
    a.equal(await count(), 3);
    await chooseLesson('subnet');
    await click('#stages [data-stage=practice]');
    await page.fill('[data-param=ip]', '1.2.3.999');
    await key('Tab');
    a.match(await text('#panel'), /请输入上方/);
    await page.fill('[data-param=ip]', '192.168.1.191');
    await key('Tab');
    a.doesNotMatch(await text('#panel'), /是广播地址/);
    await act('run');
    await wait(() => NetViz.engine.index === NetViz.current.steps.length - 1 && !NetViz.engine.running, 20000);
    a.doesNotMatch(await text('#panel'), /是广播地址/);
    a.equal(await page.locator('#panel [data-cell]').count(), 4);
    await page.fill('[data-cell="4|地址计算|块编号||"]', '2');
    await page.fill('[data-cell="4|地址计算|网络地址||"]', '192.168.1.128');
    await page.fill('[data-cell="4|地址计算|广播地址||"]', '192.168.1.191');
    await page.fill('[data-cell="4|地址计算|可用主机||"]', '62');
    await submit();
    a.match(await text('#panel'), /是广播地址/);
    a.equal(await page.locator('#panel [data-cell]').count(), 0);
    await click('#stages [data-stage=animate]');
    const cards = () => page.locator('#scene .address .card b').allInnerTexts();
    const settled = () => wait(() => !NetViz.engine.running);
    await jump(0);
    a.deepEqual(await cards(), ['?', '?', '?']);
    a.match(await text('#scene .subnet'), /子网掩码/);
    await settled();
    a.doesNotMatch(await text('#scene .subnet'), /\.128/);
    await jump(1);
    await settled();
    a.equal(await page.locator('#scene .spacebar .blocks i').count(), 4);
    a.match(await text('#scene .space-note'), /块编号 2/);
    a.deepEqual(await cards(), ['?', '?', '?']);
    await jump(2);
    await settled();
    a.match(await text('#scene .space-note'), /置 0/);
    a.deepEqual(await cards(), ['.128', '?', '?']);
    await jump(3);
    await settled();
    a.match(await text('#scene .space-note'), /置 1/);
    a.deepEqual(await cards(), ['.128', '.191', '?']);
    await jump(4);
    await settled();
    a.deepEqual(await cards(), ['.128', '.191', '.129 – .190']);
    a.match(await text('#scene .space-note'), /共 62 个/);
    await fits('subnet 1366×768');
    console.log('PASS: 子网划分动画按五步逐步推导（掩码 / 地址块 / 网络地址 / 广播地址 / 主机范围）');
    await chooseLesson('encap');
    await click('#stages [data-stage=animate]');
    await click('[data-inspect="layer3"]');
    a.equal(await page.locator('#tabs [data-tab=explain]').getAttribute('aria-pressed'), 'true');
    a.doesNotMatch(await text('#panel'), /左侧亮条/);
    await click('#tabs [data-tab=packet]');
    await click('[data-inspect="layer3"]');
    a.match(await text('#panel'), /FCS/);
    await click('#tabs [data-tab=explain]');
    await size(1024, 768);
    await act('drawer');
    await click('#menu');
    await chooseLesson('dns');
    await click('#drawer');
    await click('#stages [data-stage=practice]');
    await click('[data-option=cache][data-value=hit]');
    await act('run');
    await key('Space');
    await wait(() => NetViz.engine.index === NetViz.current.steps.length - 1 && !NetViz.engine.running);
    a.equal(await page.locator('.drawer-open').count(), 1);
    a.equal(await page.locator('#panel [data-cell]').count(), 1);
    await page.fill('[data-cell="1|解析过程|缓存||"]', '192.0.2.80');
    await submit();
    a.match(await text('#panel'), /预期结果/);
    a.equal(await page.locator('#snapshot').count(), 1);
    await click('#menu');
    await chooseLesson('arp');
    await click('#stages [data-stage=animate]');
    await click('#drawer');
    await click('#tabs [data-tab=explain]');
    await fits('1024×768');
    await act('drawer');
    console.log(
      'PASS: nodes, terms, pause, inspect, speed, predict, queued packets, state restore, variants, all question types, review, shortcuts, fullscreen, records, invalid input, responsive layout'
    );
    await size(1366, 768);
    await click('[data-action=plus]');
    a.equal(await text('#scale'), '110%');
    await click('[data-action=fit]');
    a.equal(await text('#scale'), '100%');
    await act('records');
    await act('sceneFile');
    await page.setInputFiles('#file', require('node:path').resolve('examples/握手序号练习.json'));
    await delay(400);
    a.match(await text('#title'), /握手序号练习/);
    await chooseLesson('congestion');
    await click('#stages [data-stage=animate]');
    await jump(4);
    await click('svg [data-jump="1"]');
    a.equal(await count(), 1);
    await chooseLesson('dns');
    await click('#stages [data-stage=practice]');
    await act("default");
    await click('#stages [data-stage=animate]');
    await jump(1);
    await click('#tabs [data-tab=packet]');
    await click('[data-part="flight0"]');
    a.equal(await text('.inspect>div:nth-child(4) b'), '0');
    await click('[data-part="flight1"]');
    a.equal(await text('.inspect>div:nth-child(4) b'), '1');
    await chooseLesson('icmp');
    await click('#stages [data-stage=animate]');
    await jump(3);
    await click('#tabs [data-tab=packet]');
    await click('[data-part="flight0"]');
    a.equal(await text('.inspect>div:nth-child(3) b'), '64');
    await click('[data-part="flight2"]');
    a.equal(await text('.inspect>div:nth-child(3) b'), '62');
    await chooseLesson('arp');
    await click('#stages [data-stage=practice]');
    a.equal(await page.locator('.transport').isVisible(), false);
    a.equal(await page.locator('#slots .chip').count(), 3);
    a.doesNotMatch(await text('#panel'), /预期结果/);
    const held = await count();
    await key('ArrowRight');
    await key('Space');
    a.equal(await count(), held);
    await click('[data-option="mask"][data-value="28"]');
    await act('run');
    await wait(() => NetViz.engine.index === NetViz.current.steps.length - 1 && !NetViz.engine.running, 20000);
    a.equal(await page.locator('#overlay').isVisible(), false);
    a.doesNotMatch(await text('#panel'), /预期结果/);
    a.equal(await page.locator('#panel [data-cell]').count(), 1);
    await page.fill('[data-cell="4|解析状态|目标 IP||"]', '192.168.1.1');
    await submit();
    a.match(await text('#panel'), /预期结果/);
    a.equal(await page.locator('#snapshot').count(), 1);
    await click('[data-preset="2"]');
    a.doesNotMatch(await text('#panel'), /预期结果/);
    await chooseLesson('encap');
    await click('#stages [data-stage=practice]');
    await click('[data-inspect="layer3"]');
    a.equal(await page.locator('#stages [data-stage=practice]').getAttribute('aria-pressed'), 'true');
    await chooseLesson('congestion');
    await click('#stages [data-stage=animate]');
    await jump(4);
    await click('#stages [data-stage=practice]');
    const pinned = await count();
    await click('svg [data-jump="1"]');
    a.equal(await count(), pinned);
    console.log('PASS: 交互实践档隐藏分节切换框、跑完揭晓结果、不弹预测题、舞台只读');
    await chooseLesson('tcp');
    await click('#stages [data-stage=practice]');
    a.equal(await page.locator('#tabs [data-tab=diag]').isVisible(), false);
    await chooseLesson('arp');
    await click('#stages [data-stage=practice]');
    await click('#tabs [data-tab=diag]');
    a.match(await text('#panel'), /开始排错/);
    await act('diagnose');
    await wait(() => NetViz.engine.index === NetViz.current.steps.length - 1 && !NetViz.engine.running, 20000);
    a.equal(await page.locator('#panel .param').count(), 0);
    a.equal(await page.locator('#slots .chip').count(), 0);
    a.equal(await page.locator('#scene .handle').count(), 0);
    a.equal(await page.locator('#tabs [data-tab=lab]').isVisible(), false);
    await click('[data-node=pc1]');
    a.equal(await page.locator('#overlay').isVisible(), false);
    const evidence = page.locator('[data-evidence]').first();
    if (await evidence.count()) {
      await evidence.click();
      a.match(await text('#dialog'), /MAC|IP/);
      await key('Escape');
    }
    const faultId = await page.evaluate(() => NetViz.ui.diag.id);
    const fault = await page.evaluate((id) => NetViz.faults.arp.find((f) => f.id === id), faultId);
    await click('#panel .option:nth-child(' + ((fault.cause.answer + 1) % fault.cause.options.length + 1) + ')');
    await submit();
    a.match(await text('#panel'), /参考答案/);
    await click('#panel .option:nth-child(' + (fault.cause.answer + 1) + ')');
    await submit();
    a.match(await text('#panel'), /修复/);
    await click('#tabs [data-tab=lab]');
    for (const [k, v] of Object.entries(fault.fixed[0])) await click('[data-option="' + k + '"][data-value="' + v + '"]');
    await click('#tabs [data-tab=diag]');
    await act('run');
    await wait(() => NetViz.engine.index === NetViz.current.steps.length - 1 && !NetViz.engine.running, 20000);
    a.match(await text('#panel'), /已修好/);
    a.equal(await page.locator('#result').count(), 1);
    await act('newFault');
    await wait(() => NetViz.engine.index === NetViz.current.steps.length - 1 && !NetViz.engine.running, 20000);
    a.match(await text('#panel'), /观察现象/);
    await act('quitDiag');
    a.equal(await page.locator('#tabs [data-tab=lab]').isVisible(), true);
    a.equal(await page.locator('#panel .param').count(), 3);
    console.log('PASS: 排错挑战（隐藏参数与手柄、证据弹层、病因判分、修复验证、换题与放弃）');
    await click('#stages [data-stage=animate]');
    await jump(0);
    await click('#stages [data-stage=practice]');
    a.match(await text('footer [data-action=keys]'), /重跑实验/);
    await key('ArrowRight');
    await key('Space');
    a.equal(await count(), 0);
    await key('Period');
    a.equal(await count(), 1);
    await key('Comma');
    a.equal(await count(), 0);
    await key('KeyR');
    await wait(() => NetViz.engine.index === NetViz.current.steps.length - 1 && !NetViz.engine.running, 20000);
    a.equal(await page.locator('#result').count(), 1);
    await act('keys');
    a.match(await text('#dialog'), /交互实践/);
    await key('Escape');
    await click('#stages [data-stage=animate]');
    a.match(await text('footer [data-action=keys]'), /空格/);
    await jump(1);
    await key('KeyR');
    await key('KeyP');
    await key('Period');
    await key('Comma');
    a.equal(await count(), 1);
    await click('#stages [data-stage=concept]');
    a.equal(await page.locator('footer [data-action=keys]').isVisible(), false);
    console.log('PASS: 动画演示与交互实践的快捷键分档');
    for (const id of ['arp', 'subnet', 'icmp', 'route', 'dns', 'window', 'http', 'congestion']) {
      await chooseLesson(id);
      await click('#stages [data-stage=practice]');
      a.equal(await page.locator('#tabs [data-tab=diag]').isVisible(), true, id + ' 应有排错');
    }
    for (const id of ['tcp', 'encap', 'udp']) {
      await chooseLesson(id);
      await click('#stages [data-stage=practice]');
      a.equal(await page.locator('#tabs [data-tab=diag]').isVisible(), false, id + ' 不应有排错');
    }
    await chooseLesson('tcp');
    await click('#stages [data-stage=practice]');
    await act('run');
    await wait(() => NetViz.engine.index === NetViz.current.steps.length - 1 && !NetViz.engine.running, 60000);
    a.equal(await page.locator('#panel [data-cell]').count(), 2);
    a.match(await text('#panel'), /第 5 步/);
    await page.fill('[data-cell="4|连接状态|客户端||"]', 'FIN-WAIT-2');
    await page.fill('[data-cell="5|连接状态|客户端||"]', 'TIME-WAIT');
    await submit();
    a.equal(await page.locator('#panel [data-cell]').count(), 0);
    await chooseLesson('icmp');
    await click('#stages [data-stage=practice]');
    a.equal(await page.locator('#scene .handle').count(), 1);
    console.log('PASS: 排错与填空铺到全部带参课，中间步填空与拓扑手柄生效');
    for (const id of await page.evaluate(() => Object.keys(NetViz.scenarios))) {
      await chooseLesson(id);
      await click('#stages [data-stage=animate]');
      a.equal(
        await page.locator('#tabs [data-tab=explain]').getAttribute('aria-pressed'),
        'true',
        id + ' 动画演示应落在步骤讲解'
      );
      a.equal(
        await page.locator('#tabs [data-tab=packet]').getAttribute('aria-pressed'),
        'false',
        id + ' 不应自动选中报文'
      );
    }
    await chooseLesson('tcp');
    await click('#stages [data-stage=animate]');
    await jump(1);
    await click('#scene .message');
    a.equal(await page.locator('#tabs [data-tab=explain]').getAttribute('aria-pressed'), 'true', '时序消息点击不切到报文');
    await chooseLesson('encap');
    await click('#stages [data-stage=animate]');
    await jump(2);
    a.equal(await page.locator('#tabs [data-tab=explain]').getAttribute('aria-pressed'), 'true', '步进不切到报文');
    await click('[data-inspect="layer2"]');
    a.equal(await page.locator('#tabs [data-tab=explain]').getAttribute('aria-pressed'), 'true', '封装层点击不切到报文');
    console.log('PASS: 动画演示档右侧卡片统一落在步骤讲解（全部课时 + 画布点击 + 步进）');
    await click('header [data-action=home]');
    a.equal(await page.locator('#home').isVisible(), true);
    a.equal(await page.locator('.workspace').isVisible(), false);
    a.equal(await page.locator('#homeBtn').isVisible(), false);
    await click('#home [data-module=mobile]');
    a.match(await text('#moduleInfo'), /第二模块[\s\S]*移动通信原理/);
    a.match(await text('#moduleInfo'), /难度 进阶/);
    a.equal(await page.locator('.lesson').count(), 13);
    a.equal(await page.locator('.lesson .lv').count(), 13);
    a.equal(await page.locator('.chapter').count(), 6);
    a.match(await text('#title'), /通信系统的一般模型/);
    a.equal(await page.locator('#reader').isVisible(), true);
    await click('#stages [data-stage=animate]');
    a.match(await text('#legend'), /基带 \/ 已调 \/ 噪声/);
    a.doesNotMatch(await text('#legend'), /ICMP/);
    await fits('comm-model 1366×768');
    await jump(2);
    await delay(1100);
    a.equal(await page.locator('.flying.icmp').getAttribute('visibility'), 'visible');
    a.equal(await page.locator('.flying.arp').getAttribute('visibility'), 'visible');
    await wait(() => NetViz.engine.index === 2 && !NetViz.engine.running);
    await click('.lesson[data-course=pcm]');
    await click('#stages [data-stage=animate]');
    await jump(0);
    a.match(await svgText('#scene .pcm-caption'), /模拟信号/);
    await wait(() => !NetViz.engine.running);
    await jump(1);
    await wait(() => !NetViz.engine.running);
    a.match(await svgText('#scene .pcm-caption'), /抽样/);
    a.equal(await page.locator('#scene .pcm-sample').count(), 7);
    await jump(2);
    await wait(() => !NetViz.engine.running);
    a.equal(await page.locator('#scene .pcm-quant').count(), 7);
    await fits('pcm 1366×768');
    await jump(3);
    await wait(() => !NetViz.engine.running);
    a.equal((await page.locator('#scene .pcm-bits').allTextContents()).join(' '), '000 011 010 000 001 100 111');
    a.match(await svgText('#scene .pcm-bittext'), /000 011 010 000 001 100 111/);
    await click('#stages [data-stage=concept]');
    a.equal(await page.locator('#reader .fig svg.pcm').count(), 2);
    await size(1024, 768);
    await click('#stages [data-stage=animate]');
    await delay(300);
    await fits('pcm 1024×768');
    await size(1366, 768);
    await click('header [data-action=home]');
    a.equal(await page.locator('#home').isVisible(), true);
    await click('#home [data-module=net]');
    a.match(await text('#title'), /分层与封装/);
    a.equal(await page.locator('.lesson[data-course=encap]').count(), 1);
    a.equal(await page.locator('.lesson[data-course=pcm]').count(), 0);
    console.log('PASS: 首页模块选择、退出与重选、第二模块 13 课时完整版');
    // 第二模块完整版：新画布布局、全部课时排错与填空、版本号
    const fitStructure = async (label) => {
      const bad = await page.evaluate(() => {
        const box = document.querySelector('#scene .structure') || document.querySelector('#scene .network');
        if (!box) return { over: 999, min: null };
        const r = box.getBoundingClientRect();
        let over = 0,
          min = null;
        for (const el of box.querySelectorAll('*')) {
          const er = el.getBoundingClientRect();
          if (!er.width || !er.height) continue;
          over = Math.max(over, er.right - r.right, r.left - er.left, er.bottom - r.bottom, r.top - er.top);
        }
        for (const t of box.querySelectorAll('text')) {
          const m = t.getScreenCTM();
          if (!m) continue;
          const fs = parseFloat(getComputedStyle(t).fontSize) * m.a;
          if (fs > 0) min = min === null ? +fs.toFixed(1) : Math.min(min, +fs.toFixed(1));
        }
        return { over: Math.round(Math.max(0, over)), min };
      });
      a.ok(bad.over <= 2, label + ' 内容不应溢出画布：' + bad.over);
      a.ok(bad.min === null || bad.min >= 13.5, label + ' SVG 文字过小：' + bad.min);
    };
    await enterModule('mobile');
    a.match(await text('#moduleInfo'), /6 个章节 · 13 课时/);
    const mobileIds = await page.evaluate(() => Object.keys(NetViz.scenarios).filter((id) => NetViz.moduleOf(NetViz.scenarios[id]) === 'mobile'));
    a.equal(mobileIds.length, 13);
    for (const id of mobileIds) {
      const hasPractice = await page.evaluate((id) => (NetViz.faults[id] || []).length > 0 && (NetViz.fills[id] || []).length > 0, id);
      a.ok(hasPractice, id + ' 应有排错题和状态表填空');
      await chooseLesson(id);
      await click('#stages [data-stage=practice]');
      a.equal(await page.locator('#tabs [data-tab=lab]').isVisible(), true, id + ' 实践档应有实验标签');
      a.equal(await page.locator('#tabs [data-tab=diag]').isVisible(), true, id + ' 实践档应有排错标签');
    }
    await chooseLesson('comm-metrics');
    await click('#stages [data-stage=animate]');
    await jump(5);
    await delay(200);
    await wait(() => !NetViz.engine.running);
    a.equal(await page.locator('#scene .cards-view').count(), 1);
    a.equal(await page.locator('#scene .cards-card').count(), 6);
    a.match(await text('#scene .cards-card.current'), /本例核算/);
    await fitStructure('comm-metrics');
    await chooseLesson('mux');
    await click('#stages [data-stage=animate]');
    await jump(4);
    await delay(200);
    await wait(() => !NetViz.engine.running);
    a.equal(await page.locator('#scene .strips-view').count(), 1);
    a.equal(await page.locator('#scene .strip').count(), 6);
    a.match(await text('#scene .strips-view'), /TDM 接收[\s\S]*同步分路/);
    await fitStructure('mux');
    await chooseLesson('pdh');
    await click('#stages [data-stage=animate]');
    await jump(5);
    await delay(200);
    await wait(() => !NetViz.engine.running);
    a.equal(await page.locator('#scene .strip').count(), 7);
    a.match(await text('#scene .strips-view'), /STM-1[\s\S]*155\.52/);
    await fitStructure('pdh');
    await chooseLesson('baseband-codes');
    await click('#stages [data-stage=animate]');
    await jump(4);
    await delay(200);
    await wait(() => !NetViz.engine.running);
    a.equal(await page.locator('#scene .wave').count(), 1);
    a.equal(await page.locator('#scene .wave-row').count(), 6);
    a.deepEqual(await page.locator('#scene .wave-tag').allTextContents(), ['+V', '-B', '-V']);
    await fitStructure('baseband-codes');
    await chooseLesson('baseband-isi');
    await click('#stages [data-stage=animate]');
    await jump(4);
    await delay(200);
    await wait(() => !NetViz.engine.running);
    a.equal(await page.locator('#scene .network').count(), 1);
    a.equal(await page.locator('#scene .machine').count(), 7);
    a.match(await text('#panel'), /判决输出[\s\S]*正确/);
    await fitStructure('baseband-isi');
    await chooseLesson('ask-fsk');
    await click('#stages [data-stage=animate]');
    await jump(4);
    await delay(200);
    await wait(() => !NetViz.engine.running);
    a.equal(await page.locator('#scene .wave').count(), 1);
    a.equal(await page.locator('#scene .wave-row').count(), 7);
    a.match(await text('#panel'), /10110010/);
    await fitStructure('ask-fsk');
    await chooseLesson('psk-dpsk');
    await click('#stages [data-stage=animate]');
    await jump(4);
    await delay(200);
    await wait(() => !NetViz.engine.running);
    a.equal(await page.locator('#scene .wave-row').count(), 6);
    a.match(await svgText('#scene .wave'), /2DPSK/);
    a.match(await text('#panel'), /10110010/);
    await fitStructure('psk-dpsk');
    await chooseLesson('error-basic');
    await click('#stages [data-stage=animate]');
    await jump(3);
    await delay(200);
    await wait(() => !NetViz.engine.running);
    a.equal(await page.locator('#scene .matrix-view').count(), 1);
    a.match(await text('#scene .matrix-view'), /接收端复算/);
    a.match(await text('#panel'), /校验结论[\s\S]*通过/);
    await fitStructure('error-basic');
    await chooseLesson('linear-code');
    a.equal(await page.locator('#reader .fig .matrix-view').count(), 1);
    await click('#stages [data-stage=animate]');
    await jump(3);
    await delay(200);
    await wait(() => !NetViz.engine.running);
    a.equal(await page.locator('#scene .matrix-view').count(), 1);
    a.match(await text('#panel'), /1011001/);
    await fitStructure('linear-code');
    await chooseLesson('cyclic-conv');
    await click('#stages [data-stage=animate]');
    await jump(4);
    await delay(200);
    await wait(() => !NetViz.engine.running);
    a.equal(await page.locator('#scene .matrix-view').count(), 1);
    a.equal(await text('#scene .matrix-footer'), '接收端余数 000，CRC 校验通过');
    a.match(await text('#panel'), /校验结论[\s\S]*通过/);
    await fitStructure('cyclic-conv');
    await chooseLesson('sync');
    await click('#stages [data-stage=animate]');
    await jump(3);
    await delay(200);
    await wait(() => !NetViz.engine.running);
    a.equal(await page.locator('#scene .wave-row').count(), 4);
    a.match(await text('#panel'), /抽样结果[\s\S]*正确/);
    await fitStructure('sync');
    // 新课时状态表填空（comm-metrics）与排错修复（linear-code）
    await chooseLesson('comm-metrics');
    await click('#stages [data-stage=practice]');
    await act('run');
    await wait(() => NetViz.engine.index === NetViz.current.steps.length - 1 && !NetViz.engine.running, 30000);
    a.equal(await page.locator('#panel [data-cell]').count(), 1);
    await page.fill('#panel [data-cell]', '2400 bit/s');
    await submit();
    a.match(await text('#panel'), /预期结果/);
    await chooseLesson('linear-code');
    await click('#stages [data-stage=practice]');
    await click('#tabs [data-tab=diag]');
    await act('diagnose');
    await wait(() => NetViz.engine.index === NetViz.current.steps.length - 1 && !NetViz.engine.running, 20000);
    a.equal(await page.locator('#panel .param').count(), 0);
    const linearFault = await page.evaluate(() => NetViz.faults['linear-code'][0]);
    await click('#panel .option:nth-child(' + (linearFault.cause.answer + 1) + ')');
    await submit();
    a.match(await text('#panel'), /修复/);
    await click('#tabs [data-tab=lab]');
    await click('[data-option=fix][data-value=on]');
    await click('#tabs [data-tab=diag]');
    await act('run');
    await wait(() => NetViz.engine.index === NetViz.current.steps.length - 1 && !NetViz.engine.running, 20000);
    a.match(await text('#panel'), /已修好/);
    await enterModule('net');
    a.match(await text('#title'), /分层与封装/);
    console.log('PASS: 第二模块 13 课时完整版（新画面布局、排错与填空全覆盖、版本号）');
    // 术语手册：按模块过滤、章节 / 课时两级父分级、搜索合并与查看知识点跳转
    const termRow = (name) =>
      page.locator('.term-item').filter({ has: page.locator('.term-name', { hasText: new RegExp('^' + name + '$') }) });
    await act('glossary');
    a.equal(await page.locator('#dialog.glossary').count(), 1);
    a.match(await text('.glossary-scope'), /第一模块 · 计算机网络基础/);
    a.match(await text('.glossary-scope'), /78 条术语/);
    a.equal(await page.locator('.glossary-chapter').count(), 4);
    a.equal(await page.locator('.glossary-lesson').count(), 11);
    a.equal(await page.locator('.term-item').count(), 78);
    a.equal(await page.locator('.term-item .term-jump').count(), 78);
    a.doesNotMatch(await text('#glossaryList'), /抽样定理|PCM|信源/);
    a.deepEqual(await page.locator('.glossary-chapter > summary strong').allTextContents(), ['网络基础', '网络层', '传输层', '应用层']);
    a.deepEqual(
      (await page.locator('.glossary-lesson > summary').allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim()),
      [
        '第 1 课 分层与封装 9 条',
        '第 2 课 IP 寻址与子网划分 6 条',
        '第 3 课 ARP 地址解析 8 条',
        '第 4 课 ICMP 与网络诊断 4 条',
        '第 5 课 跨网段路由转发 4 条',
        '第 6 课 TCP 握手与挥手 12 条',
        '第 7 课 滑动窗口与重传 6 条',
        '第 8 课 拥塞控制 9 条',
        '第 9 课 UDP 与 TCP 对比 7 条',
        '第 10 课 DNS 域名解析 8 条',
        '第 11 课 HTTP 请求与响应 5 条',
      ]
    );
    await termRow('ARP').locator('.term-toggle').click();
    a.equal(await termRow('ARP').locator('.term-toggle').getAttribute('aria-expanded'), 'true');
    a.match(await termRow('ARP').locator('.term-body').innerText(), /地址解析协议/);
    a.match(
      await termRow('ARP').locator('.term-foot').innerText(),
      /第 2 章[\s\S]*网络层[\s\S]*第 3 课[\s\S]*ARP 地址解析[\s\S]*知识点[\s\S]*找到下一跳/
    );
    await page.fill('#lookup', 'ARP 缓存');
    a.equal(await page.locator('.glossary-chapter:not([hidden])').count(), 1);
    a.equal(await page.locator('.glossary-lesson:not([hidden])').count(), 1);
    a.deepEqual(await page.locator('.term-item:not([hidden]) .term-name').allTextContents(), ['ARP', 'ARP 缓存']);
    a.match(await text('.glossary-chapter:not([hidden]) > summary'), /第 2 章[\s\S]*网络层[\s\S]*2 条匹配/);
    a.match(await text('.glossary-lesson:not([hidden]) > summary'), /第 3 课[\s\S]*ARP 地址解析[\s\S]*2 条匹配/);
    a.match(await text('#glossaryCount'), /2 \/ 78 条术语/);
    await page.fill('#lookup', '不存在的术语');
    a.equal(await page.locator('.term-item:not([hidden])').count(), 0);
    a.equal(await page.locator('#noTerm').isVisible(), true);
    a.match(await text('#glossaryCount'), /0 \/ 78 条术语/);
    await page.fill('#lookup', '');
    a.equal(await page.locator('.term-item:not([hidden])').count(), 78);
    a.equal(await page.locator('#noTerm').isVisible(), false);
    a.match(await text('#glossaryCount'), /78 条术语/);
    await page.fill('#lookup', 'ARP 缓存');
    await termRow('ARP 缓存').locator('.term-jump').click();
    a.equal(await page.locator('#overlay').isVisible(), false);
    a.match(await text('#title'), /ARP 地址解析/);
    a.equal(await page.locator('#reader').isVisible(), true);
    a.equal(await page.locator('#stages [data-stage=concept]').getAttribute('aria-pressed'), 'true');
    a.equal(await page.locator('#reader .sec.current').getAttribute('id'), 'sec-2');
    a.match(await text('#reader .sections button.selected'), /缓存命中与未命中/);
    await enterModule('mobile');
    await act('glossary');
    a.equal(await page.locator('#dialog.glossary').count(), 1);
    a.match(await text('.glossary-scope'), /第二模块 · 移动通信原理/);
    a.match(await text('.glossary-scope'), /85 条术语/);
    a.equal(await page.locator('.glossary-chapter').count(), 6);
    a.equal(await page.locator('.glossary-lesson').count(), 13);
    a.equal(await page.locator('.term-item').count(), 85);
    a.equal(await page.locator('.term-item .term-jump').count(), 85);
    a.doesNotMatch(await text('#glossaryList'), /协议栈|ARP|Content-Length/);
    a.deepEqual(await page.locator('.glossary-chapter > summary strong').allTextContents(), ['通信系统概述', '模拟信号数字化', '数字复用与复接', '数字基带传输', '数字调制', '差错控制与同步']);
    a.deepEqual(await page.locator('.glossary-lesson > summary strong').allTextContents(), [
      '通信系统的一般模型',
      '通信方式与性能指标',
      'PCM 脉冲编码调制',
      '复用技术：FDM 与 TDM',
      '数字复接与 PCM30/32',
      '常用基带码型',
      '数字基带传输系统与码间串扰',
      '二进制振幅与频移键控',
      '二进制相移键控',
      '差错控制与简单检错码',
      '线性分组码与汉明码',
      '循环码、CRC 与卷积码',
      '同步技术',
    ]);
    await page.fill('#lookup', '抽样定理');
    a.match(await text('.glossary-chapter:not([hidden]) > summary'), /第 2 章[\s\S]*模拟信号数字化[\s\S]*2 条匹配/);
    a.match(await text('.glossary-lesson:not([hidden]) > summary'), /第 3 课[\s\S]*PCM 脉冲编码调制[\s\S]*2 条匹配/);
    a.deepEqual(await page.locator('.term-item:not([hidden]) .term-name').allTextContents(), ['抽样', '抽样定理']);
    await termRow('抽样定理').locator('.term-jump').click();
    a.equal(await page.locator('#overlay').isVisible(), false);
    a.match(await text('#title'), /PCM 脉冲编码调制/);
    a.equal(await page.locator('#reader .sec.current').getAttribute('id'), 'sec-1');
    a.match(await text('#reader .sections button.selected'), /抽样与量化/);
    await click('#reader .sections button[data-sec="0"]');
    await delay(400);
    await page.locator('#reader .term').filter({ hasText: /^PCM$/ }).first().click();
    a.equal(await page.locator('#dialogTitle').innerText(), 'PCM');
    a.match(
      await text('#dialog .term-foot'),
      /第 2 章[\s\S]*模拟信号数字化[\s\S]*第 3 课[\s\S]*PCM 脉冲编码调制[\s\S]*编码与 PCM/
    );
    a.match(await text('#dialog .term-jump.full'), /查看知识点：编码与 PCM/);
    await click('#dialog .term-jump.full');
    a.equal(await page.locator('#reader .sec.current').getAttribute('id'), 'sec-2');
    a.match(await text('#reader .sections button.selected'), /编码与 PCM/);
    await size(1024, 768);
    await click('#menu');
    await act('glossary');
    await delay(250);
    const modalFit = await page.evaluate(() => {
      const d = document.querySelector('#dialog'),
        b = document.querySelector('#dialog .modal-body');
      return {
        dialog: d.scrollWidth - d.clientWidth,
        body: b.scrollWidth - b.clientWidth,
        rows: [...document.querySelectorAll('.term-row')].filter((r) => r.scrollWidth > r.clientWidth + 1).length,
      };
    });
    a.ok(modalFit.dialog <= 1, '术语手册弹层不应横向溢出');
    a.ok(modalFit.body <= 1, '术语手册内容不应横向溢出');
    a.equal(modalFit.rows, 0, '术语行不应横向溢出');
    await key('Escape');
    await size(1366, 768);
    console.log('PASS: 术语手册按模块过滤、章节 / 课时两级父分级、搜索合并与查看知识点跳转');
    // HCIA-Datacom：换肤对比度、其它模块令牌值不变与命令行面板交互
    const tokenNames = [
      '--accent', '--primary', '--selected', '--grad-a', '--grad-b', '--glow', '--tint', '--tint-text',
      '--dev-glow', '--progress-a', '--progress-b', '--aurora-1', '--aurora-2', '--aurora-3', '--aurora-4',
      '--arp', '--ip', '--icmp', '--tcp', '--udp', '--dns', '--http', '--danger',
    ];
    const semanticTokens = ['--arp', '--ip', '--icmp', '--tcp', '--udp', '--dns', '--http', '--danger'];
    const baseDark = {
      '--accent': '#8f9dff', '--primary': '#5b6cff', '--selected': 'rgba(124, 140, 255, 0.16)',
      '--grad-a': '#7b5cff', '--grad-b': '#3d7bff', '--glow': 'rgba(91, 108, 255, 0.45)',
      '--tint': 'rgba(124, 140, 255, 0.16)', '--tint-text': '#cfd6ff', '--dev-glow': 'rgba(110, 125, 255, 0.65)',
      '--progress-a': '#8f7bff', '--progress-b': '#35d0ff', '--aurora-1': '#6b4cff', '--aurora-2': '#1f6bff',
      '--aurora-3': '#18c8e8', '--aurora-4': '#ff5fb8',
    };
    const baseLight = {
      '--accent': '#4a5cf0', '--primary': '#4a5cf0', '--selected': 'rgba(74, 92, 240, 0.1)',
      '--grad-a': '#7b5cff', '--grad-b': '#3d7bff', '--glow': 'rgba(74, 92, 240, 0.35)',
      '--tint': 'rgba(74, 92, 240, 0.1)', '--tint-text': '#4a5cf0', '--dev-glow': 'rgba(74, 92, 240, 0.45)',
      '--progress-a': '#8f7bff', '--progress-b': '#35d0ff', '--aurora-1': '#8f7bff', '--aurora-2': '#4d8bff',
      '--aurora-3': '#35d0ff', '--aurora-4': '#ff7ac8',
    };
    const redDark = {
      '--accent': '#f78879', '--primary': '#e00010', '--selected': 'rgba(224, 0, 16, 0.16)',
      '--grad-a': '#c00008', '--grad-b': '#e00010', '--glow': 'rgba(224, 0, 16, 0.4)',
      '--tint': 'rgba(224, 0, 16, 0.14)', '--tint-text': '#ffd9d6', '--dev-glow': 'rgba(224, 0, 16, 0.55)',
      '--progress-a': '#c00008', '--progress-b': '#e00010', '--aurora-1': '#e00010', '--aurora-2': '#a00000',
      '--aurora-3': '#f78879', '--aurora-4': '#ffffff',
    };
    const redLight = {
      '--accent': '#c00008', '--primary': '#c00008', '--selected': 'rgba(192, 0, 8, 0.1)',
      '--grad-a': '#c00008', '--grad-b': '#e00010', '--glow': 'rgba(224, 0, 16, 0.35)',
      '--tint': 'rgba(192, 0, 8, 0.1)', '--tint-text': '#7a0006', '--dev-glow': 'rgba(224, 0, 16, 0.45)',
      '--progress-a': '#c00008', '--progress-b': '#e00010', '--aurora-1': '#e00010', '--aurora-2': '#f78879',
      '--aurora-3': '#ffffff', '--aurora-4': '#201814',
    };
    const tokenSnapshot = () =>
      page.evaluate((names) => {
        const cs = getComputedStyle(document.body);
        const tokens = {};
        for (const n of names) tokens[n] = cs.getPropertyValue(n).trim();
        return {
          module: document.body.dataset.module || null,
          light: document.body.classList.contains('light'),
          tokens,
        };
      }, tokenNames);
    const pickTokens = (snap, map) => {
      const out = {};
      for (const k of Object.keys(map)) out[k] = snap.tokens[k];
      return out;
    };
    const isLightTheme = () => page.evaluate(() => document.body.classList.contains('light'));
    const setLight = async (want) => {
      if ((await isLightTheme()) !== want) await act('theme');
    };
    const measureContrast = async (selector) => {
      const loc = page.locator(selector).first();
      await loc.scrollIntoViewIfNeeded();
      await delay(90);
      const fg = await loc.evaluate((el) => getComputedStyle(el).color);
      const normal = await loc.screenshot();
      let bg = null;
      try {
        await loc.evaluate((el) => {
          el.setAttribute('data-contrast-probe', '');
          const st = document.createElement('style');
          st.id = '__contrast_probe_style';
          st.textContent =
            '[data-contrast-probe], [data-contrast-probe] * { color: transparent !important; text-shadow: none !important; }';
          document.head.appendChild(st);
        });
        await delay(40);
        bg = await loc.screenshot();
      } finally {
        await page.evaluate(() => {
          document.querySelectorAll('[data-contrast-probe]').forEach((el) => el.removeAttribute('data-contrast-probe'));
          const st = document.getElementById('__contrast_probe_style');
          if (st) st.remove();
        });
      }
      return page.evaluate(
        async ({ normalPng, bgPng, fg }) => {
          const load = async (b64) => {
            const img = new Image();
            img.src = 'data:image/png;base64,' + b64;
            await img.decode();
            const cv = document.createElement('canvas');
            cv.width = img.naturalWidth;
            cv.height = img.naturalHeight;
            const ctx = cv.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(img, 0, 0);
            return ctx.getImageData(0, 0, cv.width, cv.height);
          };
          const A = await load(normalPng);
          const B = await load(bgPng);
          const parse = (s) => {
            const m = s.match(/rgba?\(([^)]+)\)/);
            const v = m[1].split(',').map(Number);
            return [v[0], v[1], v[2]];
          };
          const lum = (r, g, b) => {
            const f = (x) => {
              x /= 255;
              return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
            };
            return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
          };
          const ratio = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          if (A.width !== B.width || A.height !== B.height) return { n: 0, ratio: 0, fg };
          const [fr, fgc, fb] = parse(fg);
          const lf = lum(fr, fgc, fb);
          let min = 99,
            sum = 0,
            n = 0;
          for (let i = 0; i < A.data.length; i += 4) {
            const diff =
              Math.abs(A.data[i] - B.data[i]) +
              Math.abs(A.data[i + 1] - B.data[i + 1]) +
              Math.abs(A.data[i + 2] - B.data[i + 2]);
            if (diff < 18) continue;
            const dist =
              Math.abs(A.data[i] - fr) +
              Math.abs(A.data[i + 1] - fgc) +
              Math.abs(A.data[i + 2] - fb);
            if (dist > 90) continue;
            const r = ratio(lf, lum(B.data[i], B.data[i + 1], B.data[i + 2]));
            if (r < min) min = r;
            sum += r;
            n++;
          }
          return { n, ratio: n ? +min.toFixed(2) : 0, avg: n ? +(sum / n).toFixed(2) : 0, fg };
        },
        { normalPng: normal.toString('base64'), bgPng: bg.toString('base64'), fg }
      );
    };
    const contrastTargets = [
      ['.reader-body .lead', '正文'],
      ['.goal-list li', '次要文字'],
      ['.reader-meta .eyebrow .level', '难度徽标'],
      ['.reader-body > .primary', '按钮白字'],
    ];
    const contrastResults = [];
    const wasLight = await isLightTheme();
    if (!(await page.evaluate(() => document.body.classList.contains('view-home')))) await click('header [data-action=home]');
    await setLight(false);
    const homeDark = await tokenSnapshot();
    a.equal(homeDark.module, null, '首页不应带模块换肤作用域');
    a.equal(homeDark.light, false);
    a.deepEqual(pickTokens(homeDark, baseDark), baseDark, '首页深色基准令牌应保持原值');
    await click('#home [data-module=net]');
    const netDark = await tokenSnapshot();
    a.equal(netDark.module, 'net');
    a.deepEqual(pickTokens(netDark, baseDark), baseDark, '第一模块深色令牌值不应改变');
    await click('header [data-action=home]');
    await click('#home [data-module=mobile]');
    const mobileDark = await tokenSnapshot();
    a.equal(mobileDark.module, 'mobile');
    a.deepEqual(pickTokens(mobileDark, baseDark), baseDark, '第二模块深色令牌值不应改变');
    await click('header [data-action=home]');
    await click('#home [data-module=hcia]');
    await page.waitForTimeout(350);
    const hciaDark = await tokenSnapshot();
    a.equal(hciaDark.module, 'hcia');
    a.equal(hciaDark.light, false);
    a.deepEqual(pickTokens(hciaDark, redDark), redDark, 'HCIA 深色应启用红白黑换肤令牌');
    for (const k of semanticTokens) a.equal(hciaDark.tokens[k], homeDark.tokens[k], 'HCIA 深色不应改动协议语义色 ' + k);
    for (const [sel, label] of contrastTargets) {
      const m = await measureContrast(sel);
      a.ok(m.n > 100, 'HCIA 深色' + label + '应有足够字形像素参与对比度测量：' + m.n);
      contrastResults.push({ theme: '深色', label, ratio: m.ratio, fg: m.fg, n: m.n });
    }
    await setLight(true);
    const hciaLight = await tokenSnapshot();
    a.equal(hciaLight.module, 'hcia');
    a.equal(hciaLight.light, true);
    a.deepEqual(pickTokens(hciaLight, redLight), redLight, 'HCIA 浅色应启用红白黑换肤令牌');
    for (const [sel, label] of contrastTargets) {
      const m = await measureContrast(sel);
      a.ok(m.n > 100, 'HCIA 浅色' + label + '应有足够字形像素参与对比度测量：' + m.n);
      contrastResults.push({ theme: '浅色', label, ratio: m.ratio, fg: m.fg, n: m.n });
    }
    await click('header [data-action=home]');
    const homeLight = await tokenSnapshot();
    a.equal(homeLight.module, null);
    a.equal(homeLight.light, true);
    a.deepEqual(pickTokens(homeLight, baseLight), baseLight, '首页浅色基准令牌应保持原值');
    for (const k of semanticTokens) a.equal(hciaLight.tokens[k], homeLight.tokens[k], 'HCIA 浅色不应改动协议语义色 ' + k);
    await click('#home [data-module=net]');
    a.deepEqual(pickTokens(await tokenSnapshot(), baseLight), baseLight, '第一模块浅色令牌值不应改变');
    await click('header [data-action=home]');
    await click('#home [data-module=mobile]');
    a.deepEqual(pickTokens(await tokenSnapshot(), baseLight), baseLight, '第二模块浅色令牌值不应改变');
    await click('header [data-action=home]');
    await click('#home [data-module=hcia]');
    a.match(await text('#moduleInfo'), /6 个章节 · 42 课时/);
    a.equal(await page.locator('.lesson').count(), 42);
    await chooseLesson('hcia-vrp');
    await click('#stages [data-stage=practice]');
    a.equal(await page.locator('#tabs [data-tab=cli]').isVisible(), true, '有命令行任务的课时应显示命令行标签');
    await click('#tabs [data-tab=cli]');
    a.match(await text('#panel'), /命令行练习/);
    a.equal(await page.locator('#panel .cli-tasks [data-cli-task]').count(), 4);
    a.equal(await page.locator('#panel .cli-checks li').count(), 1);
    a.equal(await page.locator('#panel .cli-checks li.ok').count(), 0);
    a.equal((await text('#panel .cli-form .cli-prompt')).trim(), '<Huawei>');
    const cliLine = async (line) => {
      await page.fill('#panel .cli-form input', line);
      await page.press('#panel .cli-form input', 'Enter');
      await delay(40);
    };
    await cliLine('sysname R1');
    a.match(await text('#panel .cli-log'), /视图不符/, '用户视图执行 sysname 应提示视图不符');
    a.equal(await page.locator('#panel .cli-log .cli-out.error').count(), 1);
    a.equal(await page.locator('#panel .cli-checks li.ok').count(), 0);
    await cliLine('system-view');
    a.equal((await text('#panel .cli-form .cli-prompt')).trim(), '[Huawei]');
    await cliLine('sysname R1');
    a.equal((await text('#panel .cli-form .cli-prompt')).trim(), '[R1]');
    a.equal(await page.locator('#panel .cli-checks li.ok').count(), 1);
    a.match(await text('#panel'), /已完成/);
    a.equal(await page.evaluate(() => !!(NetViz.store.course('hcia-vrp').cli || {})['vrp-hostname']), true);
    await click('#panel [data-cli-task="1"]');
    a.match(await text('#panel'), /保存配置/);
    a.equal(await page.locator('#panel .cli-log .cli-line').count(), 0);
    await cliLine('save');
    a.equal(await page.locator('#panel .cli-checks li.ok').count(), 1);
    await click('[data-action="cliReset"]');
    a.equal(await page.locator('#panel .cli-log .cli-line').count(), 0);
    a.equal(await page.locator('#panel .cli-checks li.ok').count(), 0);
    a.match(await text('#panel .cli-empty'), /输入命令后按回车执行/);
    await chooseLesson('hcia-campus');
    await click('#stages [data-stage=practice]');
    a.equal(await page.locator('#tabs [data-tab=cli]').isVisible(), false, '无命令行任务的课时应隐藏命令行标签');
    await chooseLesson('hcia-vlan-route');
    await click('#stages [data-stage=practice]');
    await click('#tabs [data-tab=cli]');
    a.match(await text('#panel'), /dot1q termination vid/);
    await click('#panel [data-action="cliEffect"]');
    a.equal(await page.evaluate(() => NetViz.params.way), 'subif');
    a.equal(await page.locator('#stages [data-stage=animate]').getAttribute('aria-pressed'), 'true');
    a.match(await text('#toast'), /已按本任务参数载入动画演示/);
    // 排错注入的故障组合步骤数少于当前停留步骤时，不应越界报错
    await chooseLesson('hcia-wlan-online');
    await click('#stages [data-stage=animate]');
    await page.waitForTimeout(80);
    await jump(5);
    await click('#stages [data-stage=practice]');
    await click('#tabs [data-tab=diag]');
    await act('diagnose');
    await wait(() => NetViz.engine.index === NetViz.current.steps.length - 1 && !NetViz.engine.running, 20000);
    a.match(await text('#panel'), /观察现象/);
    await act('quitDiag');
    await setLight(wasLight);

    await page.addInitScript(() =>
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw Error('blocked');
        },
      })
    );
    await page.reload();
    a.equal(await page.locator('#home').isVisible(), true);
    await enterModule('net');
    a.match(await text('#saved'), /不会保存/);
    console.log('PASS: zoom, import scenario, chart, per-flight fields, storage disabled');
    const failedContrast = contrastResults.filter((r) => r.ratio < 4.5);
    a.ok(
      !failedContrast.length,
      'HCIA 关键文本对比度不足 4.5:1：' +
        failedContrast.map((r) => r.theme + ' ' + r.label + ' ' + r.ratio + ':1').join('；') +
        '；全部测量：' +
        contrastResults.map((r) => r.theme + r.label + '=' + r.ratio).join(', ')
    );
    console.log('PASS: HCIA 换肤对比度、其它模块令牌值不变与命令行面板交互');
    if (errors.length) throw Error(errors);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
