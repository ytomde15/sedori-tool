// 使い方: node tests/check.mjs [偽カメラ用 y4m ファイル]
// index.html をヘッドレス Chromium で開き、計算・リンク・店舗表示・（任意で）カメラ読み取りを確認する
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); // 事前インストール済みの playwright を使う
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const url = 'file://' + path.join(here, '..', 'index.html');
const y4m = process.argv[2];
const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
if (y4m) args.push('--use-file-for-fake-video-capture=' + y4m);

let fail = 0;
const ok = (cond, msg) => { console.log((cond ? 'OK  ' : 'NG  ') + msg); if (!cond) fail++; };

const browser = await chromium.launch({ args });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const external = [];
page.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) external.push(r.url()); });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(url);

// 検証ケース：値札1,500・売値3,000・小さい箱
await page.fill('#tag', '1500');
await page.fill('#sell', '3000');
ok(await page.inputValue('#size') === '1', '荷物の大きさの初期値＝2.小さい箱');
ok(await page.textContent('#outProfit') === '600円', '利益 600円');
ok(await page.textContent('#outRate') === '20.0%', '利益率 20.0%');
ok(await page.textContent('#outCap') === '1,350円', '仕入上限 1,350円');
ok(await page.textContent('#outBreakEven') === '2,334円', '損益分岐 2,334円');
ok(await page.textContent('#outScore') === '1.5', 'おすすめ度 1.5/5');

// 浮動小数点の境界：コスト1,800 → 2,000ちょうど
const be = await page.evaluate(() => window.__tentou.calc(1200, 3000, 1).breakEven);
ok(be === 2000, '損益分岐の割り切れケース（1,800÷0.9＝2,000）');
// サイズ8
await page.selectOption('#size', '7');
ok((await page.textContent('#results')).includes('140サイズ超・送料は要確認'), 'サイズ8で要確認表示');

// 状態の初期値とリンク
ok(await page.isChecked('#cond-used'), '状態の初期値＝中古のみ');
ok(await page.getAttribute('#lnkMercariSold', 'href') === null, 'キーワード空ならリンク無効');
await page.fill('#name', 'Switch 本体');
let href = await page.getAttribute('#lnkMercariSold', 'href');
ok(href === 'https://jp.mercari.com/search?keyword=Switch%20%E6%9C%AC%E4%BD%93&status=sold_out%7Ctrading&item_condition_id=2,3,4,5,6', '型番でメルカリ売り切れリンク: ' + href);
await page.fill('#jan', '4902370548495');
const links = {};
for (const id of ['lnkMercariSold', 'lnkMercariOnSale', 'lnkYahooAuc', 'lnkYahooFlea', 'lnkRakuma', 'lnkAucfan']) links[id] = await page.getAttribute('#' + id, 'href');
ok(links.lnkMercariSold === 'https://jp.mercari.com/search?keyword=4902370548495&status=sold_out%7Ctrading&item_condition_id=2,3,4,5,6', 'JAN優先：メルカリ売り切れ');
ok(links.lnkMercariOnSale === 'https://jp.mercari.com/search?keyword=4902370548495&status=on_sale&item_condition_id=2,3,4,5,6', 'メルカリ販売中（状態つき）');
ok(links.lnkYahooAuc === 'https://auctions.yahoo.co.jp/closedsearch/closedsearch?p=4902370548495', 'ヤフオク落札済み');
ok(links.lnkYahooFlea === 'https://paypayfleamarket.yahoo.co.jp/search/4902370548495?openStatus=2', 'Yahoo!フリマ売り切れ');
ok(links.lnkRakuma === 'https://fril.jp/s/?query=4902370548495&transaction=soldout', 'ラクマ売り切れ');
ok(links.lnkAucfan === 'https://aucfan.com/search1/q-4902370548495', 'オークファン');
await page.click('label[for=cond-usedAll]');
ok((await page.getAttribute('#lnkMercariSold', 'href')).endsWith('status=sold_out%7Ctrading'), '中古（すべて）＝パラメータなし');
await page.click('label[for=cond-new]');
ok((await page.getAttribute('#lnkMercariSold', 'href')).endsWith('&item_condition_id=1'), '新品・未使用＝1');
await page.click('label[for=cond-newish]');
ok((await page.getAttribute('#lnkMercariSold', 'href')).endsWith('&item_condition_id=1,2'), '新品系＝1,2');

// 店舗：初期表示は未選択
const groups = await page.evaluate(() => [...document.querySelectorAll('#store optgroup')].map(g => ({
  label: g.label, items: [...g.querySelectorAll('option')].map(o => o.textContent)
})));
ok(JSON.stringify(groups.map(g => g.label)) === JSON.stringify(['中古の店', '新品の店']), 'グループ見出し：中古の店／新品の店');
ok(JSON.stringify(groups[0].items) === JSON.stringify(['1. ブックオフ', '2. ハードオフ', '3. オフハウス', '4. セカンドストリート', '5. ゲオ']), '中古の店の並び: ' + groups[0].items.join(' / '));
ok(JSON.stringify(groups[1].items.map(t => t.split('（')[0])) === JSON.stringify(['1. ドン・キホーテ', '2. ホームセンター', '3. 家電量販店', '4. ドラッグストア', '5. イエローハット', '6. オートバックス', '7. スポーツ・アウトドア量販', '8. ワークマン']), '新品の店の並び: ' + groups[1].items.map(t => t.split('（')[0]).join(' / '));
ok(await page.locator('#store option').count() === 14, '店舗 13件＋未選択');
await page.selectOption('#store', 'hardoff');
const info = await page.textContent('#storeInfo');
ok(info.includes('ある市') && info.includes('都城・宮崎のみ') && info.includes('値札の色'), 'ハードオフの情報表示');
await page.selectOption('#store', 'homecenter');
ok((await page.textContent('#storeInfo')).includes('展示品のみ・箱なしは避ける、バーコードと商品の不一致に注意。リベの実績報告はコメリが中心。ナフコは単独の実績報告が少なく、同じ感覚では抜けない'), 'ホームセンターの注意点に追記');
await page.selectOption('#store', 'hardoff');

// 保存（店舗と状態だけ）
await page.reload();
ok(await page.inputValue('#store') === 'hardoff', 'リロード後も店舗を保持');
ok(await page.isChecked('#cond-newish'), 'リロード後も状態を保持');
ok(await page.inputValue('#jan') === '' && await page.inputValue('#tag') === '', 'JAN・値札は保持しない');

// 旧形式の保存値（旧並び順の番号）からの引き継ぎ：旧 "0"＝ゲオ、"8"＝ホームセンター
for (const [legacy, id] of [['0', 'geo'], ['8', 'homecenter'], ['12', 'workman']]) {
  await page.evaluate(v => localStorage.setItem('tentou-research-v1', JSON.stringify({ store: v, cond: 'used' })), legacy);
  await page.reload();
  ok(await page.inputValue('#store') === id, `旧形式 "${legacy}" → ${id} に引き継ぎ`);
}
// 未保存なら未選択
await page.evaluate(() => localStorage.clear());
await page.reload();
ok(await page.inputValue('#store') === '' && await page.textContent('#storeInfo') === '', '未保存なら「店舗を選んでください」');
ok(await page.isChecked('#cond-used'), '未保存なら状態は中古のみ');

// バーコード判定
const bc = await page.evaluate(() => ({
  a: window.__tentou.validCheckDigit('4902370548495'),
  b: window.__tentou.validCheckDigit('4902370548494'),
  c: window.__tentou.isBookPriceCode('1920095014003'),
  d: window.__tentou.isBookPriceCode('9784101010014')
}));
ok(bc.a && !bc.b && bc.c && !bc.d, 'チェックデジットと本の価格コード判定');

// カメラ読み取り（偽カメラ）
if (y4m) {
  await page.click('#btnScan');
  try {
    await page.waitForFunction(() => document.getElementById('jan').value !== '', null, { timeout: 15000 });
  } catch (e) { /* 下で NG */ }
  ok(await page.inputValue('#jan') === '4902370548495', 'カメラでJANを読み取り: ' + await page.inputValue('#jan'));
  ok(!(await page.isVisible('#scanner')), '読み取り後にカメラを閉じる');
}

ok(external.length === 0, '外部への通信なし ' + external.join(' '));
ok(errors.length === 0, 'ページエラーなし ' + errors.join(' '));
await page.screenshot({ path: path.join(process.env.SHOT_DIR || here, 'screenshot.png'), fullPage: true });
await browser.close();
console.log(fail ? `\n${fail} 件失敗` : '\nすべて成功');
process.exit(fail ? 1 : 0);
