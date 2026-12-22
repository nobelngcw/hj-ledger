/* 黃家賬戶：把一句話拆成記賬欄位（語音或打字都可以）
   例：「爸媽吃飯 1200」「姜翰存 3000 到 7 月」「換馬幣 2400 300 令吉」「買 00881 160 股 37 元 5925」 */
(function (root) {
  const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const UNIT = { 十: 10, 百: 100, 千: 1000, 萬: 10000, 万: 10000 };

  function cnToNum(s) {                       // 「一千二」「三千五百」「兩萬」「十二」
    let total = 0, section = 0, digit = 0, lastUnit = 0, zero = false;
    for (const ch of s) {
      if (ch in CN) { digit = CN[ch]; if (CN[ch] === 0) zero = true; }
      else if (ch in UNIT) {
        const u = UNIT[ch];
        if (u === 10000) { section = (section + digit) * u; total += section; section = 0; }
        else { section += (digit || (u === 10 ? 1 : 0)) * u; }
        digit = 0; lastUnit = u;
      }
    }
    // 「一千二」＝1200：尾巴的單一數字接在上一個單位的下一位
    if (digit && lastUnit >= 100 && !zero) digit = digit * lastUnit / 10;
    return total + section + digit;
  }

  function normalize(t) {
    t = String(t || '');
    t = t.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
         .replace(/[，、]/g, ' ').replace(/．/g, '.').replace(/(\d),(\d{3})/g, '$1$2');
    // 中文數字轉阿拉伯數字（至少兩個字，或後面接 元／塊／股／月）
    t = t.replace(/[零〇一二兩两三四五六七八九十百千萬万]+(?=[元塊块股月號号日])|[零〇一二兩两三四五六七八九][十百千萬万][零〇一二兩两三四五六七八九十百千萬万]*/g,
      m => String(cnToNum(m)));
    t = t.replace(/(\d+(?:\.\d+)?)\s*[萬万]/g, (m, n) => String(Math.round(parseFloat(n) * 10000)));
    t = t.replace(/(\d+(?:\.\d+)?)\s*千/g, (m, n) => String(Math.round(parseFloat(n) * 1000)));
    return t;
  }

  const WHO = [
    ['姜衛', /姜衛|大哥|阿衛|諾貝爾|nobel/i],
    ['姜穎', /姜穎|二哥|阿穎/],
    ['姜翰', /姜翰|三弟|阿翰|(?<![a-z])翰/i],
    ['俞瑩', /俞瑩|妹妹/],
    ['爸媽', /爸媽|爸爸|媽媽|爸|媽/],
    ['ETF', /etf|0050|0056|00\d{3}/i],
    ['銀行', /銀行|利息/]
  ];
  const USE = [
    ['存入自我提升金', /自我提升金|教育基金/],
    ['課程', /課程|上課|學費|線上課/],
    ['換匯', /換匯|換錢|換馬幣|換人民幣|馬幣|令吉|ringgit|rmb|rm\s*\d|\brm\b|人民幣/i],
    ['借還款', /借|還錢|還款|還給|歸還/],
    ['配息', /配息|股息|利息/],
    ['買賣', /買進|買入|賣出|(?:買|賣)\s*\d*\s*(?:etf|00\d{3}|股)|(?:etf|00\d{3}).{0,6}(?:買|賣)/i],
    ['存入', /存入|存款|存錢|家用|存/],
    ['現金', /現金|領錢|拿錢|零用/],
    ['吃飯', /吃飯|吃|飯|餐|早餐|午餐|晚餐|宵夜|飲料|咖啡|聚餐/],
    ['交通', /交通|車|油|加油|停車|高鐵|捷運|計程車|機票|uber|租車|過路/i],
    ['住宿', /住宿|民宿|飯店|旅館|酒店|住/],
    ['其他花費', /買|花|付|租|費|禮物|醫|藥|衣服/]
  ];
  const IN_USES = ['存入', '存入自我提升金', '配息'];
  const OUT_USES = ['現金', '吃飯', '交通', '住宿', '其他花費', '課程'];

  function parse(text, opt) {
    opt = opt || {};
    const today = opt.today || new Date();
    const raw = String(text || '').trim();
    const t = normalize(raw);
    const r = { detail: raw };

    for (const [name, re] of WHO) if (re.test(t)) { r.who = name; break; }
    for (const [use, re] of USE) if (re.test(t)) { r.use = use; break; }

    // 代號（00 開頭 4～6 碼）
    const code = t.match(/\b(00\d{2,4}[A-Za-z]?)\b/);
    if (code) r.code = code[1];
    if (r.use === '配息' && r.who !== '銀行' && (code || /etf/i.test(t))) r.who = 'ETF';
    if (r.use === '配息' && !code && !/etf/i.test(t)) r.who = '銀行';
    if (r.use === '買賣') r.who = r.who && ['ETF', '股票'].includes(r.who) ? r.who : 'ETF';

    // 幣別
    if (/人民幣|rmb/i.test(t)) r.cur = '人民幣';
    else if (/馬幣|令吉|ringgit|rm\s*\d|\brm\b/i.test(t)) r.cur = '馬幣';

    // 數字：先拿掉日期、月份、代號、股數
    let rest = t;
    const pad = n => String(n).padStart(2, '0');
    const md = rest.match(/(?<!\d)(\d{1,2})\s*月\s*(\d{1,2})\s*[號号日]/);
    if (md) {
      let y = today.getFullYear();
      if (Number(md[1]) > today.getMonth() + 1) y -= 1;      // 說 12 月 5 號但現在是 1 月 → 去年
      r.date = y + '-' + pad(md[1]) + '-' + pad(md[2]);
      rest = rest.replace(md[0], ' ');
    } else if (/前天/.test(rest)) r.date = shift(today, -2);
    else if (/昨天/.test(rest)) r.date = shift(today, -1);
    function shift(d, k) { const x = new Date(d); x.setDate(x.getDate() + k); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); }
    // 存款進度：「到7月」「2-7月」「2027年1月」「明年1月」
    const ym = rest.match(/(?:(\d{4})\s*年|(明年|今年|去年))?\s*(?:(?<!\d)\d{1,2}\s*[-~～到至]\s*)?(?<!\d)(\d{1,2})\s*月/);
    if (ym) {
      let y = today.getFullYear();
      if (ym[1]) y = Number(ym[1]);
      else if (ym[2] === '明年') y += 1;
      else if (ym[2] === '去年') y -= 1;
      const m = Number(ym[3]);
      if (m >= 1 && m <= 12) r.prog = y + '-' + String(m).padStart(2, '0');
      rest = rest.replace(ym[0], ' ');
    }
    rest = rest.replace(/\d{1,2}\s*[號号日]/g, ' ');
    if (code) rest = rest.replace(code[1], ' ');
    const sh = rest.match(/(\d+)\s*股/);
    if (sh) { r.shares = Number(sh[1]); rest = rest.replace(sh[0], ' '); }
    if (r.use === '買賣') {
      let pr = rest.match(/(?:單價|每股|股價|價格|價)\s*(\d+(?:\.\d+)?)/) || rest.match(/(\d+\.\d+)\s*元?/);
      if (!pr) { const m = rest.match(/(\d+)\s*元/); if (m && Number(m[1]) < 1000) pr = m; }
      if (pr) { r.price = Number(pr[1]); rest = rest.replace(pr[0], ' '); }
    }
    // 外幣金額：數字後面接 馬幣／令吉／rm／人民幣
    const fx = rest.match(/(?:rmb|rm)\s*(\d+(?:\.\d+)?)/i) || rest.match(/(\d+(?:\.\d+)?)\s*(?:馬幣|令吉|ringgit|rmb|rm|人民幣)/i);
    if (fx) { r.fxAmt = Number(fx[1]); rest = rest.replace(fx[0], ' '); }
    const nums = (rest.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(n => n > 0);
    if (nums.length) r.amount = Math.max(...nums);
    if (!r.use && r.prog && ['姜衛', '姜穎', '姜翰'].includes(r.who)) r.use = '存入';
    if (r.use === '買賣' && !r.amount && r.shares && r.price) r.amount = Math.round(r.shares * r.price);

    // 方向
    if (r.use === '買賣') r.dir = /賣/.test(t) ? 'in' : 'out';
    else if (IN_USES.includes(r.use)) r.dir = 'in';
    else if (OUT_USES.includes(r.use)) r.dir = 'out';
    else if (r.use === '借還款') r.dir = /還/.test(t) ? 'in' : 'out';
    else if (/存進|存回|轉進|轉入|匯入|給帳戶|給賬戶|還給帳戶|還給賬戶|收到/.test(t)) r.dir = 'in';
    else if (/拿出|領出|轉出|付|給/.test(t)) r.dir = 'out';

    // 明細：拿掉金額，只留文字（例如「家庭聚餐 2200」→「家庭聚餐」）
    let det = t;
    if (r.amount) det = det.replace(new RegExp('(?<![\\d.])' + String(r.amount).replace('.', '\\.') + '(?![\\d.])\\s*(?:元|塊|块)?'), ' ');
    det = det.replace(/\s+/g, ' ').trim();
    r.detail = det || '';
    if (r.use === '換匯' && r.amount && r.fxAmt) r.rate = Math.round(r.amount / r.fxAmt * 1000) / 1000;
    return r;
  }

  root.LedgerParse = { parse, normalize, cnToNum };
  if (typeof module !== 'undefined') module.exports = root.LedgerParse;
})(typeof window !== 'undefined' ? window : globalThis);
