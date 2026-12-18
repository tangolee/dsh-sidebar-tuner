/* ---------------------------------------------------------------------------
 * Built-in icon library used ONLY when the user explicitly picks an icon for a
 * rail entry (right-click → 更改图标…). Defaults always stay the entry's own
 * native component — see rail.js. Every glyph: 24-grid outline, currentColor,
 * stroke-width 1.5, rendered at 16px. Names + keywords are searchable (zh/en).
 * ------------------------------------------------------------------------- */
const DSHST_LIBRARY = Object.freeze({
  home: { name: '首页', keys: 'home house 首页 主页 对话', d: ['M3.5 10.5 12 3.5l8.5 7', 'M5.5 9.5V20.5h13V9.5', 'M10 20.5v-5h4v5'] },
  chat: { name: '对话', keys: 'chat message bubble 对话 消息 气泡', d: ['M4.5 5.5h15v10h-8l-4 3.5v-3.5h-3z', 'M8.5 10.5h7'] },
  folder: { name: '文件夹', keys: 'folder workspace 文件夹 工作区', d: ['M3.5 6.5h6l2 2h9v10.5h-17z'] },
  grid: { name: '网格', keys: 'grid apps 网格 应用 四宫格', d: ['M4.5 4.5h6v6h-6z', 'M13.5 4.5h6v6h-6z', 'M4.5 13.5h6v6h-6z', 'M13.5 13.5h6v6h-6z'] },
  plugins: { name: '插件', keys: 'plugin puzzle 插件 扩展 拼图', d: ['M4 8.5h3.5V6.5a2 2 0 1 1 4 0v2H15v3.5h2a2 2 0 1 1 0 4h-2V19H4z'] },
  store: { name: '市场', keys: 'store market shop 市场 商店 插件市场', d: ['M4 4.5h16l1 4.5H3z', 'M5 9v10.5h14V9', 'M9.5 19.5v-5.5h5v5.5'] },
  sparkles: { name: '技能', keys: 'sparkles skill star 技能 能力 星', d: ['M11 3.5l1.7 4.6 4.6 1.7-4.6 1.7L11 16.1l-1.7-4.6-4.6-1.7 4.6-1.7z', 'M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z'] },
  clock: { name: '计划', keys: 'clock schedule time 时钟 计划 定时 自动化', d: ['M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z', 'M12 7.5V12l3 1.8'] },
  archive: { name: '归档', keys: 'archive box 归档 盒子', d: ['M3.5 4.5h17v4.5h-17z', 'M5.5 9v10.5h13V9', 'M10 13h4'] },
  chart: { name: '统计', keys: 'chart stats insight analytics 统计 洞察 图表 分析', d: ['M4.5 19.5V4.5', 'M4.5 19.5h15', 'M8 15.5l3-4 2.8 2 4.2-6'] },
  review: { name: '评审', keys: 'review git pull request 评审 代码 合并', d: ['M6.5 4.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', 'M6.5 8.5V17a2 2 0 0 0 2 2H17', 'M17.5 4.5v6a2 2 0 0 1-2 2h-4'] },
  board: { name: '看板', keys: 'board kanban task 看板 任务 项目', d: ['M4.5 5.5h15v13h-15z', 'M9.5 5.5v13', 'M14 8.5v6.5', 'M6.8 8.5h1.4'] },
  terminal: { name: '终端', keys: 'terminal shell ssh 终端 命令行', d: ['M4 6h16v12H4z', 'M8 10l2.5 2L8 14', 'M12.5 14H16'] },
  file: { name: '文件', keys: 'file doc document 文件 文档', d: ['M6.5 3.5h7l4 4v13h-11z', 'M13.5 3.5v4h4', 'M9.5 12.5h5', 'M9.5 15.5h5'] },
  search: { name: '搜索', keys: 'search find 搜索 查找 放大镜', d: ['M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12z', 'M15.5 15.5l4.5 4.5'] },
  settings: { name: '设置', keys: 'settings gear 设置 齿轮 配置', d: ['M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z', 'M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M18 6l-1.6 1.6M7.6 16.4L6 18'] },
  code: { name: '代码', keys: 'code dev 代码 开发 编程', d: ['M8.5 8l-4 4 4 4', 'M15.5 8l4 4-4 4', 'M13.5 5l-3 14'] },
  git: { name: '版本', keys: 'git branch version 版本 分支 仓库', d: ['M6 5.5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z', 'M6 9v8.5', 'M17 4v5a2 2 0 0 1-2 2h-4', 'M17 12.5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z'] },
  rocket: { name: '发布', keys: 'rocket launch deploy 发布 火箭 上线', d: ['M12 3.5c3 1.6 4.5 4.6 4.5 8.5l-2.5 2.5h-4L7.5 12c0-3.9 1.5-6.9 4.5-8.5z', 'M9.5 15l-2 3 3-.8M14.5 15l2 3-3-.8', 'M12 9.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z'] },
  shield: { name: '安全', keys: 'shield guard security 安全 防护 盾牌', d: ['M12 3.5l7 2.5v5.5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z'] },
  palette: { name: '主题', keys: 'palette color theme 调色板 主题 颜色', d: ['M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-.8 2-1.8 0-1.4-1-1.7-1-2.7 0-.9.7-1.5 1.7-1.5h1.8c2 0 3.5-1.6 3.5-3.7 0-4-3.6-7.3-8-7.3z', 'M7.5 10.5h.01M10.5 7.5h.01M14.5 7.5h.01M17 10.5h.01'] },
  image: { name: '图像', keys: 'image picture photo 图像 图片 相册', d: ['M4.5 5h15v14h-15z', 'M4.5 16l4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5', 'M9 9.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z'] },
  globe: { name: '网络', keys: 'globe world web 网络 全球 浏览器', d: ['M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z', 'M3.5 12h17', 'M12 3.5c2.5 2.5 3.5 5.3 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.3-3.5-8.5s1-6 3.5-8.5z'] },
  link: { name: '链接', keys: 'link url 链接 地址', d: ['M10 14a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1.5 1.5', 'M14 10a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1.5-1.5'] },
  mail: { name: '邮件', keys: 'mail email inbox 邮件 信封', d: ['M4 6h16v12H4z', 'M4 6l8 6 8-6'] },
  calendar: { name: '日历', keys: 'calendar date 日历 日期', d: ['M4.5 6h15v13.5h-15z', 'M4.5 10h15', 'M8.5 4v4M15.5 4v4'] },
  bell: { name: '提醒', keys: 'bell notification 提醒 通知 铃铛', d: ['M6.5 16.5h11l-1.5-2.5V10a4 4 0 0 0-8 0v4z', 'M10 19a2 2 0 0 0 4 0'] },
  star: { name: '收藏', keys: 'star favorite 收藏 星标', d: ['M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 17l-5.2 2.6 1-5.8L3.5 9.7l5.9-.9z'] },
  lock: { name: '锁定', keys: 'lock secure 锁 安全 加密', d: ['M6.5 10.5h11V20h-11z', 'M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5'] },
  key: { name: '密钥', keys: 'key token 密钥 钥匙 令牌', d: ['M14.5 9.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M11.5 13.5L4 21', 'M6 17l2 2', 'M8 15l2 2'] },
  cloud: { name: '云', keys: 'cloud sync 云 同步', d: ['M7 18.5h10.5a3.5 3.5 0 0 0 .7-6.9A5.5 5.5 0 0 0 7.3 9.8 4.4 4.4 0 0 0 7 18.5z'] },
  database: { name: '数据库', keys: 'database db data 数据库 数据', d: ['M12 9.5c4 0 7-1.2 7-2.5S16 4.5 12 4.5 5 5.7 5 7s3 2.5 7 2.5z', 'M5 7v10c0 1.4 3 2.5 7 2.5s7-1.1 7-2.5V7', 'M5 12c0 1.4 3 2.5 7 2.5s7-1.1 7-2.5'] },
  layers: { name: '分层', keys: 'layers stack 分层 层级 堆叠', d: ['M12 4l8 4-8 4-8-4z', 'M4 12l8 4 8-4', 'M4 16l8 4 8-4'] },
  list: { name: '列表', keys: 'list menu 列表 清单', d: ['M8.5 7h11M8.5 12h11M8.5 17h11', 'M4.5 7h.01M4.5 12h.01M4.5 17h.01'] },
  filter: { name: '筛选', keys: 'filter funnel 筛选 过滤', d: ['M4 6h16l-6 7v6l-4-2v-4z'] },
  refresh: { name: '刷新', keys: 'refresh reload 刷新 重载 同步', d: ['M19.5 12a7.5 7.5 0 1 1-2.2-5.3', 'M19.5 4.5V9H15'] },
  download: { name: '下载', keys: 'download save 下载 保存', d: ['M12 4v11', 'M7.5 11L12 15.5 16.5 11', 'M5 19.5h14'] },
  upload: { name: '上传', keys: 'upload 上传', d: ['M12 15.5V4.5', 'M7.5 9L12 4.5 16.5 9', 'M5 19.5h14'] },
  play: { name: '运行', keys: 'play run start 运行 播放 启动', d: ['M8 5.5l10 6.5-10 6.5z'] },
  pin: { name: '置顶', keys: 'pin top 置顶 固定 图钉', d: ['M9 4.5h6l-1 5.5 3 3H7l3-3z', 'M12 13v7'] },
  tag: { name: '标签', keys: 'tag label 标签 标记', d: ['M4.5 4.5h7l8 8-7 7-8-8z', 'M8 8h.01'] },
  bolt: { name: '⚡', keys: 'bolt flash zap 闪电 快 性能', d: ['M13 3.5L5.5 13H11l-1 7.5L18 10h-5.5z'] },
  book: { name: '书本', keys: 'book docs 书 文档 知识', d: ['M5 5h5a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H5z', 'M19 5h-5a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h5z'] },
  eye: { name: '观察', keys: 'eye view watch 眼睛 观察 查看', d: ['M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'] },
  users: { name: '成员', keys: 'users team people 成员 用户 团队', d: ['M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M3.5 19.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5', 'M16 11a3 3 0 1 0 0-6', 'M17 14.6c2 .6 3.5 2.4 3.5 4.9'] },
  sliders: { name: '调节', keys: 'sliders tune controls 调节 滑块 控制', d: ['M4 7h16M4 12h16M4 17h16', 'M9 5v4M15 10v4M7 15v4'] },
  cube: { name: '方块', keys: 'cube box package 方块 立方体 包', d: ['M12 3.5l8 4.5v8l-8 4.5L4 16V8z', 'M4 8l8 4.5L20 8', 'M12 12.5v8'] },
  puzzle: { name: '拼图', keys: 'puzzle component 拼图 组件 模块', d: ['M4 8.5h3.5V6.5a2 2 0 1 1 4 0v2H15v3.5h2a2 2 0 1 1 0 4h-2V19H4z'] },
  generic: { name: '通用', keys: 'generic other 通用 其它 默认', d: ['M5 5h14v14H5z', 'M9 12h6'] },
});

const DSHST_LIBRARY_KEYS = Object.freeze(Object.keys(DSHST_LIBRARY));

/** Pick a sensible default glyph for the rare entry that carries no component. */
function dshstGlyphName(id, label) {
  const s = (String(id == null ? '' : id) + ' ' + String(label == null ? '' : label)).toLowerCase();
  if (/market|市场|store|商店/.test(s)) return 'store';
  if (/plugin|插件/.test(s)) return 'plugins';
  if (/skill|技能|能力|sparkle/.test(s)) return 'sparkles';
  if (/archive|归档/.test(s)) return 'archive';
  if (/insight|洞察|stats|统计|context|上下文|usage|配额|quota/.test(s)) return 'chart';
  if (/review|评审/.test(s)) return 'review';
  if (/board|kanban|看板|task|任务|jobs?/.test(s)) return 'board';
  if (/schedul|自动|cron|定时|计划/.test(s)) return 'clock';
  if (/terminal|终端|ssh|shell/.test(s)) return 'terminal';
  if (/file|文件|doc|文档|browser|浏览/.test(s)) return 'file';
  return 'generic';
}

/** Render one library glyph as a React element. `name` falls back to generic. */
function dshstGlyph(name, size) {
  const item = DSHST_LIBRARY[name] || DSHST_LIBRARY.generic;
  const box = typeof size === 'number' ? size : 16;
  return React.createElement(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: box,
      height: box,
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.5,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
      focusable: 'false',
      style: { display: 'block', flex: 'none' },
    },
    item.d.map((d, i) => React.createElement('path', { key: i, d })),
  );
}
