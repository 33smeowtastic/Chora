// Exhibit labels and public destinations are shared by both versions of the market.
export const plugins=Object.freeze([
  {
    "order": 1,
    "id": "intro",
    "slug": "intro",
    "title": "开场动画",
    "name": "Icosahedron Opening",
    "description": "让 DSH 从一颗廿面体开始。长按后，140 枚碎片散开再拼成机械转盘。可跳过，也能重播。",
    "en": "Hold the icosahedron to scatter 140 pieces that form a dial as DSH starts. Skip the intro or replay it later.",
    "license": "",
    "repo": "https://github.com/33smeowtastic/dsh-brothforge-intro"
  },
  {
    "order": 2,
    "id": "dial",
    "slug": "dial",
    "title": "机械转盘",
    "name": "Mechanical Dial",
    "description": "把 DSH 的入口装上机械转盘。拖动外环，将「设置」转到顶部，点预览打开。方向键可微调，Home 键归位。",
    "en": "Turn the ring to bring Settings to the top. Select its preview to open it. Use the arrows to adjust or Home to reset.",
    "license": "",
    "repo": "https://github.com/33smeowtastic/dsh-brothforge-dial"
  },
  {
    "order": 3,
    "id": "particles",
    "slug": "particles",
    "title": "字符背景",
    "name": "Character Field",
    "description": "在 DSH 的空白处移动指针，字符沿途亮起又散去。三组字符各自的内容和字号都可以改。",
    "en": "Move the pointer in DSH to leave a fading trail of text. Choose characters and sizes for three separate groups.",
    "license": "",
    "repo": "https://github.com/33smeowtastic/dsh-brothforge-particles"
  },
  {
    "order": 4,
    "id": "meow",
    "slug": "meow-o",
    "title": "黑猫桌宠（DSH）",
    "name": "Meow-O",
    "description": "黑猫在 Windows 桌面上散步、打盹。点它的气泡，回到等你回复的 DSH 会话。",
    "en": "Your cat walks and naps on Windows. Click its bubble to return to a DSH chat awaiting your reply.",
    "license": "代码已开源，黑猫模型禁止商用。",
    "repo": "https://github.com/33smeowtastic/dsh-brothforge-meow-o"
  },
  {
    "order": 5,
    "id": "shell",
    "slug": "workshop-shell",
    "title": "共享设置壳",
    "name": "Workshop Shell",
    "description": "从 DSH 侧栏打开工坊，开关插件、调整主题和字号。另装黑猫桌宠后，这里会多出一页桌宠设置。",
    "en": "Manage plugins, themes and font size from the DSH sidebar. Installing Meow-O adds a tab for the cat.",
    "license": "",
    "repo": "https://github.com/33smeowtastic/dsh-brothforge-workshop-shell"
  }
])

export function guide(plugin,lang){
  return plugin.repo+'/blob/main/'+(lang==='en'?'README.md':'README.zh-CN.md')
}
