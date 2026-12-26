# ZenPop · 仿 Zenly 情侣 / 好友实时地图（安卓 + 苹果无缝互通）

ZenPop 是一个面向情侣和小圈子的 Zenly 风格实时位置社交应用，基于 **React + TypeScript + Tailwind CSS + MapLibre GL JS + @supabase/supabase-js + Capacitor (Android)** 构建。

## 一条龙上线：推一次 GitHub，同时拿到「安卓 APK」和「苹果 iPhone 网址」

### 第 1 步：创建免费 Supabase 数据库
1. 打开 [supabase.com](https://supabase.com) 创建免费项目。
2. 左侧 **SQL Editor** 运行 [`supabase/schema.sql`](supabase/schema.sql)。
3. 在 **Project Settings → API Keys**（或顶部 **Connect**）记下 `Project URL`（不含 `/rest/v1/`）与 `anon public / publishable key`。

### 第 2 步：推代码到你的 GitHub 仓库
在 [github.com/new](https://github.com/new) 新建一个 **Public** 空仓库 `zenpop`（不要勾选 README），然后运行：
```powershell
cd C:\Users\fjmuwyj\.gemini\antigravity\scratch\zenpop
git remote add origin https://github.com/你的用户名/zenpop.git
git push -u origin main
```

### 第 3 步：拿女朋友的 iPhone HTTPS 网址（0 元 GitHub Pages）
1. 进入 GitHub 仓库 → **Settings → Pages** → **Build and deployment → Source** 选 **`GitHub Actions`**。
2. 等待 **Actions → Deploy iPhone Web App (GitHub Pages)** 跑绿，即可获得网址：
   `https://你的用户名.github.io/zenpop/`
3. 女朋友用 **iPhone Safari** 打开 → 点底部「分享」→ **「添加到主屏幕」** 即成全屏 App！
   *(可选：在「设置 → 后台保活」复制快捷指令参数，实现 iPhone 后台静默更新位置；若想国内访问更快，也可改用仓库内置的 `vercel.json` 或 `public/_redirects` 部署到 Vercel / Cloudflare Pages。)*

### 第 4 步：拿你的安卓 APK 安装包（免装 Android Studio、免登录直下）
- **手机浏览器直接点下载安装**：
  **`https://github.com/sustmed-wyj/zenpop/releases/latest/download/ZenPop.apk`**
  *(每次代码推送到 GitHub 后，`Build Android APK` 会自动编译并覆盖更新这个固定直链，免登录、免解压！)*
- 打开 ZenPop 右上角 ⚙️ → **情侣联机 → 云端互通**，填入第 1 步的 Supabase URL / Key 与房间暗号（如 `love520`）。
- 点 **「复制情侣口令」** 发给女朋友粘贴加入，正式双机实时互通！

### 国产安卓手机防杀后台提醒
- 定位权限选 **「始终允许」**，并在 App 内「设置 → 后台保活」开启 **后台息屏持续定位守护**。
- **小米 / Redmi**：应用详情 → 省电策略 → **无限制**，打开「自启动」。
- **华为 / 荣耀**：应用启动管理 → 关闭自动管理，全开三项开关。
- **OPPO / vivo**：最近任务卡片锁定 ZenPop，耗电管理选「允许后台高耗电」。

---

## 本地开发调试
```powershell
cd C:\Users\fjmuwyj\.gemini\antigravity\scratch\zenpop
npm.cmd install
npm.cmd run dev
```
Windows PowerShell 如限制运行 `npm.ps1`，请始终使用 `npm.cmd` 和 `npx.cmd`。
