/* ---------------------------------------------------------------------------
 * i18n (0.5.0) — namespaced message catalog, placeholders, Intl number/plural
 * helpers and DSH locale-service binding. The active locale follows DSH's
 * ctx.locale snapshot and re-renders subscribers when DSH switches language.
 * Settings screen copy lives only here, keyed by `settings.*`.
 * ------------------------------------------------------------------------- */
let dshstLocaleService = null;
let dshstLocaleEpoch = 0;
const dshstLocaleWaiters = new Set();

/** Resolve the optional locale service on first use; null until it is provided. */
function dshstLocaleLive() {
  if (dshstLocaleService !== null) return dshstLocaleService;
  const live = typeof dshstLiveService === 'function' ? dshstLiveService('locale') : null;
  if (live) dshstLocaleService = live;
  return dshstLocaleService;
}

/** Bind (or clear) the locale service. A late arrival re-renders subscribers. */
function dshstBindLocaleService(service) {
  dshstLocaleService = service || null;
  dshstLocaleEpoch += 1;
  for (const ping of Array.from(dshstLocaleWaiters)) {
    try { ping(); } catch (e) { /* one subscriber must not block the rest */ }
  }
}

function dshstLocaleId() {
  try {
    const service = dshstLocaleLive();
    if (service && typeof service.getSnapshot === 'function') {
      const snap = service.getSnapshot();
      if (snap && snap.active) return String(snap.active);
    }
  } catch (e) { /* fall through */ }
  try {
    if (typeof navigator !== 'undefined' && navigator.language) return String(navigator.language);
  } catch (e) { /* fall through */ }
  return 'en';
}

function dshstLocaleBase() {
  const id = dshstLocaleId().toLowerCase().replace('_', '-');
  if (id.startsWith('zh')) return 'zh';
  const base = id.split('-')[0];
  return ['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt'].includes(base) ? base : 'en';
}

function dshstIsZh() {
  return dshstLocaleBase() === 'zh';
}

/** Subscribe a component to DSH locale changes; returns the reactive locale. */
function dshstUseLocaleRevision() {
  const [, force] = React.useState(0);
  // The locale service is optional here: dshstBindLocaleService bumps this
  // epoch and pings the waiters when the provider arrives, which re-runs the
  // subscribe effect below.
  const epoch = dshstLocaleEpoch;
  React.useEffect(() => {
    const ping = () => force((n) => (n + 1) % 1000000);
    dshstLocaleWaiters.add(ping);
    return () => { dshstLocaleWaiters.delete(ping); };
  }, []);
  React.useEffect(() => {
    const service = dshstLocaleLive();
    if (!service || typeof service.subscribe !== 'function') return undefined;
    let alive = true;
    let off = null;
    try {
      off = service.subscribe(() => { if (alive) force((n) => (n + 1) % 1000000); });
    } catch (e) { off = null; }
    return () => { alive = false; try { if (typeof off === 'function') off(); } catch (e) { /* ignore */ } };
  }, [epoch]);
  return dshstLocaleId();
}

/** Translate a key inside a namespace: active locale → English → key. */
function dshstT(ns, key, params) {
  let value = key;
  const table = DSHST_MESSAGES[ns];
  if (table) {
    const base = dshstLocaleBase();
    const active = table[base] || {};
    if (typeof active[key] === 'string') value = active[key];
    else if (table.en && typeof table.en[key] === 'string') value = table.en[key];
  }
  if (!params) return value;
  return value.replace(/\{(\w+)\}/g, (match, name) => (Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match));
}

function dshstFmtNumber(value, options) {
  try { return new Intl.NumberFormat(dshstLocaleId(), options || {}).format(value); } catch (e) { return String(value); }
}
function dshstFmtPercent(value) {
  try { return new Intl.NumberFormat(dshstLocaleId(), { style: 'percent', maximumFractionDigits: 0 }).format(value); } catch (e) { return Math.round(value * 100) + '%'; }
}
function dshstFmtPx(value, fractionDigits) {
  const digits = typeof fractionDigits === 'number' ? fractionDigits : 0;
  return dshstT('common', 'units.px', { value: dshstFmtNumber(value, { minimumFractionDigits: digits, maximumFractionDigits: digits }) });
}
function dshstFmtEm(value) {
  return dshstT('common', 'units.em', { value: dshstFmtNumber(value, { minimumFractionDigits: 3, maximumFractionDigits: 3, signDisplay: 'exceptZero' }) });
}
function dshstFmtTimes(value) {
  return dshstT('common', 'units.times', { value: dshstFmtNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) });
}
/** CLDR plural selection for future count strings: dshstPlural(n, 'items') → items.one/items.other */
function dshstPlural(ns, count, baseKey, params) {
  let category = 'other';
  try { category = new Intl.PluralRules(dshstLocaleId()).select(count); } catch (e) { /* other */ }
  const merged = Object.assign({}, params || {}, { count: dshstFmtNumber(count) });
  const key = baseKey + '.' + category;
  const table = DSHST_MESSAGES[ns] || {};
  const has = table.en && Object.prototype.hasOwnProperty.call(table.en, key);
  return dshstT(ns, has ? key : baseKey + '.other', merged);
}
function dshstFmtDate(value, options) {
  try { return new Intl.DateTimeFormat(dshstLocaleId(), options || { dateStyle: 'medium' }).format(value instanceof Date ? value : new Date(value)); } catch (e) { return String(value); }
}

/* ------------------------------- messages -------------------------------- */
const DSHST_MESSAGES = {
  common: {
    zh: { 'units.px': '{value}px', 'units.em': '{value}em', 'units.times': '{value}×' },
    en: { 'units.px': '{value}px', 'units.em': '{value}em', 'units.times': '{value}×' },
    ja: { 'units.px': '{value}px', 'units.em': '{value}em', 'units.times': '{value}×' },
    es: { 'units.px': '{value}px', 'units.em': '{value}em', 'units.times': '{value}×' },
    fr: { 'units.px': '{value}px', 'units.em': '{value}em', 'units.times': '{value}×' },
    de: { 'units.px': '{value}px', 'units.em': '{value}em', 'units.times': '{value}×' },
    ru: { 'units.px': '{value}px', 'units.em': '{value}em', 'units.times': '{value}×' },
    pt: { 'units.px': '{value}px', 'units.em': '{value}em', 'units.times': '{value}×' },
  },
  ui: {
    en: {
      "menu.color": "Change icon color…",
      "workspace.color": "Change folder color…",
      "color.title": "Change color · {name}",
      "color.note.rail": "Choose a color for this icon and its active highlight. Automatic follows the DSH theme accent.",
      "color.note.workspace": "Choose a color for this workspace’s folder and active session. Automatic returns to the rainbow cycle; a custom color turns colored folders on at “Icons only” when they are off.",
      "color.auto.rail": "Automatic (theme accent)",
      "color.auto.workspace": "Automatic (rainbow)",
      "color.palette": "Color swatches",
      "color.custom": "Custom color",
      "color.hex": "Hex color",
      "color.apply": "Apply custom color",
      "footer.expand": "Expand footer actions",
      "footer.collapse": "Collapse footer actions",
      "picker.title": "Change icon · {name}",
      "picker.close": "Close",
      "picker.search": "Search icons (name / keyword)",
      "picker.note": "Defaults stay the plugin’s own icon; only entries you pick are replaced.",
      "picker.native": "Native icon (default)",
      "picker.library": "Icon library",
      "picker.useNative": "Use native icon",
      "picker.restore": "Restore default",
      "home": "Chat",
      "nav": "Sidebar navigation",
      "grip": "Drag up/down to move the rail (arrow keys nudge)",
      "settings": "sidebar-tuner settings",
      "fold": "Fold icon rail",
      "unfold": "Show icon rail",
      "menu.title": "Rail management",
      "menu.change": "Change icon…",
      "menu.hide": "Click to hide",
      "menu.show": "Click to show",
      "menu.reset": "Reset to defaults (order / visibility / icons / colors / floating bar position)",
      "workspace.change": "Change folder icon…",
      "workspace.native": "Native folder icon (default)",
      "workspace.note": "Defaults to the native DSH folder icon; your pick replaces only this workspace’s folder icon in the session tree and is saved immediately.",
      "legacy.alert": "The legacy dsh-sidebar-tuner 0.4 plugin is still running. Version 0.5 has disabled itself; uninstall the old plugin and restart DSH.",
    },
    zh: {
      "menu.color": "更改图标颜色…",
      "workspace.color": "更改文件夹颜色…",
      "color.title": "更改颜色 · {name}",
      "color.note.rail": "为这个图标选择颜色，选中的高亮也会使用同一颜色；「自动」跟随 DSH 主题色。",
      "color.note.workspace": "为这个工作区的文件夹及其活动会话选择颜色；「自动」沿用彩虹六色循环。若彩色文件夹原本关闭，选择自定义颜色会先启用「仅图标」档。",
      "color.auto.rail": "自动（跟随主题色）",
      "color.auto.workspace": "自动（彩虹六色）",
      "color.palette": "色卡",
      "color.custom": "自定义颜色",
      "color.hex": "十六进制颜色",
      "color.apply": "应用自定义颜色",
      "footer.expand": "展开底部操作区",
      "footer.collapse": "收起底部操作区",
      "picker.title": "更改图标 · {name}",
      "picker.close": "关闭",
      "picker.search": "搜索图标（名称 / 关键词）",
      "picker.note": "默认使用插件自带图标；只有你自己选择的条目才会替换。",
      "picker.native": "原生图标（默认）",
      "picker.library": "图标库",
      "picker.useNative": "使用原生图标",
      "picker.restore": "恢复默认",
      "home": "对话",
      "nav": "侧栏导航",
      "grip": "上下拖动调整图标列位置（方向键微调）",
      "settings": "sidebar-tuner 设置",
      "fold": "收起图标列",
      "unfold": "展开图标列",
      "menu.title": "图标列管理",
      "menu.change": "更改图标…",
      "menu.hide": "点击隐藏",
      "menu.show": "点击显示",
      "menu.reset": "恢复默认（顺序 / 显隐 / 图标 / 颜色 / 悬浮条位置）",
      "workspace.change": "更改文件夹图标…",
      "workspace.native": "原生文件夹图标（默认）",
      "workspace.note": "默认使用 DSH 原生文件夹图标；你选择的图标只替换该工作区在会话树里的文件夹图标，并即时保存。",
      "legacy.alert": "检测到旧版 dsh-sidebar-tuner 0.4 仍在运行。新版已自动停用，请卸载旧插件后重启 DSH。",
    },
    ja: {
      "menu.color": "アイコンの色を変更…",
      "workspace.color": "フォルダーの色を変更…",
      "color.title": "色を変更 · {name}",
      "color.note.rail": "このアイコンの色を選択します。選択中の強調表示にも同じ色を使います。「自動」は DSH テーマのアクセントに従います。",
      "color.note.workspace": "このワークスペースのフォルダーとアクティブなセッションの色を選択します。「自動」はレインボー 6 色に従います。レインボーフォルダーがオフのときにカスタム色を選ぶと、「アイコンのみ」でオンになります。",
      "color.auto.rail": "自動（テーマのアクセント）",
      "color.auto.workspace": "自動（レインボー 6 色）",
      "color.palette": "カラースウォッチ",
      "color.custom": "カスタムカラー",
      "color.hex": "16 進カラーコード",
      "color.apply": "カスタム色を適用",
      "footer.expand": "フッター操作領域を展開",
      "footer.collapse": "フッター操作領域を折りたたむ",
      "picker.title": "アイコンを変更 · {name}",
      "picker.close": "閉じる",
      "picker.search": "アイコンを検索（名前 / キーワード）",
      "picker.note": "既定ではプラグイン本来のアイコンを使用し、自分で選んだ項目だけを置き換えます。",
      "picker.native": "ネイティブアイコン（既定）",
      "picker.library": "アイコンライブラリ",
      "picker.useNative": "ネイティブアイコンを使う",
      "picker.restore": "既定に戻す",
      "home": "チャット",
      "nav": "サイドバーナビゲーション",
      "grip": "上下にドラッグしてアイコン列を移動（矢印キーで微調整）",
      "settings": "sidebar-tuner 設定",
      "fold": "アイコン列を畳む",
      "unfold": "アイコン列を表示",
      "menu.title": "アイコン列の管理",
      "menu.change": "アイコンを変更…",
      "menu.hide": "クリックで非表示",
      "menu.show": "クリックで表示",
      "menu.reset": "既定に戻す（並び順 / 表示 / アイコン / 色 / フローティングバーの位置）",
      "workspace.change": "フォルダーのアイコンを変更…",
      "workspace.native": "ネイティブのフォルダーアイコン（既定）",
      "workspace.note": "既定では DSH 本来のフォルダーアイコンを使用します。選んだアイコンはセッションツリー内のこのワークスペースのフォルダーアイコンだけを置き換え、すぐに保存されます。",
      "legacy.alert": "旧版の dsh-sidebar-tuner 0.4 プラグインがまだ動作しています。バージョン 0.5 は自動的に無効になったため、旧プラグインをアンインストールして DSH を再起動してください。",
    },
    de: {
      "menu.color": "Symbolfarbe ändern…",
      "workspace.color": "Ordnerfarbe ändern…",
      "color.title": "Farbe ändern · {name}",
      "color.note.rail": "Farbe für dieses Symbol wählen. Die aktive Hervorhebung nutzt dieselbe Farbe; „Automatisch“ folgt dem Akzent des DSH-Designs.",
      "color.note.workspace": "Farbe für den Ordner dieses Arbeitsbereichs und seine aktive Sitzung wählen. „Automatisch“ folgt dem sechsfarbigen Regenbogen. Bei ausgeschalteten Regenbogen-Ordnern schaltet eine eigene Farbe automatisch „Nur Symbole“ ein.",
      "color.auto.rail": "Automatisch (Designakzent)",
      "color.auto.workspace": "Automatisch (Regenbogen)",
      "color.palette": "Farbfelder",
      "color.custom": "Eigene Farbe",
      "color.hex": "Hex-Farbe",
      "color.apply": "Eigene Farbe anwenden",
      "footer.expand": "Fußzeilenaktionen ausklappen",
      "footer.collapse": "Fußzeilenaktionen einklappen",
      "picker.title": "Symbol ändern · {name}",
      "picker.close": "Schließen",
      "picker.search": "Symbole suchen (Name / Stichwort)",
      "picker.note": "Standardmäßig gilt das eigene Symbol des Plugins; nur selbst gewählte Einträge werden ersetzt.",
      "picker.native": "Natives Symbol (Standard)",
      "picker.library": "Symbolbibliothek",
      "picker.useNative": "Natives Symbol verwenden",
      "picker.restore": "Standard wiederherstellen",
      "home": "Chat",
      "nav": "Seitenleisten-Navigation",
      "grip": "Zum Verschieben der Leiste nach oben/unten ziehen (Pfeiltasten zum Feinjustieren)",
      "settings": "sidebar-tuner-Einstellungen",
      "fold": "Iconleiste einklappen",
      "unfold": "Iconleiste anzeigen",
      "menu.title": "Verwaltung der Iconleiste",
      "menu.change": "Symbol ändern…",
      "menu.hide": "Zum Ausblenden klicken",
      "menu.show": "Zum Anzeigen klicken",
      "menu.reset": "Auf Standard zurücksetzen (Reihenfolge / Sichtbarkeit / Symbole / Farben / Position der schwebenden Leiste)",
      "workspace.change": "Ordnersymbol ändern…",
      "workspace.native": "Natives Ordnersymbol (Standard)",
      "workspace.note": "Standardmäßig gilt das native DSH-Ordnersymbol; die Auswahl ersetzt nur das Ordnersymbol dieses Arbeitsbereichs im Sitzungsbaum und wird sofort gespeichert.",
      "legacy.alert": "Das ältere Plugin dsh-sidebar-tuner 0.4 läuft noch. Version 0.5 hat sich selbst deaktiviert; bitte das alte Plugin deinstallieren und DSH neu starten.",
    },
    es: {
      "menu.color": "Cambiar color del icono…",
      "workspace.color": "Cambiar color de la carpeta…",
      "color.title": "Cambiar color · {name}",
      "color.note.rail": "Elige un color para este icono; el resaltado activo usará el mismo. «Automático» sigue el color de acento del tema de DSH.",
      "color.note.workspace": "Elige un color para la carpeta de esta área de trabajo y su sesión activa. «Automático» sigue el arcoíris de seis colores; si las carpetas arcoíris están desactivadas, un color personalizado activa «Solo iconos».",
      "color.auto.rail": "Automático (acento del tema)",
      "color.auto.workspace": "Automático (arcoíris)",
      "color.palette": "Muestras de color",
      "color.custom": "Color personalizado",
      "color.hex": "Color hexadecimal",
      "color.apply": "Aplicar color personalizado",
      "footer.expand": "Expandir acciones del pie",
      "footer.collapse": "Contraer acciones del pie",
      "picker.title": "Cambiar icono · {name}",
      "picker.close": "Cerrar",
      "picker.search": "Buscar iconos (nombre / palabra clave)",
      "picker.note": "Por defecto se usa el icono propio del plugin; solo se sustituyen las entradas que elijas.",
      "picker.native": "Icono nativo (predeterminado)",
      "picker.library": "Biblioteca de iconos",
      "picker.useNative": "Usar icono nativo",
      "picker.restore": "Restaurar predeterminado",
      "home": "Chat",
      "nav": "Navegación lateral",
      "grip": "Arrastra arriba o abajo para mover la barra (flechas para ajustar)",
      "settings": "Ajustes de sidebar-tuner",
      "fold": "Plegar la barra de iconos",
      "unfold": "Mostrar la barra de iconos",
      "menu.title": "Gestión de la barra de iconos",
      "menu.change": "Cambiar icono…",
      "menu.hide": "Clic para ocultar",
      "menu.show": "Clic para mostrar",
      "menu.reset": "Restablecer valores (orden / visibilidad / iconos / colores / posición de la barra flotante)",
      "workspace.change": "Cambiar icono de carpeta…",
      "workspace.native": "Icono de carpeta nativo (predeterminado)",
      "workspace.note": "Por defecto se usa el icono de carpeta nativo de DSH; tu elección solo sustituye el icono de esta carpeta de área de trabajo en el árbol y se guarda al instante.",
      "legacy.alert": "El plugin antiguo dsh-sidebar-tuner 0.4 sigue en ejecución. La versión 0.5 se ha desactivado; desinstala el plugin antiguo y reinicia DSH.",
    },
    fr: {
      "menu.color": "Changer la couleur de l’icône…",
      "workspace.color": "Changer la couleur du dossier…",
      "color.title": "Changer la couleur · {name}",
      "color.note.rail": "Choisissez une couleur pour cette icône ; sa mise en évidence active utilisera la même. « Automatique » suit la couleur d’accent du thème DSH.",
      "color.note.workspace": "Choisissez une couleur pour le dossier de cet espace de travail et sa session active. « Automatique » suit l’arc-en-ciel à six couleurs ; si les dossiers arc-en-ciel sont désactivés, une couleur personnalisée active « Icônes seules ».",
      "color.auto.rail": "Automatique (accent du thème)",
      "color.auto.workspace": "Automatique (arc-en-ciel)",
      "color.palette": "Nuancier",
      "color.custom": "Couleur personnalisée",
      "color.hex": "Code hexadécimal",
      "color.apply": "Appliquer la couleur",
      "footer.expand": "Développer les actions du pied de page",
      "footer.collapse": "Replier les actions du pied de page",
      "picker.title": "Changer l’icône · {name}",
      "picker.close": "Fermer",
      "picker.search": "Rechercher des icônes (nom / mot-clé)",
      "picker.note": "Par défaut, l’icône d’origine du plugin est conservée ; seules les entrées que vous choisissez sont remplacées.",
      "picker.native": "Icône native (par défaut)",
      "picker.library": "Bibliothèque d’icônes",
      "picker.useNative": "Utiliser l’icône native",
      "picker.restore": "Rétablir par défaut",
      "home": "Chat",
      "nav": "Navigation latérale",
      "grip": "Glissez vers le haut ou le bas pour déplacer la barre (flèches pour ajuster)",
      "settings": "Paramètres de sidebar-tuner",
      "fold": "Replier la barre d’icônes",
      "unfold": "Afficher la barre d’icônes",
      "menu.title": "Gestion de la barre d’icônes",
      "menu.change": "Changer d’icône…",
      "menu.hide": "Cliquer pour masquer",
      "menu.show": "Cliquer pour afficher",
      "menu.reset": "Rétablir les valeurs par défaut (ordre / visibilité / icônes / couleurs / position de la barre flottante)",
      "workspace.change": "Changer l’icône du dossier…",
      "workspace.native": "Icône de dossier native (par défaut)",
      "workspace.note": "Par défaut, l’icône native du dossier DSH est utilisée ; votre choix ne remplace que l’icône de ce dossier d’espace de travail dans l’arbre et est enregistré immédiatement.",
      "legacy.alert": "L’ancien plugin dsh-sidebar-tuner 0.4 est toujours en cours d’exécution. La version 0.5 s’est désactivée ; désinstallez l’ancien plugin et redémarrez DSH.",
    },
    ru: {
      "menu.color": "Изменить цвет значка…",
      "workspace.color": "Изменить цвет папки…",
      "color.title": "Изменить цвет · {name}",
      "color.note.rail": "Выберите цвет для этого значка; активная подсветка будет использовать его же. «Автоматически» следует акцентному цвету темы DSH.",
      "color.note.workspace": "Выберите цвет для папки этой рабочей области и её активной сессии. «Автоматически» следует шестицветной радуге; если радужные папки отключены, свой цвет включает режим «Только значки».",
      "color.auto.rail": "Автоматически (акцент темы)",
      "color.auto.workspace": "Автоматически (радуга)",
      "color.palette": "Палитра цветов",
      "color.custom": "Свой цвет",
      "color.hex": "Цвет в HEX",
      "color.apply": "Применить цвет",
      "footer.expand": "Развернуть действия внизу",
      "footer.collapse": "Свернуть действия внизу",
      "picker.title": "Сменить значок · {name}",
      "picker.close": "Закрыть",
      "picker.search": "Поиск значков (название / ключевое слово)",
      "picker.note": "По умолчанию используется собственный значок плагина; заменяются только выбранные вами пункты.",
      "picker.native": "Исходный значок (по умолчанию)",
      "picker.library": "Библиотека значков",
      "picker.useNative": "Использовать исходный значок",
      "picker.restore": "Вернуть по умолчанию",
      "home": "Чат",
      "nav": "Навигация по боковой панели",
      "grip": "Потяните вверх или вниз, чтобы переместить панель (стрелки для подстройки)",
      "settings": "Настройки sidebar-tuner",
      "fold": "Свернуть панель значков",
      "unfold": "Показать панель значков",
      "menu.title": "Управление панелью значков",
      "menu.change": "Сменить значок…",
      "menu.hide": "Нажмите, чтобы скрыть",
      "menu.show": "Нажмите, чтобы показать",
      "menu.reset": "Сбросить по умолчанию (порядок / видимость / значки / цвета / положение плавающей панели)",
      "workspace.change": "Сменить значок папки…",
      "workspace.native": "Исходный значок папки (по умолчанию)",
      "workspace.note": "По умолчанию используется исходный значок папки DSH; выбранный значок заменяет только значок этой рабочей области в дереве сессий и сразу сохраняется.",
      "legacy.alert": "Старый плагин dsh-sidebar-tuner 0.4 всё ещё работает. Версия 0.5 автоматически отключилась; удалите старый плагин и перезапустите DSH.",
    },
    pt: {
      "menu.color": "Alterar cor do ícone…",
      "workspace.color": "Alterar cor da pasta…",
      "color.title": "Alterar cor · {name}",
      "color.note.rail": "Escolha uma cor para este ícone; o destaque ativo usará a mesma cor. «Automático» segue a cor de destaque do tema do DSH.",
      "color.note.workspace": "Escolha uma cor para a pasta deste espaço de trabalho e para a sua sessão ativa. «Automático» segue o arco-íris de seis cores; se as pastas arco-íris estiverem desligadas, uma cor personalizada ativa «Só ícones».",
      "color.auto.rail": "Automático (destaque do tema)",
      "color.auto.workspace": "Automático (arco-íris)",
      "color.palette": "Amostras de cor",
      "color.custom": "Cor personalizada",
      "color.hex": "Cor hexadecimal",
      "color.apply": "Aplicar cor personalizada",
      "footer.expand": "Expandir ações do rodapé",
      "footer.collapse": "Recolher ações do rodapé",
      "picker.title": "Alterar ícone · {name}",
      "picker.close": "Fechar",
      "picker.search": "Pesquisar ícones (nome / palavra-chave)",
      "picker.note": "Por padrão, mantém o ícone original do plugin; só as entradas que escolher são substituídas.",
      "picker.native": "Ícone nativo (padrão)",
      "picker.library": "Biblioteca de ícones",
      "picker.useNative": "Usar ícone nativo",
      "picker.restore": "Restaurar padrão",
      "home": "Chat",
      "nav": "Navegação lateral",
      "grip": "Arraste para cima ou para baixo para mover a barra (setas para ajustar)",
      "settings": "Definições do sidebar-tuner",
      "fold": "Recolher a barra de ícones",
      "unfold": "Mostrar a barra de ícones",
      "menu.title": "Gestão da barra de ícones",
      "menu.change": "Alterar ícone…",
      "menu.hide": "Clique para ocultar",
      "menu.show": "Clique para mostrar",
      "menu.reset": "Restaurar padrões (ordem / visibilidade / ícones / cores / posição da barra flutuante)",
      "workspace.change": "Alterar ícone da pasta…",
      "workspace.native": "Ícone de pasta nativo (padrão)",
      "workspace.note": "Por padrão, usa o ícone nativo de pasta do DSH; a sua escolha substitui apenas o ícone desta pasta de área de trabalho na árvore e é guardada de imediato.",
      "legacy.alert": "O plugin antigo dsh-sidebar-tuner 0.4 ainda está em execução. A versão 0.5 foi desativada automaticamente; desinstale o plugin antigo e reinicie o DSH.",
    },
  },
  settings: {
    en: {
      'rainbowActive.label': 'Active session follows workspace color',
      'rainbowActive.desc': 'Independently controls whether the active session follows its workspace’s color. When off, its title and row tint return to native; workspace colors and other custom colors are unaffected.',
      'rainbowActive.on': 'On',
      'rainbowActive.off': 'Off',
      'rainbow.label': 'Rainbow workspace folders',
      'rainbow.desc': 'Cycles rainbow colors across workspaces in session-tree order. The three levels grow from light to full, and right-clicking a workspace lets you choose a custom color. Applies live and saves automatically.',
      'rainbow.off': 'Off',
      'rainbow.icons': 'Icons only',
      'rainbow.labels': 'Icon + name',
      'rainbow.surfaces': 'Add tint',
      title: 'sidebar-tuner', subtitle: 'Sidebar icon rail · {version}', 'devPanel.open': 'Open debug panel', 'devPanel.close': 'Close debug panel',
      'group.rail': 'Icon rail', 'group.tree': 'Session tree', 'group.typography': 'Body typography', 'group.reset': 'Reset / Customisation',
      'style.label': 'Style',
      'style.desc.floating': 'Floating style: rounded glass capsule dock with 28px round buttons; capsule width follows “Rail width” below. Drag the top grip to move it vertically and remember its position (arrow keys nudge). On collapse the rail stays in place while the session area folds and the conversation expands to the left; right-click and icon picking keep working.',
      'style.desc.compact': 'Default: compact native look. On collapse the native scheme applies (the rail docks to the native collapsed position at the top of the sidebar in compact form). Both states are drawn by this plugin so right-click, icon picking and dragging keep working.',
      'style.compact': 'Compact native', 'style.floating': 'Floating',
      'width.label': 'Rail width',
      'width.desc.floating': 'Capsule dock width: Compact 36px · Comfortable 40px · Wide 48px; the inner round buttons stay 28px and centred.',
      'width.desc.compact': 'Total rail width: Compact 36px · Comfortable 40px · Wide 48px; the button area tightens or widens with it.',
      'width.compact': 'Compact', 'width.comfortable': 'Comfortable', 'width.wide': 'Wide',
      'iconSize.label': 'Icon size', 'iconSize.desc': 'Glyph size: Small 14px · Medium 16px · Large 20px; changes only the icons, not the rail width.',
      'iconSize.small': 'Small', 'iconSize.medium': 'Medium', 'iconSize.large': 'Large',
      'aria.railStyle': 'Rail style', 'aria.railWidth': 'Rail width', 'aria.iconSize': 'Icon size', 'aria.lineHeightMode': 'Body line-height mode', 'aria.lineHeightValue': 'Body line-height multiple', 'aria.letterSpacing': 'Letter spacing', 'aria.fontWeight': 'Font weight', 'aria.features': 'OpenType features', 'aria.iconGap': 'Icon spacing', 'aria.terminalLigatures': 'Terminal ligatures',
      'scale.label': 'Session tree scale', 'scale.desc': 'Scales only the expanded workspace/session tree on the left (0.70×–1.60×, 100% is native). The floating rail, body text and footer actions area is unaffected. Live preview, saved automatically.',
      'rowHeight.label': 'Session row height', 'rowHeight.desc': 'Height of workspace and session rows (24–40px; default 32px is native). Changes row density only — not text/icon size, search cards or footer actions area. Live preview, saved automatically.',
      'iconGap.label': 'Icon spacing', 'iconGap.desc': 'Gap between adjacent buttons/dividers in the rail (0–12px). “Auto” follows the current style: Compact native 2px, Floating 4px; dragging saves an explicit value.', 'iconGap.auto': 'Auto',
      'lineHeight.label': 'Body line height', 'lineHeight.desc': 'Line-height multiple for body paragraphs (1.10×–2.40×). Choose “Follow native” to use DSH’s own line-height. Applies only to conversation paragraphs, lists, quotes and tables — not code blocks or the terminal.',
      'native': 'Follow native', 'custom': 'Custom',
      'letterSpacing.label': 'Letter spacing', 'letterSpacing.desc': 'Letter spacing for body text in em; 0 follows native. Negative is tighter, positive is looser. Applies only to conversation text blocks.',
      'fontWeight.label': 'Font weight', 'fontWeight.desc': 'Body font weight (50–900); “Follow native” leaves it unchanged. Intermediate values such as 450 require a variable font.',
      'features.label': 'OpenType features', 'features.desc': 'Toggle individually; they stack. No effect when the font lacks them. Applies only to conversation text blocks.',
      'feature.calt.hint': 'Contextual alternates: arrows and ligatures switch glyphs automatically', 'feature.case.hint': 'Case-sensitive forms: punctuation aligns to the visual midline in all caps', 'feature.tnum.hint': 'Tabular numbers: list numbers stop jittering', 'feature.ss01.hint': 'Stylistic Set 1 (font-dependent)', 'feature.cv11.hint': 'Single-storey a (some variable fonts)',
      'terminal.label': 'Terminal ligatures', 'terminal.desc': 'Ligatures such as -> and => in the terminal (calt + liga). No effect when the font lacks them; terminal font and size remain native DSH settings.', 'terminal.off': 'Off', 'terminal.on': 'On',
      'reset.all.label': 'Reset everything', 'reset.all.desc': 'Restores rail style/width/icon size, session-tree scale/row height/icon spacing, body line height/letter spacing/weight/OpenType, terminal ligatures, rainbow workspace folders, the active-session follow switch and custom workspace/rail colors, footer-actions/account-entry scaling, icon and workspace-folder customisation, footer-actions fold, floating rail position and retracted state to their initial values.', 'reset.all.button': 'Reset to defaults',
      'custom.label': 'Customisation', 'custom.desc': 'Icons default to the plugin’s own. Right-click the rail or a workspace folder in the session tree to change its icon; right-click the rail to show/hide entries and drag to reorder.', 'custom.button': 'Reset customisation only',
      'footer': 'Each scale affects only its own area: the expanded session tree, the footer actions area or the account entry. Body typography affects conversation text blocks only and never overrides code-block or terminal fonts/sizes. The floating style is a rounded capsule floating bar.',
      'group.footer': 'Footer actions & account',
      'footerScale.label': 'Footer actions scale', 'footerScale.desc': 'Scales only the footer actions area at the bottom of the sidebar — the slot where plugins such as billing cards render — together with its fold bar (0.70×–1.60×; 100% is native). When no plugin fills that slot it stays empty and scaling has no visible effect. Does not change the session tree, icon rail or account entry. Live preview, saved automatically.',
      'accountScale.label': 'Account entry scale', 'accountScale.desc': 'Scales only the account entry at the bottom of the sidebar (0.70×–1.60×; 100% is native). Does not change the footer actions area, session tree or icon rail. Live preview, saved automatically.',
      'group.master': 'Sidebar management',
      'enabled.label': 'Enable sidebar management',
      'enabled.desc': 'Master switch. When off, DSH’s native sidebar is restored: the custom icon rail and footer fold bar disappear, and every sidebar change is suspended — session-tree scale and row height, body typography, footer actions/account scaling, rail style, custom icons and workspace folder icons. Your preferences are kept and apply again when you turn it back on. This settings page stays available.',
      'enabled.on': 'On', 'enabled.off': 'Off',
    },
    zh: {
      'rainbowActive.label': '活动会话跟随工作区配色',
      'rainbowActive.desc': '单独控制活动会话是否跟随所属工作区的颜色；关闭后，活动会话的标题和底色恢复原生，工作区与其他自定义颜色不受影响。',
      'rainbowActive.on': '已开启',
      'rainbowActive.off': '已关闭',
      'rainbow.label': '工作区彩虹文件夹',
      'rainbow.desc': '按工作区在会话树里的顺序，循环使用彩虹颜色，三档由浅至深，右键工作区也可自定义颜色；实时生效并自动保存。',
      'rainbow.off': '关闭',
      'rainbow.icons': '仅图标',
      'rainbow.labels': '图标 + 名称',
      'rainbow.surfaces': '再加底色',
      title: 'sidebar-tuner', subtitle: '侧栏图标列 · {version}', 'devPanel.open': '开启调试面板', 'devPanel.close': '关闭调试面板',
      'group.rail': '图标列', 'group.tree': '会话树', 'group.typography': '正文排版', 'group.reset': '恢复默认 / 自定义',
      'style.label': '样式',
      'style.desc.floating': '悬浮风格：圆角玻璃胶囊 dock，内含 28px 圆形按钮；胶囊宽度由下方「图标列宽度」决定。拖顶部握把可上下移动并记住位置（方向键可微调）。折叠时图标列停在原位不动，只收起会话区、内容区向左扩展；右键菜单与换图标照常可用。',
      'style.desc.compact': '默认：紧凑原生风格；折叠时沿用原生折叠方案（图标列回到侧栏顶部原生折叠位置，原生紧凑外观）。两种状态都由自绘 rail 接管，右键菜单与换图标照常可用。',
      'style.compact': '紧凑原生', 'style.floating': '悬浮风格',
      'width.label': '图标列宽度',
      'width.desc.floating': '胶囊 dock 的宽度：紧凑 36px · 舒适 40px · 宽松 48px；内部圆形按钮固定 28px 居中。',
      'width.desc.compact': '图标列总宽：紧凑 36px · 舒适 40px · 宽松 48px；按钮区随列宽收紧或放宽。',
      'width.compact': '紧凑', 'width.comfortable': '舒适', 'width.wide': '宽松',
      'iconSize.label': '图标大小', 'iconSize.desc': '图标字形尺寸：小 14px · 中 16px · 大 20px；只改图标，不改图标列宽度。',
      'iconSize.small': '小', 'iconSize.medium': '中', 'iconSize.large': '大',
      'aria.railStyle': '图标列样式', 'aria.railWidth': '图标列宽度', 'aria.iconSize': '图标大小', 'aria.lineHeightMode': '正文行高模式', 'aria.lineHeightValue': '正文行高倍数', 'aria.letterSpacing': '字距', 'aria.fontWeight': '字重', 'aria.features': 'OpenType 特性', 'aria.iconGap': '图标间距', 'aria.terminalLigatures': '终端连字',
      'scale.label': '会话树缩放', 'scale.desc': '只缩放展开态左侧工作区/会话树（0.70×–1.60×，100% 为原生）；悬浮图标列、正文与底部操作区不受影响。拖动实时生效并自动保存。',
      'rowHeight.label': '会话树行高', 'rowHeight.desc': '工作区与会话行的行高（24–40px，默认 32px 为原生）；只改行密度，不改文字/图标大小，搜索卡片与底部操作区不受影响。实时生效并自动保存。',
      'iconGap.label': '图标间距', 'iconGap.desc': '图标列内相邻按钮/分隔线之间的间距（0–12px）。「默认」跟随当前样式：紧凑原生 2px、悬浮风格 4px；拖动后保存自定义值。', 'iconGap.auto': '默认',
      'lineHeight.label': '正文行高', 'lineHeight.desc': '正文段落行高倍数（1.10×–2.40×）；选择「跟随原生」使用 DSH 自己的行高。只作用于对话正文段落/列表/引用/表格，不改代码块与终端。',
      'native': '跟随原生', 'custom': '自定义',
      'letterSpacing.label': '字距', 'letterSpacing.desc': '正文文字的字间距（em），0 = 跟随原生；负值更紧、正值更松。仅作用于对话正文文字块。',
      'fontWeight.label': '字重', 'fontWeight.desc': '正文字重（50–900）；「跟随原生」= 不改。中间值（如 450）需要字体本身是可变字体。',
      'features.label': 'OpenType 特性', 'features.desc': '逐个开关，叠加生效；字体不支持时无变化。只作用于对话正文文字块。',
      'feature.calt.hint': '上下文替代：箭头、连写自动换字形', 'feature.case.hint': '全大写时标点对齐视觉中线', 'feature.tnum.hint': '等宽数字：列表序号不再跳动', 'feature.ss01.hint': '风格集 1（视字体而定）', 'feature.cv11.hint': '单层 a（部分可变字体支持）',
      'terminal.label': '终端连字', 'terminal.desc': '把终端里的 ->、=> 等连成箭头（calt + liga）。字体不支持时无变化；终端字体、字号仍归 DSH 原生设置。', 'terminal.off': '关闭', 'terminal.on': '开启',
      'reset.all.label': '全部恢复默认', 'reset.all.desc': '把图标列样式/宽度/图标大小、会话树缩放/行高/图标间距、正文行高/字距/字重/OpenType、终端连字、工作区彩虹文件夹、活动会话跟随开关及自定义工作区/图标颜色、底部操作区与账号入口缩放、图标与工作区文件夹自定义、底部操作区折叠、悬浮条位置和收起状态全部恢复初始值。', 'reset.all.button': '恢复默认',
      'custom.label': '自定义', 'custom.desc': '图标默认使用插件原生图标。在图标列或会话树工作区文件夹上右键可更改图标样式；在图标列右键还可显示/隐藏条目、拖动排序。', 'custom.button': '仅恢复自定义默认',
      'footer': '各处缩放只作用于对应区域：展开态会话树、底部操作区或账号入口，互不影响；正文排版只作用于对话正文文字块，不改代码块/终端字体与字号。悬浮风格即圆角胶囊状的悬浮条。',
      'group.footer': '底部操作区与账号',
      'footerScale.label': '底部操作区缩放', 'footerScale.desc': '只缩放侧栏底部的操作区（计费卡等插件挂载的位置）及其折叠条（0.70×–1.60×，100% 为原生）。没装这类插件、插槽为空时，调节不会产生可见变化；不影响会话树、图标列与账号入口。实时预览，自动保存。',
      'accountScale.label': '账号入口缩放', 'accountScale.desc': '只缩放侧栏底部的账号入口（0.70×–1.60×，100% 为原生）。不影响底部操作区、会话树与图标列。实时预览，自动保存。',
      'group.master': '侧栏管理',
      'enabled.label': '启用侧栏管理',
      'enabled.desc': '总开关。关闭后恢复 DSH 原生侧栏：自绘图标列与底部折叠条隐藏，所有侧栏改造暂停——会话树缩放与行高、正文排版、底部操作区与账号入口缩放、图标列样式、自定义图标与工作区文件夹图标。设置会保留，重新开启即恢复；本设置页始终可用。',
      'enabled.on': '已启用', 'enabled.off': '已停用',
    },
    ja: {
      'rainbowActive.label': 'アクティブセッションをワークスペースの色に追従',
      'rainbowActive.desc': 'アクティブなセッションが所属ワークスペースの色に従うかを個別に切り替えます。オフにするとタイトルと行の背景は元に戻り、ワークスペースやその他のカスタム色には影響しません。',
      'rainbowActive.on': 'オン',
      'rainbowActive.off': 'オフ',
      'rainbow.label': 'ワークスペースのレインボーフォルダー',
      'rainbow.desc': 'ワークスペースをセッションツリーの順にレインボーカラーで循環させます。3 段階は浅い順に濃くなり、ワークスペースの右クリックからカスタム色も選べます。リアルタイムで反映し、自動保存します。',
      'rainbow.off': 'オフ',
      'rainbow.icons': 'アイコンのみ',
      'rainbow.labels': 'アイコン + 名前',
      'rainbow.surfaces': '背景も追加',
      title: 'sidebar-tuner', subtitle: 'サイドバーアイコン列 · {version}', 'devPanel.open': 'デバッグパネルを開く', 'devPanel.close': 'デバッグパネルを閉じる', 'group.rail': 'アイコン列', 'group.tree': 'セッションツリー', 'group.typography': '本文タイポグラフィ', 'group.reset': 'リセット / カスタマイズ',
      'style.label': 'スタイル', 'style.desc.floating': 'フローティングスタイル：角丸ガラスカプセルのドック、28px の丸ボタン入り。カプセル幅は下の「アイコン列の幅」で決まります。上部のグリップをドラッグして上下に移動し位置を記憶（矢印キーで微調整）。折りたたむとアイコン列はその場に留まり、セッション領域だけが閉じて本文が左へ広がります。右クリックとアイコン変更はそのまま使えます。', 'style.desc.compact': 'デフォルト：コンパクトネイティブ表示。折りたたむとネイティブの方式に従い、アイコン列はサイドバー上部のネイティブ折りたたみ位置へドックします。両状態ともこのプラグインが描画し、右クリック・アイコン変更・ドラッグが使えます。', 'style.compact': 'コンパクトネイティブ', 'style.floating': 'フローティング',
      'width.label': 'アイコン列の幅', 'width.desc.floating': 'カプセルドックの幅：コンパクト 36px・快適 40px・広め 48px。内部の丸ボタンは 28px で中央揃えのままです。', 'width.desc.compact': 'アイコン列の全体幅：コンパクト 36px・快適 40px・広め 48px。ボタン領域が幅に合わせて伸縮します。', 'width.compact': 'コンパクト', 'width.comfortable': '快適', 'width.wide': '広め',
      'iconSize.label': 'アイコンサイズ', 'iconSize.desc': 'グリフのサイズ：小 14px・中 16px・大 20px。アイコンのみを変更し、列の幅は変えません。', 'iconSize.small': '小', 'iconSize.medium': '中', 'iconSize.large': '大',
      'aria.railStyle': 'アイコン列スタイル', 'aria.railWidth': 'アイコン列の幅', 'aria.iconSize': 'アイコンサイズ', 'aria.lineHeightMode': '本文の行高モード', 'aria.lineHeightValue': '本文の行高倍率', 'aria.letterSpacing': '字間', 'aria.fontWeight': 'フォントの太さ', 'aria.features': 'OpenType 機能', 'aria.iconGap': 'アイコン間隔', 'aria.terminalLigatures': 'ターミナルの合字',
      'scale.label': 'セッションツリーの拡大率', 'scale.desc': '展開時の左側のワークスペース/セッションツリーだけを拡大縮小します（0.70×–1.60×、100% が標準）。フローティング列・本文・フッター操作領域には影響しません。リアルタイム反映・自動保存。', 'rowHeight.label': 'セッション行の高さ', 'rowHeight.desc': 'ワークスペースとセッション行の高さ（24–40px、既定 32px が標準）。行の密度だけを変更し、文字/アイコンの大きさ・検索カード・フッター操作領域は変えません。リアルタイム反映・自動保存。', 'iconGap.label': 'アイコン間隔', 'iconGap.desc': 'アイコン列内の隣接ボタン/区切り線の間隔（0–12px）。「自動」は現在のスタイルに従い、コンパクトネイティブ 2px、フローティング 4px。ドラッグすると値を保存します。', 'iconGap.auto': '自動',
      'lineHeight.label': '本文の行高', 'lineHeight.desc': '本文段落の行高倍率（1.10×–2.40×）。「ネイティブに従う」は DSH 本来の行高を使います。会話の段落・リスト・引用・表のみに適用し、コードブロックやターミナルは変更しません。', 'native': 'ネイティブに従う', 'custom': 'カスタム', 'letterSpacing.label': '字間', 'letterSpacing.desc': '本文の字間（em）。0 はネイティブに従う。負は詰め、正は広げます。会話の本文ブロックのみに適用。', 'fontWeight.label': 'フォントの太さ', 'fontWeight.desc': '本文の太さ（50–900）。「ネイティブに従う」は変更しません。450 などの中間値は可変フォントが必要です。',
      'features.label': 'OpenType 機能', 'features.desc': '個別に切り替え、重ねて有効になります。フォントが非対応なら変化しません。会話の本文ブロックのみに適用。', 'feature.calt.hint': '文脈依存の代替：矢印や合字の字形を自動で切り替え', 'feature.case.hint': '大文字時に約物を視覚的な中央線に合わせる', 'feature.tnum.hint': '等幅数字：リストの番号が揺れなくなる', 'feature.ss01.hint': 'スタイルセット 1（フォント依存）', 'feature.cv11.hint': '一階建ての a（一部の可変フォント）',
      'terminal.label': 'ターミナルの合字', 'terminal.desc': 'ターミナル内の -> や => などを合字にします（calt + liga）。フォントが非対応なら変化しません。ターミナルのフォントとサイズは DSH の標準設定のままです。', 'terminal.off': 'オフ', 'terminal.on': 'オン',
      'reset.all.label': 'すべてリセット', 'reset.all.desc': 'アイコン列のスタイル/幅/アイコンサイズ、ツリーの拡大率/行高/間隔、本文の行高/字間/太さ/OpenType、ターミナル合字、ワークスペースのレインボーフォルダー、アクティブセッション追従スイッチ、ワークスペース/アイコンのカスタム色、フッター操作領域とアカウント入口の拡大率、アイコンとワークスペースフォルダーのカスタマイズ、フッター操作領域の折りたたみ、フローティング列の位置と收起状態を初期値に戻します。', 'reset.all.button': '既定に戻す',
      'custom.label': 'カスタマイズ', 'custom.desc': 'アイコンは既定でプラグイン本来の表示です。アイコン列やセッションツリーのワークスペースフォルダーを右クリックしてアイコンを変更でき、アイコン列の右クリックで表示/非表示の切り替えとドラッグ並べ替えができます。', 'custom.button': 'カスタマイズのみリセット', 'footer': '各拡大率はそれぞれの領域（展開時のセッションツリー、フッター操作領域、アカウント入口）にのみ作用します。本文タイポグラフィは会話の本文ブロックのみに作用し、コードブロックやターミナルのフォント/サイズは上書きしません。フローティングスタイルは角丸カプセル型のフローティングバーです。',
      'group.footer': 'フッター操作領域とアカウント',
      'footerScale.label': 'フッター操作領域の拡大率', 'footerScale.desc': 'サイドバー下部のフッター操作領域（請求カードなどのプラグインが表示される場所）とその折りたたみバーだけを拡大・縮小します（0.70×–1.60×、100% が標準）。この領域を使うプラグインがない場合は空のままで、調節しても見た目は変わりません。セッションツリー、アイコン列、アカウント入口には影響しません。リアルタイムでプレビューし自動保存されます。',
      'accountScale.label': 'アカウント入口の拡大率', 'accountScale.desc': 'サイドバー最下部のアカウント入口だけを拡大・縮小します（0.70×–1.60×、100% が標準）。フッター操作領域、セッションツリー、アイコン列には影響しません。リアルタイムでプレビューし自動保存されます。',
      'group.master': 'サイドバー管理',
      'enabled.label': 'サイドバー管理を有効にする',
      'enabled.desc': '全体スイッチ。OFF にすると DSH 標準のサイドバーに戻ります。自作のアイコン列とフッターの折りたたみバーが消え、サイドバーへの変更（セッションツリーの拡大率と行高、本文タイポグラフィ、フッター操作領域とアカウント入口の拡大率、アイコン列スタイル、カスタムアイコン、ワークスペースフォルダーのアイコン）がすべて停止します。設定は保存され、ON に戻すと再適用されます。この設定ページは常に利用できます。',
      'enabled.on': '有効', 'enabled.off': '無効',
    },
    de: {
      'rainbowActive.label': 'Aktive Sitzung folgt der Arbeitsbereichsfarbe',
      'rainbowActive.desc': 'Steuert unabhängig, ob die aktive Sitzung die Farbe ihres Arbeitsbereichs übernimmt. Aus: Titel und Zeilenhintergrund werden wieder nativ; Farben von Arbeitsbereichen und andere eigene Farben bleiben unberührt.',
      'rainbowActive.on': 'Ein',
      'rainbowActive.off': 'Aus',
      'rainbow.label': 'Regenbogen-Ordner für Arbeitsbereiche',
      'rainbow.desc': 'Lässt die Farben des Regenbogens in Sitzungsbaum-Reihenfolge über Arbeitsbereiche kreisen. Die drei Stufen reichen von dezent bis kräftig; per Rechtsklick auf einen Arbeitsbereich lässt sich eine eigene Farbe wählen. Sofortige Vorschau, automatisches Speichern.',
      'rainbow.off': 'Aus',
      'rainbow.icons': 'Nur Symbole',
      'rainbow.labels': 'Symbol + Name',
      'rainbow.surfaces': 'Tönung dazu',
      title: 'sidebar-tuner', subtitle: 'Seitenleisten-Iconleiste · {version}', 'devPanel.open': 'Debug-Panel öffnen', 'devPanel.close': 'Debug-Panel schließen', 'group.rail': 'Iconleiste', 'group.tree': 'Sitzungsbaum', 'group.typography': 'Texttypografie', 'group.reset': 'Zurücksetzen / Anpassung',
      'style.label': 'Stil', 'style.desc.floating': 'Schwebender Stil: abgerundetes Glas-Kapsel-Dock mit runden 28-px-Schaltflächen; die Kapselbreite folgt der Einstellung „Breite der Iconleiste“ unten. Ziehe den oberen Griff zum vertikalen Verschieben (Pfeiltasten zum Feinjustieren); die Position wird gespeichert. Beim Einklappen bleibt die Leiste stehen, der Sitzungsbereich fährt ein und der Inhalt dehnt sich nach links aus; Rechtsklick und Icon-Auswahl funktionieren weiter.', 'style.desc.compact': 'Standard: kompakte native Darstellung. Beim Einklappen gilt das native Schema (die Leiste dockt oben an der nativen eingeklappten Position in kompakter Form an). Beide Zustände werden von diesem Plugin gezeichnet, daher funktionieren Rechtsklick, Icon-Auswahl und Ziehen weiterhin.', 'style.compact': 'Kompakt nativ', 'style.floating': 'Schwebend',
      'width.label': 'Breite der Iconleiste', 'width.desc.floating': 'Breite des Kapsel-Docks: Kompakt 36px · Komfortabel 40px · Breit 48px; die inneren runden Schaltflächen bleiben 28px groß und zentriert.', 'width.desc.compact': 'Gesamtbreite der Leiste: Kompakt 36px · Komfortabel 40px · Breit 48px; der Schaltflächenbereich wird entsprechend enger oder breiter.', 'width.compact': 'Kompakt', 'width.comfortable': 'Komfortabel', 'width.wide': 'Breit',
      'iconSize.label': 'Icon-Größe', 'iconSize.desc': 'Glyphengröße: Klein 14px · Mittel 16px · Groß 20px; ändert nur die Icons, nicht die Leistenbreite.', 'iconSize.small': 'Klein', 'iconSize.medium': 'Mittel', 'iconSize.large': 'Groß',
      'aria.railStyle': 'Stil der Iconleiste', 'aria.railWidth': 'Breite der Iconleiste', 'aria.iconSize': 'Icon-Größe', 'aria.lineHeightMode': 'Zeilenabstandsmodus', 'aria.lineHeightValue': 'Zeilenabstandsfaktor', 'aria.letterSpacing': 'Zeichenabstand', 'aria.fontWeight': 'Schriftstärke', 'aria.features': 'OpenType-Funktionen', 'aria.iconGap': 'Icon-Abstand', 'aria.terminalLigatures': 'Terminal-Ligaturen',
      'scale.label': 'Skalierung des Sitzungsbaums', 'scale.desc': 'Skaliert nur den ausgeklappten Arbeitsbereichs-/Sitzungsbaum links (0,70×–1,60×, 100 % ist nativ); schwebende Leiste, Text und Kostenfußzeile bleiben unverändert. Sofortige Vorschau, automatisches Speichern.', 'rowHeight.label': 'Zeilenhöhe im Sitzungsbaum', 'rowHeight.desc': 'Höhe von Arbeitsbereichs- und Sitzungszeilen (24–40px; Standard 32px ist nativ). Ändert nur die Dichte, nicht Text-/Icongröße, Suchkarten oder Kostenfußzeile. Sofortige Vorschau, automatisches Speichern.', 'iconGap.label': 'Icon-Abstand', 'iconGap.desc': 'Abstand zwischen benachbarten Schaltflächen/Trennlinien in der Leiste (0–12px). „Automatisch“ folgt dem aktuellen Stil: Kompakt nativ 2px, Schwebend 4px; Ziehen speichert einen festen Wert.', 'iconGap.auto': 'Automatisch',
      'lineHeight.label': 'Zeilenabstand des Textes', 'lineHeight.desc': 'Zeilenabstandsfaktor für Textabsätze (1,10×–2,40×). „Nativ folgen“ übernimmt den Zeilenabstand von DSH. Gilt nur für Gesprächsabsätze, Listen, Zitate und Tabellen – nicht für Codeblöcke oder das Terminal.', 'native': 'Nativ folgen', 'custom': 'Benutzerdefiniert', 'letterSpacing.label': 'Zeichenabstand', 'letterSpacing.desc': 'Zeichenabstand für Text in em; 0 folgt der nativen Einstellung. Negative Werte engen an, positive lockern. Gilt nur für Textblöcke im Gespräch.', 'fontWeight.label': 'Schriftstärke', 'fontWeight.desc': 'Textstärke (50–900); „Nativ folgen“ lässt sie unverändert. Zwischenwerte wie 450 erfordern eine variable Schrift.',
      'features.label': 'OpenType-Funktionen', 'features.desc': 'Einzeln umschalten, sie addieren sich. Ohne Schriftunterstützung keine Wirkung. Gilt nur für Textblöcke im Gespräch.', 'feature.calt.hint': 'Kontextuelle Alternativen: Pfeile und Ligaturen wechseln automatisch', 'feature.case.hint': 'Groß-/Kleinschreibung: Satzzeichen richten sich bei Großschreibung an der optischen Mitte aus', 'feature.tnum.hint': 'Tabellenziffern: Listennummern springen nicht mehr', 'feature.ss01.hint': 'Stilistische Variante 1 (schriftabhängig)', 'feature.cv11.hint': 'Einstöckiges a (bei einigen variablen Schriften)',
      'terminal.label': 'Terminal-Ligaturen', 'terminal.desc': 'Ligaturen wie -> und => im Terminal (calt + liga). Ohne Schriftunterstützung keine Wirkung; Schrift und Größe des Terminals bleiben native DSH-Einstellungen.', 'terminal.off': 'Aus', 'terminal.on': 'An',
      'reset.all.label': 'Alles zurücksetzen', 'reset.all.desc': 'Setzt Stil/Breite/Icon-Größe der Leiste, Skalierung/Zeilenhöhe/Icon-Abstand des Sitzungsbaums, Zeilenabstand/Zeichenabstand/Stärke/OpenType des Textes, Terminal-Ligaturen, Regenbogen-Ordner für Arbeitsbereiche, den Schalter für aktive Sitzungen sowie benutzerdefinierte Farben für Arbeitsbereiche und Symbole, Skalierung von Fußzeilenaktionen/Kontoeingang, Icon- und Arbeitsordner-Anpassungen, Aktionen der Fußzeile, Position und eingeklappten Zustand der schwebenden Leiste auf die Anfangswerte zurück.', 'reset.all.button': 'Auf Standard zurücksetzen',
      'custom.label': 'Anpassung', 'custom.desc': 'Icons nutzen standardmäßig die Originale des Plugins. Rechtsklick auf die Leiste oder einen Arbeitsbereichsordner im Sitzungsbaum ändert das Icon; Rechtsklick auf die Leiste blendet Einträge aus/ein und erlaubt Ziehen zum Umsortieren.', 'custom.button': 'Nur Anpassungen zurücksetzen', 'footer': 'Jede Skalierung wirkt nur auf ihren eigenen Bereich (ausgeklappter Sitzungsbaum, Fußzeilenaktionen oder Kontoeingang). Texttypografie betrifft nur Textblöcke im Gespräch und überschreibt keine Codeblock- oder Terminal-Schriften/-Größen. Der schwebende Stil ist eine abgerundete, kapselförmige schwebende Leiste.',
      'group.footer': 'Fußzeilenaktionen & Konto',
      'footerScale.label': 'Skalierung der Fußzeilenaktionen', 'footerScale.desc': 'Skaliert nur den Aktionsbereich der Fußzeile über dem Kontoeingang (dort zeigen Plugins wie Kostenkarten ihre Inhalte) samt Einklappbalken (0,70×–1,60×; 100 % ist Standard). Ohne Plugins ist dieser Bereich leer; die Skalierung hat dann keine sichtbare Wirkung. Sitzungsbaum, Iconleiste und Kontoeingang bleiben unverändert. Live-Vorschau, automatisch gespeichert.',
      'accountScale.label': 'Skalierung des Kontoeingangs', 'accountScale.desc': 'Skaliert nur den Kontoeingang am unteren Rand der Seitenleiste (0,70×–1,60×; 100 % ist Standard). Fußzeilenaktionen, Sitzungsbaum und Iconleiste bleiben unverändert. Live-Vorschau, automatisch gespeichert.',
      'group.master': 'Seitenleistenverwaltung',
      'enabled.label': 'Seitenleistenverwaltung aktivieren',
      'enabled.desc': 'Hauptschalter. Aus stellt die native DSH-Seitenleiste wieder her: eigene Iconleiste und Einklappbalken der Fußzeile verschwinden, alle Änderungen an der Seitenleiste pausieren (Baumskalierung und Zeilenhöhe, Texttypografie, Skalierung von Fußzeilenaktionen und Kontoeingang, Stil der Iconleiste, eigene Symbole und Arbeitsbereichsordnersymbole). Einstellungen bleiben erhalten und werden beim Einschalten wieder angewendet. Diese Einstellungsseite bleibt verfügbar.',
      'enabled.on': 'Ein', 'enabled.off': 'Aus',
    },
    es: {
      'rainbowActive.label': 'La sesión activa sigue el color del área de trabajo',
      'rainbowActive.desc': 'Controla de forma independiente si la sesión activa sigue el color de su área de trabajo. Si se desactiva, su título y fondo de fila vuelven a los nativos; los colores de áreas de trabajo y otros colores personalizados no cambian.',
      'rainbowActive.on': 'Activado',
      'rainbowActive.off': 'Desactivado',
      'rainbow.label': 'Carpetas arcoíris de áreas de trabajo',
      'rainbow.desc': 'Recorre los colores del arcoíris por las áreas de trabajo en el orden del árbol de sesiones. Los tres niveles van de suave a intenso, y con clic derecho en un área de trabajo puedes elegir un color personalizado. Se aplica en vivo y se guarda automáticamente.',
      'rainbow.off': 'Desactivado',
      'rainbow.icons': 'Solo iconos',
      'rainbow.labels': 'Icono + nombre',
      'rainbow.surfaces': 'Añadir fondo',
      title: 'sidebar-tuner', subtitle: 'Barra de iconos lateral · {version}', 'devPanel.open': 'Abrir panel de depuración', 'devPanel.close': 'Cerrar panel de depuración', 'group.rail': 'Barra de iconos', 'group.tree': 'Árbol de sesiones', 'group.typography': 'Tipografía del texto', 'group.reset': 'Restablecer / Personalización',
      'style.label': 'Estilo', 'style.desc.floating': 'Estilo flotante: cápsula de cristal redondeada con botones redondos de 28px; el ancho de la cápsula sigue «Ancho de la barra» abajo. Arrastra el asa superior para moverla verticalmente y recordar su posición (las flechas ajustan). Al plegar, la barra queda en su sitio, se pliega el área de sesiones y el contenido se expande a la izquierda; el clic derecho y el cambio de icono siguen funcionando.', 'style.desc.compact': 'Predeterminado: aspecto nativo compacto. Al plegar se aplica el esquema nativo (la barra se acopla arriba en la posición nativa plegada, en forma compacta). Ambos estados los dibuja este plugin, por lo que el clic derecho, el cambio de icono y el arrastre siguen funcionando.', 'style.compact': 'Nativo compacto', 'style.floating': 'Flotante',
      'width.label': 'Ancho de la barra', 'width.desc.floating': 'Ancho del acoplamiento en cápsula: Compacto 36px · Cómodo 40px · Ancho 48px; los botones redondos interiores siguen en 28px y centrados.', 'width.desc.compact': 'Ancho total de la barra: Compacto 36px · Cómodo 40px · Ancho 48px; el área de botones se estrecha o ensancha en consecuencia.', 'width.compact': 'Compacto', 'width.comfortable': 'Cómodo', 'width.wide': 'Ancho',
      'iconSize.label': 'Tamaño del icono', 'iconSize.desc': 'Tamaño del glifo: Pequeño 14px · Mediano 16px · Grande 20px; solo cambia los iconos, no el ancho de la barra.', 'iconSize.small': 'Pequeño', 'iconSize.medium': 'Mediano', 'iconSize.large': 'Grande',
      'aria.railStyle': 'Estilo de la barra', 'aria.railWidth': 'Ancho de la barra', 'aria.iconSize': 'Tamaño del icono', 'aria.lineHeightMode': 'Modo de interlineado', 'aria.lineHeightValue': 'Multiplicador de interlineado', 'aria.letterSpacing': 'Espaciado entre letras', 'aria.fontWeight': 'Grosor de fuente', 'aria.features': 'Funciones OpenType', 'aria.iconGap': 'Separación de iconos', 'aria.terminalLigatures': 'Ligaduras de terminal',
      'scale.label': 'Escala del árbol de sesiones', 'scale.desc': 'Escala solo el árbol de áreas de trabajo/sesiones desplegado a la izquierda (0,70×–1,60×, 100 % es nativo); la barra flotante, el texto y el pie de costes no cambian. Vista previa en vivo y guardado automático.', 'rowHeight.label': 'Altura de fila del árbol', 'rowHeight.desc': 'Altura de las filas de área de trabajo y sesión (24–40px; 32px por defecto es nativo). Solo cambia la densidad, no el tamaño de texto/iconos, tarjetas de búsqueda ni pie de costes. Vista previa en vivo y guardado automático.', 'iconGap.label': 'Separación de iconos', 'iconGap.desc': 'Separación entre botones/divisores adyacentes de la barra (0–12px). «Automático» sigue el estilo actual: nativo compacto 2px, flotante 4px; al arrastrar se guarda un valor explícito.', 'iconGap.auto': 'Automático',
      'lineHeight.label': 'Interlineado del texto', 'lineHeight.desc': 'Multiplicador de interlineado para párrafos (1,10×–2,40×). «Seguir nativo» usa el interlineado propio de DSH. Solo afecta a párrafos, listas, citas y tablas de la conversación, no a bloques de código ni terminal.', 'native': 'Seguir nativo', 'custom': 'Personalizado', 'letterSpacing.label': 'Espaciado entre letras', 'letterSpacing.desc': 'Espaciado del texto en em; 0 sigue lo nativo. Negativo es más compacto, positivo más holgado. Solo afecta a bloques de texto de la conversación.', 'fontWeight.label': 'Grosor de fuente', 'fontWeight.desc': 'Grosor del texto (50–900); «Seguir nativo» no lo cambia. Valores intermedios como 450 requieren una fuente variable.',
      'features.label': 'Funciones OpenType', 'features.desc': 'Actívalas por separado; se acumulan. Sin efecto si la fuente no las admite. Solo afectan a bloques de texto de la conversación.', 'feature.calt.hint': 'Alternativas contextuales: flechas y ligaduras cambian de glifo automáticamente', 'feature.case.hint': 'Formas sensibles a mayúsculas: la puntuación se alinea al eje visual', 'feature.tnum.hint': 'Cifras tabulares: los números de lista dejan de bailar', 'feature.ss01.hint': 'Conjunto estilístico 1 (según la fuente)', 'feature.cv11.hint': 'a de un solo piso (algunas fuentes variables)',
      'terminal.label': 'Ligaduras de terminal', 'terminal.desc': 'Ligaduras como -> y => en el terminal (calt + liga). Sin efecto si la fuente no las admite; la fuente y el tamaño del terminal siguen siendo ajustes nativos de DSH.', 'terminal.off': 'Desactivado', 'terminal.on': 'Activado',
      'reset.all.label': 'Restablecer todo', 'reset.all.desc': 'Restaura estilo/ancho/tamaño de icono de la barra, escala/altura de fila/separación del árbol, interlineado/espaciado/grosor/OpenType del texto, ligaduras de terminal, carpetas arcoíris de áreas de trabajo, el interruptor de seguimiento de la sesión activa y colores personalizados de áreas de trabajo e iconos, escala de las acciones del pie y de la entrada de cuenta, personalización de iconos y carpetas de área de trabajo, plegado de las acciones del pie y posición/estado plegado de la barra flotante.', 'reset.all.button': 'Restablecer valores predeterminados',
      'custom.label': 'Personalización', 'custom.desc': 'Los iconos usan por defecto los originales del plugin. Haz clic derecho en la barra o en una carpeta de área de trabajo del árbol para cambiar su icono; en la barra también puedes mostrar/ocultar entradas y arrastrar para reordenar.', 'custom.button': 'Restablecer solo personalización', 'footer': 'Cada escala solo afecta a su propia zona (árbol desplegado, acciones del pie o entrada de cuenta). La tipografía solo afecta a bloques de texto de la conversación y nunca sobrescribe fuentes/tamaños de código ni terminal. El estilo flotante es una barra flotante redondeada en forma de cápsula.',
      'group.footer': 'Acciones del pie y cuenta',
      'footerScale.label': 'Escala de las acciones del pie', 'footerScale.desc': 'Escala solo la zona de acciones del pie de la barra lateral (donde plugins como los de costes muestran sus tarjetas) junto con su barra de plegado (0,70×–1,60×; 100 % es el valor nativo). Si ningún plugin ocupa esa zona, permanece vacía y el ajuste no produce cambios visibles. No afecta al árbol de sesiones, la barra de iconos ni la entrada de cuenta. Vista previa en directo y guardado automático.',
      'accountScale.label': 'Escala de la entrada de cuenta', 'accountScale.desc': 'Escala solo la entrada de cuenta al pie de la barra lateral (0,70×–1,60×; 100 % es el valor nativo). No afecta a las acciones del pie, el árbol de sesiones ni la barra de iconos. Vista previa en directo y guardado automático.',
      'group.master': 'Gestión de la barra lateral',
      'enabled.label': 'Activar la gestión de la barra lateral',
      'enabled.desc': 'Interruptor general. Al desactivarlo se restaura la barra lateral nativa de DSH: desaparecen la barra de iconos propia y la barra de plegado del pie, y se suspenden todos los cambios en la barra lateral (escala y altura de fila del árbol, tipografía del texto, escala de acciones del pie y entrada de cuenta, estilo de la barra, iconos personalizados e iconos de carpetas de áreas de trabajo). La configuración se conserva y se vuelve a aplicar al activarlo. Esta página de ajustes sigue disponible.',
      'enabled.on': 'Activado', 'enabled.off': 'Desactivado',
    },
    fr: {
      'rainbowActive.label': 'La session active suit la couleur de l’espace de travail',
      'rainbowActive.desc': 'Contrôle indépendamment si la session active suit la couleur de son espace de travail. Désactivé, son titre et le fond de ligne redeviennent natifs ; les couleurs des espaces de travail et les autres couleurs personnalisées restent inchangées.',
      'rainbowActive.on': 'Activé',
      'rainbowActive.off': 'Désactivé',
      'rainbow.label': 'Dossiers arc-en-ciel des espaces de travail',
      'rainbow.desc': 'Fait tourner les couleurs de l’arc-en-ciel sur les espaces de travail dans l’ordre de l’arbre des sessions. Les trois niveaux vont du plus léger au plus marqué, et un clic droit sur un espace de travail permet de choisir une couleur personnalisée. Aperçu immédiat et sauvegarde automatique.',
      'rainbow.off': 'Désactivé',
      'rainbow.icons': 'Icônes seules',
      'rainbow.labels': 'Icône + nom',
      'rainbow.surfaces': 'Ajouter un fond',
      title: 'sidebar-tuner', subtitle: 'Barre d’icônes latérale · {version}', 'devPanel.open': 'Ouvrir le panneau de débogage', 'devPanel.close': 'Fermer le panneau de débogage', 'group.rail': 'Barre d’icônes', 'group.tree': 'Arbre des sessions', 'group.typography': 'Typographie du texte', 'group.reset': 'Réinitialiser / Personnalisation',
      'style.label': 'Style', 'style.desc.floating': 'Style flottant : capsule en verre arrondie avec boutons ronds de 28 px ; la largeur suit « Largeur de la barre » ci-dessous. Faites glisser la poignée supérieure pour la déplacer verticalement et mémoriser sa position (flèches pour ajuster). Au repli, la barre reste en place, la zone des sessions se replie et le contenu s’étend à gauche ; clic droit et choix d’icône restent disponibles.', 'style.desc.compact': 'Par défaut : apparence native compacte. Au repli, le schéma natif s’applique (la barre s’ancre en haut à la position native repliée, en forme compacte). Les deux états sont dessinés par ce plugin : clic droit, choix d’icône et glisser-déposer fonctionnent toujours.', 'style.compact': 'Natif compact', 'style.floating': 'Flottant',
      'width.label': 'Largeur de la barre', 'width.desc.floating': 'Largeur de la capsule : Compact 36 px · Confortable 40 px · Large 48 px ; les boutons ronds intérieurs restent à 28 px et centrés.', 'width.desc.compact': 'Largeur totale de la barre : Compact 36 px · Confortable 40 px · Large 48 px ; la zone des boutons se resserre ou s’élargit en conséquence.', 'width.compact': 'Compact', 'width.comfortable': 'Confortable', 'width.wide': 'Large',
      'iconSize.label': 'Taille des icônes', 'iconSize.desc': 'Taille des glyphes : Petit 14 px · Moyen 16 px · Grand 20 px ; ne change que les icônes, pas la largeur de la barre.', 'iconSize.small': 'Petit', 'iconSize.medium': 'Moyen', 'iconSize.large': 'Grand',
      'aria.railStyle': 'Style de la barre', 'aria.railWidth': 'Largeur de la barre', 'aria.iconSize': 'Taille des icônes', 'aria.lineHeightMode': 'Mode d’interligne', 'aria.lineHeightValue': 'Multiplicateur d’interligne', 'aria.letterSpacing': 'Espacement des lettres', 'aria.fontWeight': 'Graisse de la police', 'aria.features': 'Fonctions OpenType', 'aria.iconGap': 'Espacement des icônes', 'aria.terminalLigatures': 'Ligatures du terminal',
      'scale.label': 'Échelle de l’arbre des sessions', 'scale.desc': 'Met à l’échelle uniquement l’arbre des espaces de travail/sessions déployé à gauche (0,70×–1,60×, 100 % est natif) ; la barre flottante, le texte et le pied de frais ne changent pas. Aperçu en direct, enregistrement automatique.', 'rowHeight.label': 'Hauteur de ligne de l’arbre', 'rowHeight.desc': 'Hauteur des lignes d’espace de travail et de session (24–40 px ; 32 px par défaut est natif). Change uniquement la densité, pas la taille du texte/des icônes, les cartes de recherche ni le pied de frais. Aperçu en direct, enregistrement automatique.', 'iconGap.label': 'Espacement des icônes', 'iconGap.desc': 'Espace entre boutons/séparateurs adjacents de la barre (0–12 px). « Auto » suit le style actuel : natif compact 2 px, flottant 4 px ; le glisser enregistre une valeur explicite.', 'iconGap.auto': 'Auto',
      'lineHeight.label': 'Interligne du texte', 'lineHeight.desc': 'Multiplicateur d’interligne des paragraphes (1,10×–2,40×). « Suivre le natif » utilise l’interligne de DSH. S’applique uniquement aux paragraphes, listes, citations et tableaux de la conversation, pas aux blocs de code ni au terminal.', 'native': 'Suivre le natif', 'custom': 'Personnalisé', 'letterSpacing.label': 'Espacement des lettres', 'letterSpacing.desc': 'Espacement du texte en em ; 0 suit le natif. Négatif resserre, positif aère. S’applique uniquement aux blocs de texte de la conversation.', 'fontWeight.label': 'Graisse de la police', 'fontWeight.desc': 'Graisse du texte (50–900) ; « Suivre le natif » ne la change pas. Les valeurs intermédiaires comme 450 nécessitent une police variable.',
      'features.label': 'Fonctions OpenType', 'features.desc': 'Activez-les séparément ; elles se cumulent. Sans effet si la police ne les prend pas en charge. S’applique uniquement aux blocs de texte de la conversation.', 'feature.calt.hint': 'Alternatives contextuelles : flèches et ligatures changent automatiquement de glyphe', 'feature.case.hint': 'Formes sensibles à la casse : ponctuation alignée sur l’axe optique en capitales', 'feature.tnum.hint': 'Chiffres tabulaires : les numéros de liste ne sautent plus', 'feature.ss01.hint': 'Jeu stylistique 1 (selon la police)', 'feature.cv11.hint': 'a à un étage (certaines polices variables)',
      'terminal.label': 'Ligatures du terminal', 'terminal.desc': 'Ligatures telles que -> et => dans le terminal (calt + liga). Sans effet si la police ne les prend pas en charge ; police et taille du terminal restent des réglages natifs de DSH.', 'terminal.off': 'Désactivé', 'terminal.on': 'Activé',
      'reset.all.label': 'Tout réinitialiser', 'reset.all.desc': 'Restaure le style/la largeur/la taille des icônes de la barre, l’échelle/la hauteur de ligne/l’espacement du tree, l’interligne/l’espacement/la graisse/OpenType du texte, les ligatures du terminal, les dossiers arc-en-ciel des espaces de travail, le commutateur de suivi de la session active et les couleurs personnalisées des espaces de travail et des icônes, l’échelle des actions du pied de page et de l’entrée du compte, la personnalisation des icônes et dossiers d’espace de travail, le repli des actions du pied de page et la position/l’état replié de la barre flottante.', 'reset.all.button': 'Rétablir les valeurs par défaut',
      'custom.label': 'Personnalisation', 'custom.desc': 'Les icônes par défaut sont celles du plugin. Clic droit sur la barre ou sur un dossier d’espace de travail pour changer son icône ; sur la barre, clic droit pour afficher/masquer les entrées et glisser pour réordonner.', 'custom.button': 'Réinitialiser la personnalisation seule', 'footer': 'Chaque échelle ne concerne que sa propre zone (arbre déployé, actions du pied de page ou entrée du compte). La typographie ne concerne que les blocs de texte de la conversation et ne remplace jamais les polices/tailles du code ou du terminal. Le style flottant est une barre flottante arrondie en forme de capsule.',
      'group.footer': 'Actions du pied de page et compte',
      'footerScale.label': 'Échelle des actions du pied de page', 'footerScale.desc': 'Met à l’échelle uniquement la zone d’actions du pied de la barre latérale (où les plugins comme ceux des frais affichent leurs cartes), barre de repli comprise (0,70×–1,60× ; 100 % est la valeur native). Sans plugin, cette zone reste vide et le réglage n’a aucun effet visible. Sans effet sur l’arbre des sessions, la barre d’icônes ou l’entrée du compte. Aperçu en direct et enregistrement automatique.',
      'accountScale.label': 'Échelle de l’entrée du compte', 'accountScale.desc': 'Met à l’échelle uniquement l’entrée du compte en bas de la barre latérale (0,70×–1,60× ; 100 % est la valeur native). Sans effet sur les actions du pied de page, l’arbre des sessions ou la barre d’icônes. Aperçu en direct et enregistrement automatique.',
      'group.master': 'Gestion de la barre latérale',
      'enabled.label': 'Activer la gestion de la barre latérale',
      'enabled.desc': 'Interrupteur principal. Désactivé, la barre latérale native de DSH est restaurée : la barre d’icônes personnalisée et la barre de repli du pied disparaissent, et toutes les modifications de la barre latérale sont suspendues (échelle et hauteur de ligne de l’arbre, typographie du texte, échelle des actions du pied et de l’entrée du compte, style de la barre, icônes personnalisées et icônes de dossiers d’espaces de travail). Les réglages sont conservés et réappliqués à l’activation. Cette page de réglages reste disponible.',
      'enabled.on': 'Activé', 'enabled.off': 'Désactivé',
    },
    ru: {
      'rainbowActive.label': 'Активная сессия следует цвету рабочей области',
      'rainbowActive.desc': 'Отдельно управляет тем, следует ли активная сессия цвету своей рабочей области. Если выключено, её заголовок и фон строки возвращаются к исходным; цвета рабочих областей и другие свои цвета не меняются.',
      'rainbowActive.on': 'Вкл',
      'rainbowActive.off': 'Выкл',
      'rainbow.label': 'Радужные папки рабочих областей',
      'rainbow.desc': 'Циклически назначает цвета радуги рабочим областям в порядке дерева сессий. Три уровня становятся всё насыщеннее, а по правому щелчку на рабочей области можно выбрать свой цвет. Изменения сразу видны и сохраняются автоматически.',
      'rainbow.off': 'Выкл.',
      'rainbow.icons': 'Только значки',
      'rainbow.labels': 'Значок + имя',
      'rainbow.surfaces': 'Добавить фон',
      title: 'sidebar-tuner', subtitle: 'Левый рельс значков · {version}', 'devPanel.open': 'Открыть панель отладки', 'devPanel.close': 'Закрыть панель отладки', 'group.rail': 'Рельс значков', 'group.tree': 'Дерево сессий', 'group.typography': 'Типографика текста', 'group.reset': 'Сброс / Настройка',
      'style.label': 'Стиль', 'style.desc.floating': 'Плавающий стиль: скруглённая стеклянная капсула с круглыми кнопками 28 px; ширина капсулы задаётся «Шириной рельса» ниже. Потяните верхнюю ручку, чтобы двигать рельс по вертикали и запомнить позицию (стрелки — точная подстройка). При сворачивании рельс остаётся на месте, область сессий сворачивается, а содержимое расширяется влево; контекстное меню и смена значков работают.', 'style.desc.compact': 'По умолчанию: компактный нативный вид. При сворачивании действует нативная схема (рельс встаёт сверху в нативную свёрнутую позицию в компактном виде). Оба состояния рисует этот плагин, поэтому контекстное меню, выбор значков и перетаскивание работают.', 'style.compact': 'Компактный нативный', 'style.floating': 'Плавающий',
      'width.label': 'Ширина рельса', 'width.desc.floating': 'Ширина капсулы: Компактно 36 px · Удобно 40 px · Широко 48 px; внутренние круглые кнопки остаются 28 px и по центру.', 'width.desc.compact': 'Общая ширина рельса: Компактно 36 px · Удобно 40 px · Широко 48 px; область кнопок сужается или расширяется вместе с ней.', 'width.compact': 'Компактно', 'width.comfortable': 'Удобно', 'width.wide': 'Широко',
      'iconSize.label': 'Размер значков', 'iconSize.desc': 'Размер глифов: Малый 14 px · Средний 16 px · Большой 20 px; меняет только значки, не ширину рельса.', 'iconSize.small': 'Малый', 'iconSize.medium': 'Средний', 'iconSize.large': 'Большой',
      'aria.railStyle': 'Стиль рельса', 'aria.railWidth': 'Ширина рельса', 'aria.iconSize': 'Размер значков', 'aria.lineHeightMode': 'Режим межстрочного интервала', 'aria.lineHeightValue': 'Множитель межстрочного интервала', 'aria.letterSpacing': 'Межбуквенный интервал', 'aria.fontWeight': 'Насыщенность шрифта', 'aria.features': 'Функции OpenType', 'aria.iconGap': 'Интервал значков', 'aria.terminalLigatures': 'Лигатуры терминала',
      'scale.label': 'Масштаб дерева сессий', 'scale.desc': 'Масштабирует только развёрнутое дерево рабочих областей/сессий слева (0,70×–1,60×, 100 % — как в оригинале); плавающий рельс, текст и нижний блок расходов не меняются. Живой предпросмотр, автосохранение.', 'rowHeight.label': 'Высота строк дерева', 'rowHeight.desc': 'Высота строк рабочих областей и сессий (24–40 px; по умолчанию 32 px — как в оригинале). Меняет только плотность, не размер текста/значков, карточки поиска и нижний блок расходов. Живой предпросмотр, автосохранение.', 'iconGap.label': 'Интервал значков', 'iconGap.desc': 'Интервал между соседними кнопками/разделителями рельса (0–12 px). «Авто» следует стилю: компактный нативный 2 px, плавающий 4 px; перетаскивание сохраняет явное значение.', 'iconGap.auto': 'Авто',
      'lineHeight.label': 'Межстрочный интервал', 'lineHeight.desc': 'Множитель межстрочного интервала абзацев (1,10×–2,40×). «Как в оригинале» использует интервал DSH. Применяется только к абзацам, спискам, цитатам и таблицам диалога, не к блокам кода и терминалу.', 'native': 'Как в оригинале', 'custom': 'Настраиваемый', 'letterSpacing.label': 'Межбуквенный интервал', 'letterSpacing.desc': 'Межбуквенный интервал текста в em; 0 — как в оригинале. Отрицательный плотнее, положительный шире. Только текстовые блоки диалога.', 'fontWeight.label': 'Насыщенность шрифта', 'fontWeight.desc': 'Насыщенность текста (50–900); «Как в оригинале» не меняет её. Промежуточные значения вроде 450 требуют вариативного шрифта.',
      'features.label': 'Функции OpenType', 'features.desc': 'Переключаются по отдельности и суммируются. Без поддержки шрифтом эффекта нет. Только текстовые блоки диалога.', 'feature.calt.hint': 'Контекстные альтернативы: стрелки и лигатуры меняют глифы автоматически', 'feature.case.hint': 'Формы с учётом регистра: пунктуация выравнивается по оптической середине', 'feature.tnum.hint': 'Табличные цифры: номера списков перестают прыгать', 'feature.ss01.hint': 'Стилистический набор 1 (зависит от шрифта)', 'feature.cv11.hint': 'Одноэтажная a (в некоторых вариативных шрифтах)',
      'terminal.label': 'Лигатуры терминала', 'terminal.desc': 'Лигатуры вроде -> и => в терминале (calt + liga). Без поддержки шрифтом эффекта нет; шрифт и размер терминала остаются нативными настройками DSH.', 'terminal.off': 'Выкл.', 'terminal.on': 'Вкл.',
      'reset.all.label': 'Сбросить всё', 'reset.all.desc': 'Возвращает к начальным значениям стиль/ширину/размер значков рельса, масштаб/высоту строк/интервал значков дерева, межстрочный/межбуквенный интервал/насыщенность/OpenType текста, лигатуры терминала, радужные папки рабочих областей, переключатель следования активной сессии и пользовательские цвета рабочих областей и значков, масштаб нижней панели действий и входа в аккаунт, настройки значков и папок рабочих областей, сворачивание нижней панели действий, позицию и свёрнутое состояние плавающего рельса.', 'reset.all.button': 'Сбросить по умолчанию',
      'custom.label': 'Настройка', 'custom.desc': 'По умолчанию используются собственные значки плагина. Правый клик по рельсу или папке рабочей области в дереве меняет значок; правый клик по рельсу позволяет скрывать/показывать пункты, а перетаскивание — менять порядок.', 'custom.button': 'Сбросить только настройку', 'footer': 'Каждый масштаб действует только на свою область (развёрнутое дерево сессий, нижняя панель действий или вход в аккаунт). Типографика касается только текстовых блоков диалога и никогда не переопределяет шрифты/размеры кода и терминала. Плавающий стиль — закруглённая плавающая панель в форме капсулы.',
      'group.footer': 'Нижние действия и аккаунт',
      'footerScale.label': 'Масштаб нижней панели действий', 'footerScale.desc': 'Масштабирует только область нижних действий над входом в аккаунт (сюда плагины вроде карточек расходов выводят свой контент) вместе с полосой сворачивания (0,70×–1,60×; 100% — исходный размер). Если такие плагины не установлены, область пуста и масштаб ничего не меняет на экране. Не затрагивает дерево сессий, рельс значков и вход в аккаунт. Живой предпросмотр, автосохранение.',
      'accountScale.label': 'Масштаб входа в аккаунт', 'accountScale.desc': 'Масштабирует только вход в аккаунт внизу боковой панели (0,70×–1,60×; 100% — исходный размер). Не затрагивает нижнюю панель действий, дерево сессий и рельс значков. Живой предпросмотр, автосохранение.',
      'group.master': 'Управление боковой панелью',
      'enabled.label': 'Включить управление боковой панелью',
      'enabled.desc': 'Главный переключатель. В положении «выкл» восстанавливается исходная боковая панель DSH: исчезают собственная панель значков и полоса сворачивания внизу, а все изменения боковой панели приостанавливаются (масштаб дерева и высота строк, типографика текста, масштаб нижней панели действий и входа в аккаунт, стиль панели, пользовательские значки и значки папок рабочих областей). Настройки сохраняются и снова применяются после включения. Эта страница настроек остаётся доступной.',
      'enabled.on': 'Вкл', 'enabled.off': 'Выкл',
    },
    pt: {
      'rainbowActive.label': 'A sessão ativa segue a cor do espaço de trabalho',
      'rainbowActive.desc': 'Controla de forma independente se a sessão ativa segue a cor do seu espaço de trabalho. Quando desligado, o título e o fundo da linha voltam ao nativo; as cores dos espaços de trabalho e outras cores personalizadas mantêm-se.',
      'rainbowActive.on': 'Ligado',
      'rainbowActive.off': 'Desligado',
      'rainbow.label': 'Pastas arco-íris dos espaços de trabalho',
      'rainbow.desc': 'Alterna as cores do arco-íris pelos espaços de trabalho na ordem da árvore de sessões. Os três níveis vão do mais suave ao mais forte, e o clique direito num espaço de trabalho permite escolher uma cor personalizada. Aplica-se ao vivo e guarda automaticamente.',
      'rainbow.off': 'Desligado',
      'rainbow.icons': 'Só ícones',
      'rainbow.labels': 'Ícone + nome',
      'rainbow.surfaces': 'Adicionar fundo',
      title: 'sidebar-tuner', subtitle: 'Barra lateral de ícones · {version}', 'devPanel.open': 'Abrir painel de depuração', 'devPanel.close': 'Fechar painel de depuração', 'group.rail': 'Barra de ícones', 'group.tree': 'Árvore de sessões', 'group.typography': 'Tipografia do texto', 'group.reset': 'Redefinir / Personalização',
      'style.label': 'Estilo', 'style.desc.floating': 'Estilo flutuante: cápsula de vidro arredondada com botões redondos de 28 px; a largura da cápsula segue «Largura da barra» abaixo. Arraste a alça superior para movê-la na vertical e memorizar a posição (setas ajustam). Ao recolher, a barra fica no lugar, a área de sessões recolhe e o conteúdo expande para a esquerda; clique direito e troca de ícone continuam funcionando.', 'style.desc.compact': 'Padrão: visual nativo compacto. Ao recolher aplica-se o esquema nativo (a barra encaixa no topo na posição nativa recolhida, em forma compacta). Os dois estados são desenhados por este plugin, então clique direito, troca de ícone e arraste continuam funcionando.', 'style.compact': 'Nativo compacto', 'style.floating': 'Flutuante',
      'width.label': 'Largura da barra', 'width.desc.floating': 'Largura do encaixe em cápsula: Compacto 36 px · Confortável 40 px · Largo 48 px; os botões redondos internos continuam com 28 px e centralizados.', 'width.desc.compact': 'Largura total da barra: Compacto 36 px · Confortável 40 px · Largo 48 px; a área dos botões aperta ou alarga conforme ela.', 'width.compact': 'Compacto', 'width.comfortable': 'Confortável', 'width.wide': 'Largo',
      'iconSize.label': 'Tamanho do ícone', 'iconSize.desc': 'Tamanho do glifo: Pequeno 14 px · Médio 16 px · Grande 20 px; muda apenas os ícones, não a largura da barra.', 'iconSize.small': 'Pequeno', 'iconSize.medium': 'Médio', 'iconSize.large': 'Grande',
      'aria.railStyle': 'Estilo da barra', 'aria.railWidth': 'Largura da barra', 'aria.iconSize': 'Tamanho do ícone', 'aria.lineHeightMode': 'Modo de altura de linha', 'aria.lineHeightValue': 'Multiplicador de altura de linha', 'aria.letterSpacing': 'Espaçamento entre letras', 'aria.fontWeight': 'Peso da fonte', 'aria.features': 'Recursos OpenType', 'aria.iconGap': 'Espaçamento dos ícones', 'aria.terminalLigatures': 'Ligaduras do terminal',
      'scale.label': 'Escala da árvore de sessões', 'scale.desc': 'Escala apenas a árvore de áreas de trabalho/sessões expandida à esquerda (0,70×–1,60×, 100 % é nativo); a barra flutuante, o texto e o rodapé de custos não mudam. Prévia ao vivo, salvamento automático.', 'rowHeight.label': 'Altura das linhas da árvore', 'rowHeight.desc': 'Altura das linhas de área de trabalho e sessão (24–40 px; 32 px padrão é nativo). Muda só a densidade, não o tamanho de texto/ícones, cartões de busca nem rodapé de custos. Prévia ao vivo, salvamento automático.', 'iconGap.label': 'Espaçamento dos ícones', 'iconGap.desc': 'Espaço entre botões/divisores adjacentes da barra (0–12 px). «Automático» segue o estilo atual: nativo compacto 2 px, flutuante 4 px; arrastar salva um valor explícito.', 'iconGap.auto': 'Automático',
      'lineHeight.label': 'Altura de linha do texto', 'lineHeight.desc': 'Multiplicador da altura de linha dos parágrafos (1,10×–2,40×). «Seguir nativo» usa a altura de linha do DSH. Aplica-se só a parágrafos, listas, citações e tabelas da conversa — não a blocos de código nem ao terminal.', 'native': 'Seguir nativo', 'custom': 'Personalizado', 'letterSpacing.label': 'Espaçamento entre letras', 'letterSpacing.desc': 'Espaçamento do texto em em; 0 segue o nativo. Negativo aperta, positivo afrouxa. Aplica-se só a blocos de texto da conversa.', 'fontWeight.label': 'Peso da fonte', 'fontWeight.desc': 'Peso do texto (50–900); «Seguir nativo» não altera. Valores intermediários como 450 exigem fonte variável.',
      'features.label': 'Recursos OpenType', 'features.desc': 'Ative individualmente; eles se somam. Sem efeito se a fonte não os suportar. Aplica-se só a blocos de texto da conversa.', 'feature.calt.hint': 'Alternativas contextuais: setas e ligaduras trocam de glifo automaticamente', 'feature.case.hint': 'Formas sensíveis a maiúsculas: pontuação alinhada à linha visual', 'feature.tnum.hint': 'Números tabulares: números de lista param de tremer', 'feature.ss01.hint': 'Conjunto estilístico 1 (depende da fonte)', 'feature.cv11.hint': 'a de andar único (algumas fontes variáveis)',
      'terminal.label': 'Ligaduras do terminal', 'terminal.desc': 'Ligaduras como -> e => no terminal (calt + liga). Sem efeito se a fonte não as suportar; fonte e tamanho do terminal continuam nas configurações nativas do DSH.', 'terminal.off': 'Desligado', 'terminal.on': 'Ligado',
      'reset.all.label': 'Redefinir tudo', 'reset.all.desc': 'Restaura estilo/largura/tamanho de ícone da barra, escala/altura de linha/espaçamento da árvore, altura de linha/espaçamento/peso/OpenType do texto, ligaduras do terminal, pastas arco-íris dos espaços de trabalho, o interruptor de acompanhamento da sessão ativa e cores personalizadas de espaços de trabalho e ícones, escala das ações do rodapé e da entrada da conta, personalização de ícones e pastas de área de trabalho, recolhimento das ações do rodapé e posição/estado recolhido da barra flutuante.', 'reset.all.button': 'Redefinir padrões',
      'custom.label': 'Personalização', 'custom.desc': 'Os ícones são por padrão os originais do plugin. Clique com o botão direito na barra ou numa pasta de área de trabalho do árvore para trocar o ícone; na barra também é possível mostrar/ocultar itens e arrastar para reordenar.', 'custom.button': 'Redefinir só a personalização', 'footer': 'Cada escala afeta apenas a sua própria área (árvore expandida, ações do rodapé ou entrada da conta). A tipografia afeta apenas blocos de texto da conversa e nunca substitui fontes/tamanhos de código ou terminal. O estilo flutuante é uma barra flutuante arredondada em forma de cápsula.',
      'group.footer': 'Ações do rodapé e conta',
      'footerScale.label': 'Escala das ações do rodapé', 'footerScale.desc': 'Redimensiona apenas a área de ações do rodapé lateral (onde plugins como os de custos mostram os seus cartões), incluindo a barra de recolhimento (0,70×–1,60×; 100% é o valor nativo). Sem um plugin nessa área, ela fica vazia e o ajuste não produz alterações visíveis. Não altera a árvore de sessões, a barra de ícones nem a entrada da conta. Pré-visualização em direto e gravação automática.',
      'accountScale.label': 'Escala da entrada da conta', 'accountScale.desc': 'Redimensiona apenas a entrada da conta no fundo da barra lateral (0,70×–1,60×; 100% é o valor nativo). Não altera as ações do rodapé, a árvore de sessões nem a barra de ícones. Pré-visualização em direto e gravação automática.',
      'group.master': 'Gestão da barra lateral',
      'enabled.label': 'Ativar a gestão da barra lateral',
      'enabled.desc': 'Interruptor principal. Ao desligar, a barra lateral nativa do DSH é restaurada: a barra de ícones personalizada e a barra de recolhimento do rodapé desaparecem, e todas as alterações na barra lateral são suspensas (escala e altura de linha da árvore, tipografia do texto, escala das ações do rodapé e da entrada da conta, estilo da barra, ícones personalizados e ícones de pastas de áreas de trabalho). As preferências são mantidas e voltam a aplicar-se ao ligar. Esta página de definições continua disponível.',
      'enabled.on': 'Ligado', 'enabled.off': 'Desligado',
    },
  },
};
