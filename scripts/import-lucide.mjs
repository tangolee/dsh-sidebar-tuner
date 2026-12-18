#!/usr/bin/env node
/**
 * Regenerates src/icons.js from the official lucide-static package (ISC).
 *
 *   mkdir -p tmp/lucide && npm pack lucide-static@1.94.0 --pack-destination tmp/lucide
 *   tar -xzf tmp/lucide/lucide-static-1.94.0.tgz -C tmp/lucide package/icons package/LICENSE
 *   cp src/icons.js tmp/icons-legacy-alpha4.js   # only needed once, keeps zh labels of legacy keys
 *   node scripts/import-lucide.mjs
 *
 * Legacy keys (home, chat, plugins, …, zoomIn) are kept as stable ids so stored
 * per-entry overrides keep working; their geometry now comes from Lucide.
 * Additional icons use camelCase of the Lucide name. Stroke width = Lucide's
 * official 2 on a 24 grid; colours stay currentColor.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(root, 'tmp', 'lucide', 'package', 'icons');
const VERSION = JSON.parse(fs.readFileSync(path.join(root, 'tmp', 'lucide', 'package', 'package.json'), 'utf8')).version;

const LEGACY = {
  home: 'house', chat: 'message-circle', folder: 'folder', grid: 'layout-grid', plugins: 'puzzle', store: 'store', sparkles: 'sparkles', clock: 'clock', archive: 'archive', chart: 'chart-line', review: 'git-pull-request', board: 'kanban', terminal: 'terminal', file: 'file-text', search: 'search', settings: 'settings', code: 'code', git: 'git-branch', rocket: 'rocket', shield: 'shield', palette: 'palette', image: 'image', globe: 'globe', link: 'link', mail: 'mail', calendar: 'calendar', bell: 'bell', star: 'star', lock: 'lock', key: 'key-round', cloud: 'cloud', database: 'database', layers: 'layers', list: 'list', filter: 'funnel', refresh: 'refresh-cw', download: 'download', upload: 'upload', play: 'play', pin: 'pin', tag: 'tag', bolt: 'zap', book: 'book-open', eye: 'eye', users: 'users', sliders: 'sliders-horizontal', cube: 'box', puzzle: 'puzzle', generic: 'shapes', edit: 'pencil', trash: 'trash-2', copy: 'copy', bookmark: 'bookmark', flag: 'flag', compass: 'compass', mapPin: 'map-pin', send: 'send', share: 'share-2', camera: 'camera', video: 'video', music: 'music', mic: 'mic', headphones: 'headphones', monitor: 'monitor', smartphone: 'smartphone', wifi: 'wifi', battery: 'battery-medium', cpu: 'cpu', hardDrive: 'hard-drive', server: 'server', bug: 'bug', flask: 'flask-conical', leaf: 'leaf', fire: 'flame', sun: 'sun', moon: 'moon', droplet: 'droplet', heart: 'heart', gift: 'gift', cart: 'shopping-cart', creditCard: 'credit-card', wallet: 'wallet', briefcase: 'briefcase', lightbulb: 'lightbulb', target: 'target', trophy: 'trophy', clipboard: 'clipboard', table: 'table', pieChart: 'chart-pie', trendUp: 'trending-up', activity: 'activity', checkCircle: 'circle-check', alert: 'triangle-alert', info: 'info', external: 'external-link', logout: 'log-out', power: 'power', bot: 'bot', type: 'type', layout: 'panels-top-left', maximize: 'maximize-2', move: 'move', eyeOff: 'eye-off', crown: 'crown', gem: 'gem', inbox: 'inbox', undo: 'undo-2', redo: 'redo-2', zoomIn: 'zoom-in',
};

/** [lucide-name, 中文名, 额外搜索关键词] */
const EXTRA = [
  // navigation / layout
  ['layout-dashboard', '仪表盘', 'dashboard 概览 面板'], ['layout-list', '列表布局', 'list 布局'], ['panel-left', '左侧面板', 'sidebar 侧栏 左栏'], ['panel-right', '右侧面板', 'sidebar 侧栏 右栏'], ['panel-bottom', '底部面板', '底部 底栏'], ['sidebar', '侧栏', 'sidebar 侧栏'], ['menu', '菜单', 'hamburger 菜单'], ['ellipsis', '更多', 'more 更多 省略'], ['ellipsis-vertical', '竖向更多', 'more 更多'], ['plus', '添加', 'add 添加 新建'], ['minus', '减少', 'remove 减少 移除'], ['x', '关闭', 'close 关闭'], ['check', '勾选', 'tick 勾选 对号'], ['arrow-left', '左箭头', 'left 左 返回'], ['arrow-right', '右箭头', 'right 右 前进'], ['arrow-up', '上箭头', 'up 上'], ['arrow-down', '下箭头', 'down 下'], ['arrow-up-right', '右上箭头', 'up-right 右上'], ['arrow-left-right', '交换', 'swap 交换 双向'], ['arrow-up-down', '排序', 'sort 排序'], ['chevron-down', '下拉', 'expand 展开 下拉'], ['chevron-up', '收起', 'collapse 收起'], ['chevron-left', '左尖括号', 'previous 上一个'], ['chevron-right', '右尖括号', 'next 下一个'], ['chevrons-up-down', '展开选择', 'select 选择 展开'], ['minimize-2', '最小化', 'minimize 最小化'], ['expand', '扩展', 'expand 扩展'], ['shrink', '收缩', 'shrink 收缩'], ['rotate-ccw', '逆时针旋转', 'rotate 旋转 撤销'], ['rotate-cw', '顺时针旋转', 'rotate 旋转 重做'], ['repeat', '循环', 'loop 循环 重复'], ['shuffle', '随机', 'random 随机 打乱'], ['crosshair', '准星', 'aim 准星 定位'], ['mouse-pointer', '指针', 'cursor 指针 鼠标'], ['mouse-pointer-click', '点击', 'click 点击'], ['hand', '抓手', 'pan grab 抓手 拖动'],
  // files
  ['folder-open', '打开文件夹', 'folder 文件夹 打开'], ['folder-plus', '新建文件夹', 'folder add 新建 文件夹'], ['folder-closed', '文件夹', 'folder 文件夹'], ['file-plus', '新建文件', 'file add 新建 文件'], ['file-code', '代码文件', 'file code 代码 文件'], ['file-json', 'JSON 文件', 'json 数据 文件'], ['file-image', '图片文件', 'image 图片 文件'], ['file-spreadsheet', '表格文件', 'sheet excel 表格 文件'], ['file-archive', '压缩包', 'zip archive 压缩包 归档'], ['files', '多文件', 'files 文件 副本'], ['notebook-pen', '笔记', 'notebook note 笔记'], ['book-marked', '书签本', 'book 书 阅读'], ['library', '资料库', 'books 资料库 文库'], ['save', '保存', '保存 存盘'], ['save-all', '全部保存', '保存 全部'], ['clipboard-list', '清单', 'list 清单'], ['clipboard-check', '已核对', 'check 核对'], ['package', '包裹', 'box 包裹 包'], ['package-open', '拆包', 'open 包裹 拆包'], ['eraser', '橡皮擦', 'erase 清除 橡皮'], ['highlighter', '荧光笔', 'highlight 标记 荧光'], ['pen-line', '笔线', 'pen write 书写'], ['paperclip', '回形针', 'attach 附件 回形针'],
  // dev / data
  ['code-xml', '标记代码', 'xml html 标记 代码'], ['square-terminal', '命令终端', 'terminal shell 终端 命令'], ['braces', '花括号', 'json 花括号 数据'], ['binary', '二进制', '二进制 数据'], ['git-commit-horizontal', '提交', 'commit 提交'], ['git-merge', '合并分支', 'merge 合并 分支'], ['container', '容器', 'docker 容器'], ['table-2', '数据表', 'data 表格 数据'], ['columns-2', '双栏', 'columns 双栏 布局'], ['rows-3', '三行', 'rows 行 布局'], ['server-cog', '服务配置', 'server 服务器 配置'], ['memory-stick', '内存', 'ram 内存'], ['webhook', 'Webhook', 'webhook 回调 接口'], ['network', '网络节点', '网络 节点'], ['workflow', '工作流', '流程 workflow'], ['route', '路由', '路径 路由'], ['wrench', '扳手', 'repair 扳手 维修 工具'], ['hammer', '锤子', 'build 锤子 构建'], ['screwdriver', '螺丝刀', '工具 维修'], ['settings-2', '设置', 'settings 设置 调节'], ['sliders-vertical', '竖向调节', 'sliders 调节 控制'], ['toggle-left', '开关(关)', 'toggle 开关'], ['toggle-right', '开关(开)', 'toggle on 开关'], ['blocks', '积木', '模块 积木'], ['component', '组件', '组件 模块'], ['boxes', '多个盒子', 'boxes 盒子 包'], ['scan-text', '文本识别', 'ocr scan 文本 识别'],
  // communication
  ['message-square', '消息', 'message chat 消息 对话'], ['messages-square', '多条消息', 'messages 消息 对话'], ['message-square-plus', '新消息', 'message add 新消息'], ['mail-open', '已读邮件', 'mail 邮件 已读'], ['mail-plus', '写邮件', 'mail compose 邮件'], ['at-sign', '@ 提及', 'mention 提及'], ['phone', '电话', 'call 电话'], ['video-off', '关闭视频', 'video 视频 关闭'], ['mic-off', '静音', 'mute 静音'], ['volume-2', '音量', 'volume 音量 声音'], ['speaker', '扬声器', 'audio 扬声器 音频'], ['radio', '电台', '广播 电台'], ['rss', '订阅', 'feed 订阅'], ['bell-ring', '响铃', '通知 响铃'], ['bell-off', '免打扰', '通知 免打扰 静音'], ['megaphone', '公告', 'announce 公告 广播'], ['link-2', '链接', 'chain 链接'], ['unlink', '取消链接', '断开'], ['languages', '语言', 'translate 语言 翻译'], ['bluetooth', '蓝牙', '蓝牙'], ['signal', '信号', '信号 连接'],
  // people
  ['user', '用户', 'person 用户 个人'], ['user-plus', '添加用户', 'add 添加 用户'], ['user-check', '已认证', 'check 认证'], ['user-cog', '用户设置', 'settings 用户 设置'], ['contact', '联系人', '联系人'], ['id-card', '证件', 'id 证件 身份'], ['handshake', '合作', '握手 合作'], ['smile', '微笑', 'happy 微笑 开心'], ['heart-handshake', '友好', '互助 友好'],
  // time
  ['timer', '计时器', '计时 定时'], ['alarm-clock', '闹钟', 'alarm 闹钟 提醒'], ['calendar-days', '日历', '日历 日期'], ['calendar-check', '日程完成', 'calendar 日历 完成'], ['calendar-plus', '新建日程', 'calendar 新建'], ['history', '历史', '历史 记录'], ['hourglass', '沙漏', '等待 沙漏'], ['watch', '手表', '时间 手表'],
  // status / nature
  ['circle-x', '失败', 'error fail 失败 错误'], ['circle-alert', '提示', 'warning 提示 警告'], ['octagon-alert', '严重警告', 'alert stop 严重 停止'], ['circle-help', '帮助', 'help question 帮助 疑问'], ['badge-check', '已认证', 'verified 认证 徽章'], ['award', '奖章', '荣誉 奖章'], ['medal', '勋章', '荣誉 勋章'], ['sparkle', '闪光', '闪光 新'], ['circle', '圆形', '圆形'], ['square', '方形', '方形'], ['triangle', '三角', '三角'], ['hexagon', '六边形', '六边形'], ['cloud-rain', '雨', 'rain 雨'], ['cloud-lightning', '雷雨', 'lightning storm 雷雨 闪电'], ['wind', '风', '风'], ['waves', '波浪', '水 波浪'], ['sprout', '嫩芽', 'plant 嫩芽 植物'], ['flower-2', '花朵', '花朵'], ['tree-pine', '松树', '树 松树'], ['snowflake', '雪花', 'snow 雪 冷'], ['orbit', '轨道', '轨道 环绕'], ['telescope', '望远镜', '探索 望远镜'], ['microscope', '显微镜', '研究 显微镜'], ['atom', '原子', '科学 原子'], ['dna', 'DNA', '基因 生物'],
  // media / creative
  ['film', '电影', 'movie 电影 影片'], ['clapperboard', '场记板', 'video movie 场记板'], ['images', '图库', 'gallery 图库 图片'], ['gallery-horizontal', '画廊', '画廊 图片'], ['brush', '画笔', 'paint 画笔 绘画'], ['paintbrush', '刷子', 'paint 刷子 绘画'], ['paint-bucket', '油漆桶', 'fill 油漆桶 填充'], ['pen-tool', '钢笔工具', 'pen vector 钢笔 矢量'], ['scissors', '剪刀', 'cut 剪刀 裁剪'], ['crop', '裁剪', '裁剪 切割'], ['wand-sparkles', '魔法棒', 'magic 魔法 润色'], ['sticker', '贴纸', '贴纸'], ['frame', '画框', '边框 画框'], ['pipette', '取色器', 'color 取色 颜色'], ['swatch-book', '色卡', 'color palette 色卡 配色'],
  // commerce / office / life
  ['shopping-bag', '购物袋', 'bag 购物袋 商城'], ['receipt', '收据', '收据 发票'], ['receipt-text', '账单', 'bill invoice 账单 发票'], ['banknote', '纸币', 'money cash 纸币 现金'], ['coins', '硬币', 'money 硬币 金币'], ['circle-dollar-sign', '美元', 'dollar usd 美元 金额'], ['piggy-bank', '存钱罐', 'saving 存钱 储蓄'], ['percent', '百分比', '折扣 百分比'], ['tags', '多标签', 'labels 标签 多'], ['truck', '卡车', 'delivery 卡车 物流'], ['building', '大楼', 'company 大楼 公司'], ['building-2', '写字楼', 'office 写字楼 办公'], ['factory', '工厂', '制造 工厂'], ['laptop', '笔记本', 'computer 笔记本 电脑'], ['keyboard', '键盘', '输入 键盘'], ['printer', '打印机', '打印 打印机'], ['tablet', '平板', '平板'], ['presentation', '演示', '演示 投影'], ['coffee', '咖啡', '咖啡 休息'], ['calculator', '计算器', '计算 计算器'], ['ruler', '尺子', '测量 尺子'], ['utensils', '餐具', 'food 餐具 餐饮'], ['gamepad-2', '手柄', 'gamepad 手柄 游戏'], ['dice-5', '骰子', 'dice 骰子 随机'], ['ghost', '幽灵', '幽灵'], ['party-popper', '庆祝', 'party 庆祝 派对'], ['ticket', '票券', '票 门票'], ['backpack', '背包', '旅行 背包'], ['umbrella', '雨伞', '雨伞'], ['glasses', '眼镜', '眼镜'], ['dumbbell', '哑铃', 'gym 健身 哑铃'], ['gauge', '仪表盘', 'speed 仪表 速度'], ['scale', '天平', 'balance 天平 比例'], ['thermometer', '温度计', 'temperature 温度 温度计'],
  // security / power
  ['shield-check', '安全认证', 'shield check 安全 认证'], ['shield-alert', '安全警告', 'shield 安全 警告'], ['lock-open', '已解锁', 'unlock 解锁 打开'], ['fingerprint', '指纹', '生物识别 指纹'], ['scan-face', '面容识别', 'face 面容 识别'], ['siren', '警报', 'alarm 警报'], ['door-open', '开门', '开门 退出'], ['door-closed', '关门', '关门 入口'], ['plug', '插头', '插头 电源'], ['plug-zap', '充电', 'charge 充电 电力'], ['battery-charging', '充电中', 'battery 充电 电池'],
  // AI / modern
  ['brain', '大脑', 'ai 大脑 智能'], ['brain-circuit', 'AI 大脑', 'ai 人工智能 智能'], ['microchip', '芯片', 'chip 芯片 硬件'], ['circuit-board', '电路板', '电路 硬件'], ['scan', '扫描', '扫描'], ['wand', '魔杖', '魔法 魔杖'], ['infinity', '无限', '无限'], ['command', '命令键', '命令 快捷键'],
];

const camel = (s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
function parseSvg(name) {
  const raw = fs.readFileSync(path.join(SRC_DIR, name + '.svg'), 'utf8');
  const inner = raw.slice(raw.indexOf('>', raw.indexOf('<svg')) + 1, raw.lastIndexOf('</svg>')).replace(/<!--[\s\S]*?-->/g, '');
  const nodes = [];
  const re = /<(path|circle|rect|line|polyline|polygon|ellipse)\b([^>]*?)\/?>/g;
  let m;
  let consumed = 0;
  while ((m = re.exec(inner)) !== null) {
    consumed += m[0].length;
    const attrs = {};
    const are = /([\w:-]+)="([^"]*)"/g;
    let a;
    while ((a = are.exec(m[2])) !== null) attrs[a[1]] = a[2];
    const tag = m[1];
    if (tag === 'path') nodes.push(['p', attrs.d]);
    else if (tag === 'circle') nodes.push(['c', attrs.cx, attrs.cy, attrs.r]);
    else if (tag === 'rect') nodes.push(attrs.rx ? ['r', attrs.x, attrs.y, attrs.width, attrs.height, attrs.rx] : ['r', attrs.x, attrs.y, attrs.width, attrs.height]);
    else if (tag === 'line') nodes.push(['l', attrs.x1, attrs.y1, attrs.x2, attrs.y2]);
    else if (tag === 'polyline') nodes.push(['pl', attrs.points]);
    else if (tag === 'polygon') nodes.push(['pg', attrs.points]);
    else if (tag === 'ellipse') nodes.push(['e', attrs.cx, attrs.cy, attrs.rx, attrs.ry]);
  }
  const residue = inner.replace(re, '').trim();
  if (!nodes.length || residue !== '') throw new Error('unsupported svg structure in ' + name + ': ' + residue.slice(0, 80));
  return nodes;
}

const legacyLabels = {};
const backup = path.join(root, 'tmp', 'icons-legacy-alpha4.js');
if (fs.existsSync(backup)) {
  const old = fs.readFileSync(backup, 'utf8');
  const re = /^  ([A-Za-z]+): \{ name: '([^']*)', keys: '([^']*)', d: \[/gm;
  let m;
  while ((m = re.exec(old)) !== null) legacyLabels[m[1]] = { name: m[2], keys: m[3] };
}

const entries = [];
const usedKeys = new Set();
const missing = [];
function add(key, src, name, keys) {
  if (usedKeys.has(key)) return;
  if (!fs.existsSync(path.join(SRC_DIR, src + '.svg'))) { missing.push(key + ' -> ' + src); return; }
  usedKeys.add(key);
  entries.push({ key, src, name, keys, nodes: parseSvg(src) });
}
for (const [key, src] of Object.entries(LEGACY)) {
  const lab = legacyLabels[key] || { name: camel(src), keys: key };
  add(key, src, lab.name, (lab.keys + ' lucide:' + src).trim());
}
for (const [src, zh, kw] of EXTRA) {
  const key = camel(src);
  add(key, src, zh || src, (key + ' ' + src + ' ' + (kw || '') + ' lucide:' + src).replace(/\s+/g, ' ').trim());
}
if (missing.length) {
  console.error('MISSING lucide icons (' + missing.length + '):\n' + missing.join('\n'));
  process.exit(1);
}
const lines = [];
lines.push('/* ---------------------------------------------------------------------------');
lines.push(' * Icon data: Lucide ' + VERSION + ' — https://lucide.dev — ISC License');
lines.push(' * Copyright (c) 2026 Lucide Icons and Contributors. See THIRD_PARTY_NOTICES.md.');
lines.push(' * Generated by scripts/import-lucide.mjs — do not edit the glyphs by hand.');
lines.push(' *');
lines.push(' * Used ONLY when the user explicitly picks an icon for a rail entry');
lines.push(' * (right-click → 更改图标…). Defaults stay the entry\'s own native component.');
lines.push(' * Each entry: { name: 中文名, keys: searchable text, d: SVG child descriptors }');
lines.push(' * 24 grid, fill none, stroke currentColor, stroke-width 2 (Lucide default), round caps/joins.');
lines.push(' * ------------------------------------------------------------------------- */');
lines.push('const DSHST_LUCIDE_VERSION = ' + JSON.stringify(VERSION) + ';');
lines.push('const DSHST_LIBRARY = Object.freeze({');
for (const e of entries) {
  lines.push('  ' + e.key + ': { name: ' + JSON.stringify(e.name) + ', keys: ' + JSON.stringify(e.keys) + ', d: ' + JSON.stringify(e.nodes) + ' },');
}
lines.push('});');
lines.push('');
lines.push('const DSHST_LIBRARY_KEYS = Object.freeze(Object.keys(DSHST_LIBRARY));');
lines.push('');
lines.push('/** Pick a sensible default glyph for the rare entry that carries no component. */');
lines.push('function dshstGlyphName(id, label) {');
lines.push('  const s = (String(id == null ? \'\' : id) + \' \' + String(label == null ? \'\' : label)).toLowerCase();');
lines.push('  if (/market|市场|store|商店/.test(s)) return \'store\';');
lines.push('  if (/plugin|插件/.test(s)) return \'plugins\';');
lines.push('  if (/skill|技能|能力|sparkle/.test(s)) return \'sparkles\';');
lines.push('  if (/archive|归档/.test(s)) return \'archive\';');
lines.push('  if (/insight|洞察|stats|统计|context|上下文|usage|配额|quota/.test(s)) return \'chart\';');
lines.push('  if (/review|评审/.test(s)) return \'review\';');
lines.push('  if (/board|kanban|看板|task|任务|jobs?/.test(s)) return \'board\';');
lines.push('  if (/schedul|自动|cron|定时|计划/.test(s)) return \'clock\';');
lines.push('  if (/terminal|终端|ssh|shell/.test(s)) return \'terminal\';');
lines.push('  if (/file|文件|doc|文档|browser|浏览/.test(s)) return \'file\';');
lines.push('  return \'generic\';');
lines.push('}');
lines.push('');
lines.push('/** Render one Lucide library glyph as a React element. */');
lines.push('function dshstGlyph(name, size) {');
lines.push('  const item = DSHST_LIBRARY[name] || DSHST_LIBRARY.generic;');
lines.push('  const box = typeof size === \'number\' ? size : 16;');
lines.push('  const kids = [];');
lines.push('  const d = item && item.d ? item.d : [];');
lines.push('  for (let i = 0; i < d.length; i++) {');
lines.push('    const node = d[i];');
lines.push('    const t = node[0];');
lines.push('    if (t === \'p\') kids.push(React.createElement(\'path\', { key: i, d: node[1] }));');
lines.push('    else if (t === \'c\') kids.push(React.createElement(\'circle\', { key: i, cx: node[1], cy: node[2], r: node[3] }));');
lines.push('    else if (t === \'r\') kids.push(React.createElement(\'rect\', { key: i, x: node[1], y: node[2], width: node[3], height: node[4], rx: node[5] }));');
lines.push('    else if (t === \'l\') kids.push(React.createElement(\'line\', { key: i, x1: node[1], y1: node[2], x2: node[3], y2: node[4] }));');
lines.push('    else if (t === \'pl\' || t === \'pg\') kids.push(React.createElement(t === \'pl\' ? \'polyline\' : \'polygon\', { key: i, points: node[1] }));');
lines.push('    else if (t === \'e\') kids.push(React.createElement(\'ellipse\', { key: i, cx: node[1], cy: node[2], rx: node[3], ry: node[4] }));');
lines.push('  }');
lines.push('  return React.createElement(\'svg\', {');
lines.push('    viewBox: \'0 0 24 24\', width: box, height: box, fill: \'none\', stroke: \'currentColor\',');
lines.push('    strokeWidth: 2, strokeLinecap: \'round\', strokeLinejoin: \'round\',');
lines.push('    \'aria-hidden\': \'true\', focusable: \'false\', style: { display: \'block\', flex: \'none\' },');
lines.push('  }, kids);');
lines.push('}');
lines.push('');
fs.writeFileSync(path.join(root, 'src', 'icons.js'), lines.join('\n'), 'utf8');
console.log('generated src/icons.js: ' + entries.length + ' icons from lucide-static ' + VERSION + ' (' + Object.keys(LEGACY).length + ' legacy keys + extras)');
