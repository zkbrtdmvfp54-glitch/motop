// 上线时核验过的发行包。访问 GitHub API 超时或限流时仍可直接下载。
export const repository = 'zkbrtdmvfp54-glitch/motop'
const initial = {
  "cmf-flow": {
    "version": "4.1.0",
    "title": "CMF-FLOW",
    "date": "2026-12-26",
    "notes": [
      "批量关联 CLOWN 图，按零件可见范围推荐标注页。",
      "用待标清单检查遗漏，点击高亮区域补标，已有标签卡可跨页移动。",
      "按零件 ID 局部更新 CSV，保留已有标注。",
      "内置 C 卡和 U 卡，可在「帮助」中检查更新。"
    ],
    "assets": {
      "win": {
        "name": "CMF-Flow-Studio-4.1.0-Windows-x64.exe",
        "size": 108640299,
        "sha256": "9f5ffd8aa9d80b007a772ece5417a8c7b575d9eb04dde837c562c5fb2ab2ea48"
      },
      "arm": {
        "name": "CMF-Flow-Studio-4.1.0-macOS-arm64.dmg",
        "size": 126732428,
        "sha256": "a956c67c47b19c74c1ea4c0536f29f2d8c90e4cc48d3b349219c07756aac5f17"
      },
      "intel": {
        "name": "CMF-Flow-Studio-4.1.0-macOS-x64.dmg",
        "size": 130431267,
        "sha256": "ed0a801abe58b7b6eb338ad674c148e750b5aa42cd8df41440b594fdf50306c6"
      }
    }
  },
  "design-canvas": {
    "version": "2.0.2",
    "title": "Design Canvas",
    "date": "2026-12-26",
    "notes": [
      "提供 Windows x64 和 macOS 通用安装包。Mac 版支持 macOS 13 及以上的 Apple 芯片与 Intel 机型。",
      "可从灵感库打开浏览器采集插件目录，在 Chrome 和 Edge 中采集参考图。",
      "支持按文件夹、采集集和标签整理待采素材，再选择要添加到画布的图片。"
    ],
    "assets": {
      "universal": {
        "name": "Design-Canvas-2.0.2-macOS-Universal.dmg",
        "size": 374673213,
        "sha256": "391dc7950459b38dcaa516951601021bf08adf129119d4228a172e95e78b7907"
      },
      "win": {
        "name": "Design-Canvas-2.0.2-Windows-x64.exe",
        "size": 280497405,
        "sha256": "64cab42812eb629d0961c8634557f1bd3d73adbd6c8c82ae70cdb1a4a620657c"
      }
    }
  }
}

// Earlier installers remain available from their original version entries.
const archived = {
  "cmf-flow": {
    "version": "4.0.0",
    "title": "CMF-FLOW",
    "date": "2026-12-25",
    "notes": [
      "内置 32 组 CMF 预设，也可把常用的颜色、材料和工艺存成自己的预设。",
      "智能排版支持左右双列、单侧和四周环绕。拖动尺寸标注即可微调位置。",
      "一枚激活码可用于两台电脑，Windows 和 Mac 共用名额。每台电脑激活后均可离线使用。"
    ],
    "assets": {
      "win": {
        "name": "CMF-Flow-Studio-4.0.0-Windows-x64.exe",
        "size": 108582028,
        "sha256": "0ea44b303c7d9c622e430873fca454462ecb2cc7ffb230c90455536a0701aeb8"
      },
      "arm": {
        "name": "CMF-Flow-Studio-4.0.0-macOS-arm64.dmg",
        "size": 135926365,
        "sha256": "fcc7095c77009c8cd12d91e96d8a63b7fcebe4e63779e5caabcab7cfc5ad4a79"
      },
      "intel": {
        "name": "CMF-Flow-Studio-4.0.0-macOS-x64.dmg",
        "size": 139013417,
        "sha256": "3a28f70faf31eb98b9a5e565fe10fe89ed2d62d5a5efd33f2fa89998bd79dcfa"
      }
    }
  },
  "design-canvas": {
    "version": "2.0.0",
    "title": "Design Canvas",
    "date": "2026-12-25",
    "notes": [
      "从浏览器采集图片，在本地灵感库保存来源、标签和备注。",
      "支持按颜色筛选素材，同时对比最多四张参考图。",
      "把图片添加到无限画布，用便签、CMF 卡片和思维导图整理方案，支持导出 PNG。"
    ],
    "assets": {
      "win": {
        "name": "Design-Canvas-Setup-2.0.0-x64.exe",
        "size": 280382045,
        "sha256": "aea496617b641a811cbaa181ed74d283240375b88486ca244a67e5ef68a08949"
      }
    }
  }
}

const rows = source => Object.entries(source).map(([id, release]) => ({ id, ...release }))
export const bundled = [...rows(initial), ...rows(archived)]

const api = 'https://api.github.com/repos/' + repository + '/releases?per_page=50'
const root = 'https://github.com/' + repository + '/releases/download/'
const key = 'motop:releases:2'
const ttl = 10 * 60 * 1000

export function directLink(release, platform) {
  return root + release.id + '-v' + release.version + '/' + release.assets[platform].name
}

export function compareVersion(a, b) {
  const first = a.split('.').map(Number)
  const next = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    if (first[i] !== next[i]) return first[i] - next[i]
  }
  return 0
}

// 只读取版本说明中的项目符号，以纯文本呈现。安装说明、链接和校验清单不参与渲染。
function notesFrom(body) {
  const lines = typeof body === 'string' ? body.replaceAll('\r', '').split('\n') : []
  const at = lines.findIndex(line => /^##\s+版本说明\s*$/.test(line))
  const notes = []
  if (at === -1) return notes
  for (const line of lines.slice(at + 1)) {
    if (line.startsWith('#') || notes.length === 6) break
    const point = line.match(/^[-*]\s+(.{1,220})$/)
    if (point) notes.push(point[1])
  }
  return notes
}

function parseRelease(item) {
  if (!item || item.draft !== false || item.prerelease !== false || !Array.isArray(item.assets)) return null
  const match = /^(cmf-flow|design-canvas)-v((?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5})){2})$/.exec(item.tag_name)
  if (!match || !/^\d{4}-\d\d-\d\dT/.test(item.published_at) || !Number.isFinite(Date.parse(item.published_at))) return null
  const [, id, version] = match
  const base = initial[id]
  if (compareVersion(version, base.version) <= 0) return null
  const notes = notesFrom(item.body)
  if (!notes.length) return null
  const release = { id, title: base.title, version, date: item.published_at.slice(0, 10), notes, assets: {} }
  // 限定产品、平台、文件名、校验值和 GitHub 直链，平台不齐全时继续使用上个完整版本。
  for (const [platform, template] of Object.entries(base.assets)) {
    const name = template.name.replace(base.version, version)
    const file = item.assets.find(entry => entry?.name === name && entry.state === 'uploaded')
    if (!file || !Number.isSafeInteger(file.size) || file.size <= 0 || !/^sha256:[0-9a-f]{64}$/.test(file.digest)) return null
    release.assets[platform] = { name, size: file.size, sha256: file.digest.slice(7) }
    if (file.browser_download_url !== directLink(release, platform)) return null
  }
  return release
}

export function mergeReleases(results) {
  if (!Array.isArray(results)) return bundled
  const seen = new Set()
  const newer = []
  for (const raw of results) {
    const release = parseRelease(raw)
    if (!release || seen.has(raw.tag_name)) continue
    seen.add(raw.tag_name)
    newer.push(release)
  }
  return [...newer, ...bundled].sort((a,b) => b.date.localeCompare(a.date) ||
    (a.id === b.id ? compareVersion(b.version, a.version) : a.id.localeCompare(b.id)))
}

export async function refreshReleases() {
  let cached
  try {
    const value = JSON.parse(sessionStorage.getItem(key))
    if (value && Array.isArray(value.items)) {
      cached = value.items
      if (Date.now() - value.at < ttl && value.at <= Date.now()) return mergeReleases(cached)
    }
  } catch { /* 禁用浏览器存储时同样可以使用。 */ }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch(api, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal })
    if (!res.ok) return mergeReleases(cached)
    const items = await res.json()
    if (!Array.isArray(items)) return mergeReleases(cached)
    try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), items })) } catch {}
    return mergeReleases(items)
  } catch {
    return mergeReleases(cached)
  } finally {
    clearTimeout(timer)
  }
}
