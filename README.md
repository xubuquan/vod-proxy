# vod-proxy 配置说明

账户：xubuquan  
仓库：vod-proxy（Public）

## 结构

- worker.js —— Cloudflare Worker 聚合代理（内嵌源列表，建安源优先）
- wrangler.toml —— Worker 部署配置
- config/sources.json —— 源列表，GitHub Actions 每 6 小时巡检并按可用性排序
- scripts/check_sources.py —— 巡检脚本
- .github/workflows/check.yml —— 定时巡检工作流
- tvbox.json —— 给 TVBox / 影视仓 / 手机 / 电视导入的配置（部署 Worker 后替换地址）

## 一、创建 GitHub 仓库（浏览器已登录，网页操作）

1. 打开 https://github.com/new
2. Repository name：`vod-proxy`
3. 选择 **Public**
4. 不要勾选 “Add a README file”（本地文件稍后上传）
5. 点 **Create repository**

## 二、上传文件（网页上传，无需 token 或 git 认证）

1. 在新建的仓库页面点 **Add file → Upload files**
2. 把本目录全部文件拖进去（包括隐藏的 `.github` 文件夹；Windows 下先在资源管理器勾选“查看 → 隐藏的项目”）
3. 点 **Commit changes**

> 备选：本地 git push（需先生成 Personal Access Token，见文末）。

## 三、开启 GitHub Pages

1. 仓库 → **Settings → Pages**
2. Build and deployment：
   - Source：`Deploy from a branch`
   - Branch：`main` / `/(root)`
3. Save
4. 得到：`https://xubuquan.github.io/vod-proxy/tvbox.json`

## 四、部署 Cloudflare Worker

本机（Windows PowerShell）执行：

```powershell
cd "E:\个人工作区\vod-proxy"
npm install -g wrangler
wrangler login        # 浏览器登录 Cloudflare
wrangler deploy
```

部署后得到：`https://vod-proxy.xubuquan.workers.dev`

测试：

```
https://vod-proxy.xubuquan.workers.dev/health
https://vod-proxy.xubuquan.workers.dev/sources
https://vod-proxy.xubuquan.workers.dev/vod?ac=list
https://vod-proxy.xubuquan.workers.dev/vod?ac=detail&ids=141
```

## 五、替换 tvbox.json 地址

把 `tvbox.json` 里的 `XUBUQUAN` 保持为小写 `xubuquan`（若 wrangler 提示名字被占用，按实际子域名改），重新上传到 GitHub。

最终各设备统一导入：

```
https://xubuquan.github.io/vod-proxy/tvbox.json
```

## 六、各平台使用

- Windows / macOS 浏览器：`https://vod-proxy.xubuquan.workers.dev/vod?ac=list`
- TVBox / 影视仓 / 手机 / 电视：导入 Pages 地址
- VLC / IINA / PotPlayer：从 `vod_play_url` 复制 m3u8 打开

## 七、可选：让 Worker 读取 GitHub 巡检结果

在 Cloudflare Workers 控制台 → 该 Worker → Settings → Variables，添加变量：

```
SOURCES_URL = https://raw.githubusercontent.com/xubuquan/vod-proxy/main/config/sources.json
```

保存后 Worker 会自动按巡检排序取源。

## 八、备选：本地 git push

```powershell
cd "E:\个人工作区\vod-proxy"
git init
git add .
git commit -m "init vod proxy"
git branch -M main
git remote add origin https://github.com/xubuquan/vod-proxy.git
git push -u origin main
```

GitHub 已不接受账号密码 push，需要 Personal Access Token：

1. GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)
2. Generate new token (classic)，勾选 `repo`
3. 复制 token
4. `git push` 时用户名填 `xubuquan`，密码粘贴 token
