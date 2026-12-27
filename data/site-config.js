/**
 * 个人数字花园 · 集中内容配置文件
 * 只需修改这里的文本、链接、随笔和工具条目，整个网站内容就会自动同步更新。
 */
window.SITE_CONFIG = {
  meta: {
    siteTitle: '静谧花园 · xingsu 的数字花园',
    brandCode: 'GARDEN // 07',
    ownerName: 'xingsu',
    ownerHandle: 'xingsu',
    role: '独立创作者 · 界面与工具研究者',
    location: '上海 · 31.23°N 121.47°E',
    statusText: '',
    email: 'allenxieyt@gmail.com',
    year: '2026',
  },

  hero: {
    eyebrow: 'DIGITAL GARDEN // 墨境与光栅',
    brushAlt: 'Quiet Garden — 静谧数字花园',
    subtitle: '一座收藏手稿与交互实验的数字花园。穿过松林，翻几页笔记，试试指尖的水波与墨迹。',
    primaryAction: {
      label: '沉浸漫游',
      sublabel: '按压触发液态玻璃波纹',
      href: '#notes',
    },
    secondaryAction: {
      label: '阅读关于我',
      href: '#about',
    },
    specimen: {
      src: './assets/garden-specimen.webp',
      depthSrc: './assets/garden-specimen-depth.webp',
      alt: '暗调光学玻璃棱镜、黑松苔藓盆景与钛金属镜头构成的静物标本',
      caption: 'SPECIMEN 01 · 悬停透视三角光栅，点击释放 1.46 折射率水波',
    },
    telemetry: [
      { label: '花园状态', value: '持续浇灌中' },
      { label: '随笔存档', value: '07 篇公开' },
      { label: '交互材质', value: '暗色液态玻璃' },
    ],
  },

  about: {
    index: '01 / ABOUT',
    title: '把想法种在时间里，而非困在信息流中',
    lead: '我更喜欢把个人网站看作一座可以慢慢修剪的数字花园：有些条目只是刚发芽的念头，有些则经过反复实践沉淀成了常青笔记。',
    cards: [
      {
        tab: '自述',
        title: '游走于界面工艺与系统工程之间',
        body: '过去几年一直在探索“让数字界面拥有真实材质与呼吸感”的表达方式——从古籍版心、水墨留白到原生 WebGL2 光学着色器。我相信克制的结构与诚实的细节，比喧闹的特效更能经得起反复打开。',
      },
      {
        tab: '此刻 · 2026 冬',
        title: '这个冬天正在推进的三件小事',
        body: '正在写完关于“网页中的光影材质与阅读节奏”的系列手记；把过去两年收集的开源水墨与折射着色器整理成可复用的小型样本；每周保留两个不看手机的夜晚，只用来读纸质书和散步。',
        detailSummary: '最近修剪',
        detailBody: '2026 年 12 月 · 上海 · 按真实生活进度手工更新，不接流量统计。',
      },
      {
        tab: '花园志',
        title: '慢更新、可追溯、零噪音',
        body: '这里没有弹窗订阅、没有点赞计数，也不追求日更。每一篇案头手稿都标明当前的生长状态：萌芽、修枝或常青——允许不完美的念头先发芽，再在往后的日子里反复修剪。',
        detailSummary: '阅读方式',
        detailBody: '在下一卷「案头手稿」里可直接像翻书一样切换阅读全文，或点击全屏静读。',
      },
    ],
  },

  notes: {
    index: '02 / ESSAYS & NOTES',
    title: '案头思考手稿',
    lead: '在障子门与庭院微光之间展开的私人笔记簿。左侧按成熟度检索条目，右侧即刻翻页细读。',
    categories: [
      { id: 'all', label: '全部随笔' },
      { id: 'evergreen', label: '常青笔记' },
      { id: 'bud', label: '修枝演进' },
      { id: 'seed', label: '萌芽想法' },
    ],
    items: [
      {
        id: 'quiet-garden-craft-chronicle',
        shortTitle: '造物纪实',
        links: ['small-tools-philosophy', 'silence-in-interfaces', 'dark-glass-restraint'],
        stage: 'evergreen',
        stageLabel: '常青笔记',
        date: '2026.12',
        readTime: '5 分钟',
        vignette: './assets/illo-craft-vessel.svg',
        title: '零构建数字花园造物记：从一纸平面图到京都茶阁',
        excerpt: '为什么这座网站没有打包器、没有框架依赖，却能承载水墨长卷、和纸翻书与实时京都茶阁 3D 展馆？这是关于克制工程与长期可打开性的真实手记。',
        tags: ['造物纪实', '零构建', '京都茶阁'],
        content: [
          '搭建「静谧花园」之初，我只定下一条硬规矩：任何时候双击本地的 index.html 或 pavilion.html，不需要启动构建服务器，也不依赖外部 CDN 的运行库，它都应该能完整地呼吸、落墨与展开。',
          '因此全站放弃了现代前端常见的打包链与顶层模块拆分，用纯原生 HTML、CSS 与按需注入的独立脚本逐层搭起六卷叙事——晨雾杉林、湿墨松桥、案头展开手稿、烧杉光学实验室、山谷等高线测绘，再通往一座可以推门环视的京都町家茶阁。',
          '真正耗时最长的并非堆砌更多效果，而是不断做减法：把离屏章节的动画与着色器全部休眠，给移动端自动收敛像素比与模糊层数，用零外部音频文件的 Web Audio 合成鹿威竹击与檐下雨声，确保花哨的材质绝不压过文字本身。',
          '如果你也想在独立京都茶阁里走一圈，不妨开启「平面图」直达任意机位，或切换「自由环视」与右上角「注记」，轻点茶案铁瓶、挂轴、石灯或竹制鹿威并以 2× 微距近观肌理——这座居所里还藏着三枚等待拾取的东方印记。',
        ],
      },
      {
        id: 'dark-glass-restraint',
        shortTitle: '暗色玻璃',
        links: ['silence-in-interfaces'],
        stage: 'evergreen',
        stageLabel: '常青笔记',
        date: '2026.11',
        readTime: '4 分钟',
        vignette: './assets/illo-note-optics.svg',
        title: '暗色玻璃界面的克制：为什么少即是有深度',
        excerpt: '好的暗色磨砂并不是把背景涂黑再叠一层霓虹发光，而是靠 1px 边缘受光、低饱和烟熏透明度和清晰的建筑导轨建立秩序。',
        tags: ['界面工艺', '光学材质'],
        content: [
          '许多人第一次尝试暗色玻璃风格时，很容易陷入两个极端：要么背后塞满高饱和紫粉光斑，让文字对比度瞬间崩塌；要么干脆变成一片死黑的矩形卡片，完全失去“玻璃”应有的通透层次。',
          '真正耐看的暗色液态玻璃，核心在于“局部受光”而非“全局发光”。在真实物理世界里，一块深色烟熏玻璃的中央区域其实是安静的，大约吸收掉七成以上的背景亮度，只让边缘的 1 像素倒角捕捉环境光与指针附近经过的微光。',
          '当页面用极细的垂直导轨与微小角标框定阅读宽度时，卡片本身就不必再用粗边框或重阴影去争抢注意力。指针划过两张卡片之间的窄缝时，同一盏虚拟光源同时擦亮相邻的两侧边缘——这种微妙的物理连贯性，才是界面显得“活起来”的原因。',
          '检验暗色玻璃是否过度的办法很简单：把所有动效暂停，只看静态截屏。如果层级、留白和正文可读性依然成立，那么交互与光学折射就是锦上添花；反之，就是在用特效掩盖结构问题。',
        ],
      },
      {
        id: 'digital-garden-vs-feed',
        shortTitle: '数字花园',
        links: ['small-tools-philosophy'],
        stage: 'evergreen',
        stageLabel: '常青笔记',
        date: '2026.09',
        readTime: '5 分钟',
        title: '为什么我放弃时间线博客，转向数字花园',
        excerpt: '传统博客催促人写出“完美终稿”，结果往往是草稿箱越积越多。数字花园允许想法以半成品姿态公开发芽，并在数年里持续修订。',
        tags: ['写作系统', '数字花园'],
        content: [
          '在按发布日期倒序排列的博客里，一篇三年前写下的好文章很快会被沉到第五页之后，哪怕它今天依然准确；而一个刚冒出来、只有三百字的敏锐观察，又因为“不够完整”永远发不出去。',
          '数字花园换了一种隐喻：页面不是按出版日期装订的报纸，而是一片按主题和成熟度照料的土地。你可以先种下一颗“萌芽”笔记，记下直觉与反例；几个月后带着实践结果回来改写，让它长成“常青”条目。',
          '这种心态转变带来的最大解放，是写作不再等于表演。你不再为了迎合某个发布节点而硬凑字数，只需要诚实记录：此时此刻我真正想清楚了什么，还有哪些问题依然悬而未决。',
        ],
      },
      {
        id: 'tactile-motion-physics',
        shortTitle: '触觉水波',
        links: ['silence-in-interfaces', 'dark-glass-restraint'],
        stage: 'bud',
        stageLabel: '修枝演进',
        date: '2026.10',
        readTime: '4 分钟',
        vignette: './assets/illo-note-optics.svg',
        title: '按钮按压的触觉隐喻：从接触点扩散的一道波',
        excerpt: '点击不该只是生硬的透明度切换。把接触、按住和释放拆成三个独立阶段，让涟漪从真实的指尖落点出发并抵达最远边缘。',
        tags: ['微交互', '物理动效'],
        content: [
          '在大多数网页里，按钮无论从最左端点击还是正中央按下，反馈都完全一致。但手指在真实物体表面按压时，凹陷发生在受力点，松手后的弹性恢复波也是从接触点向外传播的。',
          '将按压拆解为 Hold（接触按压）与 Release（释放波前）两个独立时钟后，交互质感会发生微妙而直接的跃升：按住时表面微微下沉并凝聚高光；松开瞬间，一道带着轻微色散的波峰掠过文字与玻璃边缘，在约 800 毫秒内自然平息。',
          '同样关键的是边界条件：键盘空格或回车触发时，波源应落在按钮中心；拖动超过阈值或指针移出取消时，视觉状态必须平滑回弹而不误触发动作；在用户开启“减少动态效果”时，则退回清晰克制的静态按压态。',
        ],
      },
      {
        id: 'ink-and-screen-craft',
        shortTitle: '飞白水墨',
        links: ['tactile-motion-physics'],
        stage: 'bud',
        stageLabel: '修枝演进',
        date: '2026.08',
        readTime: '3 分钟',
        title: '当飞白干笔水墨遇见高刷屏幕',
        excerpt: '用光学密度反演而不是粗暴阈值抠图，才能在深色背景上保留狼毫笔锋最后的毛丝纹理，彻底告别廉价白边。',
        tags: ['字体排版', '水墨视觉'],
        content: [
          '很多网页在使用书法或手写笔触标题时，边缘总带着一圈刺眼的灰白锯齿。根源在于使用了简单的亮度阈值去底，把半透明的飞白毛刺要么一刀切死，要么带着纸面底色一起留了下来。',
          '更优雅的做法是在纯白底上生成极高对比的黑墨原稿，再把像素亮度连续映射为透明度通道，同时将 RGB 通道全部替换为纯净的目标墨色（例如从象牙白过渡到暖银香槟金）。',
          '因为每个半透明像素的底色都被完全剥离，无论将它叠在深黑玻璃、等高线地图还是流动粒子之上，笔锋的每一根干笔飞白都能自然融进光影里。',
        ],
      },
      {
        id: 'small-tools-philosophy',
        shortTitle: '小工具',
        links: ['tactile-motion-physics'],
        stage: 'seed',
        stageLabel: '萌芽想法',
        date: '2026.12',
        readTime: '3 分钟',
        title: '为自己写一只只解决一个痛点的小工具',
        excerpt: '软件未必需要宏大的平台架构。一个百来行代码的纯静态页面，只要零启动摩擦、十年后还能直接打开，就极具生命力。',
        tags: ['工具设计', '长期主义'],
        content: [
          '越用越久的工具，往往具备同一个特征：结构透明、依赖极少、文件就在自己手里。不需要登录授权，也不必担心某天某个云端服务关停。',
          '原生 HTML、CSS 与现代浏览器 API 如今已经强大到足以独立承载高水准排版、顶层弹窗、WebGL2 光学着色器与硬件加速滚动叙事。省去臃肿的构建链后，维护个人网站重新变成了一件轻盈愉悦的事。',
        ],
      },
      {
        id: 'silence-in-interfaces',
        shortTitle: '静默区',
        links: [],
        stage: 'seed',
        stageLabel: '萌芽想法',
        date: '2026.12',
        readTime: '2 分钟',
        title: '界面里的“静默区”：动效何时应当退场',
        excerpt: '氛围粒子只应该在视线可见时轻柔漂移；一旦滚动离开、切到后台或遇到正文阅读区，动效就该懂事地放慢甚至停下。',
        tags: ['性能礼仪', '无障碍'],
        content: [
          '好的背景氛围就像窗外细微的雨声——抬头看窗时能感到它的存在，低头读书时却绝不打断思绪。',
          '技术上这意味着三件基本功：用 IntersectionObserver 在离开视口时立刻暂停动画循环；在正文阅读区刻意降低粒子密度与不透明度；并在导航栏提供一个随时可点击的动效暂停按钮，把控制权交还给读者。',
        ],
      },
    ],
  },

  atlas: {
    index: '04 / TOPOGRAPHY',
    title: '花园脉络与演进坐标',
    lead: '用一张宽幅交互等高线记录 2022 至 2026 年的思想迁移与手艺实验轨迹。',
    stations: [
      {
        year: '2022',
        coords: [0.50, 0.66],
        title: '搭建第一座纯文本知识库',
        summary: '从零整理散落在不同软件里的阅读摘录，开始用本地 Markdown 与双链建立可持续十年以上的私人索引。',
      },
      {
        year: '2024',
        coords: [0.68, 0.45],
        title: '把真实材质翻译成浏览器着色器',
        summary: '尝试用零依赖 Canvas 与 WebGL2 还原真实世界里的玻璃折射、纸张纤维与湿墨洇染，让静态网页拥有器物般的触感。',
      },
      {
        year: '2026',
        coords: [0.85, 0.31],
        title: '落成「静谧花园」开源数字居所',
        summary: '整合京都林境光影、滚动湿墨画卷、案头展开手稿与等高线测绘，形成一座轻量、无框架依赖的个人创作档案。',
      },
    ],
  },

  tools: {
    index: '03 / CURATED CRAFT',
    title: '日用器物与造物手艺',
    lead: '少而精的日常陪伴：从纸笔与静电容键盘，到原生代码与光学着色器，每一件器物都为了降低思考与表达之间的摩擦。',
    groups: [
      {
        category: '案头器物',
        plate: 'PLATE III-A · DESK OBJECTS',
        items: [
          { code: 'FIG. 01', name: '静电容键盘 · 45g', material: 'PBT 键帽 · 无冲静电容', cadence: '每日书写 · 约 3,000 字', specimen: 4, role: '长文写作时克制沉稳的敲击阻尼，安静且不疲劳' },
          { code: 'FIG. 02', name: '纸质方格本与极细钢笔', material: '巴川纸 52g · EF 极细尖', cadence: '晨间草图 · 15 分钟', specimen: 5, role: '远离屏幕前的草图、版式推演与零碎观察缓冲地' },
          { code: 'FIG. 03', name: '27" 4K 雾面屏与 3000K 台灯', material: '2× HiDPI · Ra97 暖光', cadence: '夜间校色 · 细节核验', specimen: 1, role: '在 2× Retina 下审视 1px 细线、墨色层次与纸感对比' },
        ],
      },
      {
        category: '思考写作',
        plate: 'PLATE III-B · THINKING & INK',
        items: [
          { code: 'FIG. 04', name: 'Obsidian 本地库', material: '纯文本 Markdown · 双链图谱', cadence: '长期沉淀 · 零锁定', specimen: 3, role: '纯文本 Markdown 长期双链沉淀，所有手稿完全握在自己手里' },
          { code: 'FIG. 05', name: 'iA Writer', material: '等宽衬线 · 逐句聚焦', cadence: '删繁就简 · 终稿打磨', specimen: 5, role: '逐句聚焦模式，用于打磨随笔节奏与删去多余修饰语' },
          { code: 'FIG. 06', name: 'Readwise 纸书摘录', material: '折角扫描 · 主题归档', cadence: '每周整理 · 萌芽卡片', specimen: 6, role: '定期把纸质书折角与批注整理成花园里的萌芽卡片' },
        ],
      },
      {
        category: '界面与造物',
        plate: 'PLATE III-C · OPTICAL CRAFT',
        items: [
          { code: 'FIG. 07', name: '原生 HTML / CSS / WebGL2', material: '零构建静态底座 · GLSL 300', cadence: '手写着色器 · 低开销', specimen: 0, role: '零构建摩擦的长期静态底座，把重心留给排版、光影与手感' },
          { code: 'FIG. 08', name: 'Python + Pillow 光学提取', material: '透明通道 · 深度图生成', cadence: '素材管线 · 轻量化 WebP', specimen: 2, role: '用于干笔书法与水墨长卷的无白边透明通道处理与 WebP 压缩' },
          { code: 'FIG. 09', name: 'Figma 与 Chrome DevTools', material: '网格推演 · 合成层帧率实测', cadence: '双端验收 · 无障碍校验', specimen: 1, role: '比例推演、无障碍焦点校验与合成层帧率实测' },
        ],
      },
    ],
  },

  connect: {
    index: '05 / CONNECT',
    title: '写一封慢信，或在别处相遇',
    lead: '如果你也在搭建自己的数字花园、打磨小而美的独立工具，或者对这里某篇手稿有不同看法，随时欢迎来信交流。',
    links: [
      { label: 'GitHub', handle: '@allenxieyt-ops', href: 'https://github.com/allenxieyt-ops' },
      { label: 'X / Twitter', handle: '@xingsu886', href: 'https://x.com/xingsu886' },
      { label: '抖音', handle: 'xingsu886', href: 'https://www.douyin.com/search/xingsu886' },
      { label: '京都茶阁 3D', handle: 'pavilion.html · 实时交互展馆', href: './pavilion.html' },
    ],
  },
};
